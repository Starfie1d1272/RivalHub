# OCI 发布流程

## 1. 触发版本发布

发布 PR 通过 Changeset 更新 `package.json` 版本号与 `CHANGELOG.md`。版本 PR 合并进 `main` 后，为该 commit 打上对应的语义化标签并推送：

```sh
release_tag=vX.Y.Z
release_sha=REPLACE_WITH_RELEASE_COMMIT_SHA
git fetch origin main --tags
git merge-base --is-ancestor "$release_sha" origin/main &&
  git tag -a "$release_tag" "$release_sha" -m "Release $release_tag" &&
  git push origin "refs/tags/$release_tag"
```

推送 `v*` 标签会自动触发 [`oci-release.yml`](../../.github/workflows/oci-release.yml)。如需对已存在的标签重试发布，可在 GitHub Actions 界面手动触发，或运行：

```sh
gh workflow run oci-release.yml --ref main -f tag="$release_tag"
```

如需重试正式标签推送后的发布并更新 `latest`，在 GitHub Actions 重跑该标签的原始推送工作流。

## 2. 自动化验证、镜像标签与 GitHub Release

工作流按顺序完成以下门禁后才会发布：

1. 校验标签对应的 commit 位于 `main` 分支上，并完整执行 [CI](ci.md)（类型检查、Lint、架构检查、单测与 PostgreSQL 17 集成测试）。
2. 构建包含应用和迁移入口（`/app/migrate.cjs`）的 standalone 镜像，并拉起真实三容器 Compose 跑完空库迁移、Caddy HTTPS 探针、加密备份与空卷恢复冒烟。
3. 冒烟通过后，向 GHCR 推送同一份不可变镜像并自动挂上标准标签：
   - `ghcr.io/starfie1d1272/rivalhub:vX.Y.Z`（版本标签，方便日常拉取与辨识）
   - `ghcr.io/starfie1d1272/rivalhub:sha-<7位SHA>`（源码 commit 溯源）
   - `ghcr.io/starfie1d1272/rivalhub:latest`（推送正式版 Git 标签时更新。手动触发用于补跑指定版本。）
4. 自动创建（或更新）对应的 **GitHub Release**：标题为 `RivalHub vX.Y.Z`，正文提取 `CHANGELOG.md` 对应章节的更新说明，并固定附上不可变镜像地址 `ghcr.io/...@sha256:...` 与拉取命令。

## 3. 部署与回退

1. 从对应版本的 GitHub Release 复制不可变 `ghcr.io/...@sha256:...` digest，按 [部署指南](../deployment.md#升级) 在维护窗口执行数据库迁移并重建应用容器。
2. 升级完成后核对线上版本与健康状态，再验收登录、赛事页面、图片和定时任务：

   ```sh
   origin=https://match.example.org
   curl --fail --silent --show-error "$origin/api/system/release"
   curl --fail --silent --show-error "$origin/api/health"
   ```

3. 需要回退时，先确认数据库迁移是否兼容上一版本：
   - **兼容**：将 `.env` 中的 `RIVALHUB_IMAGE` 改回上一版本的 digest，拉取并重建应用容器；
   - **不兼容**：按 [备份与恢复手册](disaster-recovery.md#恢复) 使用升级前的加密备份恢复到隔离空卷，验收无误后再切流。

旧版托管基础设施（Supabase / Vercel / Standby 发布器）的历史脚本与手册保存在 Git tag [`v2.27.3`](https://github.com/Starfie1d1272/RivalHub/tree/v2.27.3)。
