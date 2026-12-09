# 瑞士轮系统（Swiss）

<cite>
**本文档引用的文件**
- [types.ts](file://src/lib/swiss/types.ts)
- [core.ts](file://src/lib/swiss/core.ts)
- [pairing.ts](file://src/lib/swiss/pairing.ts)
- [ranking.ts](file://src/lib/swiss/ranking.ts)
- [swiss-display-results.ts](file://src/lib/matches/swiss-display-results.ts)
- [swiss-display-results.test.ts](file://src/lib/matches/swiss-display-results.test.ts)
- [stage-read-model.ts](file://src/lib/matches/stage-read-model.ts)
- [stage-standings.ts](file://src/lib/matches/stage-standings.ts)
- [playoff-stage-read-model.ts](file://src/lib/matches/playoff-stage-read-model.ts)
- [major/swiss.ts](file://src/lib/major/swiss.ts)
- [competition-qualification/swiss.ts](file://src/lib/competition-qualification/swiss.ts)
</cite>

## 目录

1. [引言](#引言)
2. [项目结构](#项目结构)
3. [核心数据结构与分块策略](#核心数据结构与分块策略)
4. [架构总览](#架构总览)
5. [详细组件分析](#详细组件分析)
6. [依赖关系分析](#依赖关系分析)
7. [性能考量](#性能考量)
8. [故障排查指南](#故障排查指南)
9. [结论](#结论)

## 引言

RivalHub 的瑞士轮模块负责把一组队伍、初始种子、已完成 canonical 比赛以及晋级/淘汰阈值，投影成确定性排名、队伍状态和下一轮匹配。它不修改数据库记录，而是通过纯函数计算可重复的排名结果；实际配对与页面展示分别由上游 `major/swiss.ts`、`competition-qualification/swiss.ts` 和 UI 展示层消费。

瑞士轮的可靠运行依赖三类事实：

- **参赛与种子信息**：`teamId`、`initialSeed`。
- **已完成 canonical 比赛**：每局属于哪一轮、哪两支队伍对阵、哪支队伍获胜。
- **阈值配置**：胜场达到阈值则晋级；负场达到阈值则被淘汰。

本文件围绕 `src/lib/swiss/` 中的四个文件展开，同时说明它们如何被读取模型、结果展示与淘汰赛衔接使用。

## 项目结构

```mermaid
graph TB
    Types["types.ts<br/>类型定义"]
    Ranking["ranking.ts<br/>Buchholz 与排序比较器"]
    Core["core.ts<br/>瑞士轮阶段投影"]
    Pairing["pairing.ts<br/>同分组、高低配对、初始半区配对"]
    Display["swiss-display-results.ts<br/>当前轮次已结算局显示增强"]
    ReadModel["stage-read-model.ts<br/>SwissStageReadModel 读取模型"]
    Standings["stage-standings.ts<br/>循环赛积分表"]
    Playoff["playoff-stage-read-model.ts<br/>淘汰赛对阵投影"]
    MajorConsumer["major/swiss.ts<br/>Major 消费端"]
    QualConsumer["competition-qualification/swiss.ts<br/>选拔赛消费端"]

    Core --> Types
    Core --> Ranking
    Pairing --> Types
    Display --> ReadModel
    MajorConsumer --> Core
    MajorConsumer --> Pairing
    QualConsumer --> Core
    QualConsumer --> Pairing
    ReadModel --> Core
    ReadModel --> Pairing
    Playoff --> ReadModel
    Standings --> ReadModel
```

**图表来源**

- [types.ts:1-51](file://src/lib/swiss/types.ts#L1-L51)
- [core.ts:1-165](file://src/lib/swiss/core.ts#L1-L165)
- [pairing.ts:1-107](file://src/lib/swiss/pairing.ts#L1-L107)
- [ranking.ts:1-28](file://src/lib/swiss/ranking.ts#L1-L28)
- [swiss-display-results.ts:1-64](file://src/lib/matches/swiss-display-results.ts#L1-L64)
- [stage-read-model.ts:56-90](file://src/lib/matches/stage-read-model.ts#L56-L90)
- [stage-standings.ts:1-40](file://src/lib/matches/stage-standings.ts#L1-L40)
- [playoff-stage-read-model.ts:1-200](file://src/lib/matches/playoff-stage-read-model.ts#L1-L200)
- [major/swiss.ts:11-15](file://src/lib/major/swiss.ts#L11-L15)
- [competition-qualification/swiss.ts:1-5](file://src/lib/competition-qualification/swiss.ts#L1-L5)

核心目录分为四层：

| 层次 | 职责 | 主要产物 |
|---|---|---|
| 类型层 | 声明瑞士轮输入、输出、队伍状态、配对表示 | `SwissConfig`、`SwissRecord`、`SwissTeamState`、`SwissProjection`、`SwissPair` |
| 排名层 | 计算对手胜差与队伍排序规则 | `computeValveBuchholzScore`、`compareSwissRanking` |
| 核心层 | 校验输入并按轮逐局累积胜场、负场、对手与晋级状态 | `projectSwissStage` |
| 配对层 | 按胜负记录分组、避免历史重赛、生成同分内高到低对阵 | `groupSwissByRecord`、`pairSwissHighLowZeroRematch`、`pairSwissTopHalfBottomHalf` |

结果展示与淘汰赛衔接位于 `src/lib/matches/`：

| 文件 | 职责 |
|---|---|
| `stage-read-model.ts` | 定义 `SwissStageReadModel`，并在数据库中加载 Swiss 阶段的队名单、轮次与比赛 |
| `swiss-display-results.ts` | 在当前轮尚未全部结束时，用已结算局临时增强卡片比分，不改变 canonical 排名 |
| `stage-standings.ts` | 提供循环赛积分表计算；瑞士阶段不进入该分支，但作为同层通用排名实现存在 |
| `playoff-stage-read-model.ts` | 接收已晋级的队伍及最终种子，生成单败淘汰赛框图 |

**章节来源**

- [types.ts:1-51](file://src/lib/swiss/types.ts#L1-L51)
- [core.ts:1-165](file://src/lib/swiss/core.ts#L1-L165)
- [pairing.ts:1-107](file://src/lib/swiss/pairing.ts#L1-L107)
- [ranking.ts:1-28](file://src/lib/swiss/ranking.ts#L1-L28)
- [stage-read-model.ts:56-90](file://src/lib/matches/stage-read-model.ts#L56-L90)

## 核心数据结构与分块策略

### 瑞士轮配置与完成状态

`SwissConfig` 只包含两个正整数阈值：

- `winThreshold`：达到此胜场即视为“已晋级”。
- `lossThreshold`：达到此负场即视为“已淘汰”。

这两项不是任意数值，而是边界条件：小于 1 或不是整数时会直接抛错。这意味着 Swiss 层不接受“无限进行”的配置；任何进度判断都应以这两个阈值为权威依据。

### 瑞士轮记录与队伍状态

`SwissRecord` 是简洁的可排序摘要，只保留 `wins` 与 `losses`。`SwissTeamState` 在此基础上扩展出：

| 字段 | 含义 |
|---|---|
| `teamId` | 参赛者标识 |
| `initialSeed` | 初始种子，用于排名平分时决定先后 |
| `currentSeed` | 当前排序位置，从 1 开始连续排列 |
| `wins` / `losses` | 本轮结束后的累计胜负 |
| `buchholz` | 对手的净胜场之和 |
| `status` | `active`、`advanced` 或 `eliminated` |
| `opponents` | 已交手过的队伍集合，用于重赛判定 |

注意 `opponents` 在内部构造时是可变数组，最终排序前会被复制为只读数组，因此后续排序不会改变原始引用。

### 完成轮次的分块策略

`projectSwissStage` 并不假设所有 match 都已经提交完成；它的权威边界是 `completedRound`：

1. 将输入比赛按 `round` 过滤为不超过 `completedRound` 的比赛。
2. 对每一轮内的比赛按 `matchId` 做字典序排序。
3. 先校验一轮中所有队伍是否仍然处于 `active`。
4. 再校验同一轮中不允许有队伍出现两次。
5. 依次统计胜者胜场、负者负场，并双向登记对手列表。
6. 每轮结束后重新根据阈值更新 `status`。
7. 所有轮处理完成后，统一计算 Buchholz、排序并分配 `currentSeed`。

这种设计的关键意义在于：**当前未完成的轮次不应影响 canonical 排名**。Buchholz 也只在 `completedRound` 之内被计入。若传入比赛中混入未来轮次或无效轮号，校验会立即报错而不是静默忽略。

```mermaid
flowchart TD
    Start(["接收 entrants、matches、completedRound、config"]) --> ValidateConfig["校验阈值必须为正整数"]
    ValidateConfig --> ValidateEntrants["校验至少两个参赛者、ID 唯一且种子为 1..N 全量连续"]
    ValidateEntrants --> ValidateMatches["过滤出 round 不超过 completedRound 的比赛并校验 ID、参与者、胜负归属"]
    ValidateMatches --> BuildStates["按初始种子初始化队伍状态"]
    BuildStates --> LoopRounds{"遍历 1..completedRound"}
    LoopRounds --> CheckActive["校验本局双方仍为 active"]
    CheckActive --> CheckDuplicates["校验同一轮无队伍重复出现"]
    CheckDuplicates --> UpdateStats["累加 wins、losses 并登记双方对手"]
    UpdateStats --> RecalcStatus["按阈值重新计算 status"]
    RecalcStatus --> MoreRounds{"还有轮次？"}
    MoreRounds -->|"是"| LoopRounds
    MoreRounds -->|"否"| ComputeBuchholz["计算所有队伍对手净胜场"]
    ComputeBuchholz --> Rank["按胜负、负场、Buchholz、初始种子排序"]
    Rank --> AssignSeeds["分配 currentSeed 并构建 active、advanced、eliminated 分组"]
    AssignSeeds --> End(["返回 SwissProjection"])
```

**图表来源**

- [core.ts:14-83](file://src/lib/swiss/core.ts#L14-L83)
- [core.ts:85-165](file://src/lib/swiss/core.ts#L85-L165)

### 分块策略总结

| 决策点 | 策略 |
|---|---|
| 范围控制 | 仅使用 `round <= completedRound` 的比赛 |
| 轮内顺序 | 按 `matchId` 排序，保证确定性 |
| 状态一致性 | 每轮开始时要求双方均处于 `active` |
| 防重赛输入 | 同轮同队伍只能出现一次 |
| 结果边界 | 胜/负累计和 Buchholz 都在 `completedRound` 内累计 |
| 完成标志 | `isComplete` 由剩余 `active` 数量是否为 0 得出 |

**章节来源**

- [types.ts:1-51](file://src/lib/swiss/types.ts#L1-L51)
- [core.ts:1-165](file://src/lib/swiss/core.ts#L1-L165)

## 架构总览

Swiss 模块在数据流上处于“纯逻辑层”，被上层消费端和读取模型复用。

```mermaid
sequenceDiagram
    participant Data as "数据库与赛程"
    participant Reader as "stage-read-model"
    participant Consumer as "major/swiss 或 competition-qualification/swiss"
    participant Core as "projectSwissStage"
    participant Ranking as "ranking"
    participant Pairing as "pairing"
    participant Display as "swiss-display-results"
    participant Bracket as "playoff-stage-read-model"

    Data-->>Reader: 队伍、轮次、比赛行
    Reader-->>Consumer: SwissStageReadModel
    Consumer->>Core: projectSwissStage()
    Core->>Ranking: computeValveBuchholzScore
    Core->>Ranking: compareSwissRanking
    Ranking-->>Core: 排名
    Consumer->>Pairing: groupSwissByRecord + 配对函数
    Pairing-->>Consumer: 当前轮对阵
    Reader->>Display: 用于界面结果预览
    Display-->>Display: 对当前轮未结算局增量增强比分
    Consumer-->>Bracket: 已晋级队伍与最终种子
    Bracket-->>Bracket: 生成淘汰赛框图
```

**图表来源**

- [core.ts:85-165](file://src/lib/swiss/core.ts#L85-L165)
- [ranking.ts:1-28](file://src/lib/swiss/ranking.ts#L1-L28)
- [pairing.ts:48-107](file://src/lib/swiss/pairing.ts#L48-L107)
- [swiss-display-results.ts:11-64](file://src/lib/matches/swiss-display-results.ts#L11-L64)
- [playoff-stage-read-model.ts:1-200](file://src/lib/matches/playoff-stage-read-model.ts#L1-L200)
- [stage-read-model.ts:56-90](file://src/lib/matches/stage-read-model.ts#L56-L90)

## 详细组件分析

### 瑞士轮核心投影 `core.ts`

核心函数是 `projectSwissStage`。其调用次序可以概括为：

1. 校验 `winThreshold` 和 `lossThreshold`。
2. 校验 `completedRound` 是非负整数。
3. 校验参赛者至少两人，且 ID 唯一、初始种子必须是 `1..entrants.length` 的完整排列。
4. 校验比赛 ID、轮数范围、参赛队是否在选手集中、是否出现自我对阵以及胜负方是否合法。
5. 建立按轮组织的队伍状态。
6. 逐项推进 `1..completedRound`。
7. 计算并排序，得到 `SwissProjection`。

异常处理遵循“快速失败”策略：重复 ID、非法种子、非法获胜方、非法轮数、非活跃队伍出现在某一轮，以及同一队伍在一轮中出现多次，都会抛出错误。这使瑞士轮更适合在编排管线中被主动校验，而不是吞掉脏数据继续计算。

需要特别注意的是 `projectSwissStage` 的输入只接受 `SwissCompletedMatch` 形式的数据，而不是直接读取整张赛程。这样做的好处是：调用方必须在更上游确定哪些比赛已经正式计入瑞士轮。

**章节来源**

- [core.ts:8-83](file://src/lib/swiss/core.ts#L8-L83)
- [core.ts:85-165](file://src/lib/swiss/core.ts#L85-L165)

### 排名算法与平分规则 `ranking.ts`

排名由两部分组成。

#### 1. Valve 风格 Buchholz

`computeValveBuchholzScore` 把所有已交手对手记录的 `wins - losses` 相加。如果某个对手不在提供的 `records` 映射中，它会抛出“找不到对手记录”的错误。因此 Buchholz 的稳定性取决于调用方是否传入了完整的已完成轮次战绩表。

#### 2. 确定性比较器

`compareSwissRanking` 使用四级排序键：

1. 胜场降序。
2. 负场升序。
3. Buchholz 降序。
4. 初始种子升序。

这个顺序非常重要。Buchholz 本身是“对手质量指标”，而 `initialSeed` 最后生效，使得在没有外部 tiebreaker 规则时仍能给出完全确定的排序。只要 `initialSeed` 构成 `1..N` 的排列，就不会出现完全相同记录且种子重复的情况。

```mermaid
flowchart TD
    CompareStart["比较队伍 A 与 B"] --> Wins{"A.wins 与 B.wins 是否不同"}
    Wins -->|"是"| ReturnWins["胜场更大者排前面"]
    Wins -->|"否"| Losses{"A.losses 与 B.losses 是否不同"}
    Losses -->|"是"| ReturnLosses["负场更少者排前面"]
    Losses -->|"否"| Buchholz{"A.buchholz 与 B.buchholz 是否不同"}
    Buchholz -->|"是"| ReturnBuchholz["对手净胜场更高者排前面"]
    Buchholz -->|"否"| Seed{"A.initialSeed 与 B.initialSeed 是否不同"}
    Seed -->|"是"| ReturnSeed["初始种子更小者排前面"]
    Seed -->|"否"| Equal["排名相同"]
```

**图表来源**

- [ranking.ts:9-28](file://src/lib/swiss/ranking.ts#L9-L28)

**章节来源**

- [ranking.ts:1-28](file://src/lib/swiss/ranking.ts#L1-L28)

### 配对算法 `pairing.ts`

配对模块提供三种能力。

#### 同分分组：`groupSwissByRecord`

该方法以 `"win-loss"` 为键把所有队伍分组，然后按胜场从高到低、胜场相同时负场从低到高排序，并把每组内部再按 `currentSeed` 从小到大排序。结果是幂等的、适合在配对前使用。

#### 初始第一轮：`pairSwissTopHalfBottomHalf`

第一轮的常见形态是上半区对阵下半区：第 1 名对最后一名，第 2 名对倒数第二名，以此类推。该方法要求队伍数量为正偶数，否则抛错。这是首轮最安全的默认策略，因为它可以避免初始阶段出现极端不平衡的对手强度差异。

#### 后续轮：`pairSwissHighLowZeroRematch`

后续轮通常采用“同分内高到低配对”，并附加以下约束：

| 约束 | 行为 |
|---|---|
| 队伍数量 | 必须为正偶数 |
| 记录一致性 | 同组所有队伍的 `wins` 和 `losses` 必须完全相同 |
| 历史重赛 | 已通过 `opponents` 排除曾交手过的队伍 |
| 全局可行性 | 剩余队伍必须能够完成零重赛完整配对 |
| 失败策略 | 无法找到满足可行性的最低种子对手时抛错 |

其中第三个和第四个约束最容易引发困惑。方法并非简单地“找最高 vs 最低然后跳过”，而是对候选对手逐个验证：去掉候选后，剩余队伍是否能形成完整零重赛配对。这一步依赖递归函数 `hasCompleteZeroRematchMatching`。

因此，“不能配对”并不一定意味着算法有 bug，更可能是：

- 当前轮某条比赛的结果尚未计入；
- `completedRound` 切错了轮次；
- 某队已在更早轮次与候选人交手；
- 同分组内奇数队或分布导致无法完成无重赛配对。

```mermaid
flowchart TD
    Input(["同分内队伍列表"]) --> ValidateCount["校验偶数个队伍"]
    ValidateCount --> ValidateSameRecord["校验所有队伍记录相同"]
    ValidateSameRecord --> Sort["按 currentSeed 升序排序"]
    Sort --> PickHigher["取出当前最高种子队伍作为 high"]
    PickHigher --> TryCandidates["从最低种子候选开始检查"]
    TryCandidates --> SkipReplay{"是否与 high 已有过交手"}
    SkipReplay -->|"是"| NextCandidate["尝试下一个候选"]
    SkipReplay -->|"否"| Feasible{"剩余队伍能否完成零重赛配对"}
    Feasible -->|"是"| CreatePair["创建一对 high 与 candidate"]
    Feasible -->|"否"| NextCandidate
    NextCandidate --> HasMore{"仍有候选？"}
    HasMore -->|"是"| TryCandidates
    HasMore -->|"否"| NoFeasible["抛出无可行配对错误"]
    CreatePair --> Remaining{"是否仍有队伍"}
    Remaining -->|"是"| PickHigher
    Remaining -->|"否"| Output["返回全部对阵"]
```

**图表来源**

- [pairing.ts:48-82](file://src/lib/swiss/pairing.ts#L48-L82)
- [pairing.ts:34-46](file://src/lib/swiss/pairing.ts#L34-L46)

**章节来源**

- [pairing.ts:1-107](file://src/lib/swiss/pairing.ts#L1-L107)

### 地图与 BO 数计算

Swiss 模块不负责具体地图或 Bo 的选择。类型中只有 `SwissPair` 携带较量的双方与种子，`SwissPair` 不包含地图。

地图和 Bo 数的计算由外层流程完成：

- `SwissPair` 是 Swiss 层输出的抽象对阵。
- 外层代码把 `higherSeedTeamId` 与 `lowerSeedTeamId` 传给调度器，再由对应比赛的 format 计算逻辑选择地图和 Bo。
- 这一点可以从 `stage-read-model.ts` 中比赛行的字段推断：展示与调度需要的不只是哪两队，还包括 `format`、`scoreA`、`scoreB`、`status` 等。

因此，如果要问“Swiss 是如何算出 map 的”，答案是：Swiss 只输出谁打谁和种子顺序；格式决策发生在配对结果之后的配对渲染和赛程编排层。

**章节来源**

- [types.ts:45-51](file://src/lib/swiss/types.ts#L45-L51)
- [swiss-display-results.ts:1-64](file://src/lib/matches/swiss-display-results.ts#L1-L64)
- [stage-read-model.ts:56-90](file://src/lib/matches/stage-read-model.ts#L56-L90)

### 结果展示读取：`swiss-display-results.ts`

`getSwissResultDisplayEntries` 的职责与 `projectSwissStage` 有明确分工：

| 维度 | `projectSwissStage` | `getSwissResultDisplayEntries` |
|---|---|---|
| 权威来源 | `SwissCompletedMatch` 和 `completedRound` | `SwissStageReadModel` |
| 目标 | 计算 canonical 排名 | 渲染比分区卡片 |
| 范围 | 精确到 `completedRound` | 只考虑当前活跃轮次 |
| 副作用 | 无 | 不修改输入对象，只返回新数组 |
| 容错性 | 失败数据直接抛错 | 静略非法或未结算局 |

其关键规则包括：

1. 使用 `finalizedRound + 1` 定位当前轮次。
2. 只统计 `status === "active"` 的队伍。
3. 从该轮的 `groups[].matchups` 聚合比赛。
4. 使用 `appearances` 计数确保同一场比赛中同一队在当前轮只出现一次。
5. 要求状态为 `finished`。
6. 要求分数为有限整数且不小于 0。
7. 要求分数不相等，因为瑞士轮常规局必须有胜负。
8. 要求对阵双方仍处于活跃状态。
9. 满足条件的局才会让赢家 `wins += 1`、输家 `losses += 1`。
10. 单元测试还明确要求调用前后 `data` 不被原地修改。

这一函数的存在是为了回答一个 UX 问题：**观众不应等到整轮所有局都 finish 才看到最早结束的计分变化**。但它明确声明自身不更新 canonical 排名、种子或轮次进度。

```mermaid
sequenceDiagram
    participant Page as "界面层"
    participant Reader as "stage-read-model"
    participant Display as "getSwissResultDisplayEntries"
    participant Cards as "比分区"

    Reader-->>Page: SwissStageReadModel
    Page->>Display: 传入 SwissStageReadModel
    Display->>Display: 查找 finalizedRound+1 且 active 的轮次
    Display->>Display: 收集 matches 并统计 appearances
    Display->>Display: 校验状态、分数类型与非空
    Display->>Display: 仅对合法胜利增赢、增负
    Display-->>Page: 新的显示条目
    Page->>Cards: 渲染临时比分
    Note over Display,Cards: 原 read model 保持不变
```

**图表来源**

- [swiss-display-results.ts:11-64](file://src/lib/matches/swiss-display-results.ts#L11-L64)
- [swiss-display-results.test.ts:1-104](file://src/lib/matches/swiss-display-results.test.ts#L1-L104)

**章节来源**

- [swiss-display-results.ts:1-64](file://src/lib/matches/swiss-display-results.ts#L1-L64)
- [swiss-display-results.test.ts:1-104](file://src/lib/matches/swiss-display-results.test.ts#L1-L104)

### 循环赛积分表：`stage-standings.ts`

`calculateStageRoundRobinStandings` 主要用于循环赛阶段。它对 Swiss 的直接价值在于两点：

- 接口层面展示了 RivalHub 如何组合 stage、match 与条目计算排名。
- 它显式拒绝非循环赛 stage 或没有比赛的情况。

当 `stage.type !== "round_robin"` 或没有竞争比赛时，该函数直接返回空数组。Swiss 阶段应优先走 `SwissStageReadModel` 与 `SwissProjection`，而不是强行套用循环赛排名函数。

**章节来源**

- [stage-standings.ts:1-40](file://src/lib/matches/stage-standings.ts#L1-L40)

### 从 Swiss 晋级到淘汰赛：`playoff-stage-read-model.ts`

`projectMajorPlayoffBracket` 是瑞士轮结果向淘汰赛过渡的关键衔接点。它接收：

- 已晋级的参赛者列表，含 `entryId`、`seed`、`teamName`、`logoUrl`。
- 正式淘汰赛阶段比赛。
- 是否有第三名争夺战。

它的处理步骤如下：

1. 使用最终种子生成四强对阵。
2. 把参赛者映射为 brackets-viewer 所需的参与者节点。
3. 建立 managedKey 到 DB match id 的对应表。
4. 按四分之一决赛、半决赛、决赛以及可选季军赛生成 bracket 节点。
5. 根据 match 的 `status` 映射为 `Ready`、`Running`、`Completed` 或 `Waiting`。
6. 根据已完成的比分写入 opponent result。

这里最重要的衔接点是：**瑞士轮的权威输出不是比赛本身，而是“哪些队伍进了淘汰赛”和“他们的最终种子”**。淘汰赛框图的布局由 `single_elimination`、`size: 8`、`seedOrdering: ["inner_outer"]` 等设置描述；真正的 seed 来自瑞士轮结束后对外暴露的最终排名。

```mermaid
stateDiagram-v2
    [*] --> 已完成瑞士轮
    已完成瑞士轮 --> 生成四强种子 : "抽取晋级队伍"
    生成四强种子 --> 生成四分之一决赛 : "inner_outer 种树"
    生成四分之一决赛 --> 比赛进行中 : "安排半决赛节点"
    比赛进行中 --> 半决赛完成 : "四强定两强"
    半决赛完成 --> 决赛 : "安排冠军节点"
    决赛 --> 淘汰赛结束 : "产生冠军"
    半决赛完成 --> 季军赛 : "可选并列第三"
    季军赛 --> 淘汰赛结束 : "产生并列第三"
    淘汰赛结束 --> [*]
```

**图表来源**

- [playoff-stage-read-model.ts:89-200](file://src/lib/matches/playoff-stage-read-model.ts#L89-L200)

**章节来源**

- [playoff-stage-read-model.ts:1-245](file://src/lib/matches/playoff-stage-read-model.ts#L1-L245)

## 依赖关系分析

### 内部依赖

```mermaid
graph LR
    Types["types.ts"]
    Ranking["ranking.ts"]
    Core["core.ts"]
    Pairing["pairing.ts"]
    Display["swiss-display-results.ts"]
    ReadModel["stage-read-model.ts"]
    Standings["stage-standings.ts"]
    Playoff["playoff-stage-read-model.ts"]
    MajorConsumer["major/swiss.ts"]
    QualConsumer["competition-qualification/swiss.ts"]

    Core --> Types
    Core --> Ranking
    Pairing --> Types
    Display --> ReadModel
    ReadModel --> Core
    MajorConsumer --> Core
    MajorConsumer --> Pairing
    QualConsumer --> Core
    QualConsumer --> Pairing
    Playoff --> ReadModel
    Standings --> ReadModel
```

**图表来源**

- [core.ts:1-165](file://src/lib/swiss/core.ts#L1-L165)
- [pairing.ts:1-107](file://src/lib/swiss/pairing.ts#L1-L107)
- [swiss-display-results.ts:1-64](file://src/lib/matches/swiss-display-results.ts#L1-L64)
- [stage-read-model.ts:56-90](file://src/lib/matches/stage-read-model.ts#L56-L90)
- [stage-standings.ts:1-40](file://src/lib/matches/stage-standings.ts#L1-L40)
- [playoff-stage-read-model.ts:1-200](file://src/lib/matches/playoff-stage-read-model.ts#L1-L200)

主要依赖方向是从“读取模型”指向“Swiss 纯函数”，再由业务消费端组织轮次与展示。类型被多个文件共享，但没有出现反向耦合。

### 数据来源

| 数据类别 | 来源文件 | 用途 |
|---|---|---|
| 参赛者与种子 | `stage-read-model.ts` 的 `SwissStageReadModel.competitionEntries` | 初始排名与页面列表 |
| 已完成 canonical 比赛 | `core.ts` 的 `SwissCompletedMatch` | 累积胜负与 Buchholz |
| 轮次与小组赛分组 | `stage-read-model.ts` 的 `rounds[].groups[].matchups` | 当前轮次配对与结果展示 |
| 已完成比赛比分 | `stage-read-model.ts` 的 `match.scoreA`、`match.scoreB` | 显示结果临时调整 |
| 淘汰赛阶段比赛 | `playoff-stage-read-model.ts` | 渲染 bracket |
| 外部调用端 | `major/swiss.ts`、`competition-qualification/swiss.ts` | 触发配对与结果投影 |

**章节来源**

- [stage-read-model.ts:56-90](file://src/lib/matches/stage-read-model.ts#L56-L90)
- [core.ts:85-165](file://src/lib/swiss/core.ts#L85-L165)
- [playoff-stage-read-model.ts:89-200](file://src/lib/matches/playoff-stage-read-model.ts#L89-L200)

### 消费者

`projectSwissStage` 被以下模块直接导入：

- `src/lib/major/swiss.ts`
- `src/lib/competition-qualification/swiss.ts`

`SwissPair`、`groupSwissByRecord`、`pairSwissHighLowZeroRematch`、`pairSwissTopHalfBottomHalf` 同样被上述两处的轮换逻辑使用。UI 侧通过 `SwissStageReadModel` 消费当前轮次和结果。

**章节来源**

- [major/swiss.ts:11-15](file://src/lib/major/swiss.ts#L11-L15)
- [competition-qualification/swiss.ts:1-5](file://src/lib/competition-qualification/swiss.ts#L1-L5)

## 性能考量

Swiss 模块整体偏小型，但其复杂度随参赛数和轮次数增长。

| 场景 | 时间复杂度 | 说明 |
|---|---|---|
| `projectSwissStage` 按轮扫描比赛 | O(M + R × T) | M 为比赛数，R 为轮数，T 为队伍数 |
| 构建 Buchholz | O(T × H) | H 为每队的平均交手数 |
| 默认排序 | O(T log T) | 稳定且确定性 |
| `groupSwissByRecord` | O(T log T) | 分组后对组间排序 |
| 零重赛可行性回溯 | 最坏指数级 | 每次候选都要递归检查剩余队伍 |
| 结果展示过滤 | O(M) | 基于 Map 查重 |

需要注意的主要成本瓶颈是 `pairSwissHighLowZeroRematch`。每当同分组的队伍较多，并且候选对手不断被剔除时，内部的 `available.filter` 与递归 `hasCompleteZeroRematchMatching` 会产生较多中间数组。对于典型赛事规模，这仍然是毫秒级操作，但在大规模测试或长链推理脚本中值得留意。

优化建议：

1. 保持 `projectsSwissStage` 的输入最小化，不要把整个赛季比赛一次性传入 Swiss。
2. 在调用配对前先用 `groupSwissByRecord` 缩小候选集。
3. 不要让“历史重赛不可解”成为常态；应当在上游修复数据或轮次切片，而不是降级为弱配对。
4. 结果展示层的 `appearances` 查表已经是常数时间，无需进一步缓存。
5. 排序和 Map 查找已具备确定性，应避免引入不稳定哈希顺序。

## 故障排查指南

### 手动编排一局瑞士轮的示例数据

以下示例不粘贴源码，只给出数据结构与流转路径。

假设 6 支队伍 `E0..E5`，初始种子为 1 到 6，配置为：

- `winThreshold`：3
- `lossThreshold`：3
- `completedRound`：0

第一轮结束后，预期输入为三份已完成 canonical 比赛：

| 字段 | 值 |
|---|---|
| `matchId` | `m-1a`、`m-1b`、`m-1c` |
| `round` | 均为 `1` |
| `entryAId` / `entryBId` | `(E0, E5)`、`(E1, E4)`、`(E2, E3)` |
| `winnerId` | 每局指定一支队伍 |

调用 `projectSwissStage` 时应得到：

- 每队 `wins` 或 `losses` 为 1。
- `buchholz` 由对手当时的净胜场计算。
- `currentSeed` 由胜场、负场、Buchholz、初始种子共同决定。
- 所有队伍仍为 `active`。

第二轮输入只需再追加三场 `round` 为 2 的比赛。若某局未结束，则该轮仍可作为 `completedRound = 2` 的快照，但该局的胜负不参与累计。

第三轮后，若某队达到 `winThreshold = 3`，其 `status` 应为 `advanced`；达到 `lossThreshold = 3` 时 `status` 应为 `eliminated`。若没有 `active` 队伍，`isComplete` 为真。

### 配对异常的排查顺序

当 `pairSwissHighLowZeroRematch` 抛出“不存在完整零重赛配对”时，应按以下顺序检查：

1. 队伍数量是否为正偶数。
2. 同组所有队伍的 `wins` 和 `losses` 是否一致。
3. 是否正确按 `currentSeed` 排序。
4. 每一队的 `opponents` 是否只包含真正打过比赛的队伍。
5. 候选对手是否确实在 `opponents` 中被正确跳过。
6. 去除候选后剩余集合是否为偶数，以及能否递归完成完整配对。
7. 是否有一场比赛遗漏或未计入 `completedRound`。
8. 是否把已结束轮次的比分又当作当前轮输入。
9. 是否使用了初始种子对应的 `pairSwissTopHalfBottomHalf` 而非同分组配对。

### 排名不一致的排查顺序

当前端榜单与预期不符时，按以下顺序检查：

1. `completedRound` 是否比实际已结束的轮次小。
2. 是否存在 `round > completedRound` 的比赛被误传。
3. 胜负是否被重复累加。
4. `buchholz` 使用的 `records` 是否覆盖了 `1..completedRound` 的所有队伍。
5. 是否有队伍在同一轮中出现两次。
6. 是否有队伍在某一轮中已是 `advanced` 或 `eliminated`。
7. 是否有人希望自定义 tiebreaker，而系统中使用的是固定 W/L/Buchholz/seed。
8. 显示榜和 canonical 榜是否被混淆；`getSwissResultDisplayEntries` 可能让同一队伍在不同刷新时刻呈现不同临时比分。
9. 淘汰赛前后的种子是否来自同一个投影结果。

### 显示榜与权威榜的差异

`getSwissResultDisplayEntries` 的测试中有一条重要断言：即使对传入数据做了临时修改，原对象也必须保持不变。因此，若发现“界面刷新改变了底层 read model”，应先确认是否有人在别处直接 mutation 了 `data.rounds` 或 `data.competitionEntries`，而不是归因于该展示函数。

**章节来源**

- [core.ts:8-83](file://src/lib/swiss/core.ts#L8-L83)
- [pairing.ts:48-82](file://src/lib/swiss/pairing.ts#L48-L82)
- [ranking.ts:1-28](file://src/lib/swiss/ranking.ts#L1-L28)
- [swiss-display-results.ts:11-64](file://src/lib/matches/swiss-display-results.ts#L11-L64)
- [swiss-display-results.test.ts:39-104](file://src/lib/matches/swiss-display-results.test.ts#L39-L104)

## 结论

RivalHub 的瑞士轮系统用四个短小文件明确了四条清晰边界：

- **类型层**描述输入、状态与配对结构。
- **排名层**提供稳定的 Buchholz 与四级 tiebreaker。
- **核心层**以 `completedRound` 为权威切面，累积胜负、计算排名并划分活跃、晋级、淘汰状态。
- **配对层**提供首轮半区配对、同分分组和高低零重赛配对。

`src/lib/matches/` 下的展示层、循环赛积分表和淘汰赛衔接分别承担相邻职责：

- `swiss-display-results.ts` 允许在整轮未终结时显示最早结果，但不污染权威快照。
- `stage-standings.ts` 表达 RivalHub 的循环赛排名范式，并与 Swiss 分层共存。
- `playoff-stage-read-model.ts` 把“已晋级队伍 + 最终种子”转为淘汰赛框图。

若要评估一段 Swiss 实现是否正确，最简单的方法是先核对三个问题：`completedRound` 是否正确切分历史与当前轮；同分分组是否确实使用了相同记录；配对是否真正实现了零重赛全局可行性。这三点在 `core.ts` 与 `pairing.ts` 中有明确的实现约定，也构成了未来修改时最重要的回归保护。