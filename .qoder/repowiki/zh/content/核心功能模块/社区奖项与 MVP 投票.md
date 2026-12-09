# 社区奖项与 MVP 投票

<cite>
**本文档引用的文件**
- [service.ts](file://src/lib/community-awards/service.ts)
- [data.ts](file://src/lib/community-awards/data.ts)
- [policy.ts](file://src/lib/community-awards/policy.ts)
- [progress.ts](file://src/lib/community-awards/progress.ts)
- [read-model.ts](file://src/lib/community-awards/read-model.ts)
- [mvp.ts](file://src/lib/matches/mvp.ts)
- [community-awards.ts](file://src/actions/community-awards.ts)
- [community-award-options.ts](file://src/actions/community-award-options.ts)
- [captains.ts](file://src/actions/captains.ts)
- [public-captain-voting.ts](file://src/actions/public-captain-voting.ts)
</cite>

## 目录

1. [简介](#简介)
2. [项目结构](#项目结构)
3. [核心组件](#核心组件)
4. [架构总览](#架构总览)
5. [组件详细分析](#组件详细分析)
6. [依赖关系分析](#依赖关系分析)
7. [新增社区奖项流程](#新增社区奖项流程)
8. [投票计数不一致的核对方法](#投票计数不一致的核对方法)
9. [性能考量](#性能考量)
10. [故障排查指南](#故障排查指南)
11. [结论](#结论)

## 简介

本文档面向 RivalHub 社区奖项与 MVP 投票功能的技术文档，覆盖以下维度：

- **奖项生命周期与配置**：从提交、审核、补充说明、证据核验、结果结算到撤回的全链路状态机。
- **评选政策**：`canSettleCommunityAward` 判定"已获奖 / 未获奖 / 取消"的结算条件、选手资格校验与封顶规则。
- **进度统计与只读模型**：`getCommunityAwardProgress` 提供赛季阶段完成事实，`read-model.ts` 暴露候选人集合与公开可见性判定。
- **MVP 投票**：按比赛维度的 MvP 选票读取、过期结算（scheduler 负责）以及队长按比赛锁定与重复投检查。
- **队长投票入口**：管理员视角的确认、队长排序与退票；公开视角的候选者与当前投票人快照。
- **前端动作层**：Next.js Server Action 作为统一入口，承担参数校验、鉴权、事务封装与路径重验证。

目标读者既包括需要扩展新奖项的后端开发者，也包括需要核对数据一致性的运营人员。

## 项目结构

社区奖项相关代码集中在 `src/lib/community-awards` 目录下，Action 位于 `src/actions`，MVP 逻辑位于 `src/lib/matches`，队长按组职责划分清晰：

```mermaid
graph TB
    subgraph "前端调用入口 (actions)"
        A1["community-awards.ts"]
        A2["community-award-options.ts"]
        A3["captains.ts"]
        A4["public-captain-voting.ts"]
    end

    subgraph "领域服务 (lib/community-awards)"
        S1["service.ts"]
        D1["data.ts"]
        P1["policy.ts"]
        PR["progress.ts"]
        RM["read-model.ts"]
    end

    subgraph "比赛模块 (lib/matches)"
        MV["mvp.ts"]
    end

    subgraph "数据库"
        DB[("PostgreSQL")]
    end

    A1 --> S1
    A2 --> D1
    A3 --> DB
    A4 --> RM

    S1 --> P1
    S1 --> PR
    S1 --> RM
    D1 --> P1
    D1 --> PR
    D1 --> RM

    S1 --> DB
    D1 --> DB
    MV --> DB
```

**图表来源**
- [service.ts:1-200](file://src/lib/community-awards/service.ts#L1-L200)
- [data.ts:1-200](file://src/lib/community-awards/data.ts#L1-L200)
- [policy.ts:1-33](file://src/lib/community-awards/policy.ts#L1-L33)
- [progress.ts:1-55](file://src/lib/community-awards/progress.ts#L1-L55)
- [read-model.ts:1-75](file://src/lib/community-awards/read-model.ts#L1-L75)
- [mvp.ts:1-142](file://src/lib/matches/mvp.ts#L1-L142)
- [community-awards.ts:1-80](file://src/actions/community-awards.ts#L1-L80)
- [community-award-options.ts:1-28](file://src/actions/community-award-options.ts#L1-L28)
- [captains.ts:1-60](file://src/actions/captains.ts#L1-L60)
- [public-captain-voting.ts:1-42](file://src/actions/public-captain-voting.ts#L1-L42)

**Section sources**
- [service.ts:1-200](file://src/lib/community-awards/service.ts#L1-L200)
- [data.ts:1-200](file://src/lib/community-awards/data.ts#L1-L200)
- [policy.ts:1-33](file://src/lib/community-awards/policy.ts#L1-L33)

## 核心组件

### 服务层（service.ts）

`service.ts` 是社区奖项的全部写操作的权威实现，所有写路径均通过 `TxDb` 事务执行，并统一通过 `writeAuditInTx` 写入审计日志。

- **`assertCommunityAwardsEnabledInTx`**：以 `for("update")` 行锁锁定 `seasons` 记录，检查赛季是否存在且启用了社区奖能力。
- **`lockAwardInTx`**：先行锁 `communityAwards` 记录，再调用上述断言，保证并发下不会同时修改同一奖项。
- **`submitCommunityAwardInTx`**：插入 `communityAwards`，初始状态为待审核，审计 action 为 `community_award.submit`。
- **`reviseCommunityAwardInTx`**：仅发起人可修改，状态需为 `pending_review` 或 `rejected`，重置审核标记。
- **`updateApprovedCommunityAwardDetailsInTx`**：仅对 `approved` 状态的奖项开放名称/奖品/补充说明更新。
- **`reviewCommunityAwardInTx`**：管理员将奖项改为 `approved` 或 `rejected`，写入审核人与时间。
- **`requestCommunityAwardSupplementInTx`**：在 `pending_review` 状态下要求发起人补充说明。
- **`withdrawCommunityAwardInTx`**：发起人可将奖项置为 `withdrawn`，仅允许尚未产生结果的奖项。
- **`addCommunityAwardEvidenceInTx`**：仅在 `approved` 时接受证据，校验 `matchId` 属于当前赛事、`candidateUserId` 属于候选人集合。
- **`configureCommunityAwardInTx`**：配置 `recipientPolicy` / `recipientLimit` / `settlementPolicy` / `settlementStageKey`，并通过 `assertVersion` 做乐观锁。
- **`verifyCommunityAwardEvidenceInTx`**：管理员或发起人核验证据为 `eligible` / `ineligible`，并递增 `resultVersion`。
- **`resolveCommunityAwardInTx`**：结算最终结果，清空并重建 `communityAwardRecipients`，写入结果人、原因与时间戳。
- **`reparentCommunityAwardRecipientsInTx`**：身份合并时迁移获奖者归属，不重新判定资格。

**Section sources**
- [service.ts:1-250](file://src/lib/community-awards/service.ts#L1-L250)
- [service.ts:251-644](file://src/lib/community-awards/service.ts#L251-L644)

### 数据与只读模型（data.ts、read-model.ts）

`data.ts` 定义了两个关键模型：

- **`CommunityAwardModel`**：包含奖项基础字段、获奖者列表、策略版本、证据列表等。
- **`CommunityAwardAdminSummary`**：面向管理台的精简摘要，含 `evidenceCount`、`eligibleEvidenceCount`、`settlementReady`、`nonAwardingReady`。

暴露的主要函数：

| 函数 | 用途 |
| --- | --- |
| `getAdminCommunityAwardBoardSummaries` | 读取全部奖项摘要与阶段列表，不含证据体与作用域选项 |
| `getAdminCommunityAwardDetail` | 读取单个奖项完整详情（含证据），用于编辑页面 |
| `getPublicCommunityAwardBoardData` | 公开端可见的奖项集合，按 `PUBLIC_COMMUNITY_AWARD_STATUSES` 过滤 |
| `getCommunityAwardFormOptions` | 表单下拉选项：候选人 + 可选匹配 |
| `getAdminCommunityAwardBoardData` | 后台看板数据（带证据、候选人、匹配、阶段） |

`read-model.ts` 提供：

- **`PUBLIC_COMMUNITY_AWARD_STATUSES`**：仅 `approved`、`awarded`、`not_awarded`、`cancelled` 及已审核过的 `withdrawn` 可见。
- **`isPublicCommunityAward`**：判定某个奖项是否对当前用户公开。
- **`getSeasonAwardCandidates`**：联合 `users`、`steamProfiles`、`seasonRegistrations`、`competitionEntries`、`eventRosterMembers` 得出候选人集合。

**Section sources**
- [data.ts:1-200](file://src/lib/community-awards/data.ts#L1-L200)
- [data.ts:201-634](file://src/lib/community-awards/data.ts#L201-L634)
- [read-model.ts:1-75](file://src/lib/community-awards/read-model.ts#L1-L75)

### 评选政策（policy.ts）

`policy.ts` 是唯一集中定义结算判定的模块，被 `data.ts`、`progress.ts`、`service.ts` 共同引用。

`canSettleCommunityAward(policy, progress, status, recipients, eligibleCandidateIds)` 的规则：

- `cancelled` 永远允许（便于事后运维修正）。
- `season_complete`：赛季必须完成。
- `play_in_complete`：资格赛必须完成。
- `stage_complete`：结算阶段键必须在 `completedStageKeys` 中。
- `event_verified`：非 `not_awarded` 时需要至少一名获奖者，且所有获奖者都已在 `eligibleCandidateIds` 中。

**Section sources**
- [policy.ts:1-33](file://src/lib/community-awards/policy.ts#L1-L33)

### 进度统计（progress.ts）

`getCommunityAwardProgress` 是"权威完成事实"读取器，不使用已物化的比赛子集：

- 读取 `seasons.status`、`competitionTemplate`、`stagePlan`。
- 读取 `competitionQualificationRuns.completedAt` 得到 `playInComplete`。
- 读取 `majorStageRuns` 并配合 `parseMajorRunSnapshot` 判断每阶段是否完成：瑞士制满 5 轮即为完成，单败淘汰以决赛 runId 为准。
- 返回 `stages`、`seasonComplete`（major 以 final 状态为 `confirmed`，否则看 `finished` / `archived`）、`playInComplete`、`completedStageKeys`。

**Section sources**
- [progress.ts:1-55](file://src/lib/community-awards/progress.ts#L1-L55)

### MVP 投票（mvp.ts）

`mvp.ts` 处理单场比赛的 MvP 票：

- **`readMatchMvpResults(matchId)`**：按 `playerUserId` 聚合，无绑定用户时用 `playerName` 保留历史。
- **`readMatchMvpPanelResults(matchId, viewerUserId)`**：额外返回当前观众自己投出的原始名字。
- **`settleExpiredMatchMvpVotes(now?, database?)`**：由 scheduler 调用的落盘结算，锁定顺序为赛季 → 比赛，跳过已获胜或未到截止时间的比赛，每次最多处理 100 场。若最高票者为有效 `playerUserId`，则写入 `matches.mvpWinnerUserId` 并审计 `match.mvp.settle`。

```mermaid
flowchart TD
    Start(["scheduler 触发 settleExpiredMatchMvpVotes"]) --> QueryCutoff["按 completedAt 切分计算 cutoff<br/>筛选 finished 且 mvpWinnerUserId 为空"]
    QueryCutoff --> ForEach{"遍历候选比赛"}
    ForEach --> LockSeason["for update 锁定 seasons（skipLocked）"]
    LockSeason --> SeasonFound{"赛季仍存在？"}
    SeasonFound -->|否| Skip["跳过"]
    SeasonFound -->|是| LockMatch["for update 锁定 matches（skipLocked）"]
    LockMatch --> MatchValid{"状态 finished<br/>且 winner 为空<br/>且 completedAt <= cutoff？"}
    MatchValid -->|否| Next["下一条"]
    MatchValid -->|是| ReadResults["readMatchMvpResults 取最高票者"]
    ReadResults --> HasWinner{"有 playerUserId？"}
    HasWinner -->|否| Next
    HasWinner -->|是| Update["写入 mvpWinnerUserId<br/>审计 match.mvp.settle"]
    Update --> Next
    Next --> ForEach
    ForEach --> Done(["返回 processed/settled/affectedMatches/failures"])
```

**图表来源**
- [mvp.ts:1-142](file://src/lib/matches/mvp.ts#L1-L142)

**Section sources**
- [mvp.ts:1-142](file://src/lib/matches/mvp.ts#L1-L142)

### 队长投票入口

#### 管理员动作（captains.ts）

`captains.ts` 暴露队长按比赛的完整操作流：

- **`castVote`**：用 `for("share", { of: seasons })` 先锁定赛季，再以 `for("no key update")` 取 voter，再查 candidate；通过 `validateCaptainVote` 判定重复、资格、名额等约束；插入 `captainVotes` 后审计 `captain.cast_vote`。唯一冲突回退码为 `vote_duplicate`。
- **`retractVote`**：仅当 `hasCaptainVoting` 且 `status === "voting"` 时才允许删除。
- **`confirmCaptains`**：管理员确认队长名单，期间调用 `lockGameplayIdentityWriteInTx` 防止身份合并破坏选举结果。

#### 公开数据读取（public-captain-voting.ts）

`readPublicCaptainVoting(seasonSlug)`：

1. 通过 `getPublicOrAuthorizedDraftSeason` 校验赛季存在且启用 `hasCaptainVoting`。
2. 并行调用 `getPublicCaptainVotingData` 与 `getUserSession`。
3. 通过 `getCaptainVotingViewer(data, session?.userId ?? null)` 得到当前投票人快照。
4. 返回 `{ candidates, votes, currentVoter, seasonStatus }`。

**Section sources**
- [captains.ts:1-200](file://src/actions/captains.ts#L1-L200)
- [public-captain-voting.ts:1-42](file://src/actions/public-captain-voting.ts#L1-L42)

### 前端动作层

#### community-awards.ts

该文件是所有社区奖项动作的统一入口，职责分层如下：

| 动作函数 | 职责 |
| --- | --- |
| `submitCommunityAward` | 解析 input、校验赛季、提交社区奖并重验证 `/{slug}/community-awards` 与 `/admin/{slug}/community-awards` |
| `reviseCommunityAward` | 仅修改待审核/被退回的奖项 |
| `updateApprovedCommunityAwardDetails` | 更新已公开奖项的名称、奖品、补充说明 |
| `reviewCommunityAward` | 管理员批准/拒绝，传入 `auditActorId(admin)` |
| `requestCommunityAwardSupplement` | 管理员要求补充说明 |
| `withdrawCommunityAward` | 发起人撤回 |
| `addCommunityAwardEvidence` | 提交候选证据，校验 `videoUrl` 为合法 HTTP URL |
| `resolveCommunityAward` | 管理员记录结算结果 |
| `configureCommunityAward` | 配置结奖规则，需传 `expectedVersion` |
| `verifyCommunityAwardEvidence` | 校验是否为本奖发起人或赛事管理员后核验证据 |

通用辅助 `awardAndAdminOrThrow`：先查奖项取 `seasonId`，再查赛季取 `slug`，最后 `requireSeasonAdmin`，任一缺失抛错。`revalidateAwards(slug)` 统一刷新前后端缓存路径。

#### community-award-options.ts

`loadCommunityAwardOptions` 只做轻量加载：解析 slug、登录校验、取得赛季并确认 `hasCommunityAwards`，然后调用 `getCommunityAwardFormOptions(db, season.id, normalizeStagePlan(season.stagePlan))` 返回候选人与匹配选项。

**Section sources**
- [community-awards.ts:1-352](file://src/actions/community-awards.ts#L1-L352)
- [community-award-options.ts:1-28](file://src/actions/community-award-options.ts#L1-L28)

## 架构总览

整个社区奖项与 MVP 投票遵循典型的 **"Action → Service → Data/Read-model → Policy/Progress → DB"** 分层：

```mermaid
graph LR
    UI["前端页面"] --> ACT["Server Actions<br/>community-awards.ts / community-award-options.ts"]
    ACT --> AUTH["鉴权与参数校验<br/>requireAuth / zod"]
    AUTH --> TX["db.transaction(tx => ...)"]
    TX --> SVC["service.ts 业务方法"]
    SVC --> POL["policy.ts canSettleCommunityAward"]
    SVC --> PRG["progress.ts getCommunityAwardProgress"]
    SVC --> RM["read-model.ts 候选人/可见性"]
    SVC --> DB[("PostgreSQL<br/>communityAwards / evidence / recipients")]
    DATA["data.ts 模型与投影"] --> POL
    DATA --> PRG
    DATA --> RM
    DATA --> DB
    MV["mvp.ts"] --> DB
    CAPT["captains.ts / public-captain-voting.ts"] --> DB
```

**图表来源**
- [service.ts:1-200](file://src/lib/community-awards/service.ts#L1-L200)
- [data.ts:1-200](file://src/lib/community-awards/data.ts#L1-L200)
- [policy.ts:1-33](file://src/lib/community-awards/policy.ts#L1-L33)
- [progress.ts:1-55](file://src/lib/community-awards/progress.ts#L1-L55)
- [read-model.ts:1-75](file://src/lib/community-awards/read-model.ts#L1-L75)
- [mvp.ts:1-142](file://src/lib/matches/mvp.ts#L1-L142)
- [community-awards.ts:1-100](file://src/actions/community-awards.ts#L1-L100)
- [community-award-options.ts:1-28](file://src/actions/community-award-options.ts#L1-L28)
- [captains.ts:1-60](file://src/actions/captains.ts#L1-L60)
- [public-captain-voting.ts:1-42](file://src/actions/public-captain-voting.ts#L1-L42)

## 组件详细分析

### 奖项生命周期状态机

社区奖项的核心是一个受严格保护的状态机。任意写操作都必须通过 `lockAwardInTx` 获取行锁，确保同一奖项不会被并发修改。

```mermaid
stateDiagram-v2
    [*] --> pending_review : "submitCommunityAwardInTx"
    pending_review --> approved : "reviewCommunityAwardInTx"
    pending_review --> rejected : "reviewCommunityAwardInTx"
    rejected --> pending_review : "reviseCommunityAwardInTx"
    approved --> awarded : "resolveCommunityAwardInTx"
    approved --> not_awarded : "resolveCommunityAwardInTx"
    approved --> cancelled : "resolveCommunityAwardInTx"
    approved --> withdrawn : "withdrawCommunityAwardInTx"
    pending_review --> withdrawn : "withdrawCommunityAwardInTx"
    awarded --> cancelled : "resolveCommunityAwardInTx"
    not_awarded --> cancelled : "resolveCommunityAwardInTx"
    cancelled --> withdrawn : "withdrawCommunityAwardInTx"
    note right of approved : "可 addEvidenceInTx / configure / verifyEvidence"
```

**图表来源**
- [service.ts:60-120](file://src/lib/community-awards/service.ts#L60-L120)
- [service.ts:120-250](file://src/lib/community-awards/service.ts#L120-L250)
- [service.ts:251-320](file://src/lib/community-awards/service.ts#L251-L320)

### 结算时机判定流程

```mermaid
flowchart TD
    Start(["canSettleCommunityAward(policy, progress, status, recipients, eligible)"]) --> IsCancelled{"status == 'cancelled' ?"}
    IsCancelled -->|是| AllowTrue["返回 true"]
    IsCancelled -->|否| Switch{"查看 settlementPolicy"}
    Switch -->|season_complete| CheckSeason["seasonComplete 为真"]
    Switch -->|play_in_complete| CheckPlayIn["playInComplete 为真"]
    Switch -->|stage_complete| CheckStage["completedStageKeys 包含 settlementStageKey"]
    Switch -->|event_verified| CheckEvent{"status == 'not_awarded' ?"}
    CheckEvent -->|是| EventNA["seasonComplete 为真"]
    CheckEvent -->|否| EventAll["recipients 非空 且 每个都在 eligibleCandidateIds 中"]
    CheckSeason --> End(["返回布尔值"])
    CheckPlayIn --> End
    CheckStage --> End
    EventNA --> End
    EventAll --> End
    AllowTrue --> End
```

**图表来源**
- [policy.ts:1-33](file://src/lib/community-awards/policy.ts#L1-L33)

**Section sources**
- [policy.ts:1-33](file://src/lib/community-awards/policy.ts#L1-L33)

### 证据提交与核验序列图

```mermaid
sequenceDiagram
    participant Front as "前端"
    participant Action as "community-awards.addCommunityAwardEvidence"
    participant Tx as "db.transaction"
    participant Svc as "service.addCommunityAwardEvidenceInTx"
    participant DB as "PostgreSQL"

    Front->>Action: awardId / candidateUserId / matchId / explanation / videoUrl
    Action->>Action: zod 校验 + isHttpUrl 校验
    Action->>Tx: requireAuth + findFirst
    Tx->>Svc: lockAwardInTx
    Svc->>DB: SELECT FOR UPDATE communityAwards
    DB-->>Svc: 奖项记录
    alt matchId 给定
        Svc->>DB: 校验 match 属于当前赛事
    end
    alt candidateUserId 给定
        Svc->>DB: 查询候选人集合
    end
    Svc->>DB: INSERT communityAwardEvidence
    Svc->>DB: writeAuditInTx("community_award.evidence.submit")
    Svc-->>Tx: {seasonId, evidenceId}
    Tx-->>Action: ok({ evidenceId })
    Action->>Action: revalidateAwards(slug)
```

**图表来源**
- [community-awards.ts:221-260](file://src/actions/community-awards.ts#L221-L260)
- [service.ts:280-360](file://src/lib/community-awards/service.ts#L280-L360)

**Section sources**
- [community-awards.ts:201-352](file://src/actions/community-awards.ts#L201-L352)
- [service.ts:251-360](file://src/lib/community-awards/service.ts#L251-L360)

### 队长投票与退票序列图

```mermaid
sequenceDiagram
    participant Front as "前端"
    participant Cast as "captains.castVote"
    participant Tx as "db.transaction"
    participant Svc as "loadLockedVoteContext"
    participant Validator as "validateCaptainVote"
    participant DB as "PostgreSQL"

    Front->>Cast: CastVoteInput
    Cast->>Cast: castVoteSchema.safeParse
    Cast->>Tx: requireAuth + transaction
    Tx->>Svc: loadLockedVoteContext
    Svc->>DB: SELECT FOR SHARE seasons + FOR NO KEY UPDATE seasonRegistrations
    Svc->>DB: 查找 candidate
    Svc-->>Tx: { season, voter, candidate }
    Tx->>Validator: validateCaptainVote(...)
    Validator-->>Tx: errorCode 或 undefined
    alt 非法
        Tx-->>Cast: throw AppError(errorCode)
    else 合法
        Tx->>DB: INSERT captainVotes
        DB-->>Tx: vote id
        Tx->>DB: writeAuditInTx("captain.cast_vote")
    end
    Note over Cast,Front: 唯一冲突捕获 -> VOTE_DUPLICATE
```

**图表来源**
- [captains.ts:60-160](file://src/actions/captains.ts#L60-L160)

**Section sources**
- [captains.ts:1-200](file://src/actions/captains.ts#L1-L200)

## 依赖关系分析

```mermaid
graph TD
    CAW["community-awards.ts"] --> SVC["service.ts"]
    CAO["community-award-options.ts"] --> DATA["data.ts"]
    CAP["captains.ts"] --> VALID["validators/vote.ts"]
    CAP --> RULES["captains/rules.ts"]
    CAP --> DATA_CAP["captains/data.ts"]
    PUBCAP["public-captain-voting.ts"] --> PUBLICSEASON["data/public-seasons.ts"]
    PUBCAP --> DATA_CAP2["captains/data.ts"]

    SVC --> POL["policy.ts"]
    SVC --> PRG["progress.ts"]
    SVC --> RM["read-model.ts"]
    DATA --> POL
    DATA --> PRG
    DATA --> RM

    SVC --> SCHEMA["db/schema"]
    DATA --> SCHEMA
    CAP --> SCHEMA
    MV["mvp.ts"] --> SCHEMA

    PRG --> MAJORRUN["major/run-snapshot.ts"]
    RM --> PUBLICID["players/public-identity.ts"]
```

**图表来源**
- [service.ts:1-20](file://src/lib/community-awards/service.ts#L1-L20)
- [data.ts:1-30](file://src/lib/community-awards/data.ts#L1-L30)
- [policy.ts:1-5](file://src/lib/community-awards/policy.ts#L1-L5)
- [progress.ts:1-10](file://src/lib/community-awards/progress.ts#L1-L10)
- [read-model.ts:1-15](file://src/lib/community-awards/read-model.ts#L1-L15)
- [community-awards.ts:1-30](file://src/actions/community-awards.ts#L1-L30)
- [community-award-options.ts:1-15](file://src/actions/community-award-options.ts#L1-L15)
- [captains.ts:1-40](file://src/actions/captains.ts#L1-L40)
- [public-captain-voting.ts:1-20](file://src/actions/public-captain-voting.ts#L1-L20)
- [mvp.ts:1-10](file://src/lib/matches/mvp.ts#L1-L10)

**Section sources**
- [community-awards.ts:1-30](file://src/actions/community-awards.ts#L1-L30)
- [service.ts:1-20](file://src/lib/community-awards/service.ts#L1-L20)
- [data.ts:1-30](file://src/lib/community-awards/data.ts#L1-L30)

## 新增社区奖项流程

以下是向 RivalHub 新增一个社区奖项的标准流程，涵盖所有参与的文件与关键校验点：

1. **启用赛季能力**：确保 `seasons.hasCommunityAwards` 为真；`assertCommunityAwardsEnabledInTx` 会在后端兜底校验。
2. **提交社区奖**：前端调用 `submitCommunityAward`（`community-awards.ts`），内部校验 `name`（1–160）、`condition`（1–3000）、`prize`（1–1000）、`supplementaryNote`（≤3000），并 `requireAuth`。成功后写入 `communityAwards`，初始状态 `pending_review`，审计 action 为 `community_award.submit`。
3. **管理台审核**：管理员调用 `reviewCommunityAward`，状态进入 `approved`（通过后公众可见）或 `rejected`（可被发起人修订）。
4. **补充信息**：若被退回，发起人调用 `reviseCommunityAwardInTx`，重置 `reviewedByUserId` 与 `reviewedAt` 后再审。
5. **提交候选证据**：`addCommunityAwardEvidenceInTx` 要求奖项状态为 `approved`，`matchId` 必须满足 `officialMatchCondition()` 且属于当前赛季，`candidateUserId` 必须存在于 `getSeasonAwardCandidates` 的结果集。
6. **核验证据**：`verifyCommunityAwardEvidenceInTx` 仅允许管理员或本奖发起人对证据打 `eligible` / `ineligible`，并递增 `resultVersion`。
7. **配置结算策略**：`configureCommunityAwardInTx` 校验 `recipientPolicy` 与 `recipientLimit` 的组合合法性，`settlementPolicy` 选择必须是正式阶段之一，并通过 `assertVersion(expectedVersion)` 做乐观锁。
8. **结算结果**：`resolveCommunityAwardInTx` 校验获奖名单与状态匹配、无重复、都属于候选人集合，再通过 `canSettleCommunityAward` 判定是否到达结算时机，最后写回 `communityAwardRecipients` 并审计。
9. **撤回**：发起人可在 `pending_review` / `approved` 时调用 `withdrawCommunityAwardInTx`，状态置为 `withdrawn`，但已产生结果的奖项不允许撤回。

```mermaid
flowchart TD
    Submit["submitCommunityAward"] --> Pending["pending_review"]
    Pending --> Review{"reviewCommunityAward"}
    Review --> Approved["approved"]
    Review --> Rejected["rejected"]
    Rejected --> Revise["reviseCommunityAwardInTx"]
    Revise --> Pending
    Approved --> Evidence["addCommunityAwardEvidenceInTx"]
    Evidence --> Verify["verifyCommunityAwardEvidenceInTx"]
    Verify --> Configure["configureCommunityAwardInTx"]
    Configure --> Settle["resolveCommunityAwardInTx"]
    Settle --> Awarded["awarded"]
    Settle --> NotAwarded["not_awarded"]
    Settle --> Cancelled["cancelled"]
    Pending --> Withdraw["withdrawCommunityAwardInTx"]
    Approved --> Withdraw
    Withdraw --> Withdrawn["withdrawn"]
```

**图表来源**
- [community-awards.ts:60-100](file://src/actions/community-awards.ts#L60-L100)
- [service.ts:60-120](file://src/lib/community-awards/service.ts#L60-L120)
- [service.ts:280-420](file://src/lib/community-awards/service.ts#L280-L420)
- [service.ts:420-644](file://src/lib/community-awards/service.ts#L420-L644)

**Section sources**
- [community-awards.ts:1-352](file://src/actions/community-awards.ts#L1-L352)
- [service.ts:1-644](file://src/lib/community-awards/service.ts#L1-L644)
- [data.ts:1-634](file://src/lib/community-awards/data.ts#L1-L634)

## 投票计数不一致的核对方法

当"界面显示的票数"与"底层真实票数"不一致时，按以下步骤逐一核对。所有方法都基于实际可用函数。

### 一、社区奖项的证据计数不一致

1. **核对证据条数**：调用 `getAdminCommunityAwardBoardSummaries`，其内部 `loadEvidenceRows` 会返回 `evidenceCount` 与 `eligibleEvidenceCount`（通过 SQL `count(*) filter (where verificationStatus = 'eligible')` 计算）。
2. **核对候选人集合**：`eligibleCandidateIds` 是通过 `eligibleCandidateIds` 函数直接扫描 `communityAwardEvidence` 表中 `verificationStatus = 'eligible'` 且 `candidateUserId` 非空的所有候选 ID。
3. **核对结算就绪标志**：`settlementReady` 与 `nonAwardingReady` 均调用 `canSettleCommunityAward(row, progress, ...)` 二次判定，若两者显示矛盾，重点检查 `settlementPolicy` 与 `progress.completedStageKeys` 是否匹配。
4. **核对结果版本**：`resultVersion` 每次证据核验（`verifyCommunityAwardEvidenceInTx`）或结算都会自增；前端提交时必须附带当前 `resultVersion`，否则会收到 `VALIDATION_FAILED` 错误。

### 二、MVP 票数不一致

1. **公共聚合视图**：`readMatchMvpResults(matchId)` 使用 `groupBy(playerUserId, playerName 分支)` 加 `count(*)`，并按 `count DESC → min(createdAt) ASC → playerUserId ASC` 排序，因此并列时按最早票决定先后。
2. **面板视图对比**：`readMatchMvpPanelResults(matchId, viewerUserId)` 额外返回 `viewerPlayerName`，可用于确认"我投了谁"与公共排名是否一致。注意未绑定玩家的票按名字聚合，玩家改名后会保持原名字但不合并为新 ID。
3. **结算结果比对**：`matches.mvpWinnerUserId` 是调度器 `settleExpiredMatchMvpVotes` 写入的唯一终局字段；若字段为空但已有有效票，说明尚未达到 `MVP_DEADLINE_MS` 或比赛 `completedAt` 晚于 cutoff。
4. **超时结算批量范围**：`settleExpiredMatchMvpVotes` 每次最多取 100 条，批次间可能不同步，出现延迟属预期行为；可通过 `affectedMatches` 观察哪些比赛被处理。

### 三、队长投票计数不一致

1. **按报名记录隔离**：`captainVotes` 的主约束为 `voter_registration_id` + `candidate_registration_id` 组合唯一，重复投票会被数据库拦截为 `vote_duplicate`。
2. **双重检查点**：应用层先用 `count()` 查询 `existingVoteCount` 再用 `findFirst` 查询 `existingVote`，二者同时通过 `validateCaptainVote`；若只有一方成功（如并发竞态），走 PostgreSQL 唯一冲突分支返回 `VOTE_DUPLICATE`。
3. **权限与状态隔离**：`retractVote` 仅允许 `status === "voting"`，否则抛 `VOTING_CLOSED`。
4. **去重展示**：`getCaptainVotingViewer` 与 `getPublicCaptainVotingData` 会合并候选与现有票，前端应以其返回值为准而非自行计数。

### 四、通用核对方针表

| 现象 | 优先核查点 | 对应实现 |
| --- | --- | --- |
| 社区奖证据条数不符 | `evidenceCount` vs `eligibleEvidenceCount` | `getAdminCommunityAwardBoardSummaries` |
| 结算按钮灰掉 | `settlementReady` / `nonAwardingReady` | `canSettleCommunityAward` + `getCommunityAwardProgress` |
| MVP 榜单与自己的票不一致 | `viewerPlayerName` vs `votes[].count` | `readMatchMvpPanelResults` |
| MVP 无获奖人 | `matches.mvpWinnerUserId` 是否为空、`completedAt` 是否超过 cutoff | `settleExpiredMatchMvpVotes` |
| 队长投票报重复 | PostgreSQL 唯一约束冲突 | `CAST_VOTE_UNIQUE_CONSTRAINT` |
| 队长投票无法撤销 | 赛季状态不是 `voting` | `retractVote` 前置检查 |

**Section sources**
- [data.ts:60-200](file://src/lib/community-awards/data.ts#L60-L200)
- [mvp.ts:1-142](file://src/lib/matches/mvp.ts#L1-L142)
- [captains.ts:60-200](file://src/actions/captains.ts#L60-L200)
- [policy.ts:1-33](file://src/lib/community-awards/policy.ts#L1-L33)

## 性能考量

本节为通用指导，不涉及具体源码分析。

- **行锁顺序固定**：所有写路径均以"赛季 → 奖项"或"赛季 → voter/candidate"的顺序申请锁，避免死锁；MVP 结算中刻意保持"先赛季、后比赛"的锁定顺序，并在持有赛季锁的同时释放非阻塞工作进程准入。
- **乐观锁**：`configureCommunityAwardInTx`、`verifyCommunityAwardEvidenceInTx`、`resolveCommunityAwardInTx` 均检查 `resultVersion`，并发误写会失败而非静默覆盖。
- **批量限制**：`settleExpiredMatchMvpVotes` 限制单次 100 条，避免长事务拖垮数据库。
- **一次性聚合**：`loadAdminCommunityAwardBoardData` 使用 `Promise.all` 并行拉取奖项、证据、候选、匹配、进度与接收者，减少往返。
- **只读模型隔离**：`data.ts` 与 `read-model.ts` 只做查询，不持有任何写状态，便于高频渲染场景复用。
- **重验证粒度**：`revalidateAwards(slug)` 仅刷新两条社区奖路由，避免全站失效。

## 故障排查指南

### 常见错误码与触发位置

| 错误码 | 典型触发点 | 处理建议 |
| --- | --- | --- |
| `SEASON_NOT_FOUND` | 赛季不存在或未启用社区奖 | 确认 `seasons.id` 有效且 `hasCommunityAwards` 为真 |
| `SEASON_CAPABILITY_DISABLED` | `assertCommunityAwardsEnabledInTx` 检测到关闭能力 | 联系运营开启社区奖能力 |
| `SEASON_INVALID_STATUS` | 状态机不允许的转移（如对 `archived` 提交） | 检查奖项当前状态与目标状态组合 |
| `FORBIDDEN` | 非发起人访问修订/撤回/核验 | 确认调用者身份与奖项 `submittedByUserId` |
| `VALIDATION_FAILED` | 人数超出上限、版本号冲突、URL 非法、不在候选人集合 | 检查输入与前端携带的 `expectedVersion` |
| `NOT_FOUND` | 奖项/证据/报名信息不存在 | 确认 ID 与关联赛季匹配 |
| `VOTE_DUPLICATE` | 队长按同一候选人重复投票 | 提示用户已投过；服务端已安全降级 |
| `VOTING_CLOSED` | 非 `voting` 状态尝试撤票 | 等待投票结束或重新开启 |

### 调试建议

- **查看审计日志**：所有写操作都通过 `writeAuditInTx` 留下 `action`、`actorId`、`targetId`、`meta`，可按 `community_award.*` 前缀检索变更历史。
- **核对 resultVersion**：任何更新都需要传入最新 `resultVersion`，拿到 `VALIDATION_FAILED` 应先刷新页面再重试。
- **核对公开可见性**：`isPublicCommunityAward` 会放行 `withdrawn` 但 `reviewedAt` 为空的记录，只有经审核后才会永久公开。
- **核对赛程阶段**：`settlementPolicy === "stage_complete"` 时的 `settlementStageKey` 必须落在 `progress.stages` 中，否则会抛 `请选择本届正式阶段。`

**Section sources**
- [service.ts:1-644](file://src/lib/community-awards/service.ts#L1-L644)
- [community-awards.ts:1-352](file://src/actions/community-awards.ts#L1-L352)
- [read-model.ts:1-75](file://src/lib/community-awards/read-model.ts#L1-L75)
- [data.ts:201-634](file://src/lib/community-awards/data.ts#L201-L634)

## 结论

RivalHub 社区奖项与 MVP 投票通过清晰的分层设计实现了高可靠性的计票与结算：

- `service.ts` 承担了全部状态机逻辑，所有写路径强制事务 + 行锁 + 审计日志 + 乐观锁。
- `policy.ts` 把"何时可结算"这一易变规则集中在一处，供管理与只读侧统一消费。
- `progress.ts` 只读权威赛程事实，不与物化视图耦合。
- `data.ts` 与 `read-model.ts` 提供幂等的投影与表单选项。
- MVP 与队长投票分别按比赛与按团队维度独立落地，互不干扰。
- Action 层对外只暴露经过 Zod 校验的接口，并把鉴权、异常与缓存刷新内聚。

新增一个社区奖项只需沿"提交 → 审核 → 证据 → 核验 → 配置 → 结算 → 撤回"的路径依次调用对应 Action，并确保 `expectedVersion` 与实际 `resultVersion` 同步即可。遇到计数不一致时，优先对照上文"投票计数不一致的核对方法"逐项定位。