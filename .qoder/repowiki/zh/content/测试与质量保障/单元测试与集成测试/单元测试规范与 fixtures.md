# 单元测试规范与 fixtures：RivalHub 测试体系实战指南

<cite>
**本文档引用的文件**
- [vitest.config.ts](file://vitest.config.ts)
- [tsconfig.tests.json](file://tsconfig.tests.json)
- [package.json](file://package.json)
- [tests/mocks/server-only.ts](file://tests/mocks/server-only.ts)
- [tests/setup-dom.ts](file://tests/setup-dom.ts)
- [tests/helpers/fixtures.ts](file://tests/helpers/fixtures.ts)
- [tests/helpers/mock-session.ts](file://tests/helpers/mock-session.ts)
- [tests/helpers/audit-helpers.ts](file://tests/helpers/audit-helpers.ts)
- [tests/helpers/index.ts](file://tests/helpers/index.ts)
- [tests/unit/actions/register.test.ts](file://tests/unit/actions/register.test.ts)
</cite>

## 目录
1. [简介](#简介)
2. [项目结构](#项目结构)
3. [核心组件](#核心组件)
4. [架构总览](#架构总览)
5. [详细组件分析](#详细组件分析)
6. [依赖关系分析](#依赖关系分析)
7. [性能考量](#性能考量)
8. [故障排查指南](#故障排查指南)
9. [结论](#结论)
10. [附录](#附录)

## 简介

本文面向需要在 RivalHub 中编写或维护单元测试的开发者，系统性地梳理 Vitest 三个测试项目的划分方式、`server-only` 桩实现、fixtures 与审计断言辅助函数的使用约定，并通过一条完整的 Action → lib → DB 调用链示例展示如何正确地注入 session、拦截数据库写入并断言审计日志。阅读后你将能够回答以下问题：

- 为什么 `unit-domain-node` 会排除 actions/api/app/db/release？这与 Next.js 构建期产物有什么关系？
- 为什么 `unit-server-node` 可以直接 `import 'server-only'` 而不阻塞 worker？
- 如何在 Action 测试中用 `mockUserSession` 伪造登录态？如何用 `expectAuditLog` 校验写库行为？
- 当测试失败提示 "type isolation" 或 JSX 编译错误时，应排查哪些配置项？

## 项目结构

RivalHub 的测试基础设施由三个关键配置文件与一组共享 helper 组成，整体组织如下：

```mermaid
graph TB
    subgraph "Vitest 入口"
        VC["vitest.config.ts<br/>定义三个 project"]
    end

    subgraph "类型系统"
        TST["tsconfig.tests.json<br/>include src/** tests/**"]
    end

    subgraph "运行时代码"
        SRC["src/*<br/>actions / api / app / db / lib"]
    end

    subgraph "测试集合"
        SUBS["tests/unit/*<br/>actions / api / app / db / components / lib"]
        HELPERS["tests/helpers<br/>fixtures / mock-session / audit-helpers"]
        MOCKS["tests/mocks/server-only.ts"]
        SETUP["tests/setup-dom.ts"]
    end

    VC -->|resolve alias| HELPERS
    VC -->|setupFiles| SETUP
    VC -->|alias server-only| MOCKS
    VC -->|pool threads/forks| SRC
    TST --> SUBS
    HELPERS --> SUBS
    HELPERS --> SRC
    MOCKS --> SRC
```

**图表来源**
- [vitest.config.ts:1-67](file://vitest.config.ts#L1-L67)
- [tsconfig.tests.json:1-14](file://tsconfig.tests.json#L1-L14)
- [tests/helpers/index.ts:1-3](file://tests/helpers/index.ts#L1-L3)

### 三层划分的动机

测试目录按运行环境被拆分为三类：

| 测试项目 | 环境 | 匹配规则 | 典型用例 |
| --- | --- | --- | --- |
| `unit-domain-node` | node | `tests/unit/**/*.test.ts`、`src/**/*.test.ts`，显式排除 actions/api/app/db/release | 纯领域逻辑、工具函数（如 `maps.ts`）、无 DOM 依赖的模块 |
| `unit-server-node` | node | `tests/unit/actions/**`、`tests/unit/api/**`、`tests/unit/app/**`、`tests/unit/db/**`、`tests/unit/release/**` | Server Action、API Route、App Router 页面、DB client 拦截路径 |
| `unit-react-jsdom` | jsdom + pool forks | `tests/unit/**/*.test.tsx`、`src/**/*.test.tsx` | React 组件、hook 渲染与用户交互 |

`unit-domain-node` 使用负向 include（`!tests/unit/actions/**` 等）来从同一份通配符集中剔除服务端专属代码。这一写法的关键原因是：**项目级 exclude 会完全覆盖 CLI 传入的 `--exclude`**，而使用 negated include 可以让 `--exclude` 仍能作用于该 project，从而在需要按需跳过某类测试时保持灵活性。相关注释原样保留在配置文件中。

**本节来源**
- [vitest.config.ts:19-66](file://vitest.config.ts#L19-L66)

## 核心组件

本节聚焦 Vitest 运行时决定性的三处配置：JSX 运行时、路径别名、进程池模式。

### jsx.runtime 与 oxc 编译器

Next.js 在生产构建中通过 `next/babel` 把 JSX 降级到 `react.createElement`，但在 Vitest 图里并不经过 Next.js 编译器。因此配置中启用 `oxc.jsx.runtime = "automatic"`，让 Vite 自带的 oxc 以自动导入（`import { jsx as _jsx } from "react/jsx-runtime"`）的方式处理 JSX，避免每个组件都手写 JSX runtime 导入。

### resolve alias：`@`、`tests`、`server-only`

| 别名 | 解析目标 | 作用 |
| --- | --- | --- |
| `@` | `./src` | 统一源文件引用，保证 Action / API / lib 之间 import 一致 |
| `tests` | `./tests` | 测试侧复用 `tests/helpers` 下的夹具与辅助函数，无需相对路径穿越 |
| `server-only` | `./tests/mocks/server-only.ts` | 在 Vitest 单进程中模拟 Next.js 构建期的 server-only 语义 |

其中 `server-only` 别名是本测试体系的点睛之笔，详见下一节。

### pool：CI 用 threads，开发用 forks

`pool` 的值来自环境变量 `process.env.CI`：

- **CI 环境下为 `"threads"`**：线程内共享同一 Node 进程内存，启动开销极低，适合 PR 流水线对速度敏感的场景；但要求测试用例之间绝对隔离，否则会互相污染。
- **开发环境下为 `"forks"`**：每个用例在独立子进程运行，天然隔离全局状态（如 `vi.mock`、缓存、随机数种子），便于调试和复现 flaky 测试。

JSDOM 项目强制 `pool: "forks"`，因为 `jsdom` 会劫持 `window`/`document`，若共享进程会导致不同组件测试间的全局 DOM 状态相互污染。

**本节来源**
- [vitest.config.ts:1-67](file://vitest.config.ts#L1-L67)

## 架构总览

下图展示了从测试用例出发，经过 fixtures、session mock、lib、DB client 拦截、审计日志断言的完整调用链路。

```mermaid
sequenceDiagram
    participant Test as "测试用例 (*.test.ts)"
    participant Fixture as "fixtures.ts"
    participant Session as "mock-session.ts"
    participant Action as "@/actions/*.ts"
    participant Lib as "@/lib/*/*.ts"
    participant DB as "@/db/client (vi.mock)"
    participant Audit as "audit-helpers.ts"
    participant Assert as "vitest expect"

    Test->>Fixture: createFakeSeason({ id, registrationMode })
    Test->>Session: mockUserSession({ userId, email })
    Test->>Action: submitRegistration({ seasonId })
    Action->>Lib: owner.validateAndSave(...)
    Lib->>DB: insert(values)
    Note over DB: vi.mock("@/db/client") 拦截 calls 数组
    DB->>Audit: findAuditEntry(calls, action)
    Audit->>Assert: expect(entry).toBeDefined()
    Assert-->>Test: 校验 success / error.code
```

**图表来源**
- [vitest.config.ts:1-67](file://vitest.config.ts#L1-L67)
- [tests/helpers/fixtures.ts:1-66](file://tests/helpers/fixtures.ts#L1-L66)
- [tests/helpers/mock-session.ts:1-11](file://tests/helpers/mock-session.ts#L1-L11)
- [tests/helpers/audit-helpers.ts:1-40](file://tests/helpers/audit-helpers.ts#L1-L40)
- [tests/unit/actions/register.test.ts:1-45](file://tests/unit/actions/register.test.ts#L1-L45)

## 详细组件分析

### `tests/mocks/server-only.ts`：side-effect marker 设计

```mermaid
flowchart TD
    Start(["Vitest 启动"]) --> ImportSO["执行 import 'server-only'"]
    ImportSO --> Alias["resolve.alias 重定向到<br/>tests/mocks/server-only.ts"]
    Alias --> ExportEmpty["导出空对象 export {}"]
    ExportEmpty --> SideEffect["作为 side-effect marker，无任何副作用"]
    SideEffect --> OK["继续加载依赖 tree，不阻塞 worker"]
    OK --> End(["Worker 就绪"])
```

**图表来源**
- [tests/mocks/server-only.ts:1-3](file://tests/mocks/server-only.ts#L1-L3)

Next.js 在应用构建期使用真实的 `server-only` 包，用以禁止客户端 bundle 引入服务端专属模块。Vitest 在单个 Node 进程图中运行，不存在"客户端 vs 服务端"的分离阶段，真实包无法工作。因此本仓库提供一个只导出的空文件作为 side-effect marker：它不做任何事、不抛异常，仅满足 `import` 语法层面的存在性，从而让所有依赖 `server-only` 的代码都能正常进入 AST 解析阶段。

由于 Vitest 是单图模型，这个空文件在所有 worker 中共享且无状态，因此 `unit-server-node` 中的测试可以安全地 `import 'server-only'`，而不会阻塞 worker 启动——worker 的生命周期只取决于 test 文件的同步加载，而这个文件只有 3 行、无任何 IO。

**本节来源**
- [tests/mocks/server-only.ts:1-3](file://tests/mocks/server-only.ts#L1-L3)

### Fixtures：可组合的内存对象构造器

`tests/helpers/fixtures.ts` 提供三个工厂函数，均以 `...overrides` 收尾展开，使调用方只需覆盖差异字段即可生成完整对象。

| 函数 | 关键默认值 | 用途 |
| --- | --- | --- |
| `createFakeSeason(overrides?)` | `status='registration'`、`kind='联赛'`、`hasDraft=true`、`hasCaptainVoting=true`、`registrationMode='solo'`、`positions=['opener','closer','anchor']`、`registrationConfig=null` | 构造赛季实体，常用于校验报名资格分支 |
| `createFakeUser(overrides?)` | `role='user'`、`steam64=qq=studentId=perfectName=gameplayStyle=competitionHistory=null` | 构造用户实体，role 参与权限判断 |
| `createFakeRegistration(overrides?)` | `playerType='normal'`、`primaryPosition='opener'`、`secondaryPosition='closer'`、`status='pending'`、`peakRank='巅峰S'`、`peakWe=0.6`、`currentRating=18000`、`currentWe=0.55`、`willingToBeCaptain=false` | 构造报名表记录，用于注册/草稿流程测试 |

三者均使用 `crypto.randomUUID()` 生成唯一 ID，并使用 `new Date()` 生成时间戳，保证每次调用返回**新对象**（而非共享可变引用），避免跨用例意外互改。

### `mockUserSession`：最小化 UserSession

`mockUserSession` 接收 `Partial<UserSession>`，默认填充 `userId='user-1'`、`email='user@test.com'`，并以 `...overrides` 扩展覆盖任意字段。这种"最少必要字段 + 显式覆盖"的模式，让 Action 测试能只关心当前断言所需的登录身份（例如 `userId`），而无需构造完整的 `UserSession` 对象。

注意：`role` 未被设置默认值，因此在涉及管理员权限分支的测试中，必须显式传入 `{ role: 'admin' }`，否则会以 `undefined` 进入默认的 `user` 分支——这正是常见的测试盲区，详见故障排查章节。

### 审计断言 helpers：基于 `calls` 数组的插桩断言

`tests/helpers/audit-helpers.ts` 暴露三个符号，配合 `vi.mock("@/db/client")` 中对 `db.query.*` 的拦截使用：

| 符号 | 签名 | 职责 |
| --- | --- | --- |
| `AuditEntryLike` | 接口 | 描述审计记录字面量（action / actorId / targetId / targetType / seasonId / meta） |
| `findAuditEntry(calls, action)` | `(unknown[], string) => AuditEntryLike \| undefined` | 从 `insert` 的 values 调用记录数组中查找指定 action 的记录 |
| `expectAuditLog(calls, action, expected?)` | `(unknown[], string, Partial<AuditEntryLike>?) => void` | 先断言记录存在，再逐字段比对 |
| `resetAuditTracking(...arrays)` | `(...unknown[][]) => void` | 清空一个或多个调用记录数组，通常在 `beforeEach` 中调用 |

工作机制是：测试中对 `@/db/client` 打桩，将 `db.query.xxx.insert` 的实现替换为 `records.push(values)`。`resetAuditTracking` 直接修改数组长度使其归零，实现 O(1) 清理；`findAuditEntry` 用 TypeScript 的类型守卫收窄类型为 `AuditEntryLike`，随后 `expectAuditLog` 遍历 `expected` 键值对逐个比对，缺失则抛出带 action 名称的可读错误信息。

```mermaid
flowchart TD
    Case(["用例执行"]) --> Reset["resetAuditTracking([dbCalls])"]
    Reset --> SUT["被测 Action/lib 执行 insert(values)"]
    SUT --> Push["dbCalls.push(values)"]
    Push --> Find["findAuditEntry(dbCalls, 'register')"]
    Find --> Exists{"记录存在?"}
    Exists -->|否| Fail["expect.fail: 缺少审计日志"]
    Exists -->|是| Fields["逐项比对 key/value"]
    Fields --> Pass(["断言通过"])
```

**图表来源**
- [tests/helpers/audit-helpers.ts:1-40](file://tests/helpers/audit-helpers.ts#L1-L40)

### 完整示例链：从 Action 到审计断言

`tests/unit/actions/register.test.ts` 给出了最典型的端到端模式，其要点包括：

1. 使用 `vi.hoisted` 捕获 mock 引用，使 `beforeEach` 中可调用 `vi.clearAllMocks()`。
2. 通过 `vi.mock("@/db/client")` 用函数替换 `db.query.seasons.findFirst` 与 `db.query.registrationDrafts.findFirst`。
3. 通过 `vi.mock("@/lib/auth/session")` 用函数替换 `getUserSession`，用 `vi.mock("@/lib/registration/window")` 替换 `getRegistrationWindowState`。
4. 通过 `vi.mock("next/cache")` 替换 `revalidatePath` / `updateTag`，避免缓存 API 引发副作用。
5. 在 `it("未登录不能提交报名")` 中把 `mockUserSession` 替换为 `null`，断言结果包含 `ErrorCode.UNAUTHORIZED`。
6. 在 `it("只允许读取当前登录账号的报名草稿")` 中以 `mockUserSession({ userId, email })` 注入登录态，断言返回 `FORBIDDEN`，并用 `.not.toHaveBeenCalled()` 确认底层查询**根本没被触发**（这是防止假通过的强断言）。

这条链路清晰地体现了：Session 层先行校验 → lib 层执行业务判定 → DB 层的插入/查询被全部隔离，最后通过 `expectAuditLog` 或 mock 的 `toHaveBeenCalled` 做最终收敛。

**本节来源**
- [tests/unit/actions/register.test.ts:1-45](file://tests/unit/actions/register.test.ts#L1-L45)
- [tests/helpers/index.ts:1-3](file://tests/helpers/index.ts#L1-L3)

## 依赖关系分析

下图描述了测试辅助模块之间的依赖方向，以及它们如何被三个 Vitest project 消费。

```mermaid
graph LR
    A["vitest.config.ts"] --> B["tests/mocks/server-only.ts"]
    A --> C["tests/setup-dom.ts"]
    A --> D["tests/unit/* 各类 *.test.ts/.tsx"]
    E["tests/helpers/index.ts"] --> F["tests/helpers/mock-session.ts"]
    E --> G["tests/helpers/fixtures.ts"]
    E --> H["tests/helpers/audit-helpers.ts"]
    D --> E
    D --> B
    D -->|"@testing-library/jest-dom/vitest"| C
```

**图表来源**
- [vitest.config.ts:1-67](file://vitest.config.ts#L1-L67)
- [tests/helpers/index.ts:1-3](file://tests/helpers/index.ts#L1-L3)

### 模块边界与耦合关系

| 模块 | 被谁依赖 | 耦合等级 | 说明 |
| --- | --- | --- | --- |
| `tests/mocks/server-only.ts` | Vitest 图内任何 `import 'server-only'` | 极低 | 无输出、无状态，零副作用 |
| `tests/setup-dom.ts` | `unit-react-jsdom` project | 低 | 仅引入 `@testing-library/jest-dom/vitest` 挂载 matchers |
| `tests/helpers/fixtures.ts` | 所有 unit test | 中 | 暴露纯数据生成函数，无外部依赖 |
| `tests/helpers/mock-session.ts` | 所有 server test | 低 | 依赖 `@/lib/auth/session` 的类型声明 |
| `tests/helpers/audit-helpers.ts` | server test + `@/db/client` 桩 | 中 | 依赖 vitest 的 `expect` |

需要注意的是，`tsconfig.tests.json` 的 `include` 同时包含 `src/**/*.ts`、`src/**/*.tsx` 与 `tests/**/*.ts`、`tests/**/*.tsx`，这意味着源码本身也参与了测试项目的类型检查。因此源码中的类型变更会影响所有 unit test 的编译速度，这也是 `unit-domain-node` 与 `unit-server-node` 两个 node project 共用同一份类型图的原因。

**本节来源**
- [tsconfig.tests.json:1-14](file://tsconfig.tests.json#L1-L14)
- [tests/helpers/mock-session.ts:1-11](file://tests/helpers/mock-session.ts#L1-L11)

## 性能考量

### 进程池选型策略

| 场景 | 推荐池 | 原因 |
| --- | --- | --- |
| 纯领域逻辑（`unit-domain-node`） | `threads` | CPU 密集计算占比较高，线程切换成本低，共享内存可避免重复编译大段 lib |
| DB / Action / API 测试（`unit-server-node`） | `forks` | 每个用例拥有独立的 `vi.mock` 沙箱，避免 `vi.restoreAllMocks` 遗漏导致的交叉污染 |
| React 组件（`unit-react-jsdom`） | `forks`（强制） | JSDOM 劫持 `window`，必须进程隔离 |

CI 环境强制 `threads` 是为了缩短 PR 反馈延迟；本地开发改用 `forks` 换取调试确定性。若想在全局层面关闭隔离以加速本地调试，可考虑调整 `isolate`，但需注意这会让全局状态在各用例间泄漏。

### Fixture 性能优化

`createFakeSeason`、`createFakeUser`、`createFakeRegistration` 每次调用都会新建多个 `Date` 与 `randomUUID()`。若在一个 `describe` 下大量用例反复构造相同对象，建议把**昂贵 fixture 提升到 describe 顶层的 memo** 中，仅在必要时为每条用例覆写差异字段：

- 把不变的部分抽为 `baseSeason`，在 `describe` 顶层生成一次；
- 在每个 `it` 中用 `createFakeSeason({ status: 'active' })` 覆盖需要变动的字段；
- 对需要幂等对比的时间字段，建议使用 `Date.now()` 或固定时间字符串，避免 `expect.toBe()` 因毫秒差失败。

此外，`audit-helpers.ts` 中的 `resetAuditTracking` 采用 `arr.length = 0` 原地清零，相比重新赋值数组避免了创建新对象的 GC 压力，属于高频调用路径上的小优化。

[本节为通用性能建议，不直接分析具体文件]

## 故障排查指南

### 问题一：`tests/unit/db` 被误纳入 `unit-domain-node`

**现象**：运行 `pnpm test` 时报错，提示 db/client 在 node 环境中不可用，或报出数据库连接错误。

**根因**：`unit-domain-node` 的正向 include 是 `tests/unit/**/*.test.ts`，若新增文件放在 `tests/unit/db/` 下且命名符合 `*.test.ts`，会被该 project 收集。虽然列表末尾有 `!tests/unit/db/**` 的否定 include，但其语义是"从正向上排除"，实际匹配优先级与书写顺序相关，若新增文件未被正确排除则会泄漏进 domain-node。

**修复**：把 db/client 相关测试移动到 `tests/unit/db/` 并确保其只在 `unit-server-node` 的正向 include 范围内；或者在文件顶部加入 `// @vitest-environment node` 注解显式指定环境。

**本节来源**
- [vitest.config.ts:24-38](file://vitest.config.ts#L24-L38)

### 问题二：组件测试报 jscpd 或 JSX 编译错误

**现象**：`tests/unit/components/*.test.tsx` 报错 `SyntaxError: Unexpected token '<'` 或缺少 `React.createElement`。

**根因**：若 `vitest.config.ts` 中未配置 `oxc.jsx.runtime = "automatic"`，Vite 不会对 `.tsx` 文件进行 JSX 降级；或者 tsconfig 未把 `src/**/*.tsx` 纳入类型检查范围，导致 `@` 别名解析失败。

**修复**：确认 `oxc.jsx.runtime` 设为 `"automatic"`，且 `tsconfig.tests.json` 的 `include` 覆盖了 `src/**/*.tsx`。对于 jscpd 这类静态分析报告，确保其 ignore 列表排除了 `tests/` 目录，避免把 fixtures 计入代码重复率统计。

**本节来源**
- [vitest.config.ts:5-14](file://vitest.config.ts#L5-L14)
- [tsconfig.tests.json:2-12](file://tsconfig.tests.json#L2-L12)

### 问题三：mock session 缺少 role，权限分支未走通

**现象**：管理员页面的权限分支测试始终走到普通用户的 `else` 分支，`checkRole` 或权限守卫判定为 false。

**根因**：`mockUserSession` 的默认值只填了 `userId` 和 `email`，未设置 `role`，因此注入的 session 对象的 `role` 为 `undefined`。多数权限判断以 `role === 'admin'` 或 `['admin', 'moderator'].includes(role)` 形式书写，`undefined` 永远不命中。

**修复**：在需要权限分支的用例中显式传入 `mockUserSession({ role: 'admin' })`。建议在测试中增加一条断言：先断言 `session.role` 等于期望值，再执行被测逻辑，这样失败时会给出明确的位置信息。

**本节来源**
- [tests/helpers/mock-session.ts:1-11](file://tests/helpers/mock-session.ts#L1-L11)

### 问题四：`resetAuditTracking` 忘记在 beforeEach 清理，导致跨用例污染

**现象**：用例 A 中 `submitRegistration` 写入的审计日志，在后续用例 B 的断言中仍然存在，出现"多出 N 条审计记录"的假阳性。

**根因**：`resetAuditTracking` 依赖手动调用；若某个用例提前 return（例如 early-exit 分支），`afterEach` 或未执行的 `beforeEach` 中的清理逻辑便不会生效，累积的 `dbCalls` 数组持续膨胀。

**修复**：确保每个 `describe` 块顶部都有 `beforeEach(() => resetAuditTracking([db.calls]))`。若使用 `vi.hoisted`，需在 `beforeEach` 中同步调用 `vi.clearAllMocks()`，避免 mock 状态残留。推荐的模板是在 `describe` 顶层声明 `const dbCalls: unknown[] = []`，然后在 `beforeEach` 中 `resetAuditTracking([dbCalls])`，并在 `afterEach` 中做一次 `expect(dbCalls).toHaveLength(0)` 主动发现未消费的审计写入。

**本节来源**
- [tests/helpers/audit-helpers.ts:32-40](file://tests/helpers/audit-helpers.ts#L32-L40)
- [tests/unit/actions/register.test.ts:16-22](file://tests/unit/actions/register.test.ts#L16-L22)

### 问题五：CI 上测试不稳定（flaky）

**表现**：在同一份改动下，PR CI 偶尔 pass、偶尔 fail。

**排查清单**：
1. 确认没有跨 process 的全局状态（`globalThis`、模块级变量）依赖 `forks` 隔离。
2. 检查是否使用了 `Date.now()` 或 `Math.random()` 但未打桩，导致时序相关断言在慢机上失败。
3. 确认 `resetAuditTracking` 已在所有分支前调用。
4. 确认 mock 的返回值在 `beforeEach` 中被重新 setup，而不是在 `describe` 顶层一次性设置。

[本节为通用排查建议，不直接分析具体文件]

## 结论

RivalHub 的测试体系围绕三条清晰的分界线构建：**业务域（node）**、**服务端边界（node + `server-only` 桩）**、**UI 呈现（jsdom + JSDOM）**。`vitest.config.ts` 通过三个 project 精确切分收集范围，`tests/mocks/server-only.ts` 以极小的代价桥接 Next.js 构建期语义与 Vitest 单进程模型，而 `tests/helpers` 下的 fixtures、session mock 与审计 helpers 共同构成了一套"构造输入 → 注入会话 → 拦截落库 → 断言审计"的统一范式。理解 `oxc.jsx.runtime`、`resolve` alias 与 `pool` 三者的相互作用，就能快速定位绝大多数测试相关的问题。

## 附录

### 常用脚本速查

| 命令 | 作用 |
| --- | --- |
| `pnpm test` | 运行全部三个 Vitest project |
| `pnpm test:watch` | 交互式 watch 模式 |
| `pnpm test:integration` | 集成测试（需本地 PostgreSQL） |
| `pnpm type-check:tests` | 单独校验测试 + 源码的类型 |

这些脚本定义在 `package.json` 中，`test` 命令直接转发到 `vitest run`，`test:watch` 转发到 `vitest`。

**本节来源**
- [package.json:37-41](file://package.json#L37-L41)
- [package.json:15-17](file://package.json#L15-L17)

### 相关文件索引

| 文件 | 角色 |
| --- | --- |
| `vitest.config.ts` | 三个测试项目、别名、池策略、JSX 运行时 |
| `tsconfig.tests.json` | 测试与源码类型检查范围 |
| `tests/mocks/server-only.ts` | `server-only` 桩实现 |
| `tests/setup-dom.ts` | JSDOM 环境与 testing-library matchers 装载 |
| `tests/helpers/fixtures.ts` | Season / User / Registration 夹具 |
| `tests/helpers/mock-session.ts` | `UserSession` 最小化 mock |
| `tests/helpers/audit-helpers.ts` | 审计日志断言与清理 |
| `tests/helpers/index.ts` | 统一导出入口 |
| `tests/unit/actions/register.test.ts` | Action 测试最佳实践范例 |