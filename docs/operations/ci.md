# CI

[`ci.yml`](../../.github/workflows/ci.yml) 在 main push、PR、merge queue 和手动运行时执行，OCI 发布复用同一工作流。

| 门禁              | 证据                                                                                               |
| ----------------- | -------------------------------------------------------------------------------------------------- |
| Static            | Prettier、TypeScript、ESLint、架构边界、迁移风险与 metadata、Knip、DAK schema、已发布规则与单测    |
| PostgreSQL 17     | 独立 PG 17 service。每个分片回放活动链、写测试 fixture、克隆 worker 数据库并运行真实数据库集成测试 |
| Mizar             | 使用固定的 Mizar 源码 ref 验证接口，真实 PG 集成覆盖接收端重放                                     |
| Dependency review | PR 检查依赖变更的漏洞级别                                                                          |
| `ci-gate`         | 静态与 PostgreSQL 作业均成功，PR 还需通过 dependency review                                        |

Static 作业执行 `pnpm format:check`；本地 `pnpm check` 复用同一门禁。

[`oci-release.yml`](../../.github/workflows/oci-release.yml) 在固定版本上复用门禁，再验证 Compose 新装、受限角色、Caddy 和备份恢复。PR 改动部署或迁移入口时，静态作业也运行同一套 Compose 冒烟。实际生产验收见 [发布](release.md)。
