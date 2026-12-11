# 依赖维护

包管理器版本以根 `package.json` 的 `packageManager` 为准。云端、本地和 CI 使用同一个精确版本；CI setup action 从 manifest 读取，不另外填写 pnpm 版本。子包命令使用所属 workspace 的包管理器。

日常安装使用 `pnpm install --frozen-lockfile`；CI 的 `pnpm/setup` 通过 `require-lockfile: true` 显式执行冻结安装。安装应用 workspace 的发布冷却时间、信任降级和传递依赖来源策略。包发布满一天后可解析，pnpm 会清理过期的排除项。拉取代码后先安装，再运行检查。依赖声明或配置与锁文件不一致时安装应失败，`verifyDepsBeforeRun: error` 继续阻止在未同步依赖时执行脚本，不能在运行脚本时静默重装。

有意升级时修改依赖声明，运行 `pnpm install --no-frozen-lockfile`，由 pnpm 生成并提交完整锁文件，再执行相关类型检查、测试和构建。pnpm 12 的锁文件包含包管理器 bootstrap 和项目依赖两个 YAML document；不要手工删段、排序或在命令退出时恢复旧锁文件。升级包管理器引起的一次格式转换应与升级一起提交。

不要在 workspace 全局配置 `frozenLockfile: true`：该设置同样约束更新机器人的 `pnpm update --lockfile-only` / `pnpm install --lockfile-only`，使有意更新依赖时无法同步新锁文件。冻结约束属于安装入口；人工或 updater 的更新命令允许生成新锁文件，生成结果仍须经过冻结安装和正常 PR evidence 验证。

验证安装稳定性：保存锁文件 SHA-256，连续执行冻结安装与日常 `pnpm exec` / `pnpm run`，确认哈希不变。需要新增、移除或升级依赖时重新生成锁文件；冻结安装不承担版本更新。

TypeScript 7 用于原生编译/类型检查。TypeScript 6 的最新稳定 API 包通过 `typescript` alias 供旧编译器 API 消费方使用（架构检查、ESLint，RivalHub 还包括 Next.js 配置/构建检查）；这不是应用运行时依赖。迁移这些工具需要明确验证新的 API 和检查覆盖，不能直接替换导致检查失效。

浏览器验证需要当前 Playwright 版本配套的 Chromium：`pnpm exec playwright install chromium`。系统 Chromium 的存在不能证明 Playwright 默认配置可启动。云环境将 `PLAYWRIGHT_BROWSERS_PATH` 指向可写且可持久保存的目录。

## GitHub graph 与 updater

常规版本更新（npm 与 GitHub Actions SHA）统一由 Renovate 负责，不配置 `dependabot.yml`；Dependabot 仅保留 GitHub dependency graph、告警与安全更新。GitHub 原生解析 pnpm 12 的项目依赖。分支 CI 在每个指向 main 的 PR（含更新机器人）运行只读 dependency review，并由 `ci-gate` 汇总结果。`pr-title` 同样校验更新机器人的标题。工具链与 scope 的原生覆盖记录见 [#493](https://github.com/Starfie1d1272/RivalHub/issues/493)。

Renovate 从 `renovate.json` 继承 [账号共享配置](https://github.com/Starfie1d1272/.github/blob/main/default.json)。升级带补丁的依赖时，按 [补丁说明](../patches/README.md) 验证上游契约。

## 开发依赖的安全升级

Miniflare 的 `undici` 与 `sharp` 使用限定到该父包版本的安全升级 override；父包采用修复版本后移除对应 override。ESLint、config-array 和 typescript-estree 的 minimatch 使用新版命名导出及 `Minimatch.match` API，通过定向版本选择使用 11.x，父包版本范围支持后移除该选择。

Next.js 官方 lint preset 的 React/import/a11y 插件当前仍使用 minimatch 3.x 的 callable CommonJS API；3.x 不包含 GHSA-g3hv-75wg-m249 所述的高阶预处理路径。该公告按版本范围生成的告警需按实际锁定版本和消费路径核对。保留安全扫描，不设置全局 audit 忽略；父包升级或依赖路径改变时重新核对。

## 发布素材许可

Geist 和 JetBrains Mono 从已提交的 WOFF2 字库构建。升级字库时同步更新 [随包许可](../public/notices/index.md) 与各子集。升级 Noto Sans SC 或 CS2 Radar (`@cs2-toolkit/radar` / `@cs2-toolkit/assets`) 时核对包内许可，更新随包文件。Radar 的许可、素材来源和第三方声明由 `scripts/prepare-radar-assets.mjs` 通过 `cs2-assets sync` 同步到 `public/vendor/cs2-assets/`。安装后确认 `public/notices/` 和 `public/vendor/cs2-assets/` 都进入部署包。
