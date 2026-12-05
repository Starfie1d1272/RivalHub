# OCI 发布

## 1. 确认版本并触发构建

发布 PR 用 Changeset 更新版本和 CHANGELOG。发布负责人确认版本提交已合入 `main`，然后把示例里的版本和 SHA 换成本次已批准的版本与完整 commit。公开 tag 保留原指向。

```sh
release_tag=vX.Y.Z
release_sha=REPLACE_WITH_RELEASE_COMMIT_SHA
git fetch origin main --tags
git merge-base --is-ancestor "$release_sha" origin/main &&
  git tag -a "$release_tag" "$release_sha" -m "Release $release_tag" &&
  git push origin "refs/tags/$release_tag"
```

[`oci-release.yml`](../../.github/workflows/oci-release.yml) 在推送版本 tag 时运行。重试使用同一个已存在的 tag，支持从 GitHub Actions 界面手动触发，也可运行：

```sh
gh workflow run oci-release.yml --ref main -f tag="$release_tag"
```

## 2. 核对构件证据

1. 工作流确认 tag 对应的 commit 在 `main` 上，并复用 [CI](ci.md) 验证该源码。
2. 构建包含迁移入口和 SQL 的 standalone 镜像。用候选镜像从空卷迁移、经 Caddy 检查健康与发布身份，再用加密备份恢复到第二个空卷，核对数据、账本和 HTTP 响应。
3. 冒烟通过后，工作流才向 GHCR 推送构件。每次尝试使用独立镜像标签。部署负责人从 Actions Summary 记录 tag、commit 和 `ghcr.io/...@sha256:...`，并选择近期可恢复的备份对象。

## 3. 部署与回退

1. 按 [部署手册](../deployment.md#升级) 更新实例的镜像 digest。由运维负责人在获批的维护窗口执行迁移与启停，主机使用发布镜像内的迁移链。
2. 将示例域名换为实际域名，检查版本回读与发布记录一致，然后验收登录、赛事页面、图片和调度。

   ```sh
   origin=https://match.example.org
   curl --fail --silent --show-error "$origin/api/system/release"
   curl --fail --silent --show-error "$origin/api/health"
   ```

3. 需要回退时，先按迁移记录确认数据库兼容性。兼容时将 `.env` 改回上一已验收的 digest，再拉取并重建应用。迁移不兼容时，按 [恢复手册](disaster-recovery.md#恢复) 回到备份对应的隔离实例，验收后再切流。

   ```sh
   docker compose pull rivalhub
   docker compose up -d --no-build --wait rivalhub
   ```

上一套托管基础设施的工具和手册保存在 Git tag [`v2.27.3`](https://github.com/Starfie1d1272/RivalHub/tree/v2.27.3)。
