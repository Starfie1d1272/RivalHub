# 社区竞猜（Community Bet）

<cite>
**本文引用的文件**
- [domain.ts](file://src/lib/bet/domain.ts)
- [admission.ts](file://src/lib/bet/admission.ts)
- [policy.ts](file://src/bet/policy.ts)
- [operations.ts](file://src/lib/bet/operations.ts)
- [option-entity.ts](file://src/lib/bet/option-entity.ts)
- [list-query.ts](file://src/lib/bet/list-query.ts)
- [ledger-contract.json](file://src/lib/bet/ledger-contract.json)
- [ledger-publication.ts](file://src/lib/bet/ledger-publication.ts)
- [ledger-presentation.ts](file://src/lib/bet/ledger-presentation.ts)
- [pool.ts](file://src/lib/bet/pool.ts)
- [resolution.ts](file://src/lib/bet/resolution.ts)
- [facts.ts](file://src/lib/bet/facts.ts)
- [free-ranking.ts](file://src/lib/bet/free-ranking.ts)
- [account-data.ts](file://src/lib/bet/account-data.ts)
- [match-support.ts](file://src/lib/bet/match-support.ts)
- [receipt-read.ts](file://src/lib/bet/receipt-read.ts)
- [board-read.ts](file://src/lib/bet/board-read.ts)
- [board-stages.ts](file://src/lib/bet/board-stages.ts)
- [catalog-contract.json](file://src/lib/bet/catalog-contract.json)
- [relief.ts](file://src/lib/bet/relief.ts)
- [read-access.ts](file://src/lib/bet/read-access.ts)
</cite>

## 目录

1. [引言](#引言)
2. [项目结构](#项目结构)
3. [核心组件](#核心组件)
4. [架构总览](#架构总览)
5. [盘口生命周期详解](#盘口生命周期详解)
6. [详细组件分析](#详细组件分析)
7. [依赖关系分析](#依赖关系分析)
8. [性能与并发考虑](#性能与并发考虑)
9. [故障排查指南](#故障排查指南)
10. [结论](#结论)
11. [附录：关键数据模型](#附录关键数据模型)

## 引言

RivalHub 的「社区竞猜」模块以赛季和赛事为范围，围绕比赛、BP 阶段和单图构建可下注的市场。它不是单纯的排行榜或预测功能，而是包含准入校验、资金账本、奖池分配、幂等结算、公开指标和救济机制的完整闭环。

按照业务复杂性，本模块可以理解为三条链路中最复杂的一环：

1. **领域与事实输入**：把比赛、地图、Ban/Pick 结果、击杀统计转换成盘口的事实和锁定状态。
2. **操作与列表**：过滤、分组、分页展示所有市场，并根据当前用户做选项实体解析、名单限制与资金检查。
3. **资金与结算**：用不可变发布契约保护账本发布能力，使用整数值、无抽成的对分法奖池，并通过 `revision` 实现幂等结算。

整个流程从浏览比赛榜单开始，经过过滤与分组，查看市场详情后接受名单限制检查，完成下注；随后市场进入锁定状态，外部结果完成后进行幂等结算，账本更新，榜单随之刷新。

## 项目结构

社区竞猜的核心逻辑位于 `src/lib/bet`。前端展示层对应 `src/components/bet`，动作接口通过 `src/actions/bet.ts` 暴露。数据库模式定义在 `src/db/schema`，相关表包括 `betMarkets`、`betOptions`、`betStakes`、`betAccounts`、`betLedger`、`betSettlements` 等。

```mermaid
graph TB
    subgraph "公开入口"
        BoardRead["榜单读取<br/>board-read"]
        BoardStages["榜单阶段聚合<br/>board-stages"]
        ReadAccess["访问控制<br/>read-access"]
    end

    subgraph "领域层"
        Domain["领域事实<br/>domain"]
        Types["类型定义<br/>types"]
        Admission["准入限制<br/>admission"]
        Policy["下注政策<br/>policy"]
    end

    subgraph "操作层"
        Operations["操作列表与查询<br/>operations"]
        ListQuery["前端页面查询<br/>list-query"]
        OptionEntity["选项实体解析<br/>option-entity"]
        MatchSupport["队伍支持度<br/>match-support"]
    end

    subgraph "资金层"
        Pool["奖池分配<br/>pool"]
        Receipt["下单回执<br/>receipt-read"]
        AccountData["账户数据<br/>account-data"]
        LedgerContract["账本发布契约<br/>ledger-contract"]
        LedgerPublication["发布能力<br/>ledger-publication"]
        LedgerPresentation["账本标签拼装<br/>ledger-presentation"]
    end

    subgraph "结算与公开数据"
        Facts["赛事事实载入<br/>facts"]
        Resolution["选项结算映射<br/>resolution"]
        FreeRanking["免费预测榜单<br/>free-ranking"]
        CatalogContract["指标契约<br/>catalog-contract"]
        Relief["救济策略<br/>relief"]
    end

    BoardRead --> Facts
    BoardRead --> AccountData
    BoardStages --> BoardRead
    BoardRead --> MatchSupport
    Operations --> ListQuery
    Operations --> Options["选项与匹配规则"]
    OptionEntity --> Types
    Admission --> Operations
    AccountData --> LedgerPresentation
    AccountData --> Pool
    LedgerPublication --> LedgerContract
    Resolution --> Domain
    Facts --> Domain
    FreeRanking --> AccountData
    Relief --> AccountData
```

**图表来源**

- [board-read.ts:1-128](file://src/lib/bet/board-read.ts#L1-L128)
- [board-stages.ts:1-37](file://src/lib/bet/board-stages.ts#L1-L37)
- [domain.ts:1-174](file://src/lib/bet/domain.ts#L1-L174)
- [operations.ts:1-79](file://src/lib/bet/operations.ts#L1-L79)
- [pool.ts:1-54](file://src/lib/bet/pool.ts#L1-L54)
- [resolution.ts:1-31](file://src/lib/bet/resolution.ts#L1-L31)
- [facts.ts:1-245](file://src/lib/bet/facts.ts#L1-L245)

**本节来源**

- [board-read.ts:1-128](file://src/lib/bet/board-read.ts#L1-L128)
- [domain.ts:1-174](file://src/lib/bet/domain.ts#L1-L174)
- [operations.ts:1-79](file://src/lib/bet/operations.ts#L1-L79)

## 核心组件

| 组件 | 职责 | 关键输出 |
|---|---|---|
| [types.ts](file://src/lib/bet/types.ts) | 定义 `MarketType`、`BetSubject`、`BetState`、市场 DTO、比赛 DTO 与排行榜行类型 | 全部读写层共享的类型契约 |
| [domain.ts](file://src/lib/bet/domain.ts) | 定义 `EventFact` 与 `MarketFactInput`；提供 `subjectMatches`、`marketIsLocked`、`resolveBetFact` | 盘口主题匹配、锁定判定与结算事实 |
| [admission.ts](file://src/lib/bet/admission.ts) | 检查参赛队伍名单成员是否被允许下注 | 冲突原因字符串或 `null` |
| [policy.ts](file://src/lib/bet/policy.ts) | 固定积分政策和半回合中位数赔率线生成 | 初始积分、补给积分、样本下限、回退赔率线、BO 系列赔率线 |
| [operations.ts](file://src/lib/bet/operations.ts) | 解析操作页查询并按组、状态、分类和关键字排序分页 | 操作分组、总数、总页数、本页分组 |
| [option-entity.ts](file://src/lib/bet/option-entity.ts) | 把市场选项键映射到只读公开实体 | `team`、`player` 或 `null` |
| [list-query.ts](file://src/lib/bet/list-query.ts) | 解析 `view`、`matchSort`、`unpredicted`、`match`，并生成稳定链接 | 页面导航参数与安全返回地址 |
| [pool.ts](file://src/lib/bet/pool.ts) | 按账户聚合投注，计算负彩方资金向中奖者按小数分配的返还额 | 账户到最终回报金额映射 |
| [receipt-read.ts](file://src/lib/bet/receipt-read.ts) | 在事务中查找回执，并校验请求标识与投入内容一致 | `unconfirmed` 或 `committed` |
| [account-data.ts](file://src/lib/bet/account-data.ts) | 读取账户余额、利润、已结算市场数、排名和历史流水 | 账户视图、排行榜与用户流水 |
| [facts.ts](file://src/lib/bet/facts.ts) | 加载赛事、选手、官方成绩、击杀统计、阵容就绪情况 | `EventFact`、地图、Ban/Pick 及阵容快照 |
| [board-read.ts](file://src/lib/bet/board-read.ts) | 组合公开统计、免费预测和社区竞猜数据 | 统一快照 |
| [board-stages.ts](file://src/lib/bet/board-stages.ts) | 异步聚合公共缓存和私有只读事务快照 | 兜底路径与公共统计补充 |
| [free-ranking.ts](file://src/lib/bet/free-ranking.ts) | 合并免费预测命中率和社区竞猜财务排名 | 三种排序下的公共榜单 |
| [match-support.ts](file://src/lib/bet/match-support.ts) | 读取某场比赛 `match_winner` 市场的下注总额 | 按队伍选项汇总的资金 |
| [ledger-publication.ts](file://src/lib/bet/ledger-publication.ts) | 根据冻结发布的契约判断能否创建账本 | 发布能力布尔值 |
| [ledger-presentation.ts](file://src/lib/bet/ledger-presentation.ts) | 把内部 `kind`、阶段和结算状态转换为中文文本 | 面向用户的收支原因标签 |
| [catalog-contract.json](file://src/lib/bet/catalog-contract.json) | 定义公开指标的构建契约 | 对外报表字段和版本 |
| [relief.ts](file://src/lib/bet/relief.ts) | 计算低保资格、可用额度与今日领取状态 | `BetReliefDTO` |
| [read-access.ts](file://src/lib/bet/read-access.ts) | 校验赛季是否存在、是否为大乱斗模板，并在草案期要求管理员身份 | 公开可读赛季或错误 |

**本节来源**

- [types.ts:1-116](file://src/lib/bet/types.ts#L1-L116)
- [domain.ts:1-174](file://src/lib/bet/domain.ts#L1-L174)
- [admission.ts:1-16](file://src/lib/bet/admission.ts#L1-L16)
- [policy.ts:1-20](file://src/lib/bet/policy.ts#L1-L20)
- [operations.ts:1-79](file://src/lib/bet/operations.ts#L1-L79)
- [option-entity.ts:1-13](file://src/lib/bet/option-entity.ts#L1-L13)
- [list-query.ts:1-43](file://src/lib/bet/list-query.ts#L1-L43)
- [pool.ts:1-54](file://src/lib/bet/pool.ts#L1-L54)
- [receipt-read.ts:1-40](file://src/lib/bet/receipt-read.ts#L1-L40)
- [account-data.ts:1-243](file://src/lib/bet/account-data.ts#L1-L243)
- [facts.ts:1-245](file://src/lib/bet/facts.ts#L1-L245)
- [board-read.ts:1-128](file://src/lib/bet/board-read.ts#L1-L128)
- [board-stages.ts:1-37](file://src/lib/bet/board-stages.ts#L1-L37)
- [free-ranking.ts:1-160](file://src/lib/bet/free-ranking.ts#L1-L160)
- [match-support.ts:1-31](file://src/lib/bet/match-support.ts#L1-L31)
- [ledger-publication.ts:1-8](file://src/lib/bet/ledger-publication.ts#L1-L8)
- [ledger-presentation.ts:1-19](file://src/lib/bet/ledger-presentation.ts#L1-L19)
- [catalog-contract.json](file://src/lib/bet/catalog-contract.json)
- [relief.ts:1-77](file://src/lib/bet/relief.ts#L1-L77)
- [read-access.ts:1-25](file://src/lib/bet/read-access.ts#L1-L25)

## 架构总览

下图描述一次完整的用户侧请求如何流经访问控制、事实读取、列表过滤、下注准入、奖池分配、账单记录与榜单更新。

```mermaid
sequenceDiagram
    participant 用户 as "用户浏览器"
    participant 榜单阶段 as "board-stages"
    participant 榜单读取 as "board-read"
    participant 事实力 as "facts"
    participant 账户数据 as "account-data"
    participant 匹配支持 as "match-support"
    participant 准入 as "admission"
    participant 回执 as "receipt-read"
    participant 核算 as "pool"
    participant 账本 as "account-data 与 ledger"

    用户->>榜单阶段: "打开比赛竞猜榜"
    榜单阶段->>榜单读取: "并行获取公共统计与私有快照"
    榜单读取->>事实力: "加载官方成绩、地图与阵容"
    事实力-->>榜单读取: "EventFact、MapFact、VetoFact"
    榜单读取->>账户数据: "读取当前用户账户与历史流水"
    账户数据-->>榜单读取: "余额、利润、已结算数量"
    榜单读取->>匹配支持: "读取 match_winner 公开支持度"
    匹配支持-->>榜单读取: "各队伍下注总额"
    榜单阶段-->>用户: "统一榜单界面"
    用户->>准入: "提交投注"
    准入-->>用户: "名单限制或继续"
    用户->>回执: "通过 requestId 确认已写入订单"
    回执-->>用户: "unconfirmed 或 committed"
    账户数据->>核算: "按账户聚合投注并对分奖池"
    核算-->>账户数据: "账户回报金额"
    账户数据-->>用户: "更新余额与领奖排行"
```

**图表来源**

- [board-stages.ts:1-37](file://src/lib/bet/board-stages.ts#L1-L37)
- [board-read.ts:1-128](file://src/lib/bet/board-read.ts#L1-L128)
- [facts.ts:1-245](file://src/lib/bet/facts.ts#L1-L245)
- [account-data.ts:1-243](file://src/lib/bet/account-data.ts#L1-L243)
- [match-support.ts:1-31](file://src/lib/bet/match-support.ts#L1-L31)
- [admission.ts:1-16](file://src/lib/bet/admission.ts#L1-L16)
- [receipt-read.ts:1-40](file://src/lib/bet/receipt-read.ts#L1-L40)
- [pool.ts:1-54](file://src/lib/bet/pool.ts#L1-L54)

## 盘口生命周期详解

### 领域模型与事实输入

`EventFact` 是赛事实例的事实投影，包含队伍 ID 数组、选手 ID 数组、是否已开始、冠军以及击杀明细。`MarketFactInput` 则把市场类型、主题、赔率线、作废时间、比赛、地图、Ban/Pick 和事件事实聚合在一起。

| 字段 | 含义 |
|---|---|
| `entryIds` | 该场赛事中的参赛队伍 ID |
| `playerIds` | 可用于 `top_fragger` 的选手 ID |
| `started` | 赛事是否已进入比赛流程 |
| `champion` | 已确定的冠军或空值 |
| `kills` | 按选手统计的击杀数组 |
| `type` | 市场类型 |
| `subject` | 主题类型 |
| `line` | `total_rounds` 或 `over_under` 的赔率线 |
| `voidedAt` | 人为或自动作废时间 |
| `match` | 比赛级事实 |
| `maps` | 地图级事实 |
| `veto` | Ban/Pick 事实 |
| `event` | 事件级事实 |

`BetSubject` 支持四类主题：

1. `event`：整场赛事或赛季级别。
2. `match`：具体某一场比赛，携带队伍对位、Run ID、BO 形式和地图池。
3. `map`：固定地图实例，附带地图 ID、顺序与名称。
4. `map_slot`：BO 形式下的第 N 张地图槽位，不绑定具体地图 ID。

**本节来源**

- [domain.ts:1-174](file://src/lib/bet/domain.ts#L1-L174)
- [types.ts:1-116](file://src/lib/bet/types.ts#L1-L116)

### 主题匹配规则

`subjectMatches` 是主题与事实之间的桥梁：

- `event` 主题无条件匹配。
- 通用部分委托给 `matchSubjectMatches`；当主题是 `match` 时还会传入 `veto`。
- `map` 主题要求地图 ID、地图名和地图顺序完全一致。
- `map_slot` 主题要求地图顺序为正整数，并且不超过 BO 形式中的最大地图数。
- 其它无效主题直接拒绝。

这一函数同时承担市场有效性判断和责任边界划分：任何不能匹配的主题都被视为市场不存在，后续结算将走作废路径。

**本节来源**

- [domain.ts:1-174](file://src/lib/bet/domain.ts#L1-L174)

### 盘口锁定判定树

`marketIsLocked` 的短路判定顺序如下：

```mermaid
flowchart TD
    Start(["进入锁定判定"]) --> VoidedOrMismatch{"是否已作废<br/>或主题不匹配？"}
    VoidedOrMismatch -->|"是"| Locked["锁定"]
    VoidedOrMismatch -->|"否"| EventCheck{"主题是赛事？"}
    EventCheck -->|"是"| EventCondition{"已开始<br/>或队伍不一致<br/>或 top_fragger 选手不一致？"}
    EventCondition -->|"是"| Locked
    EventCondition -->|"否"| NotLocked1["未锁定"]
    EventCheck -->|"否"| MatchKind{"主题是比赛？"}
    MatchKind -->|"是"| VetoPrediction["调用比赛预测锁定"]
    VetoPrediction --> LockDecision1{"是否预测禁止且为 veto_？"}
    LockDecision1 -->|"是"| Locked
    LockDecision1 -->|"否"| ContinueMatch
    MatchKind -->|"否"| ForfeitOrStatus{"弃权或结束/取消？"}
    ForfeitOrStatus -->|"是"| Locked
    ForfeitOrStatus -->|"否"| VetoRule{"主题属于 BP 类型？"}
    VetoRule -->|"是"| VetoTiming{"已有 Ban/Pick 或比赛开始？"}
    VetoTiming -->|"是"| Locked
    VetoTiming -->|"否"| MapSeriesCheck
    ForfeitOrStatus -->|"否"| MapSeriesCheck{"地图组系列已完？"}
    MapSeriesCheck -->|"是"| Locked
    MapSeriesCheck -->|"否"| MapSlotRule{"主题是 map_slot？"}
    MapSlotRule -->|"是"| SlotProgress{"更高顺序地图已开始/结束<br/>或第一张地图已开始？"}
    SlotProgress -->|"是"| Locked
    SlotProgress -->|"否"| MapRule
    MapSlotRule -->|"否"| MapRule{"主题是 map？"}
    MapRule -->|"是"| MapProgress{"更高顺序地图已开始/结束<br/>或第一张地图已结束/已开始？"}
    MapProgress -->|"是"| Locked
    MapProgress -->|"否"| MatchStarted{"比赛已开始？"}
    MatchStarted -->|"是"| Locked
    MatchStarted -->|"否"| NotLocked2["未锁定"]
```

**图表来源**

- [domain.ts:1-174](file://src/lib/bet/domain.ts#L1-L174)

锁定判定的设计目标是把“用户还能下注”的时间窗口精确限定在结果不可变之前。对于地图槽位和地图主题，会优先比较 `mapOrder`；对于 `event` 主题，除了开赛时间还会同步检查队伍与选手集合是否与创建时保持一致。

**本节来源**

- [domain.ts:1-174](file://src/lib/bet/domain.ts#L1-L174)

### 盘口解析与结果映射

`resolveBetFact` 返回一个三类结果的 `MarketResolutionFact`：`pending`、`void`、`confirmed`。

| 盘口 | 解析行为 |
|---|---|
| `champion` | 需要 `event.champion`，否则保持待定 |
| `top_fragger` | 取击杀最高者的全部用户 ID |
| `match_winner` | 使用比赛胜负判定结果 |
| `exact_score` | 以比分字符串作为获胜键 |
| `map_winner` / `map_slot` 的总分盘 | 需要地图已完成且有确定比分，再与赔率线比较 |
| `total_rounds` | 以双方回合总和的两倍与赔率线比较 |
| `veto_present` | 仅在 `bo3`、地图池数量为七个且互不相同时保留 |
| `veto_decider` | 按 BO 形式的决胜局顺序取出最后一张 ban 掉的地图 |
| `veto_first` | 按顺序取出第一张 ban 掉的地图 |
| 作废或主题不匹配 | 直接返回 `void` |
| 结果不可用 | 返回 `pending` |

`confirmed` 结果会把获胜键集合与原始事实序列化进 `revision`，使最终答案具备审计可追溯性。若获胜键中没有对应市场选项，选项结算阶段会抛出异常，避免凭空宣布中奖。

**本节来源**

- [domain.ts:1-174](file://src/lib/bet/domain.ts#L1-L174)
- [resolution.ts:1-31](file://src/lib/bet/resolution.ts#L1-L31)

### 准入与政策

#### 队伍名单限制

`betRosterRestriction` 只拦截非赛事主题的投注：如果当前用户属于某支队伍的历史当前阵容，并且该队伍的 entryId 出现在盘口主题中，则返回禁止原因。`event` 主题不受此限制，因为赛事盘不是针对特定队伍的对赌。

这个函数由公共能力和资金准入共同复用，因此同一份冲突规则不会在两个位置出现分歧。

#### 下注政策

`BET_POLICY` 定义了初始积分、阶段补给积分、最少回合样本数与回退赔率线。`roundLineTwice` 优先使用近期样本，样本不足时使用历史样本；两者都不够时回退到固定赔率线。返回值被限制在合法区间内，并用半回合中位数减去一形成封顶赔率线。`seriesLineTwice` 把 `bo3` 映射为 5，`bo5` 映射为 7，避免直接依赖玩家手动输入的硬上限。

这些数值是产品层面的冻结常量；修改它们不影响已存在的市场赔率线。

**本节来源**

- [admission.ts:1-16](file://src/lib/bet/admission.ts#L1-L16)
- [policy.ts:1-20](file://src/lib/bet/policy.ts#L1-L20)

### 操作与列表

`BET_GROUPS` 定义为“赛事、比赛、BP、单图”。`parseBetOperationsQuery` 负责清理搜索词、白名单过滤状态和分类，并把非法页码归一到第 1 页。

`betOperationsList` 的处理步骤：

1. 去重出比赛分组，并为没有比赛归属的赛事盘分配特殊标题。
2. 每个分组内保存市场数组，同时根据状态、分类、赛程阶段和关键词进行过滤。
3. 先将包含开放或锁定市场的组排在前面。
4. 同组之间按 `scheduledAt` 的自然序保持稳定排列。
5. `id.localeCompare` 作为最终稳定器，保证刷新不跳动。
6. 按固定每页 10 条进行切片，并返回总页数。

**本节来源**

- [operations.ts:1-79](file://src/lib/bet/operations.ts#L1-L79)

### 选项实体与只读聚合

`betOptionEntity` 只在主题确实包含相应键时才产出公开实体：

| 市场类型 | 条件 | 公开实体 |
|---|---|---|
| `top_fragger` | 主题是赛事且玩家 ID 匹配 | `player` |
| `champion`、`match_winner`、`map_winner` | 团队 ID 在主题中 | `team` |
| 其他 | — | `null` |

`list-query.ts` 维护五个视图：`open`、`mine`、`settled`、`event`、`leaderboard`、`records`。`open` 默认排序为比赛开始时间升序，其余默认为降序。`safeBetReturn` 不仅验证本地路由，还白名单放行四个参数，并额外校验 `match` 是否为合法的 GUID。

**本节来源**

- [option-entity.ts:1-13](file://src/lib/bet/option-entity.ts#L1-L13)
- [list-query.ts:1-43](file://src/lib/bet/list-query.ts#L1-L43)

### 资金账本发布契约与展示

`ledger-contract.json` 是发布能力的冻结契约。`ledger-publication.ts` 把它整体冻结，只暴露 `canPublishBetRelief()`，从而避免运行时误改版本号。只有契约中 `publisherVersion >= 1` 时才能发放低保。

`ledger-presentation.ts` 把内部流水类型翻译成面向用户的中文文本，并特别处理 `reversal` 和 `refunded` 两类场景，说明官方赛后更正以及退款触发条件。

**本节来源**

- [ledger-contract.json](file://src/lib/bet/ledger-contract.json)
- [ledger-publication.ts:1-8](file://src/lib/bet/ledger-publication.ts#L1-L8)
- [ledger-presentation.ts:1-19](file://src/lib/bet/ledger-presentation.ts#L1-L19)

### 资金池

`distributePool` 是一个无抽成、整数值的双边对分算法：

1. 按账户聚合投注，不允许同一账户同时下注多个选项。
2. 累计中奖方总投注额和非中奖方总投注额。
3. 若无获胜方、中奖方资金为零，或全仓都属于中奖方，原额退还。
4. 否则每笔中奖投注获得本金加上 `(stake × losingPool) / winningPool`。
5. 剩余整数部分按剩余金额从高到低分配；相等时按账号字母序保证确定性。

这种实现适合社区竞猜这类不涉及第三方资金的平台：用户无法通过多选项下注套利，账本也不需要维护小数精度和佣金分摊。

**本节来源**

- [pool.ts:1-54](file://src/lib/bet/pool.ts#L1-L54)

### 开奖与幂等结算

`MarketResolutionFact` 是领域层唯一的结果契约，由 RivalHub 确认。原始外部提供者结果不是本契约的直接内容。

`resolveMarketOptions` 的行为要点：

- `void` 转为 `refunded`。
- `pending` 保持 `pending`。
- `confirmed` 必须存在至少一个候选获胜项，并且获胜键必须落在当前市场选项之内。
- 最终 `winningOptionIds` 使用选项 ID，并按 ID 排序，便于数据库落库和客户端稳定渲染。

`revision` 字段既充当幂等令牌，也承载最终事实的 JSON 表示。相同 `revision` 再次结算不应改变最终结果，这是排查重复结算或回放失败时的第一定位点。

**本节来源**

- [resolution.ts:1-31](file://src/lib/bet/resolution.ts#L1-L31)

### 榜单与公开数据

`facts.ts` 加载赛季信息、官方成绩、地图、Ban/Pick、选手击杀统计和阵容就绪标志。只有在参选者数量和资格轮次满足要求时，才认定参赛者就绪；只有赛前状态和参赛名单全部就绪后，才导出当前阵容选手。

`free-ranking.ts` 把免费预测命中和社区竞猜财务数据合并为一个人口基线，分别按利润、命中数和命中率三个维度排序。命中数排名要求至少一次有效判定，而准确率排名使用独立的动态分层逻辑。利润排名保留现有财务排行榜的排名值，保证与资金实际一致。

`account-data.ts` 通过最近有效的结算记录计算已参与结算市场数；只有 `settlement` 源的非待定记录才能计入参与度，避免因历史撤销导致排名异常。用户流水默认最多带回一页以上缓冲行，用于游标翻页。

`match-support.ts` 仅返回 `match_winner` 市场上每支队伍的公开下注总额，不暴露个人投注细节。

**本节来源**

- [facts.ts:1-245](file://src/lib/bet/facts.ts#L1-L245)
- [free-ranking.ts:1-160](file://src/lib/bet/free-ranking.ts#L1-L160)
- [account-data.ts:1-243](file://src/lib/bet/account-data.ts#L1-L243)
- [match-support.ts:1-31](file://src/lib/bet/match-support.ts#L1-L31)

### 公开指标契约

`catalog-contract.json` 声明公开指标的构建契约。它使后台聚合进程可以独立演进，而外部消费者仍依赖稳定的字段集合。任何新增字段都应首先变更契约，再扩展计算逻辑。

**本节来源**

- [catalog-contract.json](file://src/lib/bet/catalog-contract.json)

### 救济

`BET_RELIEF_POLICY` 规定目标余额和赛季领取上限。`projectBetRelief` 按严格优先级判定原因：登录 → 账号校验 → 功能开关 → 赛季开放 → 暂停状态 → 加入要求 → 负债 → 今日已领 → 已达季限额 → 余额充足 → 符合资格。符合条件的差额等于目标余额与实际余额之差，但不超过本赛季剩余领取额度。

`BetReliefReason` 的枚举化设计让前端和后端共用同一份解释集合，减少界面文案漂移。

**本节来源**

- [relief.ts:1-77](file://src/lib/bet/relief.ts#L1-L77)

### 访问控制

`authorizePublicMajorRead` 先验证赛季存在且模板类型为 `major`，然后针对草稿期赛季要求管理员权限。普通用户看到草稿期赛事时返回“不存在”，而不是返回 403 明细。这能降低敏感信息暴露面，同时让运营能在开发环境安全调试。

**本节来源**

- [read-access.ts:1-25](file://src/lib/bet/read-access.ts#L1-L25)

## 详细组件分析

### 领域对象关系

```mermaid
classDiagram
    class MarketType {
        +champion
        +top_fragger
        +match_winner
        +exact_score
        +total_maps
        +veto_map
        +veto_first
        +veto_decider
        +veto_present
        +map_winner
        +total_rounds
    }

    class BetSubject {
        +event()
        +match()
        +map()
        +map_slot()
    }

    class EventFact {
        +entryIds
        +playerIds
        +started
        +champion
        +kills
    }

    class MarketFactInput {
        +type
        +subject
        +line
        +voidedAt
        +match
        +maps
        +veto
        +event
    }

    class MarketResolutionFact {
        +state
        +revision
        +winningKeys
    }

    MarketFactInput --> MarketType : "引用"
    MarketFactInput --> BetSubject : "绑定主题"
    MarketFactInput --> EventFact : "携带事实"
    MarketFactInput --> MarketResolutionFact : "输出结果"
```

**图表来源**

- [domain.ts:1-174](file://src/lib/bet/domain.ts#L1-L174)
- [resolution.ts:1-31](file://src/lib/bet/resolution.ts#L1-L31)
- [types.ts:1-116](file://src/lib/bet/types.ts#L1-L116)

### 下注操作时序

```mermaid
sequenceDiagram
    participant 列表 as "betOperationsList"
    participant 查询 as "parseBetOperationsQuery"
    participant 筛选 as "group 过滤"
    participant 排序 as "开放与锁定优先"
    participant 分页 as "page 切片"

    查询->>列表: "传入原始 URL 参数"
    列表->>筛选: "按状态、分类、阶段和搜索词裁剪"
    筛选->>排序: "比较是否有 open 或 locked 市场"
    排序->>分页: "按 scheduledAt 和 id 稳定排序"
    分页-->>列表: "返回 group、total、totalPages、page"
```

**图表来源**

- [operations.ts:1-79](file://src/lib/bet/operations.ts#L1-L79)

### 资金与账本关系

```mermaid
erDiagram
  BET_ACCOUNTS ||--o{ BET_LEDGER : "拥有"
  BET_ACCOUNTS ||--o{ BET_STAKES : "拥有"
  BET_OPTIONS ||--o{ BET_STAKES : "被投注"
  BET_MARKETS ||--o{ BET_OPTIONS : "包含"
  BET_SETTLEMENTS ||--o{ BET_LEDGER : "产生"
  BET_MARKETS ||--o{ BET_SETTLEMENTS : "对应"

  BET_ACCOUNTS {
    string accountId PK
    string userId FK
    string seasonId FK
    timestamp joinedAt
  }

  BET_LEADER {
    string ledgerId PK
    string accountId FK
    string kind
    string amount
    string profit
    string source
    string state
  }

  BET_STAKES {
    string stakeId PK
    string accountId FK
    string marketId FK
    string optionId FK
    string requestId
    string amount
    boolean allIn
  }
```

**图表来源**

- [account-data.ts:1-243](file://src/lib/bet/account-data.ts#L1-L243)
- [receipt-read.ts:1-40](file://src/lib/bet/receipt-read.ts#L1-L40)

**本节来源**

- [account-data.ts:1-243](file://src/lib/bet/account-data.ts#L1-L243)
- [pool.ts:1-54](file://src/lib/bet/pool.ts#L1-L54)
- [receipt-read.ts:1-40](file://src/lib/bet/receipt-read.ts#L1-L40)

## 依赖关系分析

```mermaid
graph LR
    types["types.ts"] --> domain["domain.ts"]
    types --> operations["operations.ts"]
    types --> option_entity["option-entity.ts"]
    types --> account_data["account-data.ts"]
    types --> free_ranking["free-ranking.ts"]

    matches["matches/spectator-facts"] --> domain
    matches --> facts["facts.ts"]

    admission["admission.ts"] --> operations
    policy["policy.ts"] --> operations
    list_query["list-query.ts"] --> operations

    board_read["board-read.ts"] --> facts
    board_read --> account_data
    board_read --> match_support["match-support.ts"]

    board_stages["board-stages.ts"] --> board_read

    resolution["resolution.ts"] --> domain

    pool["pool.ts"] --> account_data
    ledger_publication["ledger-publication.ts"] --> catalog_contract["ledger-contract.json"]
    ledger_presentation["ledger-presentation.ts"] --> account_data

    read_access["read-access.ts"] --> board_stages
```

**图表来源**

- [domain.ts:1-174](file://src/lib/bet/domain.ts#L1-L174)
- [operations.ts:1-79](file://src/lib/bet/operations.ts#L1-L79)
- [board-read.ts:1-128](file://src/lib/bet/board-read.ts#L1-L128)
- [board-stages.ts:1-37](file://src/lib/bet/board-stages.ts#L1-L37)
- [facts.ts:1-245](file://src/lib/bet/facts.ts#L1-L245)
- [account-data.ts:1-243](file://src/lib/bet/account-data.ts#L1-L243)

主要依赖方向清晰：

- `types.ts` 是公共类型根，但不反向导入业务逻辑。
- `domain.ts` 仅依赖外部比赛事实和 `resolution.ts` 的结果类型，保持领域纯函数特性。
- `board-stages.ts` 隔离了公开缓存、公共统计与私有事务读取，避免缓存过期污染会话数据。
- `account-data.ts` 通过 SQL 聚合与最新结算子查询集中完成账户视图。
- `ledger-publication.ts` 只依赖冻结后的契约，不参与运行时业务值。

**本节来源**

- [operations.ts:1-79](file://src/lib/bet/operations.ts#L1-L79)
- [board-stages.ts:1-37](file://src/lib/bet/board-stages.ts#L1-L37)
- [account-data.ts:1-243](file://src/lib/bet/account-data.ts#L1-L243)

## 性能与并发考虑

### 锁定判定的时间复杂度

`subjectMatches` 中地图主题是线性查找，最坏情况下与地图数成正比。由于一张比赛的地图数量通常较小，该代价可以忽略。

`resolveBetFact` 在 `event.top_fragger` 场景中遍历击杀数组求最大值；同样受击杀行数影响，但仍远小于比赛级数据量。

### 榜单与分页成本

`board-stages.ts` 用并行方式拉取公开统计和私有快照。如果公开统计缓存传输失败，系统会切换到兜底路径，先返回不含公共资金池的私有快照，避免整体请求崩溃。对于草稿期、记录页和排行榜视图，完全跳过公共统计，直接进入快速路径。

### 并发冲突定位方法

结算并发冲突应优先从以下三点入手：

1. **`revision` 字段是否一致**。  
   同一场结算应该只产出一个最终的 `confirmed` revision。如果日志中出现同一市场多次 `confirmed`，但 revision 不同，说明结果来源发生变化；如果 revision 完全相同却重复入账，应检查幂等重试逻辑。

2. **`pending` 到 `confirmed`/`void` 的转换是否幂等**。  
   同一场结果的多次回放必须收敛到同一个最终状态。`resolveMarketOptions` 在 `confirmed` 分支会验证获胜键是否在市场中存在，防止脏结果落库。

3. **`void` 是否优先于 `pending`**。  
   一旦主题不匹配、比赛弃权或取消，应返回 `void`。如果出现 `pending` 覆盖了已经明确的作废语义，需要检查调用链是否先执行了 `marketIsLocked` 判定，而后再执行结果解析。`domain.ts` 的顶层分支已经把作废和主题不匹配提前返回，这是保证幂等短路的第一道屏障。

### 资金一致性建议

- 每次投注必须使用唯一的 `requestId`。
- `receipt-read.ts` 在事务中比对 `marketId`、`optionId`、`amount` 和 `allIn` 标志。
- 结算前应先读取 `betSettlements` 的最新 revision，再通过 `betLedger.source` 关联已有账本。
- `distributePool` 要求 `stake > 0`，同一账户只能持有一个选项；违规会在入池阶段立即抛出。
- 对账时应三方核对：`ledger` 流水总额、`betAccounts` 余额、`betStakes` 加总支出。

**本节来源**

- [domain.ts:1-174](file://src/lib/bet/domain.ts#L1-L174)
- [board-stages.ts:1-37](file://src/lib/bet/board-stages.ts#L1-L37)
- [receipt-read.ts:1-40](file://src/lib/bet/receipt-read.ts#L1-L40)
- [pool.ts:1-54](file://src/lib/bet/pool.ts#L1-L54)
- [account-data.ts:1-243](file://src/lib/bet/account-data.ts#L1-L243)

## 故障排查指南

### 用户能看到市场但一直不下注成功

常见原因：

1. `betRosterRestriction` 检测到用户是当前队伍成员。需要确认用户的 `userId`、队伍 `entryId` 以及 `current` 标记。
2. 市场尚未处于 `open` 或 `locked`。
3. 用户余额不足或存在债务。
4. 公开统计兜底路径未准备好，此时公共池占比显示为空，但不是下注失败原因。

**本节来源**

- [admission.ts:1-16](file://src/lib/bet/admission.ts#L1-L16)
- [board-read.ts:1-128](file://src/lib/bet/board-read.ts#L1-L128)

### 列表分组或排序不符合预期

检查 `parseBetOperationsQuery` 是否因类型问题清空了 `state` 或 `category`。注意 `operations.ts` 中 `totalPages` 使用 `Math.max(1, ...)`，即使总数为 0 也会返回第 1 页；这是为了防止非法分页导致空响应。

**本节来源**

- [operations.ts:1-79](file://src/lib/bet/operations.ts#L1-L79)

### 结算停留在待定

检查 `resolveBetFact` 是否落入待定分支：

- 事件主题缺少冠军或击杀明细。
- 地图主题未完成，或比分为平局。
- `map_slot` 的顺序超出 BO 形式。
- `veto_present` 的地图池大小不等于七或不唯一。
- `veto_decider` 尚未产生决定性 ban 图。

**本节来源**

- [domain.ts:1-174](file://src/lib/bet/domain.ts#L1-L174)

### 奖项比例出现一币误差

`distributePool` 采用最大余数分配法，先按精确浮点除法计算基础回报，再用整数余数补发差额。如果出现偏差，首先检查是否有人尝试对同一账户多个选项下注，或者奖池中只有一个账户且其自身就是获胜选项。

**本节来源**

- [pool.ts:1-54](file://src/lib/bet/pool.ts#L1-L54)

### 榜单人数或命中率异常

`free-ranking.ts` 使用单一快照人口：免费预测结果和用户账户都纳入总人口，但只有 `graded` 的预测才会计入命中数。命中率排名使用独立动态分层，而命中数排名只要求至少一次判定。利润排名直接使用已有财务排名值，不要覆盖为 `hits` 排名的序号。

**本节来源**

- [free-ranking.ts:1-160](file://src/lib/bet/free-ranking.ts#L1-L160)

### 资金对账不一致的排查步骤

| 步骤 | 检查项 | 期望结果 |
|---|---|---|
| 1 | `betLedger` 指定账户的 `sum(amount)` | 应等于账户期初、投入、结算、退款、官方更正的净变化 |
| 2 | `betAccounts.balance` | 应与上述净额一致 |
| 3 | `betStakes.amount` 加总支出 | 应反映用户真实流出，不含返还部分 |
| 4 | `betSettlements.revision` | 同一市场只应有一个最终生效的 non-pending 结果 |
| 5 | `betSettlements.state` | `pending` 不计入已结算市场数 |
| 6 | `betLedger.source` | 必须是 `stake/`、`settlement/`、`reversal/`、`initial/`、`stage/` 等稳定前缀 |
| 7 | `optionId` 与 `betOptions.id` | 不得出现市场外的选项 ID |
| 8 | `requestId` | 同一请求只能有一条已确认的 stake 回执 |

如果发现 `balance` 与流水差额不为零，优先对比同一会话周期内的 `settlement` 与 `reversal` 流水对。`reversal` 的存在说明上游赛果更正触发了撤销重算；此时应以最新 `revision` 为准。

**本节来源**

- [account-data.ts:1-243](file://src/lib/bet/account-data.ts#L1-L243)
- [ledger-presentation.ts:1-19](file://src/lib/bet/ledger-presentation.ts#L1-L19)
- [receipt-read.ts:1-40](file://src/lib/bet/receipt-read.ts#L1-L40)

## 结论

社区竞猜模块的复杂度主要来自盘口生命周期的三个阶段：

1. **输入阶段**：`EventFact`、`MarketFactInput` 和 `BetSubject` 把比赛、地图、Ban/Pick 和击杀统计规范为有限输入。
2. **决策阶段**：`subjectMatches`、`marketIsLocked`、`resolveBetFact`、`betRosterRestriction`、`distributePool`、`readBetStakeReceipt` 构成决定市场是否有效、何时关闭、谁中奖、多少钱返还的完整决策链。
3. **呈现阶段**：`board-read`、`board-stages`、`operations`、`list-query`、`free-ranking`、`account-data`、`match-support`、`ledger-presentation`、`catalog-contract` 和 `relief` 负责把私密业务事实安全地暴露给界面和公开指标。

幂等性是金钱类功能的基石。`revision`、`resolvedMarketOptions` 的获胜键校验、`void` 的提前短路，以及事务回执中的字段比对，共同构成了排查并发冲突和对账问题的抓手。只要这些环节各自满足，新增市场类型或结算规则就可以在不破坏旧结果的条件下扩展。

## 附录：关键数据模型

| 概念 | 代表结构 | 用途 |
|---|---|---|
| 市场类型 | `MarketType` | 决定标题、帮助文本、选项集合和赔付计算方式 |
| 主题 | `BetSubject` | 定义盘口到底押的是赛事、比赛、地图还是地图槽位 |
| 市场状态 | `BetState` | `open`、`locked`、`settled`、`refunded` |
| 选项实体 | `BetOptionEntity` | 指向只读的战队或玩家公开资料 |
| 结算事实 | `MarketResolutionFact` | 锁定最终结果和 `revision` |
| 账户资金 | `PoolPosition` | 单次分配的最小单元 |
| 救济理由 | `BetReliefReason` | 枚举化解释界面状态 |

**本节来源**

- [types.ts:1-116](file://src/lib/bet/types.ts#L1-L116)
- [resolution.ts:1-31](file://src/lib/bet/resolution.ts#L1-L31)
- [pool.ts:1-54](file://src/lib/bet/pool.ts#L1-L54)
- [relief.ts:1-77](file://src/lib/bet/relief.ts#L1-L77)