# 观赛推演、Pick'Em 与竞猜系统

<cite>
**本文引用的文件**
- [lifecycle.ts](file://src/lib/predictions/lifecycle.ts)
- [rules.ts](file://src/lib/predictions/rules.ts)
- [match-selection.ts](file://src/lib/predictions/match-selection.ts)
- [market-resolution.ts](file://src/lib/predictions/market-resolution.ts)
- [baseline.ts](file://src/lib/predictions/baseline.ts)
- [qualification-baseline.ts](file://src/lib/predictions/qualification-baseline.ts)
- [type definitions for predictions](file://src/lib/predictions/types.ts)
- [achievements.ts](file://src/lib/predictions/achievements.ts)
- [simulator.ts](file://src/lib/predictions/simulator.ts)
- [context-simulator.ts](file://src/lib/predictions/context-simulator.ts)
- [free-prediction service](file://src/lib/free-predictions/service.ts)
- [free-prediction domain](file://src/lib/free-predictions/domain.ts)
- [free-prediction type definitions](file://src/lib/free-predictions/types.ts)
- [free-prediction actions](file://src/actions/free-predictions.ts)
- [bet admission](file://src/lib/bet/admission.ts)
- [bet policy](file://src/lib/bet/policy.ts)
- [bet operations](file://src/lib/bet/operations.ts)
- [bet ledger publication](file://src/lib/bet/ledger-publication.ts)
- [bet ledger contract](file://src/lib/bet/ledger-contract.json)
- [bet option entity](file://src/lib/bet/option-entity.ts)
- [bet resolution](file://src/lib/bet/resolution.ts)
- [bet pool](file://src/lib/bet/pool.ts)
- [bet facts](file://src/lib/bet/facts.ts)
- [bet free ranking](file://src/lib/bet/free-ranking.ts)
- [bet relief](file://src/lib/bet/relief.ts)
- [bet read access](file://src/lib/bet/read-access.ts)
- [bet board read](file://src/lib/bet/board-read.ts)
- [bet list query](file://src/lib/bet/list-query.ts)
- [bet board stages](file://src/lib/bet/board-stages.ts)
- [bet catalog contract](file://src/lib/bet/catalog-contract.json)
- [bet account data](file://src/lib/bet/account-data.ts)
- [bet match support](file://src/lib/bet/match-support.ts)
</cite>

## 目录

1. [系统概述](#系统概述)
2. [三条核心链路](#三条核心链路)
3. [Paid Predictions：预测生命周期](#paid-predictions预测生命周期)
4. [免费预测轻量模型](#免费预测轻量模型)
5. [Community Bet：账户、资金池与榜单](#community-bet账户资金池与榜单)
6. [用户参与流程](#用户参与流程)
7. [结算并发与对账排查](#结算并发与对账排查)
8. [架构依赖关系](#架构依赖关系)
9. [性能与可靠性特性](#性能与可靠性特性)
10. [故障排除指南](#故障排除指南)

## 系统概述

RivalHub 的观赛互动由三个既互相配合又各自维护数据边界的系统组成：

| 系统 | 主要文件 | 核心职责 | 资金关系 |
|---|---|---|---|
| Paid Predictions | `src/lib/predictions/*` | 完整赛季 Pick’Em 生命周期、比赛选择投影、规则判定、成就与模拟 | 积分是产品内指标，不对外交易 |
| Free Predictions | `src/lib/free-predictions/*` | 单场比赛胜负或 BP 结果预测 | 纯公开信息 |
| Community Bet | `src/lib/bet/*` | 准入、市场、选项、下注、余额、结算、救济与只读查询 | 使用整数点数账本，按选项聚合分配 |

这三条链路共用赛事、队伍、比赛结果和身份等基础事实，但互不可写。Paid Predictions 负责“预测赛季走势”，Free Predictions 负责“预测具体场次”，Community Bet 负责“在开放市场中分配积分并参与相对收益”。

```mermaid
graph TB
    Base["赛事基础数据<br/>seasons、matches、entries"] --> Paid["Paid Predictions"]
    Base --> Free["Free Predictions"]
    Base --> Bet["Community Bet"]
    Paid --> Achievements["阶段挑战与成就排名"]
    Free --> ResultGrading["胜负与图池结果判定"]
    Bet --> Pool["赢方资金池分配"]
    Pool --> Ledger["点数额度变动"]
    Ledger --> Ranking["利润榜、命中榜、准确率榜"]
```

[此图为概念结构示意，无需源码引用]

## 三条核心链路

### Paid Predictions 链路

Paid Predictions 以 `Baseline` 为核心世界模型：版本、赛季、阶段计划、队伍种子、已运行阶段与实际比赛记录。基线读取会冻结历史快照，再计算一致性哈希修订号；因此配置变化不会破坏已有回放与提交对比。

关键职责包括：

- 从真实比赛投影出可提交的阶段与选手集合；
- 验证 Swiss 三槽位和淘汰赛七字段猜测；
- 按获胜、晋级、淘汰、轮次挑战等维度判定得分；
- 用相同世界模型进行假想走位与预览；
- 将命中数与硬币等级映射为任务状态和排名。

### Free Predictions 链路

Free Predictions 面向单场比赛，支持两种模式：

| 类型 | 校验依据 | 成功条件 |
|---|---|---|
| `result` | 比赛胜者 | 选择第一支队伍正确 |
| `bp` | 官方 BP 地图序列 | 全部选图顺序完全一致 |

该链路要求账号活跃且完成邮箱验证，并对 map pool、BOx 长度、选手列表和锁定期做独立检查。它不读取任何账户余额。

### Community Bet 链路

Community Bet 把市场、选项、筹码、账户流水和结算结果集中管理：

- `admission.ts`：控制相关队伍名单成员是否被禁止参与对应市场。
- `policy.ts`：固定初始点数、轮盘赔率生成策略和产品政策。
- `pool.ts`：按选项分桶、按赢方总投入分配本金，保留每账户最大小数剩余稳定性。
- `resolution.ts`：只有“已确认”开奖才产生胜出选项。
- `account-data.ts`、`facts.ts`：汇总账户余额、利润、参赛市场数和排名。
- `relief.ts`：在无余额时提供带限制的救济额度。

```mermaid
flowchart TD
    User["用户请求"] --> ReadAccess["赛事访问与受众许可"]
    ReadAccess --> Facts["加载比赛、阵容与官方结果"]
    Facts --> Admission{"队伍冲突检查"}
    Admission -->|冲突| Reject["拒绝参与"]
    Admission -->|允许| Policy["应用政策与限额"]
    Policy --> Options["生成市场与选项"]
    Options --> Stake["记录下注与余额变更"]
    Stake --> Settlement["根据确认结果分配资金池"]
    Settlement --> Ledger["写入账目并刷新排行榜"]
```

[此流程图表达社区竞的基本处理阶段，图中节点并非单一代码函数的直接调用边界]

## Paid Predictions：预测生命周期

### 世界模型构建

基线读取首先验证赛季是否存在，再从阶段运行快照中解析历史阶段计划，避免后续配置修改改变历史行为。随后收集：

- 阶段与队伍种子；
- Play-in 阶段的资格限定；
- `major_stage` 归属的实际比赛；
- 已决胜负与比分；
- 按固定结构的 `Baseline.revision`。

实际比赛过滤时会排除第三名决赛，并将淘汰赛轮次转为统一轮次编号。

### 阶段与窗口状态

`officialPickEmStages` 仅在阶段已完成第五轮或无上一阶段依赖时纳入正式 Pick’Em 候选。空结果会被忽略，前端应降级显示。

Pick’Em 窗口受以下因素锁定：

- 用户已锁定提交；
- 规则截止时间已到；
- 最早开赛时间已到；
- 任一对阵已进入进行中或已结束。

若首轮仍未满足预期比赛数量或仍缺少赛程，返回“暂定截止”标记，使界面能区分真实截止与即将截止。

### 猜测规则

规则对象包含完美猜测、晋级、淘汰、瑞士目标以及白银、黄金、钻石门槛。Swiss 类型需填满三个槽位且不能重复，队伍必须属于该阶段官方选手名单。

淘汰赛采用链式博弈树生成器，逐轮保证候选冠军只能来自前一轮自己选择的队伍。最终裁判同时给出：

- 总命中数；
- 四分之一决赛、半决赛、决赛是否达成最低阈值；
- 各轮命中的可选数值。

```mermaid
flowchart TD
    EnterPick["接收猜测"] --> ValidateType{"瑞士赛还是淘汰赛"}
    ValidateType -->|瑞士赛| CheckSlots["校验 perfect / advance / eliminated 槽位数"]
    ValidateType -->|淘汰赛| CheckBracket["校验七个字段"]
    CheckSlots --> Duplicate["去重与名单白名单"]
    Duplicate --> BracketLoop{"逐轮生成对阵"}
    BracketLoop --> Candidate["候选胜出者必须在自身上游选择"]
    Candidate --> Judge["逐项命中判定"]
    BracketLoop --> Judge
    Judge --> Rank["命中数换算金币等级"]
    Rank --> End(["完成"])
```

**图表来源**
- [rules.ts:1-196](file://src/lib/predictions/rules.ts#L1-L196)
- [lifecycle.ts:1-77](file://src/lib/predictions/lifecycle.ts#L1-L77)

**本节源码**
- [lifecycle.ts:1-77](file://src/lib/predictions/lifecycle.ts#L1-L77)
- [rules.ts:1-196](file://src/lib/predictions/rules.ts#L1-L196)
- [baseline.ts:1-166](file://src/lib/predictions/baseline.ts#L1-L166)

### 比赛选择视图

`match-selection.ts` 通过 `predictionMatchSelection` 明确裁剪比赛字段，仅暴露预测需要的键，避免将视频、录制、执行上下文、测试配置等冗余数据泄露到预测层。由此生成的 `PredictionMatch` 也显式剔除大型视图对象。

### 结算与市场开奖

当前 `market-resolution.ts` 直接复用 Community Bet 的 `resolveMarketOptions`。这体现了一个重要契约：Pick’Em 的最终结算不是各自实现，而是消费同一份“由系统确认后生成”的市场结果。待确认结果为退款或待定；只有 `confirmed` 且所有胜出键都在市场选项中时才进入结算。

**本节源码**
- [market-resolution.ts:1](file://src/lib/predictions/market-resolution.ts#L1)
- [resolution.ts:1-31](file://src/lib/bet/resolution.ts#L1-L31)
- [match-selection.ts:1-39](file://src/lib/predictions/match-selection.ts#L1-L39)

### 模拟与回放

`simulateMajor` 会先检查 `SIMULATION_VERSION`，防止旧基准与新引擎产生不一致回放。模拟过程：

1. 取第一个无父依赖的阶段作为起始；
2. 若有真实阶段运行则优先使用真实选手集合；
3. 否则按直进种子区间与晋级结果重新播种；
4. 对每场比赛判断来源：
   - `assumption`：用户假设覆盖的真实选择；
   - `preview`：未匹配选择且处于预览模式的占位；
   - `official`：与真实结果一致；
   - `pending`：尚无胜者；
5. 一旦某处出现非官方选择，后续淘汰赛分支将被作废，整个走位进入假想分支；
6. Swiss 阶段按胜负阈值生成晋级名单，并在完成五轮后输出预测结果对象。

`context-simulator.ts` 把 `major` 和 qualification-short-swiss 两种上下文统一为选择函数，并提供替换选择的语义：仅保留同阶段更早期比赛的已有选择，从而避免跨轮次的矛盾选择。

**本节源码**
- [simulator.ts:1-286](file://src/lib/predictions/simulator.ts#L1-L286)
- [context-simulator.ts:1-30](file://src/lib/predictions/context-simulator.ts#L1-L30)

### 成就与任务展示

`stageTasks` 根据是否取消、是否关闭、是否提交、是否正确，将每个阶段渲染成：

- “赛前完整提交预测”任务；
- Swiss 命中任务；
- 或淘汰赛八强、四强、冠军三项子任务。

当阶段被取消时，任务统一变为无效状态，避免用已废弃的比赛结果误导玩家。

排名按“挑战数为主、命中数为辅、名字与账号稳定排序”，并把相同挑战数的用户分配到并列序号。

**本节源码**
- [achievements.ts:1-103](file://src/lib/predictions/achievements.ts#L1-L103)

## 免费预测轻量模型

### 数据结构

`types.ts` 定义：

| 字段 | 含义 |
|---|---|
| `kind` | `result` 或 `bp` |
| `entryIds` | 固定长度为二的主客场队伍 |
| `runId` | 所属阶段运行或资格运行 |
| `format` | BO1、BO3 或 BO5 |
| `mapPool` | 仅在 `bp` 模式下用于校验 |
| `result.state` | `pending`、`void`、`correct`、`incorrect` |
| `restriction.code` | 阻止提交的原因码 |

### 提交事务

`submitFreePredictionInTx` 在单个事务中依次完成：

1. 校验用户活跃且邮箱已验证；
2. 加锁读取比赛事实；
3. 校验比赛属于当前赛季且未处于测试模式；
4. 如果是资格赛，还需检查资格运行状态；
5. 用 `requestId` 防重放；
6. 校验选择数量、唯一性和可选值白名单；
7. 检查结果或 BP 是否已经锁定；
8. 插入或更新选择记录；
9. 插入收据以便幂等回查。

由于选择表存在按用户、比赛与类型的冲突更新，并发重试可以安全合并最新选择，而不会制造重复账户条目。

### 成绩判定

`gradePrediction` 的判定逻辑：

- 如果主题与实际对阵不符，或弃权、取消，结果记为 void；
- `result` 模式只需首支选手队命中；
- `bp` 模式需要与已完成的官方图序完全一致；
- 若尚未完成，保持 pending。

限制说明则由 `freePredictionRestriction` 从比赛状态、季节开放状态、登录状态、账号状态、锁定状态、地图池可用性中组合得出。

```mermaid
sequenceDiagram
    participant UI as "预测界面"
    participant Action as "actions/free-predictions.ts"
    participant Service as "service.ts"
    participant Domain as "domain.ts"
    participant DB as "数据库事务"

    UI->>Action: "提交预测"
    Action->>DB: "打开事务"
    Action->>Service: "提交免费预测"
    Service->>DB: "校验用户与比赛"
    Service->>Service: "校验 requestId 与选择"
    Service->>Domain: "检查是否可提交"
    Service->>DB: "插入选择与收据"
    DB-->>Service: "choiceId 和是否重放"
    Service-->>Action: "提交结果"
    Action-->>UI: "返回选择 ID"
```

**图表来源**
- [free-prediction actions:1-80](file://src/actions/free-predictions.ts#L1-L80)
- [free-prediction service:1-98](file://src/lib/free-predictions/service.ts#L1-L98)
- [free-prediction domain:1-80](file://src/lib/free-predictions/domain.ts#L1-L80)

**本节源码**
- [free-prediction service:1-98](file://src/lib/free-predictions/service.ts#L1-L98)
- [free-prediction domain:1-80](file://src/lib/free-predictions/domain.ts#L1-L80)
- [free-prediction types:1-58](file://src/lib/free-predictions/types.ts#L1-L58)
- [free-prediction actions:1-80](file://src/actions/free-predictions.ts#L1-L80)

## Community Bet：账户、资金池与榜单

### 准入与政策

`admission.ts` 中，非赛事级市场的队伍名单成员被禁止参与与其有当前关系的队伍相关盘口；事件类盘口没有该限制。

`policy.ts` 固定初始积分为 1000，单阶段积分为 300，并要求至少三个最近样本才能计算半局中值赔率，回退值为 43。系列赛倍数为 BO3 五、BO5 七。该策略不参与运行时修改，因此发布侧可在老消费者仍在读取脏外发记录时保持稳定。

### 市场与操作

市场选项实体定义位于 `option-entity.ts`。市场本身由 `data.ts` 聚合事实与选项；`presentation.ts` 负责对外展示；`list-query.ts` 规范了只接受有限视图、排序、未预测过滤和回跳链接校验。

`operations.ts` 提供后台操作分页：

- 按比赛分组；
- 每组保留一条“赛事盘”标题作为缺失匹配时的兜底；
- 优先显示仍可开启或锁定中的市场；
- 支持按状态、类别、赛区、关键词搜索；
- 每页 10 条，页数最小为 1。

### 下注与余额

`read-access.ts` 确保公共大赛季访问必须先通过季节性审核；草稿赛季只有在具备季管理员权限后才可通过。

`board-read.ts` 组装统一看板：

- 私有快照通过 `repeatable read` 事务隔离；
- 公共池、计数和免费预测支持签名可以延迟加载；
- 如果自由预测支持签名不匹配，会丢弃整个私有快照并单独读取，避免不同连接的事实被错误混合；
- `records` 与 `leaderboard` 视图只加载头部事实，避免全量阵容开销。

`board-stages.ts` 并行获取公共统计与私有快照。如果公共缓存发生传输失败，就回退到“仅显示结构”的数据，并记录回退指标。这样不会让外部缓存服务阻塞私人账户读取。

`match-support.ts` 只提供只读的公开下注总量，并按选项的 `key` 即队伍 identity 聚合，不会携带其他私有字段。

`account-data.ts` 是账单核心：

- 从最新结算行导出当前非待定结果；
- 以“参与过非待定结算的市场数”决定账号能否进入有效排行；
- 汇总账户余额和利润；
- 计算已参与账号的排名；
- 按利润、参与数量、加入时间和账户 ID 输出排行榜；
- 只读取当前认证用户的账本明细，并以光标分页。

```mermaid
flowchart TD
    Snapshot["读取账户快照"] --> Latest["取得最新结算行"]
    Latest --> Participation["统计已参与市场数"]
    Participation --> Totals["累加余额与利润"]
    Totals --> Ranked["计算有效账号排名"]
    Ranked --> Leaderboard["生成排行榜"]
    Totals --> Mine["查询当前用户明细"]
    Mine --> Cursor["按时间戳与主键分页"]
```

**图表来源**
- [account-data.ts:1-200](file://src/lib/bet/account-data.ts#L1-L200)

**本节源码**
- [admission.ts:1-16](file://src/lib/bet/admission.ts#L1-L16)
- [policy.ts:1-20](file://src/lib/bet/policy.ts#L1-L20)
- [operations.ts:1-79](file://src/lib/bet/operations.ts#L1-L79)
- [read-access.ts:1-25](file://src/lib/bet/read-access.ts#L1-L25)
- [board-read.ts:1-128](file://src/lib/bet/board-read.ts#L1-L128)
- [board-stages.ts:1-37](file://src/lib/bet/board-stages.ts#L1-L37)
- [list-query.ts:1-43](file://src/lib/bet/list-query.ts#L1-L43)
- [match-support.ts:1-31](file://src/lib/bet/match-support.ts#L1-L31)

### 下注选项与资源合约

资源合约 `catalog-contract.json` 声明读者与发布者版本，以及 `bo3BpPresence`、`eventBeforeSeeds` 等能力开关。这类设计允许多个客户端和发布者按能力协商字段，避免因新增字段导致旧版本解析失败。

账目合约 `ledger-contract.json` 同样提供 readers 和 publishers 的版本，使读写两端可在不重启的情况下平滑过渡。`ledger-publication.ts` 冻结构建期合约并通过 `canPublishBetRelief` 决定是否允许继续生成救济发布。

### 资金池与积分分配

`pool.ts` 的 `distributePool` 实现了整数 pari-mutuel 结算：

1. 每笔下注必须为正；
2. 同一账号只能在同一个选项上累计筹码；
3. 计算赢方总投入和输方总投入；
4. 若无赢方、赢方池为零或与总池相等，原额返还；
5. 否则按投入占比放大输方池；
6. 使用最大余数法对多余一积分按账号字符串稳定分配；
7. 返回账户到最终金额的映射。

这保证总分差最多为一个积分，且重复计算不会因账号字符串比较而产生随机抖动。

### 开奖与只读访问

`resolution.ts` 的 `MarketResolutionFact` 区分为待定/退款/已确认三种。只有确认且所有胜出键均出现在市场选项中时才输出 `settled` 和胜出选项。

`facts.ts` 加载赛季、比赛事实、地图、Ban/Pick 结果、队伍、阵容和玩家击杀统计，并根据是否加载完整阵容或仅头部信息进行差异化查询。它是 bet 与 free prediction 共享的基础事实来源。

`free-ranking.ts` 基于同一份只读快照计算三类排行榜：

- 利润榜：只看已参与且结果结算的用户；
- 命中榜：参加至少一场可评分预测；
- 准确率榜：命中数除以可评分场数，并施加动态参与者门槛。

利润榜沿用财务排名以保持稳定的 tie break，命中率排行榜则独立划分受限用户集。

### 救济机制

`relief.ts` 提供无余额保护：

- 日目标为 10 积分；
- 赛季上限为 100 积分；
- 需要登录、活跃、已验证；
- 不能在负债、暂停、赛季关闭、未加入、当天已领取或已达赛季上限时领取；
- 可领取金额为缺口与剩余额度的较小值。

这些状态都转化为 `reason` 与 `canClaim`，便于前端给出精确提示而不直接暴露内部数字。

**本节源码**
- [options-entity path](file://src/lib/bet/option-entity.ts)
- [ledger-publication.ts:1-8](file://src/lib/bet/ledger-publication.ts#L1-L8)
- [ledger-contract.json:1-4](file://src/lib/bet/ledger-contract.json#L1-L4)
- [resolution.ts:1-31](file://src/lib/bet/resolution.ts#L1-L31)
- [pool.ts:1-54](file://src/lib/bet/pool.ts#L1-L54)
- [facts.ts:1-200](file://src/lib/bet/facts.ts#L1-L200)
- [free-ranking.ts:1-160](file://src/lib/bet/free-ranking.ts#L1-L160)
- [relief.ts:1-77](file://src/lib/bet/relief.ts#L1-L77)
- [catalog-contract.json:1-14](file://src/lib/bet/catalog-contract.json#L1-L14)

## 用户参与流程

### 一次免费预测

```mermaid
sequenceDiagram
    participant Viewer as "观众"
    participant Action as "actions/free-predictions.ts"
    participant Tx as "数据库事务"
    participant Svc as "free-predictions/service.ts"
    participant Dom as "free-predictions/domain.ts"

    Viewer->>Action: "提交 result 或 bp 预测"
    Action->>Action: "参数校验"
    Action->>Tx: "启动事务"
    Tx->>Svc: "submitFreePredictionInTx"
    Svc->>Svc: "检查邮箱验证"
    Svc->>Svc: "锁定并检查比赛"
    Svc->>Svc: "校验 requestId、数量和集合"
    Svc->>Dom: "检测周期、地图池、锁定"
    Svc->>Tx: "写入 choice 与 requests"
    Svc-->>Action: "返回 choiceId 与 replayed"
    Action->>Action: "更新缓存与路径回发"
    Action-->>Viewer: "预测已保存"
```

**图表来源**
- [free-prediction actions:1-80](file://src/actions/free-predictions.ts#L1-L80)
- [free-prediction service:1-98](file://src/lib/free-predictions/service.ts#L1-L98)

关键行为：

- 参数层先做 Zod 校验；
- 事务中串行加载比赛与资格运行；
- 相同 `requestId` + 选择可安全重放；
- 如果选择变化，收据不视为冲突，但旧请求编号不可复用；
- 完成后刷新公开标签和两条页面缓存；
- 即使刷新失败也不会回滚原始提交。

### 一次社区竞猜

```mermaid
sequenceDiagram
    participant Browser as "浏览器"
    participant Board as "board-stages.ts"
    participant Read as "board-read.ts"
    participant Account as "account-data.ts"
    participant Options as "option-entity.ts"
    participant Pool as "pool.ts"
    participant Ledger as "account-data.ts"
    participant Release as "ledger-contract.json"

    Browser->>Board: "加载竞猜看板"
    Board->>Read: "私有快照"
    Board->>Browser: "并发拉取公开统计"
    Read->>Account: "查询账户、余额与排名"
    Read->>Options: "生成市场与选项"
    Account->>Ledger: "汇总结算与市场参与数"
    Browser->>Browser: "拼接公共池、计数和选择"
    Browser->>Pool: "根据已确认结果计算分配"
    Pool->>Ledger: "按选项和用户累计金额转账"
    Browser->>Release: "读取账目发布能力版本"
```

**图表来源**
- [board-stages.ts:1-37](file://src/lib/bet/board-stages.ts#L1-L37)
- [board-read.ts:1-128](file://src/lib/bet/board-read.ts#L1-L128)
- [account-data.ts:1-200](file://src/lib/bet/account-data.ts#L1-L200)
- [pool.ts:1-54](file://src/lib/bet/pool.ts#L1-L54)
- [ledger-contract.json:1-4](file://src/lib/bet/ledger-contract.json#L1-L4)

关键点：

- 公共统计失败时仍展示私有权限内的数据；
- 公开池为空表示无法获得实时资金分布；
- 选项展示的是团队 identity key，而非易变名称；
- 积分转移由账户总额、余额、市场参与数共同约束；
- 奖金计算严格基于已确认结果，而不是上游服务提供的中间提交。

## 结算并发与对账排查

### 常见问题分类

| 现象 | 可能位置 | 排查方法 |
|---|---|---|
| 同一账号在不同选项下注 | `pool.ts` 聚合校验 | 检查来源行中的 `accountId` 与 `optionId` 是否在同一账户上重复 |
| 总奖金偏差一个积分 | `pool.ts` 最大余数分配 | 核对 `total - sum(payout)` 是否等于剩余整数积分 |
| 用户账面负数 | `account-data.ts` 求和 | 检查是否混入已取消或未结算结算行 |
| 排行榜人数不稳定 | `account-data.ts` 参与数判断 | 检查是否存在多个 `revision` 的历史结算 |
| 免费预测分数不刷新 | `action` 缓存标签 | 检查 `publicBetTag` 是否随赛季变化 |
| Free pick 提交报“请求编号已使用” | `free-predictions/service.ts` | 比较 request id、matchId、seasonId、kind 和排序后的 selection |

### 结算并发保护

System 并没有在 `pool.ts` 内部再次加行锁；其并发保护更多来自调用侧的事务和确定性算法：

1. 相同输入产生确定性的 `payout`；
2. 账户按 `accountId` + `optionId` 归一；
3. 多余积分按账户字符串顺序发放；
4. 如果有竞争写入，应当回到数据库事务边界，确保在结算前没有新的 stake 插入到同一账户的同一选项。

### 对账步骤

建议按下列顺序检查：

1. **核对版本**：确认 `SIMULATION_VERSION`、`BET_CATALOG_VERSION`、`ledgerContract.publisherVersion`、`readerVersion` 是否匹配预期部署。
2. **确认市场结果**：`MarketResolutionFact.state` 必须是 `confirmed`；否则 `resolveMarketOptions` 会返回 `refunded` 或 `pending`。
3. **核对选项键**：`winningKeys` 必须全部存在于市场选项中。
4. **核对筹码总和**：对所有同一账户同一选项的下注累加后，应与分配入口一致。
5. **核对分配公式**：`(stake * losingPool) / winningPool` 后再用剩余积分补满。
6. **核对总流出**：所有账户最终金额之和不得超过总下注。
7. **核对参与度**：`settledCount` 应统计“非待定结算市场数”，历史反向结果不应计入排名。
8. **核对排行榜**：
   - 利润榜使用财务排名；
   - 命中榜要求至少一个 judged；
   - 准确率榜使用动态门槛。
9. **核对账户明细**：
   - 按 `createdAt` 和主键倒序；
   - 使用游标 `(cursorAt, id)` 保证分页稳定；
   - 只读取当前认证账户，不暴露原始 source key。

```mermaid
flowchart TD
    Start(["开始对账"]) --> Version["检查发布与读者版本"]
    Version --> Status{"开奖是否 confirmed"}
    Status -->|否| Refund["标注为 pending/refunded"]
    Status -->|是| Keys["核对 winningKeys 是否在选项中"]
    Keys --> Sum["核算每个账户下注"]
    Sum --> Distribute["按 pool.ts 分配"]
    Distribute --> Total{"总额是否守恒"}
    Total -->|否| Investigate["定位重复下注或溢出"]
    Total -->|是| Count["统计非待定市场数"]
    Count --> Rank["计算三类榜单"]
    Rank --> Verify["验证账户明细分页"]
    Verify --> End(["对账完成"])
    Investigate --> End
```

[此流程为通用排查路径，未绑定具体代码片段，故不附图表来源]

**本节源码**
- [pool.ts:1-54](file://src/lib/bet/pool.ts#L1-L54)
- [resolution.ts:1-31](file://src/lib/bet/resolution.ts#L1-L31)
- [account-data.ts:1-200](file://src/lib/bet/account-data.ts#L1-L200)
- [ledger-publication.ts:1-8](file://src/lib/bet/ledger-publication.ts#L1-L8)
- [free-prediction service:1-98](file://src/lib/free-predictions/service.ts#L1-L98)

## 架构依赖关系

Paid Predictions 并不直接写 Community Bet 资金表；它消费统一比赛事实，并由市场解析接口桥接到底层社区 Bet 开奖。Free Predictions 只读比赛事实，不做账务。Community Bet 通过 `board-read.ts` 和 `free-ranking.ts` 分别读取自己的账目和免费预测的可评分结果。

```mermaid
graph LR
    PredictionTypes["predictions/types.ts"] --> Simulation["predictions/simulator.ts"]
    Baseline["predictions/baseline.ts"] --> PredictionTypes
    QualBaseline["predictions/qualification-baseline.ts"] --> PredictionTypes
    Rules["predictions/rules.ts"] --> PredictionTypes
    Lifecycle["predictions/lifecycle.ts"] --> Baseline
    Achievement["predictions/achievements.ts"] --> PredictionTypes
    ContextSim["predictions/context-simulator.ts"] --> Simulation
    FreeSvc["free-predictions/service.ts"] --> FreeDomain["free-predictions/domain.ts"]
    FreeTypes["free-predictions/types.ts"] --> FreeDomain
    BetAdmission["bet/admission.ts"] --> BetBoard["bet/board-read.ts"]
    BetPolicy["bet/policy.ts"] --> BetPool["bet/pool.ts"]
    BetRes["bet/resolution.ts"] --> BetPool
    BetPool --> BetAccount["bet/account-data.ts"]
    BetFacts["bet/facts.ts"] --> BetAccount
    FreeRank["bet/free-ranking.ts"] --> FreeTypes
```

**图表来源**
- [predictions lifecycle:1-77](file://src/lib/predictions/lifecycle.ts#L1-L77)
- [predictions rules:1-196](file://src/lib/predictions/rules.ts#L1-L196)
- [predictions simulator:1-286](file://src/lib/predictions/simulator.ts#L1-L286)
- [free-prediction service:1-98](file://src/lib/free-predictions/service.ts#L1-L98)
- [bet board-read:1-128](file://src/lib/bet/board-read.ts#L1-L128)
- [bet account-data:1-200](file://src/lib/bet/account-data.ts#L1-L200)

**本节源码**
- [lifecycle.ts:1-77](file://src/lib/predictions/lifecycle.ts#L1-L77)
- [rules.ts:1-196](file://src/lib/predictions/rules.ts#L1-L196)
- [simulator.ts:1-286](file://src/lib/predictions/simulator.ts#L1-L286)
- [context-simulator.ts:1-30](file://src/lib/predictions/context-simulator.ts#L1-L30)
- [free-prediction service:1-98](file://src/lib/free-predictions/service.ts#L1-L98)
- [free-prediction domain:1-80](file://src/lib/free-predictions/domain.ts#L1-L80)
- [bet pool:1-54](file://src/lib/bet/pool.ts#L1-L54)
- [bet resolution:1-31](file://src/lib/bet/resolution.ts#L1-L31)
- [bet account-data:1-200](file://src/lib/bet/account-data.ts#L1-L200)

## 性能与可靠性特性

- 基线按固定结构序列化后计算哈希，避免下游因 JSON 键顺序差异判异。
- 比赛选择视图显式裁剪字段，减少网络负载和数据泄漏面。
- Free prediction 提交使用事务、请求收据和选择主冲突更新，提高幂等性。
- 统一看板分离公开缓存与私有无状态读取；公共缓存失败可降级，不影响基本展示。
- 公共池与免费预测支持签名分离，避免一方不可用阻塞另一方。
- 预测排行榜以只读快照计算，命中榜、准确率榜、利润榜各自独立划分群体但不共享可变对象。
- 救济响应不包含时钟或持久化逻辑，读模型与锁定申领采用同一策略。
- 分页使用时间戳加主键的双键游标，保证大规模明细翻页稳定。

[本节为通用可靠性总结，不直接分析单一文件的具体实现，因此不附源码来源]

## 故障排除指南

### 预测窗口问题

如果 Pick’Em 按钮消失或窗口显示锁定：

1. 检查阶段是否已完成第五轮；
2. 检查是否有首轮对阵尚未排程；
3. 检查是否早于最少赛程；
4. 检查比赛是否已开始、结束或已取消；
5. 确认截止时间或用户锁定时间是否生效。

**本节源码**
- [lifecycle.ts:29-67](file://src/lib/predictions/lifecycle.ts#L29-L67)

### 模拟结果不更新

如果假走位未更新：

1. 检查 `SIMULATION_VERSION` 是否变化；
2. 检查当前阶段是否为 Swiss 首个无父依赖阶段；
3. 检查用户选择的队伍是否真的出现在对阵双方中；
4. 检查 preview 模式是否启用；
5. 检查同阶段更早轮次的假设定是否已经把后续淘汰赛置为无效。

**本节源码**
- [simulator.ts:1-286](file://src/lib/predictions/simulator.ts#L1-L286)

### 免费预测报错

| 提示语义 | 最可能原因 | 处理方法 |
|---|---|---|
| 请先完成邮箱验证 | 用户未验证邮箱 | 引导完成邮箱验证 |
| 比赛不可预测 | 不属于当前赛季、testConfig 或非开放比赛 | 检查 seasonId 与比赛事实 |
| 请求编号已使用 | requestId 与历史提交重复 | 改用新 requestId 或恢复前端幂等行为 |
| 请检查所选队伍或地图 | 数量、唯一性或白名单不合法 | 使用 `mapPool` 和 `entryIds` 校验 |
| 预测已锁定 | 比赛已进入开始阶段、结束阶段或强制锁定 | 等待新场次或刷新界面临界状态 |

**本节源码**
- [free-prediction service:1-98](file://src/lib/free-predictions/service.ts#L1-L98)
- [free-prediction domain:32-80](file://src/lib/free-predictions/domain.ts#L32-L80)

### 竞猜余额异常

- 余额为负：检查是否误计入了历史撤销、待定结算或脏外发记录。
- 利润不变：检查是否有 `settlement` 行写入，以及 `source` 是否以结算 ID 为键。
- 榜单缺少用户：检查该账号的 `settledCount` 是否大于零。
- 奖金不平衡：检查是否有重复下注、选项 key 漂移或 pool 返回值未被全部写入。
- 无法领取救济：对照 `reason` 判断是未登录、未激活、负债、当日已领取还是已达季度上限。

**本节源码**
- [account-data.ts:1-200](file://src/lib/bet/account-data.ts#L1-L200)
- [free-ranking.ts:1-160](file://src/lib/bet/free-ranking.ts#L1-L160)
- [relief.ts:1-77](file://src/lib/bet/relief.ts#L1-L77)

### 公共资源不可用

如果公共资金池为空或不刷新：

1. 检查 `board-stages.ts` 是否捕获到缓存传输失败。
2. 观察是否记录了聚合回退。
3. 检查 `catalog-contract.json` 与 `ledger-contract.json` 的版本是否兼容。
4. 检查 free prediction 支持签名是否与当前事实一致。
5. 在不影响隐私的前提下，直接读取统一看板，不依赖公开统计。

**本节源码**
- [board-stages.ts:1-37](file://src/lib/bet/board-stages.ts#L1-L37)
- [board-read.ts:1-128](file://src/lib/bet/board-read.ts#L1-L128)
- [catalog-contract.json:1-14](file://src/lib/bet/catalog-contract.json#L1-L14)
- [ledger-contract.json:1-4](file://src/lib/bet/ledger-contract.json#L1-L4)

## 结论

这套系统的价值在于用明确的契约划分了三条交互路径：Paid Predictions 专注赛季级走位与成就，Free Predictions 提供低门槛的单场反馈，Community Bet 提供围绕选项的资金分配和可读榜单。其可靠性主要来自基线版本、确定性哈希、事务式提交、幂等收据、只读共识事实和保守的对账公式。

未来若扩展新玩法，应避免让三条链路共享写路径，并通过 `SIMULATION_VERSION`、`BET_CATALOG_VERSION`、`readerVersion`、`publisherVersion` 等版本号维持向后兼容。遇到积分偏差时，应按“版本 → 结果 → 选项键 → 下注汇总 → 分配公式 → 总额守恒 → 参与度 → 榜单 → 账户明细”的顺序逐级定位。