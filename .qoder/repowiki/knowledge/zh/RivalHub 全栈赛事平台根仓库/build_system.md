## 1. 使用的工具链

- **包管理器**: `pnpm` (12.26.0, `packageManager` 字段强制), single-workspace(`pnpm-workspace.yaml`), `trustPolicy: no-downgrade`、`blockExoticSubdeps: true`、`verifyDepsBeforeRun: error`, 并通过 `overrides` 精确覆盖 `uuid@9.0.1`、`esbuild@0.18.20`、`i18next`、`miniflare > undici/sharp/ws`。
- **运行时 / Node 版本**: `.nvmrc` 与 `Dockerfile ARG NODE_VERSION=26.14.0`、`devEngines.runtime.version=26.14.0`、`engines.node=26.x` 四点统一锁定 `26.14.0`; CI 通过 `pnpm/setup@3` 的 `node-version-file: .nvmrc` 复用。
- **应用构建**: Next.js 16 (`next build`) + Standalone output (`NEXT_STANDALONE=1`, 见 `Dockerfile`); `postinstall` 执行 `scripts/prepare-radar-assets.mjs` / `scripts/prepare-brackets-assets.mjs`。
- **测试**: Vitest (`vitest.config.ts` + `vitest.integration.config.ts`), Playwright (`playwright.config.ts`), Drizzle Kit (`drizzle.config.ts` + `drizzle.local.config.ts`)。
- **类型检查**: 三套 `tsconfig` (`app`/`tests`/`scripts`), `type-check:app` 先跑 `next typegen`。
- **Lint / Format**: ESLint (`eslint.config.mjs`, `eslint-config-next`) + Prettier (`prettierrc.json`).
- **迁移**: Drizzle ORM → PostgreSQL 17 (`docker-compose.yaml` 中的 `postgres:17`), 两套目录: `drizzle/migrations`(当前) + `drizzle/legacy-migrations`(已归档)。
- **容器化**: Dockerfile 两阶段(build/runtime), `compose.yaml` 默认拉取 `ghcr.io/starfie1d1272/rivalhub:latest`, Caddy 2 反向代理, `networks.database: internal: true`。
- **CI/CD**: GitHub Actions(`ci.yml`/`oci-release.yml`/`pr-metadata.yml`); 无 Makefile, 全部命令经 `package.json` scripts 或 `scripts/db/*.ts`, 以 `tsx scripts/with-node-options.ts` 注入选项。

## 2. 关键文件

### 顶层构建清单
- `package.json` — 脚本、依赖与 `packageManager` 约束; `build:migrate`(esbuild 打包 `self-hosted-migrate.ts` 为 `.next/standalone/migrate.cjs`)。`postinstall` 生成雷达/花括号静态资源。
- `Dockerfile` — 两阶段镜像, 含 `RUN test "$(node --version) = v$(cat .nvmrc)"`。
- `compose.yaml` — 默认镜像 `${RIVALHUB_IMAGE:-ghcr.io/starfie1d1272/rivalhub:latest}`, `pull_policy` 可被 `RIVALHUB_PULL_POLICY` 覆盖, 暴露 `RIVALHUB_DOMAIN`、`POSTGRES_PASSWORD`、`ADMIN_SESSION_SECRET` 等必填提示。
- `compose.host-caddy.yaml` — host Caddy 反向代理变体(由 `install.sh` 通过 `COMPOSE_FILE=compose.yaml:compose.host-caddy.yaml` 引入)。
- `Caddyfile` — 站点入口, 被 `build-deploy-bundle.sh` 校验存在。
- `pnpm-workspace.yaml` — 依赖策略与安全 override 集中地。
- `.nvmrc` — Node 版本单点。

### 自托管安装/维护脚本集 (`scripts/ops/`)
- `install.sh` — Ubuntu 24.04 linux/amd64 一键安装&接管脚本: 检测/安装 Docker, 从 GitHub Release 下载 `release-manifest.json` + 部署包, 校验 `bundleSha256`, 初始化 3 目录维护协议布局(`/maintenance/public|state/downloads|requests/staging`), 生成随机 secret, 执行 DB 迁移并写入 setup token(24h 有效), 可选安装 systemd timer/service。
- `build-deploy-bundle.sh` — 构建 slim deploy bundle: 校验 `compose.yaml/compose.host-caddy.yaml/Caddyfile/.env.example/scripts/ops/update.sh/scripts/ops/backup.sh/scripts/ops/restore.sh/scripts/ops/maintenance.html` 全部存在后 tar.gz 输出, 并打印 sha256。输出前缀固定为 `rivalhub-deploy-<tag>/`。
- `update.sh` — 在线升级: 读 `.env` 中 `RIVALHUB_RELEASE_MANIFEST_URL`/`RIVALHUB_ARCHIVE_URL`, 校验 tag ∈ `stable='^v[0-9]+\.[0-9]+\.[0-9]+$'`, 通过 `flock` 串行化更新, 支持 `--check/--local-only/--ack-caddy-change/--force-during-match`, 自动触发加密快照 + 迁移。
- `maintenance-worker.sh` — systemd oneshot 维护工人: 读取 `$MAINT_ROOT/requests/req-*.json`, 消费白名单请求并产出 sanitized status 到 `$MAINT_ROOT/state/worker-status.json`, 使用 `flock` 单实例、`PrivateTmp=true`、`NoNewPrivileges=true` 运行, 禁止任意 image/command/path。
- `backup.sh` / `restore.sh` / `backup-common.sh` — 基于 `age` 的加密备份恢复套件; install.sh 在首次安装时自动生成 age 私钥对并把公钥写入 `RIVALHUB_BACKUP_RECIPIENT`。
- `init-postgres.sh` — 仅建库、不导入数据, 挂载为 `/docker-entrypoint-initdb.d/10-rivalhub.sh`。
- `maintenance.html` + `host-caddy-maintenance.snippet` — 维护页面与 host Caddy snippet, 随 bundle 分发。
- `release-compatibility.json` — `minAutoUpgradeFrom: v2.29.0`、`backwardCompatibleSince: v2.30.0` 声明兼容门槛, 供维护流程判断。
- `systemd/rivalhub-maintenance.service` — `Type=oneshot`, Nice=10, `Environment=RIVALHUB_ROOT_DIR=__RIVALHUB_ROOT_DIR__`, ExecStart 模板变量会被 `install.sh` 替换为真实路径。
- `systemd/rivalhub-maintenance.timer` — `OnBootSec=15s`、`OnUnitActiveSec=15s`、`AccuracySec=2s`, `Persistent=true` 周期拉起 oneshot 服务。

### CI 流水线
- `.github/workflows/ci.yml` — `plan` decision job(diff-driven), `checks`(type-check+architecture+db:check+knip+demo-evidence:schema:check), `lint`, `unit`, E2E/集成测试矩阵。
- `.github/workflows/oci-release.yml` — tag(`v*`)触发; `source` 用 `git show ${sha}:package.json | node -p ... version` 校验 tag==`package.json.version`; `publish` 推镜像 `:tag`/`:sha-<short>`(/非 prerelease 时 `:latest`)并生成 release。
- `.github/workflows/pr-title` 借助 `scripts/ci/validate-pr-title.mjs` 校验 PR 标题。

## 3. 架构与约定

### 3.1 产物模型
Next.js standalone 输出(.next/standalone + `.next/static` + `public/` + `drizzle/migrations/`); 生产容器 `CMD ["node", "server.js"]`, HEALTHCHECK 访问 `/api/health`; 开发走 `pnpm dev` → `tsx scripts/with-node-options.ts next dev`。

### 3.2 Slim Deploy Bundle 流程
`build-deploy-bundle.sh` 是发布产物契约: bundle 根名形如 `rivalhub-deploy-<tag>`; 必须包含 compose 双文件、Caddyfile、`.env.example` 以及 `scripts/ops/update.sh`、`backup.sh`、`restore.sh`、`maintenance.html`; 同时生成 `release-manifest.json`(含 `deployBundleUrl` + `deployBundleSha256`)供 `install.sh`/`update.sh` 校验下载完整性。

### 3.3 宿主机器件维护协议
维护流量通过 `$MAINTENANCE_HOST_DIR/{public,state,requests,staging}` 五件套解耦:
- `public/maintenance.json` — 对外可见的维护状态(JSON), 初始 `{"active":false,"action":null,"phase":null,"message":null,"startedAt":null}`。
- `requests/staging/req-*.json` — 待处理请求入队。
- `state/downloads/` — 下载物缓存(维护 Worker 消费)。
- `state/worker-status.json` — Worker 上一次的运行结果(JSON), 由 `maintenance-worker.sh` 写回。
- `policy-upgrade.json` / `last-backup.json` / `last-result.json` / `last-daily-backup.date` / `last-daily-backup-fail.epoch` / `last-auto-upgrade-check.epoch` — 策略与审计锚点。
Worker 通过 `exec 8>worker.lock` 和 `flock -n` 保证单实例, 并严格限制只接受白名单请求与 staging 路径内的文件。

### 3.4 版本号 & 发布规则
- `package.json.version` 唯一权威源; `oci-release.yml::source` 要求 git tag == `v<version>` 且 commit 必须在 `origin/main` 祖先上。
- Tag 正则 `^v[0-9]+\.[0-9]+\.[0-9]+(-[0-9A-Za-z.-]+)?$`; prerelease 不打 `:latest`, 标记 `--prerelease`。
- 镜像标签: `:tag`、`:sha-<短提交>`; 稳定版追加 `:latest`。
- 不可变发布: publish 时若 release `isImmutable` 则拒绝上传 `release-manifest.json` 并要求新补丁。
- 兼容门槛: `scripts/ops/release-compatibility.json` 声明 `minAutoUpgradeFrom`/`backwardCompatibleSince`, 供自管端决定是否允许直降。

### 3.5 CI 影响面判定
`plan::decide` 按 diff 决定运行子集:`run_code`、`run_pg`、`run_oci`(命中 `Dockerfile|compose*.yaml|Caddyfile|\.dockerignore|scripts/ci/oci-smoke.sh|...|pnpm-lock|pnpm-workspace|.nvmrc` 等)、`lint_full`(命中 `package.json|pnpm-lock|tsconfig|eslint.config|.*prettier` 才全量); 非 PR 事件(merge_group/push main/dispatch)总是 full gate。

### 3.6 迁移与自托管升级链
`pnpm db:check` 组合 `pnpm db:migration-risk` + `drizzle-kit check`; `pnpm build:migrate` 编译 `scripts/db/self-hosted-migrate.ts` 为 `.next/standalone/migrate.cjs`; 容器启动顺序依赖它, 而 `install.sh` 在执行数据库迁移前会先 `docker pull postgres` 并 `up -d --wait postgres`, 再 `run --rm --no-deps --pull never rivalhub node /app/migrate.cjs`。

## 4. 规则与约束

1. **Node 版本一致**: `.nvmrc`、`Dockerfile ARG NODE_VERSION`、`devEngines.runtime.version`、`engines.node`、CI `pnpm/setup node-version-file: .nvmrc`、`Dockerfile RUN test $(node --version)=v$(cat .nvmrc)` 六点统一 `26.14.0`。
2. **包管理器必须用 pnpm**: `Dockerfile` 安装 `packageManager` 声明的版本; CI `require-lockfile: true`。
3. **tag ↔ 版本号强绑定**: `oci-release.yml::source` 要求 tag == `v+package.json.version`, 目标必须在 `main` 祖先上。
4. **镜像命名约定**: 稳定版推送 `:tag`/`:sha-<short>`/`:latest`; prerelease 仅 `:tag`+`:sha-<short>` 且打 `--prerelease`。
5. **OCI 变更需重测**: `ci.yml::plan` 列出触发 `run_oci=true` 的文件集合, 不在其中者跳过 OCI smoke。
6. **ESLint/Prettier PR 优化**: 未命中 lint_exact/lint_prefix 的 PR 只做 changed-files 检查; 全量 `pnpm lint`。
7. **禁止原生 build**: `blockExoticSubdeps: true` + `allowBuilds: { esbuild: true, sharp: true, unrs-resolver: false, workerd: false }` 阻止未知 native addon 安装。
8. **Trusted releases 最小周期**: `minimumReleaseAge: 1440`(分钟), 排除 `@cs2-toolkit/*`; `trustPolicy: no-downgrade`。
9. **DRY DB 驱动**: 仅 `pg`; 连接池 TLS/大小/重试集中在 `src/db/pool.ts`。
10. **Stand-alone 生产模式**: `NEXT_TELEMETRY_DISABLED=1`、`RIVALHUB_STANDALONE=1`, `HOSTNAME=0.0.0.0 PORT=3000`。
11. **自托管迁移必须可用**: 镜像内置 `.next/standalone/migrate.cjs`, `install.sh` 在启动服务前先执行一次迁移。
12. **Compose 部署参数强制**: `RIVALHUB_DOMAIN`、`POSTGRES_PASSWORD`、`RIVALHUB_DB_PASSWORD`、`ADMIN_SESSION_SECRET` 带 `:?Set ... in .env` 必填提示; database network 为 `internal: true`。
13. **Install 脚本平台约束**: `install.sh` 要求 Linux(x86_64/amd64, Ubuntu 24.04), 且必须以 root 运行(`id -u == 0`)。
14. **Deploy bundle 内容契约**: `build-deploy-bundle.sh` 以 `[[ -f ]]` 显式校验 7 个必需文件的完整列表, 任一缺失即报错退出; bundle 前缀 `rivalhub-deploy-<tag>/` 由脚本强制。
15. **Bundle 完整性校验**: `install.sh` 下载 `deployBundleUrl` 后 `sha256sum` 与 manifest 中 `deployBundleSha256` 逐项比较, 不一致即失败。
16. **维护 Worker 最小权限**: systemd service 设置 `Type=oneshot`、`PrivateTmp=true`、`NoNewPrivileges=true`, nice 优先级 10; Worker 代码内以 `umask 077`、`flock` 加锁并拒绝任何非 staging/非白名单路径。
17. **Tag 格式强制**: 除 `install.sh`/`update.sh` 中 `stable='^v[0-9]+\.[0-9]+\.[0-9]+$'` 正则外, CI 也使用该正则校验 tag。
18. **PR 元数据校验**: 每条 PR 执行 `scripts/ci/validate-pr-title.mjs`, 失败阻断合并。
19. **架构契约**: `pnpm architecture:check` 调用 `scripts/architecture/check.ts`; `knip` 检测未引用代码; `demo-evidence:schema:check` 比对 JSON Schema 基线。
20. **Telemetry Worker 解耦**: `workers/telemetry/wrangler.example.jsonc` 表明其使用 Wrangler/Cloudflare D1, 与主站 Docker 镜像独立。

## 5. 总结

RivalHub 构建系统以 **pnpm workspace + Next.js Standalone** 为核心, 产出 `.next/standalone` 镜像; 同时提供 **`scripts/ops/` 宿主机运维脚本集合**: `install.sh`(安装/接管/初始化 setup token/systemd 定时任务)、`build-deploy-bundle.sh`(内容契约打包 + sha256)、`update.sh`(带 lock 的增量升级)、`maintenance-worker.sh`(systemd oneshot + 维护协议状态机)、`backup.sh`/`restore.sh`(age 加密)以及配套的 systemd unit、Caddy snippet 与维护 HTML。发布以 **tag == v+package.json.version** 不变量驱动 `oci-release.yml`, 产出带 SHA/digest 引用 + `release-manifest.json`(含 `deployBundleUrl`/`deployBundleSha256`)的 OCI 镜像, 并由 `release-compatibility.json` 约束最小升级起点。CI 基于 GitHub Actions, 以 `plan` job 做 diff-driven 门控, 按影响范围选择性执行 type-check、architecture、db check、knip、ESLint/Prettier、单元/集成/E2E 与 OCI smoke。