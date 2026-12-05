# OCI 发布

## 发布版本

产品变更随 PR 提交 Changeset，发布 PR 更新版本与 CHANGELOG。发布负责人确认发布 commit 已进入 `main`，创建并推送相应的 `vX.Y.Z` tag。公开 tag 保留原指向。

[`oci-release.yml`](../../.github/workflows/oci-release.yml) 由版本 tag 或 `workflow_dispatch` 触发。手动执行输入已存在的 tag。工作流核对 tag 属于 `main`，固定其 commit，复用 [CI](ci.md)，再构建 Next.js standalone 镜像。发布重试始终读取原 tag，按运行和尝试编号产生独立的镜像标签。

## 构件验收

工作流使用候选镜像和对应迁移阶段启动干净的 Compose 项目，用受限角色回放迁移。它经 Caddy 核对 `/api/health` 和镜像内嵌的 release identity，再用同一套备份恢复脚本把 age 密文恢复到第二个全新卷，复查业务数据、迁移账本和 HTTP 响应。冒烟通过后才向 GHCR 推送镜像。

从 Actions Summary 复制 `ghcr.io/...@sha256:...`。部署固定 digest，并按 [部署步骤](../deployment.md) 使用相同 commit 的源码迁移。Compose 启停和生产数据库变更由实例运维负责人执行。

## 部署与回退

记录 tag、commit、镜像 digest 和备份对象。部署后经真实域名读取 `/api/system/release`，核对期望身份，并检查登录、赛事页面、资产和 scheduler。保留已验收镜像和对应源码。数据库兼容时可切回上一镜像。涉及不兼容迁移时按 [恢复手册](disaster-recovery.md) 恢复到隔离实例并验收后再切流。

上一套托管基础设施的脚本和 runbook 保存在 Git tag [`v2.27.3`](https://github.com/Starfie1d1272/RivalHub/tree/v2.27.3)。
