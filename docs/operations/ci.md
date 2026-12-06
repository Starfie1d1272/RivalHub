# CI

[`ci.yml`](../../.github/workflows/ci.yml) 在 main push、PR、merge queue 和手动运行时执行，OCI 发布复用同一工作流。

作业从粗粒度的 `plan` 开始：同一份完整检出里校验已发布规则，并输出 `run_code`、`run_pg`、`run_oci`、`lint_full` 四个布尔值。非 PR 事件固定运行代码、数据库与 telemetry 门禁并使用全量 lint；PR 按改动路径决定，diff 为空或无法读取时全部运行。纯文档判定只覆盖 `docs/`、`public/`、根目录 `README.md`/`CHANGELOG.md`/`LICENSE`/`.gitignore`/`.editorconfig`、`.changeset/` 与 `.github/` 下的 Markdown。

| 门禁              | 证据                                                                                                                                                                     |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `plan`            | 已发布规则只增不改；按改动路径决定 `run_code`、`run_pg`、`run_oci`、`lint_full`                                                                                          |
| `checks`          | TypeScript、架构边界、迁移风险与 metadata、Knip、DAK schema                                                                                                              |
| `lint`            | 始终执行：`lint_full` 或非 PR 时运行全量 `pnpm lint` + `pnpm format:check`；普通 PR 仅 `run_code` 时对改动的 lintable 文件运行 ESLint，并始终对全部改动文件运行 Prettier |
| `unit`            | Vitest 单元测试，排除 `tests/unit/telemetry/**`，两个分片并行                                                                                                            |
| `telemetry`       | `run_code` 时运行 `tests/unit/telemetry`                                                                                                                                 |
| `build`           | 无 OCI 影响时构建 standalone 产物                                                                                                                                        |
| `oci-smoke`       | PR 改动部署或迁移入口时构建候选镜像，运行 Compose 新装、备份与恢复冒烟                                                                                                   |
| `postgres`        | 独立 PG 17 service。每个分片回放活动链、写测试 fixture、克隆 worker 数据库并运行真实数据库集成测试                                                                       |
| Mizar             | 使用固定的 Mizar 源码 ref 验证接口；两个 PG 分片各自安装并构建该检出，真实 PG 集成覆盖接收端重放                                                                         |
| Dependency review | PR 检查依赖变更的漏洞级别                                                                                                                                                |
| `ci-gate`         | 校验 `plan` 四个输出严格为 `true`/`false`；`plan` 与 `lint` 必须成功，再按输出断言依赖作业                                                                               |

`ci-gate` 要求 `plan` 与 `lint` 成功；`run_code` 时 `checks`、`unit`、`telemetry` 成功；`run_code` 且非 OCI 变更时 `build` 成功；PR 且 `run_oci` 时 `oci-smoke` 成功；`run_pg` 时 `postgres` 成功；PR 时 dependency review 成功。

`vitest.config.ts` 用负向 include 表达分项目排除，使 `unit` 的 `--exclude` 在全部 project 上生效；本地 `pnpm check` 覆盖静态检查与单元测试。

[`oci-release.yml`](../../.github/workflows/oci-release.yml) 在固定版本上复用门禁，再验证 Compose 新装、受限角色、Caddy 和备份恢复。PR 改动部署或迁移入口时，`oci-smoke` 作业运行同一套 Compose 冒烟。实际生产验收见 [发布](release.md)。
