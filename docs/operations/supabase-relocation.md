# Supabase 新组织迁库 SOP

本文适用于使用 Supabase 调度的历史版本。单机自托管迁移使用 [当前调度合同](../deployment.md#scheduler-boundary)。

面向 RivalHub 实际的 Supabase 跨组织迁库工作流。目标是**低中断、零数据丢失、可回退**，同时砍掉重复备份、跨海超时等待和阻塞主流程的冗余校验。

> 本地已有凭据默认位于 `~/.config/rivalhub/credentials/`（含 DB 密码、SMTP、服务器部署私钥 `github-linux-deploy.key`），复用时不输出密钥值。

---

## 核心底线（不可省略）

1. **先停写再导数**：导出最终数据前，必须先挂 Caddy 维护页、停 `rivalhub-production`，并停掉旧库全部 `pg_cron` 任务，杜绝双写和增量丢失。
2. **旧生产库只暂停、不删除**：新站验收通过前不碰旧库；验收通过后仅暂停旧生产库保留，作为最终回滚底线。
3. **两项数据一致性校验**：
   - **DB**：导入后比对新旧库全表行数 diff（除 `auth.sessions`、`auth.refresh_tokens`、`auth.mfa_amr_claims` 预期清零外，其余表行数必须完全一致）+ `drizzle.__drizzle_migrations` 计数一致。
   - **Storage**：校验备份整包 SHA-256（若走 R2 备份），恢复后核对对象总数与总字节数一致。
4. **构建时变量必须重构建**：`NEXT_PUBLIC_SUPABASE_URL` 等公开变量在构建时内联，切库必须走新 Release 构建包，不能只改服务器 `.env`。
5. **切流后最小线上探针**：恢复流量后必须确认 `/api/system/release` 匹配新 tag/SHA、`/` 与 `/login` 返回 200、Auth 探测非 5xx、新库 `pg_cron` 任务已就位。

---

## 执行流程（6 阶段）

### 阶段 1：确认目标、腾名额、建新 Prod

1. 用 Supabase Management API 确认目标组织与额度；若 Free 档 2 个活跃项目名额已满，先暂停旧 Preview Dev 并轮询至 `INACTIVE`。
2. 在目标组织创建新 Production 项目（与现网同区域），生成并保存 DB 密码至 `~/.config/rivalhub/credentials/`，获取 pooler host 与现代 API keys（publishable / secret）。

### 阶段 2：准备新库结构、Auth 与 Storage（可与阶段 3 并行）

1. **Auth / SMTP**：从旧生产库克隆 Auth 配置与 SMTP 设置到新项目。
2. **表结构**：确认 `realtime.messages` 已初始化，向新库执行 `migrateCanonicalDatabase` 重建与旧库一致的 migration 前缀。
3. **Storage 恢复**：
   - 若源 Storage API 可用，直接复制对象到新库。
   - 若源 Storage 返回 402：从最近一次成功的 `Production recovery backup` 获取 R2 加密包（`.tar.gz.age`）。通过浏览器下载时，**先确认目标文件已落盘且无 `.crdownload` 后缀**再做 SHA-256 校验，用离线 age key 解密。
   - 向新库恢复对象时使用 **8 并发上传**，校验 HTTP 2xx、对象总数与总字节数。

### 阶段 3：更新硬编码 ref 并触发 Release 构建

1. 全局 `grep` 旧 Prod `projectRef`，一次性更新以下文件并提交迁库 PR：
   - `src/lib/runtime/official-deployment-profile.mjs`
   - `src/lib/assets-reference.ts`
   - `.github/workflows/release.yml`
   - `.github/workflows/recovery-backup.yml`
   - `tests/unit/recovery-contract.test.ts`
   - `tests/integration/db/migrations/supabase-storage-origin.test.ts`
   - 新增 `drizzle/migrations/XXXX_supabase_relocation_*.sql`（重写可变业务表中的 Storage origin）、更新 `drizzle/migrations/meta/_journal.json`、生成 `meta/XXXX_snapshot.json` 与 `.changeset/*.md`
2. 本地跑 `pnpm db:check` 与相关单测，合入迁库 PR，再创建并合入 Release PR（`changeset version`），推送新 tag（`vX.Y.Z`）触发 `release.yml`。

### 阶段 4：短窗口停写、导数与切配置

1. **冻结写入**：SSH 登录生产机（`root@47.103.131.158`，端口 `52222`），备份原 Caddy 配置、切换为 502 维护页（保留 `/api/system/release` 返回旧 tag/SHA 的 200 响应供发布校验），停止 `rivalhub-production`；在旧库执行 `cron.unschedule` 停掉全部 `pg_cron` 任务。
2. **导出与导入**：用 `pg_dump` 导出旧库数据并导入新库，执行全表行数 diff 核对一致性。
3. **同步凭据**：将新库的 `DATABASE_URL`、`SUPABASE_SECRET_KEY`、`NEXT_PUBLIC_SUPABASE_URL`、JWT/API keys 等同步到 GitHub `production` environment secrets/vars 与生产机 `/etc/rivalhub-production/production.env`。

### 阶段 5：本机直连部署 + `resume` 收尾

> `release.yml` 的 `finalize` 从海外 GitHub Runner 跨海向生产机 `scp` 传层包极易卡顿超时（5–6 分钟后失败），本机直连跑同一脚本通常只需 ~25 秒。

1. 等待 `release.yml` 的 `candidate_build` 与 `production_migration` 完成（若 `finalize` 跨海传输卡顿或失败，直接转本机执行，无需反复重试 Runner）。
2. 本机下载 `release-linux-production` artifact 并执行标准部署脚本（如遇 `ERR_PNPM_VERIFY_DEPS_BEFORE_RUN`，先运行 `pnpm install --frozen-lockfile`）：

```bash
set -euo pipefail
rm -rf .agent-tmp/standby-production-package
mkdir -p .agent-tmp/standby-production-package
gh run download <RUN_ID> -n release-linux-production -D .agent-tmp/standby-production-package

export LINUX_DEPLOY_SSH_KEY="$(cat "$HOME/.config/rivalhub/credentials/github-linux-deploy.key")"
export LINUX_DEPLOY_KNOWN_HOSTS="$(ssh-keyscan -p 52222 47.103.131.158 2>/dev/null)"
export RIVALHUB_PREVIOUS_RELEASE_TAG="<PREV_TAG>"
export RIVALHUB_PREVIOUS_RELEASE_COMMIT="<PREV_SHA>"
export RELEASE_TAG="<NEW_TAG>"
export RELEASE_SHA="<NEW_SHA>"

pnpm exec tsx scripts/release/linux-routing.ts
rm -rf .agent-tmp/standby-production-package
```

3. **恢复流量并验收**：还原生产机原始 Caddy 配置并 `systemctl reload caddy`，确认 `rivalhub-production` 运行正常；立即验收 `/api/system/release`、`/`、`/login`、Auth 探测及新库 `drizzle_count` / `storage_count`。
4. **补齐 scheduler 与 Release**：触发 `release.yml` 同 tag `resume`，自动完成新库 `pg_cron` 配置与 GitHub Release 发布：

```bash
gh workflow run release.yml --ref main \
  -f tag=<NEW_TAG> \
  -f previous_release_tag=<PREV_TAG> \
  -f previous_release_commit=<PREV_SHA>
```

### 阶段 6：异步收尾与清理（不阻塞主流程）

1. **异步触发新库全量备份**：`gh workflow run recovery-backup.yml --ref main`，触发即可，无需阻塞等待跑完。
2. **暂停旧 Prod 与按需重建 Preview Dev**：确认线上稳定后暂停旧 Prod（保留不删）；待 `INACTIVE` 后按需创建新 Preview Dev、更新 GitHub `staging` secrets 并异步触发 `refresh-preview-mirror.yml`。
   - 更新 Preview ref 时先全局 `grep` 旧 Dev ref；当前仓库**不存在** `.github/workflows/staging.yml`，实际相关文件为 `src/lib/runtime/official-deployment-profile.mjs`、`.github/workflows/refresh-preview-mirror.yml`、`scripts/standby/production.test.mjs`、`tests/unit/db/production-environment.test.ts` 与 `docs/operations/preview-mirror.md`。
   - Preview ref 的代码更新可单独提交或顺手合入，**不在主迁库会话里阻塞等待全量 `unit-all` CI**。
3. **清理临时文件**：删除本机 `/tmp` 下的明文 DB dump、解压的 Storage 目录及下载的 `.tar.gz.age` 备份包。

---

## 回退原则

- **新库尚未放开流量（未接收写入）**：保持维护页，还原生产机旧版软链与 `production.env`，重新启用旧库 `pg_cron` 并解除维护页即可。
- **新库已接收线上写入**：先挂维护页冻结写入，优先在新库向前修复；确需切回旧库时先导出新库增量再人工合并，不反向执行 schema migration。
