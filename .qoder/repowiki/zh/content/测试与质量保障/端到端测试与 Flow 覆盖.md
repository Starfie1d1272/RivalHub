# 端到端测试与 Flow 覆盖

<cite>
**本文引用的文件**   
- [playwright.config.ts](file://playwright.config.ts)
- [fixtures.ts](file://tests/e2e/fixtures.ts)
- [page-health.ts](file://tests/e2e/helpers/page-health.ts)
- [mizar-producer.ts](file://tests/e2e/helpers/mizar-producer.ts)
- [elimination-bracket-fixture.ts](file://tests/e2e/helpers/elimination-bracket-fixture.ts)
- [prediction-fixture.ts](file://tests/e2e/helpers/prediction-fixture.ts)
- [major-browser-fixture.ts](file://scripts/db/major-browser-fixture.ts)
- [team-invitations.spec.ts](file://tests/e2e/flows/team-invitations.spec.ts)
- [session-revocation.spec.ts](file://tests/e2e/flows/session-revocation.spec.ts)
- [major-entry.spec.ts](file://tests/e2e/flows/major-entry.spec.ts)
- [major-qualification.spec.ts](file://tests/e2e/flows/major-qualification.spec.ts)
- [bet.spec.ts](file://tests/e2e/flows/bet.spec.ts)
- [predictions.spec.ts](file://tests/e2e/flows/predictions.spec.ts)
</cite>

## 目录

1. [引言](#引言)
2. [项目结构](#项目结构)
3. [核心组件](#核心组件)
4. [架构总览](#架构总览)
5. [详细组件分析](#详细组件分析)
6. [依赖分析](#依赖分析)
7. [性能考虑](#性能考虑)
8. [故障排查指南](#故障排查指南)
9. [结论](#结论)
10. [附录：新增一个完整 E2E Flow 的步骤清单](#附录新增一个完整-e2e-flow-的步骤清单)

## 引言

RivalHub 的端到端测试围绕 Playwright 执行，通过本地真实数据库、本地身份认证流程和浏览器自动化完成跨页面业务场景验证。文档重点覆盖以下能力：

- Playwright 配置要点，包括测试目录、忽略策略、并行重试、断言超时、快照模板和多浏览器项目。
- `tests/e2e/fixtures.ts` 中场景夹具的生命周期、隔离数据结构与失败重放键。
- `scenarios/profiles` 中七个配置文件所对应的账号集合与预期用途。
- `tests/e2e/helpers` 中健康检查、Mizar 数据源以及业务 fixture 工厂的职责。
- `scripts/db/major-browser-fixture.ts` 如何创建并清理真实用户、战队、报名和比赛数据。
- `tests/e2e/flows/*.spec.ts` 的组织约定以及如何新增流程；同时说明 snapshot 回归配合方式。

## 项目结构

E2E 相关代码按“用例 → helper → 真实环境脚本”分层组织：

- `playwright.config.ts`：Playwright 根配置。
- `tests/e2e/fixtures.ts`：场景夹具扩展、登录辅助、尝试记录写入。
- `tests/e2e/flows/*.spec.ts`：每个功能域一个 spec 文件。
- `tests/e2e/helpers/*`：页面健康检查、Mizar 生产者、淘汰赛 bracket fixture、预测 fixture。
- `scripts/db/major-browser-fixture.ts`：面向浏览器 E2E 的真实数据准备脚本，由 Playwright worker 作为外部子进程调用。

```mermaid
graph TB
    PW["Playwright 配置<br/>playwright.config.ts"] --> F["场景夹具<br/>tests/e2e/fixtures.ts"]
    F --> MF["真实数据脚本<br/>scripts/db/major-browser-fixture.ts"]
    F --> PH["页面健康检查<br/>tests/e2e/helpers/page-health.ts"]
    F --> Spec["Flow 用例<br/>tests/e2e/flows/*.spec.ts"]
    Spec --> EB["淘汰赛 fixture<br/>elimination-bracket-fixture.ts"]
    Spec --> PF["预测 fixture<br/>prediction-fixture.ts"]
    Spec --> MP["Mizar 生产者<br/>mizar-producer.ts"]
    MF --> DB[("本地 Postgres")]
    MF --> Auth[("本地 Auth / Next.js API")]
```

**图示来源** 
- [playwright.config.ts:1-51](file://playwright.config.ts#L1-L51)
- [fixtures.ts:1-248](file://tests/e2e/fixtures.ts#L1-L248)
- [major-browser-fixture.ts:1-1014](file://scripts/db/major-browser-fixture.ts#L1-L1014)

**本节来源**
- [playwright.config.ts:1-51](file://playwright.config.ts#L1-L51)
- [fixtures.ts:1-248](file://tests/e2e/fixtures.ts#L1-L248)
- [scripts/db/major-browser-fixture.ts:1-1014](file://scripts/db/major-browser-fixture.ts#L1-L1014)

## 核心组件

### Playwright 配置要点

配置使用绝对路径 `./tests/e2e` 作为测试入口目录。视觉类、验收类和生产环境类测试被统一排除：

| 配置项 | 行为 |
|---|---|
| `testDir` | 固定为 `./tests/e2e` |
| `testIgnore` | 排除 `**/visual/**`、`**/acceptance/**`、`**/production/**` |
| `fullyParallel` | 开启真正并行 |
| `retries` | 从 `PLAYWRIGHT_RETRIES` 读取整数；未设置时退化为 0 |
| `failOnFlakyTests` | 仅当 `CI` 环境变量存在时启用 |
| `expect.timeout` | 断言默认 10000 毫秒 |
| `snapshotPathTemplate` | 在每个项目名下保留独立快照目录，使 macOS 本地可验证 Linux CI 使用的同一确定性基准 |
| `webServer.reuseExistingServer` | CI 下必须启动新服务；本地复用已有 `pnpm dev:local` 进程 |
| `webServer.url` | 以 `/favicon.ico` 作为就绪探针 |
| `webServer.command` | CI 输出到日志文件，本地直接连接到终端 |
| `projects.chromium` | 使用桌面 Chrome；额外排除触屏 flow |
| `projects.mobile-chrome` | 仅匹配 `touchFlows`，设备模型为 Pixel 5 |
| `touchFlows` | `bet.spec.ts`、`free-predictions.spec.ts`、`predictions.spec.ts` |

本地开发与 CI 的关键差异如下：

- 本地默认复用已存在的开发服务器；CI 重新起进程。
- 本地 reporter 是交互 HTML；CI 使用 list + html reporter。
- CI 默认只分配 1 个 worker，可通过 `PLAYWRIGHT_WORKERS` 覆盖。
- 本地允许失败不阻断；CI 在 flaky 失败时阻断。
- Chromium 项目对触屏 flow 使用 `testIgnore` 排除；mobile-chrome 项目用 `testMatch` 精确挑选。
- `PLAYWRIGHT_BASE_URL` 未设置时回退到 `http://localhost:3000`。

**本节来源**
- [playwright.config.ts:1-51](file://playwright.config.ts#L1-L51)

### fixtures.ts 的场景夹具设计

`fixtures.ts` 导出自定义 `test` 对象，并对原生 `base` 做两步扩展：

- `scenarioProfile` 是一个可选选项，默认值为 `"major-entry"`。
- `scenario` 是一个异步 fixture，封装整个场景生命周期。

场景 ID 由测试 id、worker、重试次数、repeat index 和进程 pid 共同组成，以保证并行任务中的隔离。每次运行都会写入 `attempt.json`，包含测试状态、项目名、重试编号、profile、输出目录和耗时；失败信息则经文本脱敏后再抛出。

```mermaid
flowchart TD
    Start(["Test 开始"]) --> BuildId["构造 scenarioId"]
    BuildId --> CreateAttemptDir["解析 attemptDir 并确保目录存在"]
    CreateAttemptDir --> RunCreate["调用 create 模式构建数据"]
    RunCreate --> WriteCredentials["写入 credentials.json"]
    WriteCredentials --> ApplyFixture["把 scenario 交给 test 函数"]
    ApplyFixture --> RunTest["执行用户用例"]
    RunTest --> AlwaysCleanup["always 阶段调用 cleanup"]
    AlwaysCleanup --> CleanCreds{"是否发生清理错误"}
    CleanCreds -->|"否"| RemoveCreds["删除 credentials.json"]
    CleanCreds -->|"是"| KeepCreds["保留 credentials.json 便于排查"]
    RemoveCreds --> WriteAttempt["写入 attempt.json"]
    KeepCreds --> WriteAttempt
    WriteAttempt --> End(["用例结束"])
```

**图示来源**
- [fixtures.ts:85-145](file://tests/e2e/fixtures.ts#L85-L145)
- [fixtures.ts:225-248](file://tests/e2e/fixtures.ts#L225-L248)

`E2EFixtureCredentials` 提供用例可直接消费的数据契约：

| 字段 | 含义 |
|---|---|
| `scenarioId` | 唯一场景标识 |
| `profile` | 所属配置文件 |
| `shortKey` | 12 位十六进制短键，可用于人工重放或定位产物 |
| `seasonId` | 场景专属赛季 Id |
| `slug` | 赛季 slug |
| `seasonName` | 人类可读赛季名 |
| `password` | 所有场景账号共享的固定密码 |
| `invitationTeam` | 邀请团队标识及队长 userId |
| `accounts` | 账号集合，包含 `key`、`email`、`userId` |

`readCredentials` 会校验 `scenarioId`、`profile`、`shortKey`、`authUserIds`、`invitationTeam`、`account.userId`、邮箱格式以及期望账号集合完整性。若 Manifest 与预期不一致，夹具会抛出明确错误而不是静默降级。

`signInProgrammatically` 通过 `/api/test/e2e/auth` 发起程序化登录，再导航到目标 URL 并使用 `assertPageResponse` 确保文档响应正常。该函数只证明 HTTP 与路由，真正的产品 UI 断言仍应由用例编写。

`shortKey` 的主要用途是与 fixture 输出的 `credentials.json`、`attempt.json`、`.agent-tmp` 产物路径联动，人工复现某个失败用例时无需重新构造完整场景 id。

**本节来源**
- [fixtures.ts:1-248](file://tests/e2e/fixtures.ts#L1-L248)

### profiles 的含义与 ACCOUNTS 映射

每个 profile 决定 `MAJOR_BROWSER_PROFILE_ACCOUNT_KEYS` 与 `PROFILE_ACCOUNT_KEYS` 中启用的账号集合。这两个集合必须保持语义一致，夹具也依赖它们校验 Manifest。

| Profile | 启用的账号 key | 典型职责 |
|---|---|---|
| `auth` | `player3` | 最小用户会话、登录态、登出、会话撤销等基础权限流程 |
| `team-invite` | `player1`、`player2` | 队长创建队伍并发出邀请；非成员接收并接受邀请 |
| `major-entry` | `captain` | 战队报名、队长投票、阵容提交 |
| `layout` | `player2`、`admin` | 布局渲染、管理员界面读边界 |
| `stats` | `player2`、`admin` | 统计页、赛事统计导航与历史比赛展示 |
| `major-prestart` | `admin` | 大比分季赛前预置状态 |
| `major-qualification` | `admin` | 资格赛候选队伍、候选人事实与报名链 |

`team-invite` 还有一个显式约束：`invitationTeam.captainUserId` 必须等于当前 Manifest 中的 `player2.userId`。这是防止账号角色错配的重要守卫。

**本节来源**
- [fixtures.ts:31-48](file://tests/e2e/fixtures.ts#L31-L48)
- [scripts/db/major-browser-fixture.ts:22-35](file://scripts/db/major-browser-fixture.ts#L22-L35)

### helpers 的职责划分

`helpers` 不是普通页面工具，而是 E2E 场景的数据与基础设施边界：

| 文件 | 职责 |
|---|---|
| `page-health.ts` | 断言导航响应成功，并在缺失响应或编译/运行时错误时给出可诊断消息 |
| `mizar-producer.ts` | 作为真实 Mizar 数据源，向被测应用注入 live 帧并维持可靠输出 |
| `elimination-bracket-fixture.ts` | 创建淘汰赛 bracket 所需的赛程、参赛者、种子、已完成四分赛与半决赛 |
| `prediction-fixture.ts` | 创建观赛预测所需赛季、队伍、入围队伍、预测市场、裁判与截止时间 |

`page-health.ts` 暴露两个关键函数：

- `assertPageResponse`：无响应或 HTTP 失败时立即抛出错误，避免后续 UI 查找产生噪音。
- `navigateAndWaitForResponse`：监听响应事件、等待满足谓词的响应、捕获 `pageerror`、带超时释放，最后关闭事件监听器。

它的设计目标是尽快区分“网络/编译失败”和“UI 状态失败”，而不是让 Page Object 自行猜测导航结果。

**本节来源**
- [page-health.ts:1-46](file://tests/e2e/helpers/page-health.ts#L1-L46)
- [mizar-producer.ts:1-341](file://tests/e2e/helpers/mizar-producer.ts#L1-L341)
- [elimination-bracket-fixture.ts:1-367](file://tests/e2e/helpers/elimination-bracket-fixture.ts#L1-L367)
- [prediction-fixture.ts:1-263](file://tests/e2e/helpers/prediction-fixture.ts#L1-L263)

## 架构总览

E2E 流程的核心是“夹具 → 子进程 → 本地数据库/服务 → 浏览器”。

```mermaid
sequenceDiagram
    participant Test as "E2E 测试"
    participant Fixture as "fixtures.ts"
    participant Node as "Node 子进程"
    participant Script as "major-browser-fixture.ts"
    participant Auth as "本地 Auth 接口"
    participant DB as "本地 Postgres"
    participant Browser as "Chromium/Pixel 5"

    Test->>Fixture: 请求 scenario
    Fixture->>Script: execFile create scenarioId path profile
    Script->>DB: 连接本地数据库
    Script->>DB: 插入用户、账户、战队、赛季与比赛
    Script-->>Fixture: stdout 返回场景标识
    Fixture->>Auth: POST /api/test/e2e/auth
    Auth-->>Fixture: 建立会话
    Fixture-->>Test: 返回 scenario
    Test->>Browser: 访问被测页面
    Test->>Fixture: 用例结束后触发 cleanup
    Fixture->>Script: execFile cleanup scenarioId path profile
    Script->>DB: 按场景批量清理数据
```

**图示来源**
- [fixtures.ts:85-145](file://tests/e2e/fixtures.ts#L85-L145)
- [major-browser-fixture.ts:120-230](file://scripts/db/major-browser-fixture.ts#L120-L230)
- [page-health.ts:6-16](file://tests/e2e/helpers/page-health.ts#L6-L16)

## 详细组件分析

### major-browser-fixture.ts：真实浏览器场景的数据引擎

该脚本既是 Node CLI，又是场景夹具的外部实现。入口根据命令行参数选择 `create` 或 `cleanup`，并要求传入 `scenario-id` 与 `credentials-path`。

```mermaid
flowchart TD
    Main(["main()"]) --> CheckMode{"参数有效？"}
    CheckMode -->|"否"| ExitUsage["打印用法并退出"]
    CheckMode -->|"是"| AssertEnv["断言本地数据库地址"]
    AssertEnv --> IsCreate{"模式为 create？"}
    IsCreate -->|"是"| CallCreate["createMajorBrowserScenarioFixture"]
    IsCreate -->|"否"| CallCleanup["cleanupMajorBrowserScenarioFixture"]
    CallCreate --> Stale["清理过期数据行"]
    Stale --> Setup["打开数据库连接"]
    Setup --> BeginTx["BEGIN 事务"]
    BeginTx --> InsertFixture["insertFixture 写入真实数据"]
    InsertFixture --> Commit["COMMIT 并提交 Manifest"]
    Commit --> EndCreate["返回 MajorBrowserScenario"]
    CallCleanup --> ReadManifest["读取现有 Manifest"]
    ReadManifest --> DeleteRows["按场景范围删除数据"]
    DeleteRows --> RemoveManifest["删除 credentials.json"]
    RemoveManifest --> EndCleanup["完成清理"]
```

**图示来源**
- [major-browser-fixture.ts:120-230](file://scripts/db/major-browser-fixture.ts#L120-L230)
- [major-browser-fixture.ts:232-340](file://scripts/db/major-browser-fixture.ts#L232-L340)
- [major-browser-fixture.ts:342-510](file://scripts/db/major-browser-fixture.ts#L342-L510)

#### 数据创建流程

`createMajorBrowserScenarioFixture` 的执行顺序是：

1. 解析并校验 `scenario-id` 与 `credentials-path`。
2. 读取已有 Manifest，收集已注册用户的 auth user ids。
3. 打开数据库池并进入“stale fixture cleanup”阶段。
4. 生成 `authUserIds`，保证每个账号都有确定性身份。
5. 在事务中执行 `insertFixture`；失败时回滚。
6. 将场景对象序列化到 `credentials.json`。
7. 任何阶段失败都先尝试清理，然后合并清理错误抛出。

`insertFixture` 会根据 profile 分支：

- `major-entry`、`layout`、`stats`、`major-prestart`、`major-qualification`：创建完整 Major 赛季、竞争平台 catalog、排名事实、教育验证。
- `team-invite`：额外创建邀请队伍。
- `major-qualification`：继续生成 30 支队伍、每队规模递增的候选玩家、报名表、参与者和阵容成员。
- `stats`：额外创建统计导航条目、已完成比赛、地图与 ban 步骤。

用户数据始终包含主测试账号和可选的 `player1`（后者初始不可用于页面操作）。`player1` 没有 display name、Perfect name、Steam 资料与 QQ，从而能够单独测试未就绪账户路径。

#### 数据清理流程

清理是最容易被误伤生产数据的区域，因此脚本采用多重保护：

- 要求 `credentials-path` 位于 `.agent-tmp` 之下。
- 清理 SQL 严格限定 `season_id = scenario.seasonId` 或 `user_id = fixtureUserIds`。
- 写入审计日志前设置 `SET LOCAL session_replication_role = replica`。
- 先删除下游关联表，再删除用户、战队、赛事、报名及资产。
- 最终移除 Manifest，并通过 pool 收尾。

`removeFixtureDatabaseRows` 按数据依赖自底向上删除，包括比赛、地图、ban 步骤、阵容、参与者、修订、代表变更、席位、预选赛队列、荣誉、赛后裁决、注册信息等。随后按 creator/captain 删除战队及其更名、别名、成员和邀请。最后删除用户、Steam 资料、平台 catalog，并按竞争事实范围清理用户级事实。

**本节来源**
- [major-browser-fixture.ts:120-230](file://scripts/db/major-browser-fixture.ts#L120-L230)
- [major-browser-fixture.ts:342-510](file://scripts/db/major-browser-fixture.ts#L342-L510)
- [major-browser-fixture.ts:512-650](file://scripts/db/major-browser-fixture.ts#L512-L650)
- [major-browser-fixture.ts:652-1014](file://scripts/db/major-browser-fixture.ts#L652-L1014)

### elimination-bracket-fixture.ts：淘汰赛 Bracket 工厂

该工厂接收一个 `userId`，并为两个竞争环境各创建一套独立赛季：

- `major`：8 支参赛队伍，四分赛全部完成、半决赛已计划、决赛与季军赛待开。
- `rivals`：基础 Rivals 赛程，返回第一个比赛 id。

内部使用随机 UUID 生成赛季 slug，并用 SVG Data URI 填充团队图标。`EliminationBracketFixtures` 类型对外仅暴露必要资源，例如 `seasonId`、`slug` 和关键比赛 id。

```mermaid
classDiagram
    class EliminationBracketFixtures {
        +major.seasonId string
        +major.slug string
        +major.qf1MatchId string
        +major.sf1MatchId string
        +rivals.seasonId string
        +rivals.slug string
        +rivals.firstMatchId string
    }
    class DatabaseClient {
        +pool Pool
        +db Drizzle
    }
    EliminationBracketFixtures --> DatabaseClient : "创建赛季、队伍、种子与比赛"
```

**图示来源**
- [elimination-bracket-fixture.ts:1-110](file://tests/e2e/helpers/elimination-bracket-fixture.ts#L1-L110)

**本节来源**
- [elimination-bracket-fixture.ts:1-367](file://tests/e2e/helpers/elimination-bracket-fixture.ts#L1-L367)

### prediction-fixture.ts：预测业务 fixture

`createPredictionBrowserFixture` 会创建名为“观赛预测验收赛”的 Major 赛季，插入 32 支虚拟队伍，模拟第一轮对阵并写入预测节目、竞赛与市场。

关键数据结构包括：

- 32 支具有 logo 的队伍，其中 16 支进入 stage1。
- `stage1` 的 major stage run 和确认过的 prestart 状态。
- 基于 `projectPredictionStages` 与 `defaultPredictionRules` 生成的预测规则与阶段。
- 预测竞赛、截止时间、比赛市场与两方选项。
- `requireCompetitionMatch` 获取首个比赛的上下文后创建预测市场。

`removePredictionBrowserFixture(seasonId)` 使用事务与 `session_replication_role = replica` 清理预测判断、contest、market、option、选手判定、预订、比赛、审计和赛季数据。

```mermaid
flowchart TD
    Start(["createPredictionBrowserFixture"]) --> Season["写入 season"]
    Season --> Stage["写入 majorStageRun 与 prestart"]
    Stage --> Teams["循环 32 支队伍"]
    Teams --> Entries["插入报名、代表变更与阵容修订"]
    Entries --> Entrants["插入参赛者、种子与 stage 入口"]
    Entrants --> Matches["模拟第一轮比赛"]
    Matches --> Prediction["插入 predictionPrograms / Jobs / Contests"]
    Prediction --> Market["插入 predictionMarkets 与 Options"]
    Market --> Return(["返回 slug 与 seasonId"])
```

**图示来源**
- [prediction-fixture.ts:16-160](file://tests/e2e/helpers/prediction-fixture.ts#L16-L160)
- [prediction-fixture.ts:162-263](file://tests/e2e/helpers/prediction-fixture.ts#L162-L263)

**本节来源**
- [prediction-fixture.ts:1-263](file://tests/e2e/helpers/prediction-fixture.ts#L1-L263)

### mizar-producer.ts：真实 Mizar 数据源

该模块不是页面 mock，而是在 Node 子进程中加载当前 Mizar checkout 中的真实 `RivalHubConnection` 与 `OutputService`，并向被测站点上传真实 live 帧。

它的输入依赖：

- `DATABASE_URL` 指向本地数据库。
- 本地被测站点 baseUrl。
- `RIVALHUB_MIZAR_CHECKOUT` 指向 Mizar 源码。
- `seedFixture({ unboundSource: true })` 提供的安装、赛季、比赛、队伍和 Steam64 身份。

生产者在两个安装实例上分别建立连接，写入凭据哈希，创建临时目录并持久化 connection.json 与 outbox.json。它通过子进程通信协议暴露 `start`、`score`、`pause`、`resume`、`finish` 命令。

```mermaid
sequenceDiagram
    participant Owner as "E2E 测试"
    participant Producer as "mizar-producer.ts"
    participant RivalHub as "被测 Next.js 站点"
    participant DB as "本地 Postgres"
    participant Outbox as "ReliableOutbox"

    Owner->>Producer: 启动子进程
    Producer->>DB: seedFixture 并清理 live session
    Producer->>DB: 写入 mizarInstallations 凭据哈希
    Producer->>Outbox: 创建 OutputService 与 outbox
    Producer->>RivalHub: load 配对清单
    Producer->>Owner: 上报 ready、matchId、slug
    Owner->>Producer: start
    Producer->>RivalHub: sendLive(snapshot)
    Producer->>Outbox: createCaptureReference
    Owner->>Producer: score / pause / resume / finish
    Producer->>DB: finish 时校验分数并清理 match 数据
```

**图示来源**
- [mizar-producer.ts:1-120](file://tests/e2e/helpers/mizar-producer.ts#L1-L120)
- [mizar-producer.ts:200-341](file://tests/e2e/helpers/mizar-producer.ts#L200-L341)

**本节来源**
- [mizar-producer.ts:1-341](file://tests/e2e/helpers/mizar-producer.ts#L1-L341)

## 依赖分析

E2E 层主要依赖三条链路：Playwright 执行环境、Node 子进程调用链和数据库事务一致性。

```mermaid
graph TB
    Config["playwright.config.ts"] --> Projects["chromium / mobile-chrome"]
    Projects --> WebServer["本地 webServer"]
    Fixtures["tests/e2e/fixtures.ts"] --> ChildProcess["node_modules/.bin/tsx"]
    ChildProcess --> FixtureScript["scripts/db/major-browser-fixture.ts"]
    FixtureScript --> LocalDb["Postgres (DATABASE_URL)"]
    Fixtures --> Api["/api/test/e2e/auth"]
    Fixtures --> Health["helpers/page-health.ts"]
    Spec["tests/e2e/flows/*.spec.ts"] --> Fixtures
    Spec --> Helpers["helpers/*"]
    Helpers --> Schema["@/db/schema"]
```

**图示来源**
- [playwright.config.ts:1-51](file://playwright.config.ts#L1-L51)
- [fixtures.ts:1-248](file://tests/e2e/fixtures.ts#L1-L248)
- [major-browser-fixture.ts:1-1014](file://scripts/db/major-browser-fixture.ts#L1-L1014)

耦合特征如下：

- `fixtures.ts` 通过 `execFile` 启动 TSX，再调用地面脚本，形成“测试 runner → Node 子进程 → 数据库”的单向依赖。
- `page-health.ts` 是唯一需要直接处理 HTTP Response 的 E2E helper。
- `mizar-producer.ts` 动态导入外部 Mizar checkout，属于相对松散的集成点；`baseUrl` 主机必须是 `localhost` 或 `127.0.0.1`。
- bracket 和 prediction 两个 fixture 使用相同模式：随机 UUID 生成独立资源、Drizzle/Pool 写入、`session_replication_role = replica` 安全清理。
- flow 用例不应直接操作数据库；应通过 `scenario` 暴露的账号集合或专用 helper。

**本节来源**
- [fixtures.ts:1-248](file://tests/e2e/fixtures.ts#L1-L248)
- [page-health.ts:1-46](file://tests/e2e/helpers/page-health.ts#L1-L46)
- [mizar-producer.ts:1-341](file://tests/e2e/helpers/mizar-producer.ts#L1-L341)
- [elimination-bracket-fixture.ts:1-367](file://tests/e2e/helpers/elimination-bracket-fixture.ts#L1-L367)
- [prediction-fixture.ts:1-263](file://tests/e2e/helpers/prediction-fixture.ts#L1-L263)

## 性能考虑

E2E 流程的性能主要受并行度、浏览器项目、webServer 复用和数据准备成本影响：

1. `fullyParallel` 开启后，每个测试拥有独立 worker，因此 `buildScenarioId` 必须区分 worker、retry 和 repeat index。
2. `chromium` 与 `mobile-chrome` 是两个分离项目。同一个触点击流不会同时在这两个项目内运行，减少重复数据构造。
3. `retries` 默认 0；CI 可通过 `PLAYWRIGHT_RETRIES` 提升容忍度。但不应依靠重试掩盖真实的网络漂移。
4. `expect.timeout` 为 10000ms；长等待应改用 `await expect` 条件断言而非全局放大超时。
5. webServer 的 `timeout` 为 120 秒，适用于首次启动；本地开发复用已有服务器可减少启动开销。
6. `maxBuffer: 64 KiB` 限制 fixture 子进程输出；调试失败时应优先检查 `stderr`，因为错误信息会被截断转义后再抛出。
7. 大量数据库写入集中在 `insertQualificationCandidates` 与 `insertFixture` 的多条语句中；应保持 fixture 幂等并依赖 `create` 之前的 stale cleanup。
8. `mizar-producer.ts` 默认每 550 毫秒推送一帧，适合稳定压测 live 链路；不要为了加速而缩短间隔，否则会增加服务端可靠性通道负载。

[无需来源，因为本节提供通用优化建议]

## 故障排查指南

常见失败可归入四个层级。

### 层级一：WebServer 未就绪

如果 `playwright.config.ts` 中 `/favicon.ico` 长时间不返回，Playwright 会以 120 秒超时失败。此时应先检查：

- 本地是否存在残留的 `pnpm dev:local`。
- CI 是否因缓存或端口占用无法绑定 3000。
- `PLAYWRIGHT_BASE_URL` 是否被错误覆盖。

### 层级二：导航响应失败

`assertPageResponse` 抛出的错误包含响应 pathname 与 HTTP 状态码，应优先查看 next-server 的错误日志。若响应为 null，通常是路由尚未编译完成或中间件提前 reject。

### 层级三：fixture 命令失败

`runFixtureCommand` 会把异常中的 `stderr` 或 `stdout` 抽出，并通过正则尝试识别 `failed during <phase>` 片段。`phase` 取值来自外部脚本定义的 `"stale fixture cleanup"`、`"DB setup"`、`"DB connection"`、`"cleanup"` 等标签。若 phase 为 `unknown`，应检查外部脚本标准输出格式。

`readCredentials` 抛出 `E2E fixture credentials missing for scenario <id>` 时，说明 Manifest 不存在或内容未通过 UUID、邮箱、账号集合或 `invitationTeam` 校验。`shortKey` 不是合法 12 位十六进制时也会失败。

### 层级四：数据库清理失败

清理失败通常意味着场景 id 与实际 Manifest 不一致，或者旧进程仍持有会话。`cleanupMajorBrowserScenarioFixture` 和 `removeFixtureDatabaseRows` 都使用事务，失败时会回滚并发出包含 `safeErrorSummary` 摘要的错误。排查时应优先使用 `shortKey` 锁定对应凭证文件和 `.agent-tmp/e2e-attempts` 产物。

```mermaid
flowchart TD
    Fail(["用例失败"]) --> WhichLayer{"失败位置"}
    WhichLayer -->|"webServer 启动"| CheckPort["检查端口、CI 日志、复用策略"]
    WhichLayer -->|"导航"| CheckResp["检查 assertPageResponse 与服务器日志"]
    WhichLayer -->|"fixture 命令"| CheckPhase["根据 failed during phase 定位"]
    WhichLayer -->|"凭证"| CheckCreds["检查 credentials.json、shortKey、账号集合"]
    WhichLayer -->|"清理"| CheckCleanup["核对 scenarioId 与 credentials 路径"]
    CheckPhase --> Artifacts["使用 shortKey 重拍 artifacts"]
    CheckCreds --> Artifacts
    CheckCleanup --> Artifacts
    Artifacts --> ManualReplay["人工使用 credentials 与账号集合重建场景"]
```

**图示来源**
- [fixtures.ts:147-176](file://tests/e2e/fixtures.ts#L147-L176)
- [fixtures.ts:178-225](file://tests/e2e/fixtures.ts#L178-L225)
- [major-browser-fixture.ts:870-990](file://scripts/db/major-browser-fixture.ts#L870-L990)

**本节来源**
- [fixtures.ts:147-248](file://tests/e2e/fixtures.ts#L147-L248)
- [major-browser-fixture.ts:120-230](file://scripts/db/major-browser-fixture.ts#L120-L230)
- [major-browser-fixture.ts:870-1014](file://scripts/db/major-browser-fixture.ts#L870-L1014)

## 结论

RivalHub 的 E2E 体系通过“可复用 Playwright 配置 → 场景夹具 → 真实数据脚本 → 浏览器自动化”四层协作，把跨页面、跨角色、跨设备的流程收敛成可重放的场景 id。`profile` 控制账号集合，`shortKey` 串联凭证与尝试记录，`page-health` 尽早暴露页面级健康异常，`mizar-producer` 提供真实 streaming 数据源，而 `elimination-bracket-fixture` 与 `prediction-fixture` 承担高复杂度业务数据建模。新增流程时，应优先遵循既有 `*.spec.ts` 命名、`scenarioProfile` 声明、账号查找、程序化登录与资源边界约定，避免跨流程共享状态，并配合 snapshotPathTemplate 的独立项目快照目录管理回归基线。

[无需来源，因为本节总结整体结论]

## 附录：新增一个完整 E2E Flow 的步骤清单

### 第一步：决定流程归属

确认流程属于哪个能力域，例如登录、邀请、报名、统计、预测、赛事资格或 Mizar 实时数据。新建 `tests/e2e/flows/<capability-domain>.spec.ts`，文件名应以功能域为主名词，并用 `spec.ts` 结尾。

### 第二步：选择 scenarioProfile

- 只需要普通用户账号：`auth`。
- 需要队长与非成员双向互动：`team-invite`。
- 需要战队报名或队长视角：`major-entry`。
- 需要页面布局和管理员只读行为：`layout`。
- 需要统计导航和历史比赛：`stats`。
- 需要 admin 的前置大比分季：`major-prestart`。
- 需要 admin 的资格赛候选链：`major-qualification`。

顶部使用 `test.use({ scenarioProfile: "<profile>" })` 声明默认 profile。若文件中部分用例需要不同 profile，可在单个 test 级别再次覆盖。

### 第三步：导入夹具与账号模型

从 `../fixtures` 导入自定义 `test` 与 `signInProgrammatically`，不要直接使用全局 `test`。通过 `scenario.accounts.find(account => account.key === ...)` 查找目标账号。

### 第四步：避免跨流程共享状态

- 不使用模块级浏览器、Page、Context 或账号变量。
- 不在 describe 或 beforeAll 中写入长期数据库状态。
- 如需额外数据，优先调用本流程专用的 helper 或 fixture，并以 `seasonId`、`slug` 或场景 uid 作作用域标识。
- 不要在多个 spec 之间共享 `browser.newContext()`，应按需创建并在 finally 中关闭。
- 如流程需要覆盖多 profile，应拆分为多个小用例，而不是用一个超长 describe 组合所有状态。

### 第五步：登录后断言实际产品 UI

使用 `signInProgrammatically(page, account, scenario, next)` 获得会话，再用 Playwright assertions 断言页面文案、链接、表格、按钮、截图快照和 URL 路径。禁止只依赖 HTTP 200 作为成功标志。

### 第六步：需要真实场景数据时使用专用 helper

- 淘汰赛 bracket：调用 `createEliminationBracketFixtures(userId)` 获取 `major` 或 `rivals` 资源。
- 预测流程：调用 `createPredictionBrowserFixture(userId)` 取得 slug 和 seasonId，并在 finally 中调用清理方法。
- Mizar live 数据：通过 mizar-producer 子进程启动 `start`，结束时调用 `finish`，并利用子进程的 `ready` 消息拿到 `matchId` 和 slug。

### 第七步：处理触屏设备

若流程必须在移动端重放交互，不要直接在 chromium 项目里点击。应改为：

1. 添加 `hasTouch` 标记或按既有约定调整 `actionTimeout`。
2. 若该流程需要同时在 desktop 和 Pixel 5 上运行，可在 playwright 配置中添加新的 touchFlow 表达式。
3. 断言触摸相关的 DOM 行为，而不是假设桌面 click 策略完全等效。

### 第八步：加入 snapshot 回归保护

- 为新页面首次视图添加快照。
- 确保 snapshot 目录遵循 `{snapshotDir}/{testFileDir}/{testFileName}-snapshots/{arg}{-projectName}{ext}`。
- 不要跨越 chromium 与 mobile-chrome 项目混用同一组 snapshot。
- 若改动预期 UI，应先更新本地基线，再由 CI 对比。
- 如果 snapshot 不稳定，应缩小断言范围或增加稳定的可见锚点元素。

### 第九步：本地验证

```bash
PLAYWRIGHT_BASE_URL=http://localhost:3000 npx playwright test tests/e2e/flows/<capability-domain>.spec.ts --reporter=line
```

需要单独重放某次失败时：

1. 从 `.agent-tmp/e2e-attempts/<scenarioId>.attempt.json` 读取 `project`、`retry`、`outputDir`、`profile` 和 `durationMs`。
2. 使用同一 `scenarioId` 重跑：  
   `npx playwright test -g "<case-name>" --project=<project> --retries=0`。
3. 检查 `credentials.json` 是否仍在；若在，说明清理失败或人为跳过清理。
4. 通过 `shortKey` 在数据库侧搜索 `local-major-<shortKey>` 或 `e2e-invite-<shortKey>`，确认资源边界正确。

### 第十步：在 CI 中验证

- 确认未被 `testIgnore` 或项目特定 `testIgnore`、`testMatch` 排除。
- 若新流程涉及移动端，确保它命中 `touchFlows`，否则只在 chromium 项目执行。
- 若流程依赖 Mizar checkout，确保 `RIVALHUB_MIZAR_CHECKOUT` 存在且可动态导入。
- 设置 `PLAYWRIGHT_RETRIES` 时要评估 flaky 风险，避免用高重试数掩盖不稳定断言。
- CI 失败时应保留 HTML report、trace 与 `.agent-tmp/e2e-attempts` 产物。

**本节来源**
- [playwright.config.ts:1-51](file://playwright.config.ts#L1-L51)
- [fixtures.ts:85-145](file://tests/e2e/fixtures.ts#L85-L145)
- [team-invitations.spec.ts:1-70](file://tests/e2e/flows/team-invitations.spec.ts#L1-L70)
- [predic tions.spec.ts](file://tests/e2e/flows/predictions.spec.ts)
- [mizar-producer.ts:1-341](file://tests/e2e/helpers/mizar-producer.ts#L1-L341)
- [prediction-fixture.ts:1-263](file://tests/e2e/helpers/prediction-fixture.ts#L1-L263)
- [elimination-bracket-fixture.ts:1-367](file://tests/e2e/helpers/elimination-bracket-fixture.ts#L1-L367)