# CI

[`ci.yml`](../../.github/workflows/ci.yml) 在 main push、PR、merge queue 和手动运行时执行，OCI 发布复用同一工作流。

作业从粗粒度的 `plan` 开始：非 PR 事件固定运行代码与数据库门禁；PR 按改动路径决定 `run_code`、`run_pg`、`run_oci`，diff 为空或无法读取时全部运行。

| 门禁              | 证据                                                                                               |
| ----------------- | -------------------------------------------------------------------------------------------------- |
| `plan`            | 粗粒度变更分类，输出 `run_code`、`run_pg`、`run_oci`                                               |
| `rules-check`     | `docs/rules/published/**` 只增不改                                                                 |
| `checks`          | TypeScript、架构边界、迁移风险与 metadata、Knip、DAK schema                                        |
| `lint`            | ESLint；PR 只对改动的 `src/` 文件运行 Prettier，其它事件运行全量 `pnpm format:check`               |
| `unit`            | Vitest 单元测试，两个分片并行                                                                      |
| `build`           | 无 OCI 影响时构建 standalone 产物                                                                  |
| `oci-smoke`       | PR 改动部署或迁移入口时构建候选镜像，运行 Compose 新装、备份与恢复冒烟                             |
| `postgres`        | 独立 PG 17 service。每个分片回放活动链、写测试 fixture、克隆 worker 数据库并运行真实数据库集成测试 |
| Mizar             | 使用固定的 Mizar 源码 ref 验证接口，真实 PG 集成覆盖接收端重放；契约校验只在 2/2 分片执行          |
| Dependency review | PR 检查依赖变更的漏洞级别                                                                          |
| `ci-gate`         | 按 `plan` 输出断言每个应执行作业成功，`skipped` 不能代替必需作业                                   |

`ci-gate` 要求 `plan` 与 `rules-check` 成功；`run_code` 时 `checks`、`lint`、`unit` 成功；`run_code` 且非 OCI 变更时 `build` 成功；PR 且 `run_oci` 时 `oci-smoke` 成功；`run_pg` 时 `postgres` 成功；PR 时 dependency review 成功。

本地 `pnpm check` 覆盖静态检查与单元测试；真实数据库与镜像证据由 CI 分层运行。

[`oci-release.yml`](../../.github/workflows/oci-release.yml) 在固定版本上复用门禁，再验证 Compose 新装、受限角色、Caddy 和备份恢复。PR 改动部署或迁移入口时，`oci-smoke` 作业运行同一套 Compose 冒烟。实际生产验收见 [发布](release.md)。
