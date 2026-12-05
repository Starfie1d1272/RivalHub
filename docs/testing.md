# 测试与验证

按变更的真实风险选证据。源码检查和 mock 适合纯逻辑，真实约束、授权、事务、并发和故障恢复需要对应运行环境。

| 变更                                  | 验证                                                             |
| ------------------------------------- | ---------------------------------------------------------------- |
| 类型、规则和领域边界                  | 定向 `pnpm type-check:*`、`pnpm lint`、`pnpm architecture:check` |
| 纯业务规则、组件与 Server Action 边界 | `pnpm exec vitest run <path>`                                    |
| 数据完整性、权限、结算和竞态          | PG 17 集成 spec。使用真实约束、触发器、锁和数据回读              |
| Baseline 与后续迁移                   | `pnpm db:check`，从空 PG 17 重放并核对 schema 与账本             |
| 浏览器流程                            | 独立开发数据库和 `pnpm test:e2e -- <spec>`                       |
| OCI 安装和灾难恢复                    | 固定候选镜像，用 Compose 运行新装、健康检查、备份和空卷恢复      |

本地 PostgreSQL 命令见 [开发环境](operations/local-development.md)。`pnpm test` 执行单测，`pnpm test:integration:pg17` 执行真实数据库集成，`pnpm check` 聚合本地静态与单测。分片及 required check 见 [CI](operations/ci.md)。

保护可观察行为，优先复用既有 fixture。Mizar/DAK 行为以 [契约](contracts/) 为准。真实实例的 SMTP、域名、R2 与切流证据在 [部署](deployment.md) 和 [恢复手册](operations/disaster-recovery.md) 中验收。
