# Steam Web API 集成

<cite>
**本文档引用的文件**
- [src/lib/steam.ts](file://src/lib/steam.ts)
- [src/lib/steam-profiles.ts](file://src/lib/steam-profiles.ts)
- [src/lib/errors.ts](file://src/lib/errors.ts)
- [src/lib/external-url.ts](file://src/lib/external-url.ts)
- [src/actions/account.ts](file://src/actions/account.ts)
- [src/app/api/cron/refresh-steam-profiles/route.ts](file://src/app/api/cron/refresh-steam-profiles/route.ts)
- [src/db/schema/steam-profiles.ts](file://src/db/schema/steam-profiles.ts)
- [scripts/db/steam-profile-backfill.ts](file://scripts/db/steam-profile-backfill.ts)
- [scripts/db/steam-profile-coverage.ts](file://scripts/db/steam-profile-coverage.ts)
- [scripts/db/steam-profile-remediation.ts](file://scripts/db/steam-profile-remediation.ts)
- [src/lib/identity/gameplay-steam.ts](file://src/lib/identity/gameplay-steam.ts)
- [scripts/db/identity-merge-preflight.ts](file://scripts/db/identity-merge-preflight.ts)
- [docs/operations/steam-profile-migration.md](file://docs/operations/steam-profile-migration.md)
- [docs/auth-and-permissions.md](file://docs/auth-and-permissions.md)
- [docs/operations/cache-invalidation.md](file://docs/operations/cache-invalidation.md)
</cite>

## 目录
1. [简介](#简介)
2. [项目结构](#项目结构)
3. [核心组件](#核心组件)
4. [架构总览](#架构总览)
5. [详细组件分析](#详细组件分析)
6. [依赖分析](#依赖分析)
7. [性能与限流考虑](#性能与限流考虑)
8. [故障排查指南](#故障排查指南)
9. [结论](#结论)

## 简介
本文档面向“Steam Web API 集成”，覆盖凭 `STEAM_API_KEY` 的 HTTP 请求封装、限频与超时重试、玩家头像同步、Steam Profile Migration（资料迁移）完整流程、Identity 合并时的 SteamID 唯一性校验与重复绑定规避，以及错误分类与降级策略。文档同时给出协议级请求/响应契约示例、鉴权方式（Steam Web API Key + OpenID），并列出常见问题排查步骤。

- HTTP 请求封装：集中在 `getSteamPlayerSummaries`（按批次向 `GetPlayerSummaries/v2` 发起请求）。
- 头像同步：通过 `upsertSteamProfile` / `loadOrFetchSteamProfiles` 将 avatar URL 落库 `steam_profiles` 表。
- 资料迁移：由 `steam-profile-backfill`、`steam-profile-coverage`、`steam-profile-remediation` 等脚本配合周期性刷新任务 `refresh-steam-profiles` 完成。
- Identity 校验：`assertSteam64Available` / `findSteam64Conflict` / `changePrimarySteam64InTx` 负责唯一性与冲突处理。
- 错误与降级：通过 `ErrorCode.STEAM_PROVIDER_UNAVAILABLE`、`STEAM_PROFILE_CONFLICT` 等枚举区分异常；`status: "unconfigured" | "failed" | "not_found"` 实现失败静默降级。

[无直接源码引用说明；本节为总体背景介绍]

## 项目结构
Steam Web API 相关代码横跨 lib 层、actions 层、schema、cron route 及运维脚本五类：

- lib 层：`src/lib/steam.ts`（HTTP 封装）、`src/lib/steam-profiles.ts`（缓存与 upsert）、`src/lib/errors.ts`（错误码）、`src/lib/external-url.ts`（URL 校验）。
- actions 层：`src/actions/account.ts`（用户资料更新中的 Steam 绑定与查询入口）。
- cron route：`src/app/api/cron/refresh-steam-profiles/route.ts`（定时刷新公开资料）。
- schema：`src/db/schema/steam-profiles.ts`（`steam_profiles` 表定义）。
- 运维脚本：`scripts/db/steam-profile-backfill.ts`、`scripts/db/steam-profile-coverage.ts`、`scripts/db/steam-profile-remediation.ts`、`scripts/db/identity-merge-preflight.ts`。

```mermaid
graph TB
    subgraph "客户端/服务端路由"
        Account["Server Action<br/>account.ts"]
        CronRoute["Cron Route<br/>refresh-steam-profiles/route.ts"]
    end

    subgraph "业务逻辑层"
        SteamApi["HTTP 封装<br/>steam.ts"]
        Profiles["资料缓存与 Upsert<br/>steam-profiles.ts"]
        Identity["身份解析与冲突检查<br/>gameplay-steam.ts"]
    end

    subgraph "存储与契约"
        Schema["DB Schema<br/>steam-profiles.ts"]
        Errors["错误码<br/>errors.ts"]
        UrlTool["URL 归一化<br/>external-url.ts"]
    end

    subgraph "运维脚本"
        Backfill["backfill<br/>steam-profile-backfill.ts"]
        Coverage["coverage<br/>steam-profile-coverage.ts"]
        Remediation["remediation<br/>steam-profile-remediation.ts"]
        MergePreflight["merge preflight<br/>identity-merge-preflight.ts"]
    end

    Account --> Profiles
    Account --> Identity
    CronRoute --> Profiles
    Profiles --> SteamApi
    Profiles --> Schema
    Identity --> Schema
    SteamApi --> Errors
    Profiles --> Errors
    Profiles --> UrlTool
    Backfill --> SteamApi
    Backfill --> Profiles
    Coverage --> Schema
    Remediation --> Schema
    MergePreflight --> Identity
```

**图表来源**
- [src/actions/account.ts:150-221](file://src/actions/account.ts#L150-L221)
- [src/app/api/cron/refresh-steam-profiles/route.ts:1-16](file://src/app/api/cron/refresh-steam-profiles/route.ts#L1-L16)
- [src/lib/steam.ts:44-113](file://src/lib/steam.ts#L44-L113)
- [src/lib/steam-profiles.ts:1-200](file://src/lib/steam-profiles.ts#L1-L200)
- [src/db/schema/steam-profiles.ts:1-20](file://src/db/schema/steam-profiles.ts#L1-L20)
- [scripts/db/steam-profile-backfill.ts:1-133](file://scripts/db/steam-profile-backfill.ts#L1-L133)
- [scripts/db/steam-profile-coverage.ts:1-110](file://scripts/db/steam-profile-coverage.ts#L1-L110)
- [scripts/db/steam-profile-remediation.ts:1-118](file://scripts/db/steam-profile-remediation.ts#L1-L118)
- [scripts/db/identity-merge-preflight.ts:1-56](file://scripts/db/identity-merge-preflight.ts#L1-L56)

**章节来源**
- [src/lib/steam.ts:1-113](file://src/lib/steam.ts#L1-L113)
- [src/lib/steam-profiles.ts:1-200](file://src/lib/steam-profiles.ts#L1-L200)
- [src/actions/account.ts:150-221](file://src/actions/account.ts#L150-L221)
- [src/app/api/cron/refresh-steam-profiles/route.ts:1-16](file://src/app/api/cron/refresh-steam-profiles/route.ts#L1-L16)
- [src/db/schema/steam-profiles.ts:1-20](file://src/db/schema/steam-profiles.ts#L1-L20)
- [scripts/db/steam-profile-backfill.ts:1-133](file://scripts/db/steam-profile-backfill.ts#L1-L133)
- [scripts/db/steam-profile-coverage.ts:1-110](file://scripts/db/steam-profile-coverage.ts#L1-L110)
- [scripts/db/steam-profile-remediation.ts:1-118](file://scripts/db/steam-profile-remediation.ts#L1-L118)
- [scripts/db/identity-merge-preflight.ts:1-56](file://scripts/db/identity-merge-preflight.ts#L1-L56)

## 核心组件
- **Steam HTTP 封装 (`getSteamPlayerSummaries`)**
  - 通过 `process.env.STEAM_API_KEY` 获取密钥，拼接 `https://api.steampowered.com/ISteamUser/GetPlayerSummaries/v2/?key=...&steamids=...`。
  - 默认 `timeoutMs=3000`，使用 `AbortSignal.timeout`。
  - 批大小常量 `STEAM_SUMMARY_BATCH_SIZE = 100`，循环对输入去重后分批拉取。
  - 对非 `ok` 响应记录 `provider.steam.http_failure`，当 status≥500 或 `429` 标记为可重试；对解析失败抛出异常。
  - 返回 `{ ok, unconfigured, failed }` 三种状态。

- **玩家头像同步与缓存 (`steam-profiles.ts`)**
  - `loadSteamProfilesBySteam64` 从 `steam_profiles` 读取已缓存条目（仅返回 personaName 与 profileUrl 均存在的行）。
  - `upsertSteamProfile` 支持 `onConflictDoUpdate`，仅在显示字段变化时计数变更；若未变更，则提升 `fetchedAt`。
  - `loadOrFetchSteamProfiles` 先读 DB，缺少的 steam64 批量调用 Steam API，成功后写入 `steam_profiles`，并发修改用 `changedIds`/`unchangedIds` 分别处理。
  - `lookupAndCacheSteamProfile` 单条查询并缓存，返回 `{ status: "ok" | "not_found" | "unavailable" | "conflict" }`。

- **Identity 校验 (`gameplay-steam.ts`)**
  - `resolveGameplayUsersBySteam64` 统一查找 users.primary 与 user_gameplay_steam_ids.alias，若同一 Steam64 指向多用户则 fail closed 抛错。
  - `findSteam64Conflict` / `assertSteam64Available` 用于新增/变更时校验唯一性，返回冲突目标 user 与 source（primary 或 gameplay_alias）。
  - `changePrimarySteam64InTx` 是唯一 owner：加锁、断言可用性、保留历史、写入新的 primary，并在变更时对 public tag 做失效。
  - `recordGameplaySteamIdentityInTx` / `retireGameplaySteamIdentityInTx` 维护游戏身份生命周期（active/retired），带审计 provenance 与 reason。

- **错误分类 (`errors.ts`)**
  - 三类 Steam 相关错误码：`STEAM_PROFILE_CONFLICT`、`STEAM_PROFILE_NOT_FOUND`、`STEAM_PROVIDER_UNAVAILABLE`，配套中文默认消息。

**章节来源**
- [src/lib/steam.ts:44-113](file://src/lib/steam.ts#L44-L113)
- [src/lib/steam-profiles.ts:20-200](file://src/lib/steam-profiles.ts#L20-L200)
- [src/lib/identity/gameplay-steam.ts:36-437](file://src/lib/identity/gameplay-steam.ts#L36-L437)
- [src/lib/errors.ts:20-40](file://src/lib/errors.ts#L20-L40)
- [src/lib/errors.ts:130-145](file://src/lib/errors.ts#L130-L145)

## 架构总览
下面这张图展示请求从用户端 Server Action 进入，经 Steam HTTP 封装、数据库缓存层、周期任务刷新，再到运维脚本的端到端协作关系。

```mermaid
sequenceDiagram
    participant User as "用户界面"
    participant Action as "Server Action<br/>account.ts"
    participant Profiles as "资料缓存层<br/>steam-profiles.ts"
    participant Steam as "Steam Web API<br/>steam.ts"
    participant DB as "PostgreSQL<br/>steam_profiles/users"
    participant Cron as "定时任务<br/>refresh-steam-profiles"

    User->>Action: 提交/查看 Steam64
    Action->>Profiles: lookupSteamProfile / getSteamProfileForPrimary
    Profiles->>DB: 读取已有缓存
    alt 缺少或需刷新
        Profiles->>Steam: GET GetPlayerSummaries(key, ids)
        Steam-->>Profiles: {playeraname, profileurl, avatarfull}
        Profiles->>DB: upsertSteamProfile / loadOrFetchSteamProfiles
    else 命中缓存
        Profiles-->>Action: 已缓存画像
    end
    Action-->>User: 结果（成功/冲突/不可用）
    Cron->>Steam: 定时批次拉取
    Steam-->>Cron: 汇总摘要
    Cron->>DB: upsert 最新头像与信息
```

**图表来源**
- [src/actions/account.ts:150-221](file://src/actions/account.ts#L150-L221)
- [src/lib/steam-profiles.ts:20-200](file://src/lib/steam-profiles.ts#L20-L200)
- [src/lib/steam.ts:44-113](file://src/lib/steam.ts#L44-L113)
- [src/app/api/cron/refresh-steam-profiles/route.ts:1-16](file://src/app/api/cron/refresh-steam-profiles/route.ts#L1-L16)
- [src/db/schema/steam-profiles.ts:1-20](file://src/db/schema/steam-profiles.ts#L1-L20)

**章节来源**
- [src/actions/account.ts:150-221](file://src/actions/account.ts#L150-L221)
- [src/lib/steam-profiles.ts:20-200](file://src/lib/steam-profiles.ts#L20-L200)
- [src/lib/steam.ts:44-113](file://src/lib/steam.ts#L44-L113)
- [src/app/api/cron/refresh-steam-profiles/route.ts:1-16](file://src/app/api/cron/refresh-steam-profiles/route.ts#L1-L16)

## 详细组件分析

### (1) Steam Web API 请求封装与限频/超时重试
- 请求目标：`https://api.steampowered.com/ISteamUser/GetPlayerSummaries/v2/`，参数包括 `key` 与逗号分隔的 `steamids`。
- 限频处理：
  - HTTP 非 `ok` 时记录事件 `provider.steam.http_failure`，其中 `response.status >= 500 || response.status === 429` 被标记为 `retryable: true`（代表需要上层重试，例如 429 限流或 5xx）。
  - 请求在 `fetch` 中显式传入 `cache: "no-store"`，避免框架缓存导致过期数据。
- 超时重试：
  - `signal: AbortSignal.timeout(timeoutMs)`，默认 `timeoutMs = 3000`。
  - 捕获到异常时记录 `captureException("provider.steam.failure", ...)`，标注 `retryable: true`，以便外部调度器执行回退与重试。
- 批处理：
  - `STEAM_SUMMARY_BATCH_SIZE = 100`；循环对传入 ID 先正则 `/^\d{17}$/` 过滤并 `new Set` 去重，再分片拉取。
- 返回模型：
  - `{ status: "ok"; profiles: Map } | { status: "unconfigured" } | { status: "failed" }`，供上层优雅降级。

**章节来源**
- [src/lib/steam.ts:44-113](file://src/lib/steam.ts#L44-L113)

#### 协议级请求/响应示例（关键约束）
- 请求：
  - URL：`https://api.steampowered.com/ISteamUser/GetPlayerSummaries/v2/?key=<STEAM_API_KEY>&steamids=7656xxxxxxxxxxxxx,7656yyyyyyyyyyyyyy`
  - 头部：默认 `Content-Type` 为 JSON；认证靠 URL `key` 参数传递。
  - 体：无请求体。
- 响应对象（经 Zod 校验的结构）：
  ```
  {
    "response": {
      "players": [
        {
          "steamid": "字符串(17位数字)",
          "personaname": "非空字符串",
          "profileurl": "HTTPS 链接",
          "avatarfull": "HTTPS 链接或 null"
        }
      ]
    }
  }
  ```
- 约束与边界：
  - `steamid` 必须为 17 位数字；`profileurl`、`avatarfull` 须为 HTTPS URL。
  - 单次批最大 `steamids` 数量上限为 100（由 `STEAM_SUMMARY_BATCH_SIZE` 强制执行）。

```mermaid
flowchart TD
    Start(["进入 getSteamPlayerSummaries"]) --> CheckKey["读取 STEAM_API_KEY"]
    CheckKey --> HasKey{"是否配置?"}
    HasKey -- 否 --> Unconfigured["返回 status=unconfigured"]
    HasKey -- 是 --> Filter["正则过滤 17 位数字并去重"]
    Filter --> Batch["按 100 分片循环"]
    Batch --> Fetch["fetch + AbortSignal.timeout(3000ms)"]
    Fetch --> Ok{"response.ok ?"}
    Ok -- 否 --> Fail["记录 http_failure 并 return failed"]
    Ok -- 是 --> Parse["Zod.safeParse"]
    Parse --> Valid{"校验通过?"}
    Valid -- 否 --> Capture["captureException 并 return failed"]
    Valid -- 是 --> BuildMap["填充 profiles Map"]
    BuildMap --> NextBatch{"还有分片?"}
    NextBatch -- 是 --> Batch
    NextBatch -- 否 --> ReturnOk["return status=ok, profiles"]
```

**图表来源**
- [src/lib/steam.ts:44-113](file://src/lib/steam.ts#L44-L113)

### (2) 玩家头像同步流程：从 CDN 获取头像 URL 并写入用户画像字段
- 数据来源：Steam `GetPlayerSummaries` 返回的 `avatarfull` 字段，经过 Zod 校验为可选 HTTPS URL。
- 写入路径：
  - `upsertSteamProfile` 将 `avatarUrl`（对应 `avatar_url` 列）与 `personaName`、`profileUrl` 一并落库到 `steam_profiles`。
  - 若相同 display 字段未改变，则仅推进 `fetchedAt`，保证“最近成功抓取时间”单调递增。
  - `loadOrFetchSteamProfiles` 在批量补全后，若有实际变更，会在 `after()` 中触发公共主页、玩家名称统计 tag 失效。
- UI 投影：
  - UI 只展示来自 provider 的昵称、资料链接与头像；用户仅可输入 Steam64，禁止直接编辑头像。

```mermaid
flowchart TD
    LoadDb["从 steam_profiles 加载缓存"] --> Missing{"是否存在缺失 steam64？"}
    Missing -- 否 --> ReturnCached["返回缓存 Map"]
    Missing -- 是 --> ApiCall["getSteamPlayerSummaries(missing)"]
    ApiCall --> ApiOk{"返回 status=ok ?"}
    ApiOk -- 否 --> ReturnCached
    ApiOk -- 是 --> Upsert["批量 insert ... onConflictDoUpdate"]
    Upsert --> Changed{"是否有显示字段变更？"}
    Changed -- 是 --> Invalidate["after() 刷新公共标签"]
    Changed -- 否 --> AdvanceFetchedAt["推进 fetchedAt"]
    Invalidate --> Done["返回合并后的 Map"]
    AdvanceFetchedAt --> Done
```

**图表来源**
- [src/lib/steam-profiles.ts:20-200](file://src/lib/steam-profiles.ts#L20-L200)

**章节来源**
- [src/lib/steam-profiles.ts:20-200](file://src/lib/steam-profiles.ts#L20-L200)
- [src/db/schema/steam-profiles.ts:1-20](file://src/db/schema/steam-profiles.ts#L1-L20)

### (3) Steam Profile Migration 完整流程
根据运维文档与脚本实现，资料迁移包含以下阶段与安全边界：

| 阶段 | 工具/职责 | 说明 |
| --- | --- | --- |
| 诊断 | `pnpm db:steam-profile:remediation` | 在 `REPEATABLE READ READ ONLY` 事务中检查重复、格式无效的 Steam64，输出 `migrationReady` 标志。 |
| 补齐缓存 | `pnpm db:steam-profile:backfill` → `pnpm db:steam-profile:backfill --apply` | 先 dry run，确认后再写生产；只更新已成功解析的官方资料缓存。 |
| 回读覆盖率 | `pnpm db:steam-profile:coverage` | 核对活跃用户的 current primary Steam64 是否均存在于 `steam_profiles`。 |
| 运行时刷新 | 定时任务 `refresh-steam-profiles` | 仅刷新当前 active primary；历史或在 Demo 中观察到的 Steam64 不参与 6 小时全量刷新。 |

- 前提条件：
  - 受控运维终端运行，本地以 `DATABASE_URL` 指向隔离 loopback 库；回填需配置 `STEAM_API_KEY`。
  - 生产环境只读场景要求 `RIVALHUB_DB_TARGET=production` 且 `RIVALHUB_PROTECTED_READ_ONLY_TARGET=production`。
  - 生产写入额外要求 `RIVALHUB_PROTECTED_WRITE_TARGET=production`，并在写入前设置环境变量 `RIVALHUB_STEAM_PROFILE_WRITE_CONFIRM=I_UNDERSTAND_STEAM_PROFILE_CACHE_WRITE`。
- 失败回退：
  - Provider 不可用时，已有 primary 保持 last-known-good；新设/更换 primary 则 fail closed。
  - Operator review / cache-miss 路径（如 Demo review）按需批量 fetch；Provider 失败或未找到时优雅降级，不阻塞管理员审核，不影响比赛身份验证裁定。
- 进度查询：
  - `inspectionSteamProfileCoverage` 产出 `coveragePercent` 与 `ready`（missingProfiles===0 为 ready）；失败时 `assertSteamProfileCoverage` 抛出明确信息。
  - Remediation 报告含 `migrationReady: duplicates.rows.length === 0 && invalid.rows.length === 0`。

```mermaid
stateDiagram-v2
    [*] --> 预检诊断
    预检诊断 --> 补齐缓存 : remediation.ready=true
    预检诊断 --> 等待修复 : migrationReady=false
    补齐缓存 --> 覆盖率核验 : backfill --apply
    覆盖率核验 --> 已完成 : coveragePercent==100
    覆盖率核验 --> 补齐缓存 : missingProfiles>0
    已完成 --> [*]
    等待修复 --> [*]
```

**图表来源**
- [docs/operations/steam-profile-migration.md:1-53](file://docs/operations/steam-profile-migration.md#L1-L53)
- [scripts/db/steam-profile-remediation.ts:20-118](file://scripts/db/steam-profile-remediation.ts#L20-L118)
- [scripts/db/steam-profile-backfill.ts:60-133](file://scripts/db/steam-profile-backfill.ts#L60-L133)
- [scripts/db/steam-profile-coverage.ts:16-110](file://scripts/db/steam-profile-coverage.ts#L16-L110)

**章节来源**
- [docs/operations/steam-profile-migration.md:1-53](file://docs/operations/steam-profile-migration.md#L1-L53)
- [scripts/db/steam-profile-backfill.ts:1-133](file://scripts/db/steam-profile-backfill.ts#L1-L133)
- [scripts/db/steam-profile-coverage.ts:1-110](file://scripts/db/steam-profile-coverage.ts#L1-L110)
- [scripts/db/steam-profile-remediation.ts:1-118](file://scripts/db/steam-profile-remediation.ts#L1-L118)
- [src/app/api/cron/refresh-steam-profiles/route.ts:1-16](file://src/app/api/cron/refresh-steam-profiles/route.ts#L1-L16)

### (4) Identity 合并时如何校验 SteamID 唯一性并避免重复绑定
- 统一冲突面：
  - `loadGameplayIdentityRows` 联合查询 `users.steam64`（primary）与 `user_gameplay_steam_ids.steam64`（alias），任一映射冲突都视为风险。
  - `resolveGameplayIdentityRows` 一旦发现同一 Steam64 指向多个 userId，即抛出 `INTERNAL_ERROR` 并 fail closed，绝不任意选择一个。
- 前置校验：
  - `assertSteam64Available` 内部调用 `findSteam64Conflict`；冲突时抛出 `ErrorCode.STEAM_PROFILE_CONFLICT`。
  - `changePrimarySteam64InTx` 在写入前先加锁 `pg_advisory_xact_lock(hashtextextended(...))`，然后再次 `assertSteam64Available`。
- 幂等与历史保护：
  - `recordGameplaySteamIdentityInTx` 对 `(userId, steam64, active)` 做一次 `LIMIT 1` 判断，已存在则返回幂等（`created=false`）。
  - 用户更换当前 Steam64 时，旧值在同一事务中保留为 active 历史身份（provenance=`profile_change`），避免丢失溯源。
- 结合 DB 约束：
  - `users.steam64` 具备 partial unique index（只对 `status='active' AND steam64 IS NOT NULL`）与 17 位数字正则约束 `users_steam64_shape_check`。
  - `steam_profiles.steam64` 是主键且有 shape check。
  - `user_gameplay_steam_ids` 的 active 记录在同一 Steam64 上唯一，状态流转受 shape check 与外键保护。

```mermaid
flowchart TD
    Enter(["变更/绑定 Steam64"]) --> LockTx["事务内申请 advisory 锁"]
    LockTx --> CheckShape{"是否为 17 位数字?"}
    CheckShape -- 否 --> FailValidation["VALIDATION_FAILED"]
    CheckShape -- 是 --> Conflict["findSteam64Conflict(excludeSelf)"]
    Conflict --> Found{"检测到其他用户绑定?"}
    Found -- 是 --> ConflictError["STEAM_PROFILE_CONFLICT"]
    Found -- 否 --> Idempotent{"同一用户同一 identity 已存在?"}
    Idempotent -- 是 --> NoOp["幂等跳过"]
    Idempotent -- 否 --> InsertHistory["如变更则保留旧值作为历史身份"]
    InsertHistory --> UpdatePrimary["写入 new primary steam64"]
    UpdatePrimary --> Finish(["返回 previous/new steam64"])
```

**图表来源**
- [src/lib/identity/gameplay-steam.ts:135-200](file://src/lib/identity/gameplay-steam.ts#L135-L200)
- [src/lib/identity/gameplay-steam.ts:222-415](file://src/lib/identity/gameplay-steam.ts#L222-L415)
- [docs/operations/steam-profile-migration.md:12-24](file://docs/operations/steam-profile-migration.md#L12-L24)

**章节来源**
- [src/lib/identity/gameplay-steam.ts:36-437](file://src/lib/identity/gameplay-steam.ts#L36-L437)
- [docs/operations/steam-profile-migration.md:1-53](file://docs/operations/steam-profile-migration.md#L1-L53)

### (5) 错误分类与降级策略
- 错误分类（`ErrorCode`）：
  - `STEAM_PROVIDER_UNAVAILABLE`：Steam 服务暂不可用（默认提示“暂时无法连接 Steam，请稍后重试。”）。
  - `STEAM_PROFILE_CONFLICT`：该 Steam64 ID 已关联其他账户（默认提示“请联系管理员处理。”）。
  - `STEAM_PROFILE_NOT_FOUND`：未找到该 Steam 账号（默认提示“请检查 Steam64 ID 是否填写正确。”）。
- 降级策略：
  - `getSteamPlayerSummaries` 返回 `unconfigured` 时不抛错，调用方继续渲染可用数据。
  - HTTP 非 `ok`（特别是 429/5xx）记作 `failed`，上层在缓存命中情况下仍可直接返回 cached data。
  - `loadOrFetchSteamProfiles` 在 catch/provider 失败时直接返回已有缓存，不会阻塞管理员审核链路。
  - `lookupAndCacheSteamProfile` 在 provider 不可用或找不到用户时返回 `{ status: "unavailable" | "not_found" }`。
  - `updateProfile` 中将数据库唯一约束违规（`users_active_steam64_unique` 与 `user_gameplay_steam_ids_active_steam64_unique`）转换为 `STEAM_PROFILE_CONFLICT` 动作错误。

```mermaid
flowchart TD
    Call(["调用方发起查询/绑定"]) --> Status{"返回 status"}
    Status -- "ok" --> UseData["使用返回的数据"]
    Status -- "unconfigured" --> Graceful["记录 provider.unconfigured 并返回可用缓存"]
    Status -- "failed" --> Retry["记录 http_failure / captureException（可能 retryable）"]
    Status -- "not_found" --> Fallback["提示用户在 Steam Community 核查地址"]
    Status -- "unavailable" --> CacheOnly["仅返回本地缓存"]
```

**图表来源**
- [src/lib/steam.ts:44-113](file://src/lib/steam.ts#L44-L113)
- [src/lib/steam-profiles.ts:150-200](file://src/lib/steam-profiles.ts#L150-L200)
- [src/lib/errors.ts:20-40](file://src/lib/errors.ts#L20-L40)
- [src/lib/errors.ts:130-145](file://src/lib/errors.ts#L130-L145)
- [src/actions/account.ts:185-221](file://src/actions/account.ts#L185-L221)

**章节来源**
- [src/lib/errors.ts:1-172](file://src/lib/errors.ts#L1-L172)
- [src/lib/steam.ts:44-113](file://src/lib/steam.ts#L44-L113)
- [src/lib/steam-profiles.ts:150-200](file://src/lib/steam-profiles.ts#L150-L200)
- [src/actions/account.ts:185-221](file://src/actions/account.ts#L185-L221)

## 依赖分析

```mermaid
graph LR
    A["account.ts"] --> B["steam-profiles.ts"]
    B --> C["steam.ts"]
    B --> D["steam-profiles.schema"]
    B --> E["errors.ts"]
    B --> F["external-url.ts"]
    G["identity-steam.ts"] --> D
    H["refresh-steam-profiles/route.ts"] --> B
    I["steam-profile-backfill.ts"] --> C
    I --> B
    J["steam-profile-coverage.ts"] --> D
    K["steam-profile-remediation.ts"] --> D
    L["identity-merge-preflight.ts"] --> G
```

**图表来源**
- [src/actions/account.ts:150-221](file://src/actions/account.ts#L150-L221)
- [src/lib/steam-profiles.ts:1-200](file://src/lib/steam-profiles.ts#L1-L200)
- [src/lib/steam.ts:1-113](file://src/lib/steam.ts#L1-L113)
- [src/lib/identity/gameplay-steam.ts:1-437](file://src/lib/identity/gameplay-steam.ts#L1-L437)
- [src/app/api/cron/refresh-steam-profiles/route.ts:1-16](file://src/app/api/cron/refresh-steam-profiles/route.ts#L1-L16)
- [scripts/db/steam-profile-backfill.ts:1-133](file://scripts/db/steam-profile-backfill.ts#L1-L133)
- [scripts/db/steam-profile-coverage.ts:1-110](file://scripts/db/steam-profile-coverage.ts#L1-L110)
- [scripts/db/steam-profile-remediation.ts:1-118](file://scripts/db/steam-profile-remediation.ts#L1-L118)
- [scripts/db/identity-merge-preflight.ts:1-56](file://scripts/db/identity-merge-preflight.ts#L1-L56)

## 性能与限流考虑
- 限频（Rate Limiting）：
  - Steam Web API 侧的 429 会被 `http_failure` 事件捕捉并标记 `retryable: true`，由上游调度器决定重试。
  - 批大小限制为 100，避免一次拉取过多 ID 触发配额。
  - 邮件发信另有冷却窗口与每小时 5 封上限（属通用错误分类项 `EMAIL_SEND_RATE_LIMITED`，非 Steam API 但同属对外限频范畴）。
- 超时（Timeout）：
  - 默认 3 秒超时，适合短连接的 headless 服务端环境，避免长耗请求堆积。
- 缓存与失效：
  - `steam_profiles` 提供跨请求、跨请求的 profile 缓存；公共主页与玩家名称统计通过 tag 失效（见 `cache-invalidation.md`）。
  - 变更后通过 `updatePublicStatsTag("identity","all")`、`updatePublicPlayerTag(userId)`、`updatePublicStatsPlayerNames()` 控制可见面。
- 并发控制：
  - `changePrimarySteam64InTx` / `recordGameplaySteamIdentityInTx` 使用 advisory lock 与 `SELECT ... FOR UPDATE` 防止并发冲突；`loadGameplayIdentityRows` 在内存中对结果做合并与判重。

**章节来源**
- [src/lib/steam.ts:44-113](file://src/lib/steam.ts#L44-L113)
- [src/lib/steam-profiles.ts:20-200](file://src/lib/steam-profiles.ts#L20-L200)
- [src/lib/identity/gameplay-steam.ts:222-415](file://src/lib/identity/gameplay-steam.ts#L222-L415)
- [docs/operations/cache-invalidation.md:1-32](file://docs/operations/cache-invalidation.md#L1-L32)

## 故障排查指南
- DNS / CDN 拉取失败：
  - 现象：`response.ok` 为 false 或网络层异常；`provider.steam.http_failure`、`provider.steam.unconfigured`、`provider.steam.failure` 等观测指标上升。
  - 建议：核对代理/出口 IP 是否可达 `api.steampowered.com`；确认出站 DNS；观察 `HTTP status` 是否在 5xx/429 区间。
- SteamGuard 限制：
  - 常见表现为 429/无权限访问个人资料。需在 Steam 账号开启“允许通过 API 访问个人资料”。
- 个人资料公开等级不足：
  - 若 Steam 个人资料为私密，API 返回 `personaname` 为空或 profile 不可用，会落入 `not_found` 分支。应引导用户在 Steam 社区中将个人资料设置为公开。
- 密钥缺失或无效：
  - `process.env.STEAM_API_KEY` 未设置时返回 `unconfigured`；应在服务端配置。
- 头像/资料不同步：
  - 使用 `pnpm db:steam-profile:coverage` 检查覆盖率；必要时先 dry run 再执行 `pnpm db:steam-profile:backfill --apply`。
- Identity 冲突：
  - 看到 `STEAM_PROFILE_CONFLICT`，通常是 Steam64 已被其它账户占用的结果；可使用 `identity-merge-preflight` 预检影响范围后再执行归并。

[本节为通用排障经验总结，不直接分析具体源码片段]

## 结论
本集成围绕“安全封装、严格校验、优雅降级、可观测治理”的原则构建：HTTP 层以 `STEAM_API_KEY` 鉴权并显式超时、批大小与可重试信号；数据层以 `steam_profiles` 承载官方画像与头像；业务层通过 `gameplay-steam.ts` 实现统一的 SteamID 唯一性校验与冲突闭环；运维侧提供三件套（remediation → backfill → coverage）及定时任务 `refresh-steam-profiles`，形成完整的迁移与生命周期管理链路。在遇到限频、权限、DNS/Cdn 失败、SteamGuard 与隐私等级问题时，可通过错误码、观测事件与只读诊断脚本快速定位与恢复。

[本节为总结陈述，不直接分析具体源码片段]