# OCI 镜像发布与回退

## 1. 触发发版

通过 Changeset 合并版本 PR（更新 `package.json` 版本号与 `CHANGELOG.md`）到 `main` 后，为该 commit 打上语义化标签并推送：

```sh
release_tag=vX.Y.Z
release_sha=REPLACE_WITH_RELEASE_COMMIT_SHA
git fetch origin main --tags
git merge-base --is-ancestor "$release_sha" origin/main &&
  git tag -a "$release_tag" "$release_sha" -m "Release $release_tag" &&
  git push origin "refs/tags/$release_tag"
```

推送 `v*` 标签会自动触发 [`oci-release.yml`](../../.github/workflows/oci-release.yml)。如果需要针对已有标签补跑构建，可以手动触发工作流：

```sh
gh workflow run oci-release.yml --ref main -f tag="$release_tag"
```

> 手动 `workflow_dispatch` 会补发指定版本及其提交溯源标签。若正式标签推送触发的发布失败，需要更新 `latest` 时，在 GitHub Actions 重跑该标签原来的 `push` 工作流。

## 2. 自动门禁、镜像标签与 Release

工作流会按顺序通过以下检查后才正式发布：

1. **代码与 CI 门禁**：校验标签指向 `main` 历史中的提交，并跑完完整 [CI](ci.md)（类型检查、Lint、架构校验、单测及 PostgreSQL 17 集成测试）。
2. **容器冒烟验收**：构建自带 `/app/migrate.cjs` 的 standalone 镜像，拉起完整三容器 Compose，实跑空库迁移、Caddy HTTPS 探针、加密备份与空卷恢复。
3. **推送不可变镜像到 GHCR**：冒烟通过后推送同一份镜像并自动打上标准标签：
   - `ghcr.io/starfie1d1272/rivalhub:vX.Y.Z`（版本标签）
   - `ghcr.io/starfie1d1272/rivalhub:sha-<7位SHA>`（提交溯源标签）
   - `ghcr.io/starfie1d1272/rivalhub:latest`（仅正式版 tag `push` 时更新）
4. **自动生成 GitHub Release**：标题为 `RivalHub vX.Y.Z`，正文自动提取 `CHANGELOG.md` 中对应版本的更新说明，并附上不可变镜像 digest 与 `docker pull` 命令。正式版同时随 draft 一并上传三份锁定资产：
   - `release-manifest.json`（Manifest v2：包含 `tag`、`commit`、镜像 digest、部署包 URL 与 `sha256`，以及来自 `scripts/ops/release-compatibility.json` 的 `minAutoUpgradeFrom` / `backwardCompatibleSince` / `upgradeNotice`）
   - `rivalhub-deploy-vX.Y.Z.tar.gz`（精简部署包，供 `install.sh` 与 `update.sh` 校验后解压）
   - `install.sh`（独立的一键安装与接管脚本）

   仓库启用了 Immutable Releases，发布后资产即被锁定，因此上述资产必须在创建 Release 时随 draft 一并上传，不能对已发布版本补传。

## 3. 部署与回退

1. 从对应的 GitHub Release 复制不可变 `ghcr.io/...@sha256:...` digest，按 [升级步骤](../deployment.md#日常升级) 在维护窗口执行数据库迁移并重建应用容器。
2. 升级完成后核对线上版本与健康检查，再抽查登录、比赛页面、图片和后台定时任务：

   ```sh
   origin=https://match.example.org
   curl --fail --silent --show-error "$origin/api/system/release"
   curl --fail --silent --show-error "$origin/api/health"
   ```

3. 需要回退时，先判断本次升级的数据库迁移是否向前兼容上一版应用：
   - **兼容**：把 `.env` 中的 `RIVALHUB_IMAGE` 改回上一版本的 digest，拉取并重建应用容器即可；
   - **不兼容**：按 [空卷恢复手册](disaster-recovery.md#恢复) 用升级前的加密备份恢复到隔离空卷，验收后再切流。

> 旧版 Supabase / Vercel / Standby 发布体系的历史脚本与文档保存在 Git tag [`v2.27.3`](https://github.com/Starfie1d1272/RivalHub/tree/v2.27.3)。
