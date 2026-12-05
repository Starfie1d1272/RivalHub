# RivalHub 协作与交付

技术架构、测试与部署边界分别见 [`docs/architecture.md`](docs/architecture.md)、[`docs/testing.md`](docs/testing.md)、[`docs/deployment.md`](docs/deployment.md)。Issue/PR 不替代 code、tests、active migrations 或 GitHub ruleset 的实际证据。

按 [领域 Owner 导航](docs/domain-ownership.md) 定位改动与证据。触碰已有热点时遵循 [AGENTS.md 开发前核对](AGENTS.md#先定位-authority)，在关联 PR 记录本次实际收敛的责任、owner 和证据。

## 交付范围与完成条件

以用户请求及会话中仍有效的授权确定终点，不在每个阶段重复确认，也不自动扩大为发布：

| 请求范围                 | 完成条件                                                                              |
| ------------------------ | ------------------------------------------------------------------------------------- |
| 审阅、分析、方案         | 提供有位置与依据的发现或方案；仅请求审阅时不自动实施                                  |
| 修改、修复、优化         | 完成必要文件修改和相称验证，交付差异、结果与限制；未指定远端交付时本地完成即可        |
| 提交 PR / 按 PR 流程交付 | 完成提交、push 和 Ready PR，确认最新 required checks；用户明确要求 Draft 时保持 Draft |
| 合并                     | 在合并已授权且 CI、up-to-date、review 条件满足后执行，并读取实际合并结果              |
| 发布 / 部署              | 在目标环境已授权时依照 release runbook 执行，以其完成条件为准                         |

准备工作、成功构建和已发起远端操作都不能代替结果验证。必需证据或动作受阻时，完成不受影响的部分，明确已完成项、阻塞步骤、原因及最小恢复动作；不得声称整个任务完成。满足请求范围及必要证据后停止，不自动追加发布、重构或无关验证。

## Branch, Issue and PR

- `main` 是唯一长期 releasable trunk。常规工作从最新 `main` 创建 `feat/*`、`fix/*`、`docs/*` 等短期分支，PR base 为 `main`；只允许 squash merge，不直接 push/force-push `main`。
- `vX.Y.Z` tag 才是 shipped production identity；普通 `main` merge 不等于 production deploy。
- 2.x Issue 标题使用 `[2.x] <问题或目标>`；开放 Issue 必须且只能有一个 `priority:P0`–`priority:P3`。Issue 最小结构为背景 → 目标 → 验收，只有能限定实现时再增加范围/非目标。
- PR 标题使用 `type(scope): 摘要`，允许 `feat`、`fix`、`refactor`、`perf`、`docs`、`test`、`build`、`ci`、`chore`、`release`、`revert`；`scope` 可选。人工摘要默认中文，代码名/协议名保留英文。
- PR 关联 Issue 使用 `Refs #N`；是否关闭 Issue 由验收条件决定，不用 `Closes` 代替验收。
- `3.0` 是独立实例开发分支，使用 squash PR 和最新原生 Actions `ci-gate`。晋级条件见 [3.0 路线](docs/roadmap.md#30-独立实例)。
- `main` PR 必须满足 required `ci-gate`、strict up-to-date 和已解决 review thread；真实规则以 GitHub ruleset 为准。

## PR 交付与 CI

- 进入 PR 交付范围的新功能、修复和文档工作，在完成本地实现与必要检查后，默认直接创建 **Ready for review PR**；只有用户明确要求 Draft 时才保持 Draft。只要求本地修改时不以创建 PR 作为前置条件，用户当前明确要求优先于通用默认流程。
- 本地迭代只执行与当前改动匹配的 host-only 快速检查。不要为了每次修改重复启动 PostgreSQL 或 browser 重型环境；对应真实环境证据由 CI 按需运行，失败复现时再按 [`docs/operations/local-development.md`](docs/operations/local-development.md) 启动最小层级。
- PR 使用 [当前 CI](docs/operations/ci.md) 的静态与 PostgreSQL 检查，由 `ci-gate` 汇总。修改部署入口时运行候选镜像冒烟。
- Ready 仅表示可供审阅，不代表审阅通过或已获合并授权。合并仍须完成复审，并满足最新 required checks、strict up-to-date 和已解决 review thread；用户明确要求 Draft 的 PR 不自行转为 Ready。
- 权限、持久数据和发版 PR 在描述中注明业务 owner、可能失败的边界及实际验收证据。复审按最新 diff 核对这些边界及恢复路径。涉及多个 owner 时由合并者确认对应证据齐全。
- 只有最新 commit 的 required `ci-gate` / `pr-title` 及 ruleset 要求的其它 checks 全部成功，且 strict up-to-date 与 review thread 条件满足后，才可以 merge。新 push 会使旧 commit 的 evidence 失效，不能沿用旧结果。

## Changeset and release

影响 shipped 用户/管理员体验、production runtime/data contract 或版本发布的 feat/fix/refactor/migration/security 变更，在同一 feature PR 提交中文 Changeset。纯文档、纯测试、CI/开发工具和不改变 shipped behavior 的维护可不写，并在 PR 中说明原因。

Changeset/CHANGELOG 只描述 release-relevant 可观察影响，不复制 commit message 或内部实现清单；不要手改 `package.json` version。

版本 tag、OCI 构建、按 digest 部署、恢复和重试流程 只由 [`docs/operations/release.md`](docs/operations/release.md) 维护。已公开 stable tag 不移动、不删除。

## Runtime

Node/pnpm 兼容范围和包管理器版本由 `package.json` 的 `engines.node`、`devEngines.runtime` 与 `packageManager` 声明。CI 和本地 Node 版本管理器读取 `.nvmrc` 的精确版本，pnpm 使用 lockfile 记录的运行时。更新 Node 时同步检查两处并重新生成锁文件。

未声明为项目依赖的一次性 CLI 使用 `pnpm dlx <package>@<version>`；`pnpm exec` 只用于已安装的项目 dependency binary。检查/查询命令不得隐式安装依赖或改写 lockfile。

## Documentation

active docs 只保存当前稳定知识。改 architecture/domain/workflow/policy/shared UI contract 时同 PR 更新对应 canonical doc；优先**重写原段落为终态**，不要在旧说明后持续追加实施历史。实时工作状态留在 Issues/PRs，旧设计和已失效过程材料通过 Git 历史查阅。

纯文档重构不需要 Changeset，除非它本身改变了 shipped 用户行为或发布内容。

## Before merge

按 [`docs/testing.md`](docs/testing.md) 选择变更所需 evidence。至少检查完整 diff、未跟踪文件、敏感信息、临时产物和 active migration 归属；不要用 PR 文案、视觉 demo 或单一 CI 绿灯替代所需层级的真实验证。

涉及数据库读取、缓存或轮询的变更，review 同时核对代表性调用的查询次数、返回行数/字节量和触发频率；仅需计数的路径不应拉取完整资料。记录实测与估算的边界，缓存缺少命中证据不能视为已生效；影响生产用量的修复发布后复查真实调用增量，不以 CI 通过代替费用改善验收。
