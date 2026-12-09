# RivalHub 文档

这里汇总 RivalHub 的自托管指南、运维手册以及核心架构文档。日常任务进度看 GitHub Issues / PRs，具体实现细节以代码、数据库 Schema 和测试为准。

## 办赛者指南（推荐）

面向高校电竞社负责人与赛事管理员，按真实任务拆分，与底层运维手册分离：

| 文档                                                                         | 内容                                                                                 |
| ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| [`guides/install.md`](./guides/install.md)                                   | 从零安装（选服务器、配域名、一条命令部署、`/setup` 首次初始化与已有 `v2.29.x` 接管） |
| [`guides/first-tournament.md`](./guides/first-tournament.md)                 | 创建第一届赛事（Rivals / Major 模板、5 项开赛筹备检查与协管邀请）                    |
| [`guides/external-services.md`](./guides/external-services.md)               | 外部服务配置（QQ/163/Resend SMTP、Turnstile、Steam、OCR、Mizar/DAK 生态集成）        |
| [`guides/maintenance-and-handover.md`](./guides/maintenance-and-handover.md) | 日常维护与换届交接（网页避赛更新、本地/R2 加密备份、跨服务器搬家与换届清单）         |

## 高级运维与部署手册

| 文档                                                                       | 适用场景                                                   |
| -------------------------------------------------------------------------- | ---------------------------------------------------------- |
| [`deployment.md`](./deployment.md)                                         | 高级运维：自定义反代、复用宿主机 Caddy、手工升级与源码构建 |
| [`operations/disaster-recovery.md`](./operations/disaster-recovery.md)     | CLI 加密备份（本地滚动 / R2）与空库应急恢复演练            |
| [`operations/release.md`](./operations/release.md)                         | 打 Tag 发版、OCI 镜像与 Manifest v2 自动构建、版本回退     |
| [`operations/local-development.md`](./operations/local-development.md)     | 本地开发环境初始化、PG 17 集成测试与 E2E 测试              |
| [`operations/database-migrations.md`](./operations/database-migrations.md) | Drizzle 迁移编写、风险检查与迁移世代说明                   |
| [`operations/major-referee-guide.md`](./operations/major-referee-guide.md) | 裁判与赛事管理员赛务操作手册                               |

## 产品与工程架构

| 文档                                                                    | 内容                                     |
| ----------------------------------------------------------------------- | ---------------------------------------- |
| [`../README.md`](../README.md)                                          | 项目简介与快速开始                       |
| [`architecture.md`](./architecture.md)                                  | 系统边界与代码分层                       |
| [`domain-model.md`](./domain-model.md)                                  | 核心领域实体与数据归属                   |
| [`domain-ownership.md`](./domain-ownership.md)                          | 按业务入口定位命令、读模型、数据表与测试 |
| [`workflows.md`](./workflows.md)                                        | 账号、报名、赛事与比赛全生命周期         |
| [`auth-and-permissions.md`](./auth-and-permissions.md)                  | 本地认证、会话与权限模型                 |
| [`ui-system.md`](./ui-system.md)                                        | UI 设计体系与交互约定                    |
| [`security/data-lifecycle.md`](./security/data-lifecycle.md)            | 数据分类、保留策略与删除语义             |
| [`testing.md`](./testing.md) · [`operations/ci.md`](./operations/ci.md) | 测试策略与 CI 门禁                       |
| [`rules/nju-major.md`](./rules/nju-major.md)                            | NJU Major 赛事规则                       |
| [`decisions/`](./decisions/)                                            | 重要架构与产品设计决策记录               |
| [`roadmap.md`](./roadmap.md)                                            | 后续演进方向                             |
| [`../CONTRIBUTING.md`](../CONTRIBUTING.md)                              | 开发规范与提交流程                       |

## 其余运维专项手册

位于 [`operations/`](./operations/)，按需查阅：

- [`observability.md`](./operations/observability.md) — 日志、健康检查与运行观测
- [`cache-invalidation.md`](./operations/cache-invalidation.md) — 缓存失效机制
- [`statistics-projections.md`](./operations/statistics-projections.md) — 统计投影与回填
- [`spectator-predictions.md`](./operations/spectator-predictions.md) — 观赛预测与积分竞猜运维
- [`steam-profile-migration.md`](./operations/steam-profile-migration.md) — Steam 资料迁移与回填

> 历史基线快照（[`product-baseline/`](./product-baseline/2026-10-17/README.md)、[`ui-audit/`](./ui-audit/2026-11-09-audit.md)）仅作归档参考；旧版 Supabase / Vercel 托管架构的脚本与文档保留在 Git tag [`v2.27.3`](https://github.com/Starfie1d1272/RivalHub/tree/v2.27.3)。

<a name="authority"></a>

## 文档维护约定

- **一份事实只在一处维护**：避免在多篇文档里重复抄写同一规则或数字，改用链接指向主文档。
- **只写当前状态**：架构或流程变更后直接重写对应段落，不在正文里叠补丁；历史过程留给 Git 与 Changelog。
- **代码与文档同步更新**：修改稳定边界、运维流程或权限模型时，在同一 PR 中同步更新对应文档。
- **生成的 Repo Wiki 独立管理**：[`.qoder/repowiki/`](../.qoder/repowiki/) 由 Qoder Repo Wiki 依据代码与提交历史生成，随 Git 提交共享，供智能体检索仓库实现。它是面向智能体的派生快照，不替代本目录的权威文档；两者冲突时以代码和 `docs/` 为准，修订通过 Qoder 的 `/knowledge` 进行并经工具标记保护，不在这里手工维护。
