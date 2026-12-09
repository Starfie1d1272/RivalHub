## 使用的系统/工具

- **包管理器**：pnpm（`packageManager: "pnpm@12.26.0"`，根 `package.json`），配合 `pnpm-workspace.yaml` 管理单根 Monorepo；无 `packages/` 子工作区，仓库实际以单一 npm 包组织源码与 scripts。
- **锁文件**：根级 `pnpm-lock.yaml`，由 pnpm 12 生成并包含两个 YAML document（包管理器 bootstrap 段 + 项目依赖段）。禁止手工编辑。
- **版本约束**：生产依赖使用精确版本号（如 `next`: `16.5.0`、`react`: `19.3.1`、`three`: `0.187.0`）或较宽范围（`^`），全部集中声明于 `package.json` 的 `dependencies` / `devDependencies`。TypeScript 编译路径用 `typescript` alias（指向 `npm:@typescript/typescript6@6.0.2`），运行时代码不使用 TypeScript。
- **引擎校验**：`engines.node = 26.x` 与 `devEngines.runtime.name=node / version=26.14.0` 强制 Node 环境；CI 通过 pnpm/setup `require-lockfile: true` 实现冻结安装（`--frozen-lockfile`）。`postinstall` 自动生成雷达/对阵图预构建资源。
- **依赖解析策略**：`pnpm-workspace.yaml` 中定义了最小发布冷却期 `minimumReleaseAge: 1440`（分钟）、排除 `@cs2-toolkit/*`、`trustPolicy: no-downgrade`、`blockExoticSubdeps: true`、`verifyDepsBeforeRun: error`（未同步依赖时直接报错，阻止 `pnpm exec` / `pnpm run` 静默重装）。
- **安全补丁 override**：`pnpm-workspace.yaml` 的 `overrides` 将 `uuid@9.0.1`→`11.1.1`（GHSA-w5hq-g745-h8pq）、`esbuild@0.18.20`→`0.28.2`（drizzle-kit 经 `@esbuild-kit/core-utils` 锁定）、`brackets-viewer@1.9.1>i18next`→`26.3.4`（GHSA-6jcc-5g8w-32mx），以及 miniflare 4.20260730.0 下的 `undici`→`7.30.3`、`sharp`→`0.35.5`、`ws`→`8.23.1`，每个 override 都标注了退出条件（上游升级后即移除）。
- **自动更新通道**：
  - **Renovate**：`renovate.json` 继承 `github>Starfie1d1272/.github` 共享配置（含 patches 契约说明），负责常规版本 bump PR。
  - **Dependabot**：`.github/dependabot.yml` 仅扫描 `github-actions` SHA 与根目录 `npm`，按 `production-minor-patch` / `development-minor-patch` 分组创建 PR，限制并发 5；同时维护 GitHub Supply Chain Graph。
- **文档化规范**：`docs/dependency-maintenance.md` 规定安装入口必须冻结锁文件、升级需显式 `--no-frozen-lockfile` 重先生成并提交完整锁、禁止在 workspace 级别设置 `frozenLockfile: true`（会阻塞 Dependabot 的 lockfile-only 命令）、TypeScript 7 与 TypeScript 6 alias 的职责边界、Playwright Chromium 安装要求，以及对发布素材许可的同步义务。

## 关键文件

- `package.json` — 单一包的依赖声明、`scripts`、`engines`、`packageManager`、`devEngines`、`postinstall`。
- `pnpm-workspace.yaml` — `minimumReleaseAge`、`trustPolicy`、`blockExoticSubdeps`、`verifyDepsBeforeRun`、`allowBuilds`、`overrides`。
- `pnpm-lock.yaml` — 生成式锁文件（不可手工改动）。
- `renovate.json` — Renovate 配置，指向共享扩展。
- `.github/dependabot.yml` — Dependabot 的 GitHub Actions / npm 规则与 PR group。
- `docs/dependency-maintenance.md` — 依赖维护的显式约定与安全升级策略。

## 架构与约定

- 所有第三方依赖统一集中在仓库根的 `package.json`，不分散到子模块（不存在独立的 `package.json` 子工作区）。
- 版本锁定策略分三层：`package.json` 顶层范围 → pnpm 解析结果 → `pnpm-lock.yaml` 精确产物；`pnpm install --frozen-lockfile` 是 CI 与默认安装的强制契约。
- 通过 `overrides` 做安全回退，覆盖的是下游生态尚未修复的传递依赖，且每个条目带可撤销的注释。
- 双通道升级：日常小版本由 Renovate 推进，Supply Chain / Action SHA 由 Dependabot 维护。
- `verifyDepsBeforeRun: error` 把“依赖不一致”从风险降级为启动失败，确保检查脚本只读取锁文件定义的真实依赖树。

## 明确约定的规则

1. 包管理器版本以根 `package.json` 的 `packageManager` 为准，CI setup action 从 manifest 读取，不得另填 pnpm 版本。（来源：`docs/dependency-maintenance.md`）
2. 日常安装使用 `pnpm install --frozen-lockfile`；CI 通过 `pnpm/setup` `require-lockfile: true` 执行冻结安装。（来源：`docs/dependency-maintenance.md`）
3. 不要手工修改 `pnpm-lock.yaml`；pnpm 12 锁文件含两个 YAML document，禁止删段/排序/恢复旧文件；升级包管理器时的格式转换应与代码提交合并。（来源：`docs/dependency-maintenance.md`）
4. 不要在 workspace 全局设置 `frozenLockfile: true`，因为它会阻塞 Dependabot 的 `pnpm update --lockfile-only` / `pnpm install --lockfile-only`；冻结约束只能放在安装入口。（来源：`docs/dependency-maintenance.md`）
5. 升级依赖时需执行 `pnpm install --no-frozen-lockfile` 生成并提交完整锁文件，再运行类型检查、测试与构建；`verifyDepsBeforeRun: error` 在依赖未同步时直接报错。（来源：`pnpm-workspace.yaml` + `docs/dependency-maintenance.md`）
6. `trustPolicy: no-downgrade` 防止依赖树中出现向下降级的版本。（来源：`pnpm-workspace.yaml`）
7. `overrides` 中的每个条目需保留上游退出条件注释，上游满足后应移除对应重写。（来源：`pnpm-workspace.yaml`）
8. Playwright 浏览器需显式 `pnpm exec playwright install chromium`，不能依赖系统 Chromium。（来源：`docs/dependency-maintenance.md`）
9. `pnpm-workspace.yaml` 允许构建的二进制仅限 `esbuild`、`sharp`，`unrs-resolver` 与 `workerd` 被禁止（后者由 lockfile 提供平台二进制）。（来源：`pnpm-workspace.yaml`）