# 淘汰赛对阵系统（Bracket）

<cite>
**本文档引用的文件**
- [src/lib/bracket/index.ts](file://src/lib/bracket/index.ts)
- [src/lib/bracket/display-scores.ts](file://src/lib/bracket/display-scores.ts)
- [src/lib/bracket/storage-contract.ts](file://src/lib/bracket/storage-contract.ts)
- [src/lib/matches/display-score.ts](file://src/lib/matches/display-score.ts)
- [src/lib/matches/result-rules.ts](file://src/lib/matches/result-rules.ts)
- [src/lib/matches/series-correction-rules.ts](file://src/lib/matches/series-correction-rules.ts)
- [src/lib/matches/series-score-correction.ts](file://src/lib/matches/series-score-correction.ts)
- [src/lib/major/stage-transition.ts](file://src/lib/major/stage-transition.ts)
- [tests/integration/db/series-score-correction.test.ts](file://tests/integration/db/series-score-correction.test.ts)
</cite>

## 目录

1. [简介](#简介)
2. [项目结构](#项目结构)
3. [核心组件](#核心组件)
4. [架构总览](#架构总览)
5. [详细组件分析](#详细组件分析)
6. [依赖关系分析](#依赖关系分析)
7. [性能与一致性考虑](#性能与一致性考虑)
8. [故障排查指南](#故障排查指南)
9. [结论](#结论)
10. [附录：BO5 对阵链示例](#附录bo5-对阵链示例)

## 简介

RivalHub 的淘汰赛对阵系统负责把系列赛事实转换为“对阵图”，并让晋级逻辑、存储契约和视图展示保持一致。该系统的关键设计目标是：

- 将第三方 `brackets-manager` 的内部标识隔离在适配层内部，领域代码只持有赛季、阶段键与参赛队稳定 ID。
- 持久化对象必须通过 JSON schema 类型的 `BracketDatabase` 描述，禁止业务方直接读写底层表。
- 对决赛图进行显示时，只修改展示副本；真实胜负仍由比赛结果和系列赛规则决定。
- Bo1、Bo3、Bo5 系列赛的胜负阈值统一由结果校验模块驱动，对阵推进仅在匹配完成后再向上传播。
- 系列赛比分更正需要先预览变更、锁定后续地图，再写入审计记录，避免误改导致错误晋级。

## 项目结构

与对阵系统直接相关的核心文件集中在以下位置：

| 路径 | 职责 |
|---|---|
| [src/lib/bracket/index.ts](file://src/lib/bracket/index.ts) | 对阵模型创建、状态加载与保存、节点投影、结果推进与已解析比赛收集 |
| [src/lib/bracket/display-scores.ts](file://src/lib/bracket/display-scores.ts) | 将系列赛比分映射到对阵节点展示坐标 |
| [src/lib/bracket/storage-contract.ts](file://src/lib/bracket/storage-contract.ts) | 导出 `brackets-manager` 的 `Database` 类型作为存储契约别名 |
| [src/lib/matches/display-score.ts](file://src/lib/matches/display-score.ts) | 单场比赛比分渲染规则，决定是否用回合分或系列赛比分展示 |
| [src/lib/matches/result-rules.ts](file://src/lib/matches/result-rules.ts) | 系列赛与单图的胜负规则、进度计算和冲突校验 |
| [src/lib/matches/series-correction-rules.ts](file://src/lib/matches/series-correction-rules.ts) | 提前完赛式比分更正计划，包含阻断项 |
| [src/lib/matches/series-score-correction.ts](file://src/lib/matches/series-score-correction.ts) | 系列赛更正预览、提交、幂等重放及下游任务处理 |
| [src/lib/major/stage-transition.ts](file://src/lib/major/stage-transition.ts) | Swiss 阶段冻结后触发下一阶段种子、晋级资格及数据准备 |

```mermaid
graph TB
    BracketIndex["bracket 适配器<br/>模型、状态与推进"]
    DisplayScores["display-scores<br/>显示比分投影"]
    StorageContract["storage-contract<br/>BracketDatabase 契约"]
    DisplayScore["matches display-score<br/>单场比分渲染"]
    ResultRules["matches result-rules<br/>系列赛与单图规则"]
    SeriesCorrectionRules["matches series-correction-rules<br/>提前完赛计划"]
    SeriesScoreCorrection["matches series-score-correction<br/>更正预览与提交"]
    StageTransition["major stage-transition<br/>阶段转换前置"]
    Database["数据库与比赛事实"]
    Viewer["DAK 对阵 viewer"]

    BracketIndex --> StorageContract
    BracketIndex --> ResultRules
    DisplayScores --> BracketIndex
    DisplayScores --> DisplayScore
    DisplayScore --> ResultRules
    SeriesScoreCorrection --> SeriesCorrectionRules
    SeriesScoreCorrection --> ResultRules
    StageTransition --> ResultRules
    BracketIndex --> Database
    SeriesScoreCorrection --> Database
    ViewProjection["节点拓扑投影"]
    BracketIndex --> ViewProjection
    Viewer --> ViewProjection
```

**图表来源**
- [src/lib/bracket/index.ts:1-630](file://src/lib/bracket/index.ts#L1-L630)
- [src/lib/bracket/display-scores.ts:1-56](file://src/lib/bracket/display-scores.ts#L1-L56)
- [src/lib/matches/display-score.ts:1-69](file://src/lib/matches/display-score.ts#L1-L69)
- [src/lib/matches/result-rules.ts:1-124](file://src/lib/matches/result-rules.ts#L1-L124)
- [src/lib/matches/series-correction-rules.ts:1-76](file://src/lib/matches/series-correction-rules.ts#L1-L76)
- [src/lib/matches/series-score-correction.ts:1-240](file://src/lib/matches/series-score-correction.ts#L1-L240)
- [src/lib/major/stage-transition.ts:1-200](file://src/lib/major/stage-transition.ts#L1-L200)

## 核心组件

### 对阵适配层

`src/lib/bracket/index.ts` 是外部调用 `brackets-manager` 的唯一入口。它承担了以下几件事：

1. 使用 `competitionStageBracketStates` 表按竞赛阶段保存和加载序列化后的 provider 状态。
2. 对外暴露 `Database`，但通过 `serializeStageBracket` 输出稳定的 `BracketData`。
3. 使用 `collectResolvedMatches` 把 provider 中的 participant ID 解析为稳定的 RivalHub 参赛队 ID。
4. 提供 `createStageBracket`，先注册参赛者，再用其数字 ID 参与 seeding，而不是用容易冲突的队名。
5. 提供 `advanceStageBracket`，将系列赛胜利转化为对阵节点推进，并返回新增的可关联比赛条目。
6. 提供 `projectStageBracketNodes`，把 provider 的阶段、分组、轮次和比赛映射成 DAK viewer 需要的节点结构。

该文件还强调一个原则：业务层不能持有 provider 的参与者数字 ID，只能持有 `CompetitionEntry.id`。

#### 关键类型定义

| 类型 | 含义 |
|---|---|
| `BracketStageRef` | 阶段引用，含稳定 ID、名称、可选类型 |
| `BracketParticipantRef` | 参与者引用，含 provider ID、显示名称、RivalHub 参赛队 ID |
| `BracketRoundRef` | 轮次引用，含 ID、阶段 ID、分组 ID 和轮号 |
| `BracketGroupRef` | 分组引用，含 ID、阶段 ID 和分组号 |
| `BracketMatch` | 比赛行，含双方、比分、胜负标记和子图数量 |
| `BracketMatchGame` | 单局映射数据结构 |
| `BracketNodeProjection` | 对外节点拓扑，含边 `nextWinNodeId` 和 `nextLossNodeId` |
| `ResolvedBracketMatch` | 已解析的 provider 比赛，含 entryAId、entryBId、组号和轮号 |
| `ResolvedBracketMatchInput` | 写入 RivalHub 比赛表所需的输入包 |

**本节来源**
- [src/lib/bracket/index.ts:1-25](file://src/lib/bracket/index.ts#L1-L25)
- [src/lib/bracket/index.ts:26-96](file://src/lib/bracket/index.ts#L26-L96)
- [src/lib/bracket/index.ts:97-140](file://src/lib/bracket/index.ts#L97-L140)
- [src/lib/bracket/index.ts:545-624](file://src/lib/bracket/index.ts#L545-L624)

### 存储契约

`src/lib/bracket/storage-contract.ts` 是一个极薄契约文件，导出 `brackets-manager` 的 `Database` 类型并重命名为 `BracketDatabase`。这样做使持久化字段可以被 TypeScript 约束，同时避免业务代码导入第三方库细节。

所有对序列化状态的读写都应经过 bracket 适配层的函数：

- `loadStageBracketState`：按阶段键加载单个 provider 状态。
- `loadStageBracketViews`：加载指定竞赛下的全部阶段视图。
- `saveStageBracketState`：使用 upsert 写入 JSON 数据和时间戳。

这种设计使得存储格式变化可以在适配层统一处理，而不必搜索全部业务调用点。

**本节来源**
- [src/lib/bracket/storage-contract.ts:1-1](file://src/lib/bracket/storage-contract.ts#L1-L1)
- [src/lib/bracket/index.ts:97-140](file://src/lib/bracket/index.ts#L97-L140)

### 系列赛比分渲染

`src/lib/matches/display-score.ts` 不修改真实比分，只提供展示投影。其核心判断是：

1. 比赛必须已结束且结果为记录状态。
2. 系列赛比分必须合法。
3. 只有 BO1 且非弃权、仅存在一张有效地图、回合分数满足 CS2 规则时，才渲染为“rounds”。
4. 否则保持 `kind: "series"`。

若回合分、胜者方向或地图顺序不合法，渲染层不会把回合分写回对阵视图。

**本节来源**
- [src/lib/matches/display-score.ts:1-69](file://src/lib/matches/display-score.ts#L1-L69)

### 系列赛比分更正

`src/lib/matches/series-score-correction.ts` 与 `series-correction-rules.ts` 共同实现“早期比分离合”式更正：

- 请求必须指明要更正的地图 ID、目标分数以及旧分数。
- 预览阶段使用 `planEarlySeriesFinish` 模拟纠正后的完整地图序列。
- 如果纠正后会形成实际完赛，则要求更早地图之后没有冲突事实，并检查后续地图的执行证据。
- 提交阶段生成唯一审查摘要，支持幂等检测，防止重复应用导致多次完结或重复审计日志。

集成测试覆盖了 BO3 对称完成、重复确认不重放、后续地图存在事实时被阻断等场景。

**本节来源**
- [src/lib/matches/series-score-correction.ts:1-120](file://src/lib/matches/series-score-correction.ts#L1-L120)
- [src/lib/matches/series-score-correction.ts:120-240](file://src/lib/matches/series-score-correction.ts#L120-L240)
- [src/lib/matches/series-correction-rules.ts:1-76](file://src/lib/matches/series-correction-rules.ts#L1-L76)
- [tests/integration/db/series-score-correction.test.ts:1-200](file://tests/integration/db/series-score-correction.test.ts#L1-L200)

## 架构总览

对阵系统分为四层：

1. **显示层**：从比赛表和地图表推导出展示用比分。
2. **规则层**：决定 Bo1/Bo3/Bo5 的获胜条件、地图合法性、前后一致性和冲突。
3. **适配层**：封装 `brackets-manager`，管理阶段、节点、边和持久化。
4. **阶段过渡层**：Swiss 阶段冻结后，生成下一阶段的种子和比赛准备数据。

```mermaid
flowchart TD
    MatchTable["比赛与地图事实"] --> DisplayScore["显示比分投影"]
    DisplayScore --> ValidationResult["比分与胜负规则校验"]
    ValidationResult --> BracketDisplay["对阵显示副本"]
    ValidationResult --> SeriesCorrection["系列赛比分更正预览"]
    SeriesCorrection --> CorrectionPlan["提前完赛计划"]
    CorrectionPlan --> SeriesCompletion["比赛完结流程"]
    SeriesCompletion --> BracketAdvance["对阵节点推进"]
    BracketAdvance --> NodeProjection["节点拓扑投影"]
    NodeProjection --> BracketViewer["DAK 对阵视图"]
    StageComplete["阶段冻结"] --> StageTransition["下一阶段种子与晋级资格"]
    StageTransition --> SeriesCompletion
```

[无图表来源；上图用于说明概念分层，不绑定具体单一文件]

## 详细组件分析

### 对阵图模型、节点与边

`src/lib/bracket/index.ts` 中，对阵由阶段、分组、轮次、比赛和参赛者共同描述。节点并非手工拼接，而是由 `projectStageBracketNodes` 根据 provider 的 group 编号和 round 编号推导。

对于单败制：

- 必须只有一个分组。
- 最后一轮必须有恰好一场比赛。
- 每场比赛的胜利者边指向下一轮同一组中上一场获胜者的位置。

对于双败制：

- 必须存在胜者组、败者组和总决赛三个分组。
- 败者组的最大轮数受胜者组轮数约束。
- 胜者组失败者被放入对应的败者组分支，最终两条路径汇入总决赛。

边的判定方式不是由 RivalHub 系列赛行反向推断，而是由 provider 提供的拓扑保证。若拓扑不符合预期，投影函数返回空节点数组，而不是猜测边。

```mermaid
classDiagram
    class BracketStage {
        +number id
        +string name
        +type type
        +settings settings
    }

    class BracketParticipantRef {
        +number id
        +string name
        +string rivalhubEntryId
    }

    class BracketRoundRef {
        +number id
        +number stage_id
        +number group_id
        +number number
    }

    class BracketGroupRef {
        +number id
        +number stage_id
        +number number
    }

    class BracketMatch {
        +number id
        +number stage_id
        +number group_id
        +number round_id
        +number number
        +status status
        +opponent1 opponent1
        +opponent2 opponent2
    }

    class BracketNodeProjection {
        +string id
        +string label
        +number round
        +string lane
        +string nextWinNodeId
        +string nextLossNodeId
    }

    BracketMatch --> BracketRoundRef : "通过 round_id 引用"
    BracketMatch --> BracketGroupRef : "通过 group_id 引用"
    BracketMatch --> BracketParticipantRef : "通过 opponent1/2 的 participant id 间接关联"
    BracketNodeProjection --> BracketMatch : "由 match/group/round 组合位置投影"
```

**图表来源**
- [src/lib/bracket/index.ts:12-96](file://src/lib/bracket/index.ts#L12-L96)
- [src/lib/bracket/index.ts:251-520](file://src/lib/bracket/index.ts#L251-L520)
- [src/lib/bracket/index.ts:545-624](file://src/lib/bracket/index.ts#L545-L624)

### 系列赛比分到对阵视图的转换规则

`src/lib/bracket/display-scores.ts` 只接受显示比分，不做真实对抗决策。转换规则包括：

- 通过 `bracketNodeId` 查找节点。
- 通过 participant ID 映射到 `opponent1` 与 `opponent2`。
- 若显示列表中的队伍 ID 无法与节点双方匹配，则原样返回。
- 将显示层 A/B 分数按队伍身份填入对应对手框。
- 不改变 `result` 字段和原始比赛事实。

这个“显示副本”模式避免了前端或显示层误改对阵胜负的事实。

```mermaid
sequenceDiagram
    participant Viewer as "DAK 对阵查看器"
    participant DisplayScores as "display-scores"
    participant Data as "BracketData"
    participant Rules as "match display-score 与 result-rules"

    Viewer->>DisplayScores: "传入 BracketData 和显示比分"
    DisplayScores->>Data: "读取 participant 和 match"
    DisplayScores->>Rules: "校验显示比分是否可安全展示"
    Rules-->>DisplayScores: "回合分或系列赛比分"
    DisplayScores->>Data: "构造 match 展示副本"
    DisplayScores-->>Viewer: "带得分的对阵视图"
```

**图表来源**
- [src/lib/bracket/display-scores.ts:1-56](file://src/lib/bracket/display-scores.ts#L1-L56)
- [src/lib/matches/display-score.ts:1-69](file://src/lib/matches/display-score.ts#L1-L69)

**本节来源**
- [src/lib/bracket/display-scores.ts:1-56](file://src/lib/bracket/display-scores.ts#L1-L56)
- [src/lib/matches/display-score.ts:1-69](file://src/lib/matches/display-score.ts#L1-L69)

### 对阵存储契约与持久化格式

持久化格式由 `brackets-manager` 的 `Database` 描述，并通过 `src/lib/bracket/storage-contract.ts` 以 `BracketDatabase` 别名暴露。实际行存储在 `competition-stage-bracket-states` 表中，字段包括：

- `competitionId`
- `stageKey`
- `data`
- `updatedAt`

写入采用 upsert 策略：相同竞争阶段与阶段键冲突时覆盖 `data` 并更新时间戳。读取时通过适配层统一反序列化为 `BracketData`，不再暴露 provider 内部的字段差异。

| 用途 | 接口 |
|---|---|
| 查询全部阶段视图 | `loadStageBracketViews` |
| 查询选手 ID 集合 | `loadStageBracketEntrantIds` |
| 查询节点拓扑 | `loadStageBracketNodeViews` |
| 保存状态 | `saveStageBracketState` |

**本节来源**
- [src/lib/bracket/storage-contract.ts:1-1](file://src/lib/bracket/storage-contract.ts#L1-L1)
- [src/lib/bracket/index.ts:97-140](file://src/lib/bracket/index.ts#L97-L140)
- [src/lib/bracket/index.ts:141-200](file://src/lib/bracket/index.ts#L141-L200)

### 与结果规则的关系

`src/lib/matches/result-rules.ts` 是系列赛胜负的权威依据。它定义了：

| 函数 | 作用 |
|---|---|
| `validateSeriesScore` | 校验 Bo1/Bo3/Bo5 的系列赛总分 |
| `validateMapScore` | 校验单图是否为非负整数且胜方满足 13 + 3k 的 CS2 规则 |
| `computeSeriesScoreAfterMap` | 增加一局后更新系列赛胜场 |
| `computeSeriesProgress` | 基于已有地图计算累计胜场和是否结束 |
| `validateSeriesAgainstMaps` | 确保声明的最终比分不违反已完成的地图结果 |

这些规则既服务于比分录入，也服务于系列赛更正、系列赛完结、以及阶段转换前的数据校验。

### 系列赛比分更正在对阵中的影响

`src/lib/matches/series-correction-rules.ts` 中的 `planEarlySeriesFinish` 会按地图顺序重新累积胜场，并在达到获胜阈值时找到决胜图。它同时维护两个重要集合：

- 校正后的 `scoreA`/`scoreB`。
- 已发生的 `currentA`/`currentB` 与阻止继续修正的 `blockers`。

如果已经形成的实际比分已达到获胜阈值，即使当前记录不一致，也要阻止“静默修复”掩盖真实比赛事实。

`src/lib/matches/series-score-correction.ts` 在此基础上进一步锁住比赛、读取历史审计、Demo 导入、统计数据、阵容和赛后报告，生成不可伪造的审查 revision。提交时会检测是否有相同的审查项已被应用，从而避免重复完成。

```mermaid
flowchart TD
    Start(["开始更正版"]) --> Parse["校验请求参数"]
    Parse --> Lock["锁定比赛和地图"]
    Lock --> CheckStatus{"状态允许更正？"}
    CheckStatus -->|否| Error["拒绝异常"]
    CheckStatus -->|是| MapLoad["加载有序地图结果"]
    MapLoad --> Plan["planEarlySeriesFinish 模拟更正"]
    Plan --> Finished{"是否构成早完成？"}
    Finished -->|否| Empty["返回空预览"]
    Finished -->|是| Progression["评估下游完成进度"]
    Progression --> Evidence["检查后续地图执行证据"]
    Evidence --> Preview["生成审查 revision 与阻断项"]
    Preview --> Submit["幂等提交"]
    Submit --> Audit["写入审计日志"]
    Audit --> Finish["完结系列赛"]
```

**图表来源**
- [src/lib/matches/series-score-correction.ts:70-120](file://src/lib/matches/series-score-correction.ts#L70-L120)
- [src/lib/matches/series-score-correction.ts:120-240](file://src/lib/matches/series-score-correction.ts#L120-L240)
- [src/lib/matches/series-correction-rules.ts:1-76](file://src/lib/matches/series-correction-rules.ts#L1-L76)

**本节来源**
- [src/lib/matches/series-correction-rules.ts:1-76](file://src/lib/matches/series-correction-rules.ts#L1-L76)
- [src/lib/matches/series-score-correction.ts:1-240](file://src/lib/matches/series-score-correction.ts#L1-L240)
- [tests/integration/db/series-score-correction.test.ts:1-200](file://tests/integration/db/series-score-correction.test.ts#L1-L200)

### 阶段结束时对阵生成触发点

阶段过渡位于 `src/lib/major/stage-transition.ts`。它的主要职责是：

1. 确认源 Swiss StageRun 已完成第五轮。
2. 解析并验证阶段快照。
3. 检查下一阶段是否存在。
4. 读取八支晋级队伍。
5. 结合直入种子队伍完成播种排序。
6. 生成首轮瑞士比赛并准备后续数据。

在涉及对阵时，此模块通过完成事实与系列赛规则共同决定晋级资格，再由更高层调用对阵适配层写入新的阶段状态与比赛。这一层也不直接推断对阵边，而是使用阶段配置和已完成事实产出确定性结果。

**本节来源**
- [src/lib/major/stage-transition.ts:1-200](file://src/lib/major/stage-transition.ts#L1-L200)

### 对阵推进与边界行为

`src/lib/bracket/index.ts` 中的 `advanceStageBracket` 是系列赛胜出后真正推动对阵上移的地方：

- 阶段键不能为空。
- node id 必须是整数。
- 比分不允许平局。
- 写入后将状态导出为新数据。
- 只返回此前不存在的新解析比赛。

随后上层代码会把新解析比赛写入 RivalHub 比赛表，并用 `ensureResolvedBracketMatch` 进行兼容性校验。当季节、队伍、阶段、格式、node id 或可选的轮次信息不一致时，拒绝静默复用。

```mermaid
sequenceDiagram
    participant Caller as "调用方"
    participant Adapter as "bracket index"
    participant Manager as "brackets-manager"
    participant Database as "序列化状态"
    participant MatchTable as "RivalHub matches 表"

    Caller->>Adapter: "advanceStageBracket(stageKey, nodeId, score)"
    Adapter->>Manager: "更新比赛状态并落位胜负"
    Manager->>Database: "导出新的 Serialized State"
    Adapter->>Adapter: "collectResolvedMatches 比较新旧集合"
    Adapter-->>Caller: "updatedData 和新增已解析比赛"
    Caller->>MatchTable: "写入比赛并做兼容性校验"
```

**图表来源**
- [src/lib/bracket/index.ts:199-250](file://src/lib/bracket/index.ts#L199-L250)
- [src/lib/bracket/index.ts:201-250](file://src/lib/bracket/index.ts#L201-L250)

**本节来源**
- [src/lib/bracket/index.ts:199-250](file://src/lib/bracket/index.ts#L199-L250)

## 依赖关系分析

```mermaid
graph LR
    Index["bracket/index.ts"]
    DisplayScores["bracket/display-scores.ts"]
    StorageContract["bracket/storage-contract.ts"]
    DisplayScore["matches/display-score.ts"]
    ResultRules["matches/result-rules.ts"]
    CorrectionRules["matches/series-correction-rules.ts"]
    SeriesCorrection["matches/series-score-correction.ts"]
    StageTransition["major/stage-transition.ts"]

    DisplayScores --> Index
    Index --> StorageContract
    DisplayScore --> ResultRules
    DisplayScores --> DisplayScore
    SeriesCorrection --> CorrectionRules
    SeriesCorrection --> ResultRules
    StageTransition --> ResultRules
    Index --> ResultRules
```

**图表来源**
- [src/lib/bracket/index.ts:1-25](file://src/lib/bracket/index.ts#L1-L25)
- [src/lib/bracket/display-scores.ts:1-10](file://src/lib/bracket/display-scores.ts#L1-L10)
- [src/lib/matches/display-score.ts:1-10](file://src/lib/matches/display-score.ts#L1-L10)
- [src/lib/matches/result-rules.ts:1-124](file://src/lib/matches/result-rules.ts#L1-L124)
- [src/lib/matches/series-correction-rules.ts:1-20](file://src/lib/matches/series-correction-rules.ts#L1-L20)
- [src/lib/matches/series-score-correction.ts:1-40](file://src/lib/matches/series-score-correction.ts#L1-L40)
- [src/lib/major/stage-transition.ts:1-40](file://src/lib/major/stage-transition.ts#L1-L40)

## 性能与一致性考虑

- 适配器每次推进都会重建内存数据库并导出全量状态。简单小样本对阵成本很低，但如果某阶段存在大量嵌套节点，应只在真实系列赛结果变化时才调用推进。
- 加载所有阶段视图时使用 `competitionId` 过滤；查询节点拓扑时应只针对当前赛季相关阶段，避免扫描无关 JSON。
- `serializeStageBracket` 会在每场比赛中复制 opponents 对象，适合读多写少的前端消费。
- 系列赛比分更正使用事务、比赛锁、上游历史快照和 audit log，保证审查可追溯。
- 幂等性只在 identity、stage、format 都一致时成立，因此 `ensureResolvedBracketMatch` 在不兼容时会抛出异常，而非静默覆盖。

[本节提供通用指导，不直接分析具体代码片段]

## 故障排查指南

### 对阵错位

常见表现是 A 队名字出现在错误一侧，或 B 队名次颠倒。应按以下顺序排查：

1. 检查 `collectResolvedMatches` 是否正确使用 participant 的 `rivalhubEntryId`，而不是数组位置或队名。
2. 检查 `projectBracketDisplayScores` 是否正确把显示比分按 entryAId/entryBId 写入对应 `opponent1/opponent2`。
3. 检查 `resolveFinalBracketNodeId` 使用的分组编号是否符合单败或双败假设。
4. 检查 provider 的 stage/type、group.number 和 round.number 是否与实际拓扑一致。

**本节来源**
- [src/lib/bracket/index.ts:545-624](file://src/lib/bracket/index.ts#L545-L624)
- [src/lib/bracket/display-scores.ts:1-56](file://src/lib/bracket/display-scores.ts#L1-L56)

### 胜者提升到失败侧

双败制中，败者组位置由 `localRound`、`matchCount` 和 `match.number` 共同决定。如果出现胜者掉入错误分支：

1. 检查胜者组最大轮数和败者组最大轮数是否满足 `maxLoserRound === 2 * (maxWinnerRound - 1)`。
2. 检查败者组中间轮数的下一个节点是否按奇偶轮区分。
3. 检查 `requiredNodeId` 返回值是否为 `undefined`；一旦缺失，整个投影会被关闭，返回空节点集。
4. 不要绕过 provider 拓扑手动拼边，因为 `projectStageBracketNodes` 明确拒绝推断边。

**本节来源**
- [src/lib/bracket/index.ts:330-520](file://src/lib/bracket/index.ts#L330-L520)

### 系列赛比分更正未生效

1. 确认比赛状态为 `in_progress` 且不是弃权。
2. 确认待更正地图的旧分数与请求中的 `expectedScoreA`/`expectedScoreB` 完全一致。
3. 检查后续地图是否已开始、有数据来源或存在统计记录。
4. 确认预览 revision 未被替换或被其他并发操作覆盖。
5. 检查审计日志中是否已存在相同 `mapId`、分数和最终系列分的记录，以避免重复应用。

**本节来源**
- [src/lib/matches/series-score-correction.ts:70-240](file://src/lib/matches/series-score-correction.ts#L70-L240)
- [tests/integration/db/series-score-correction.test.ts:1-200](file://tests/integration/db/series-score-correction.test.ts#L1-L200)

### 结果与地图冲突

如果最终系列分与已知地图结果冲突，`validateSeriesAgainstMaps` 会抛出错误。此时不应尝试强制改写，而应回到地图事实：

- 核对 mapOrder 顺序。
- 检查 null 比分是否成对出现。
- 确认胜者已确实达到获胜阈值。
- 先更正实际地图比分，再重新提交比对。

**本节来源**
- [src/lib/matches/result-rules.ts:90-124](file://src/lib/matches/result-rules.ts#L90-L124)

## 结论

RivalHub 对阵系统以适配层为核心，把第三方对阵引擎、真实比赛事实和前端展示解耦。核心约定可以总结为：

- 持久化格式必须通过 `BracketDatabase` 契约。
- 节点拓扑必须由 provider 状态推导，不依赖 RivalHub 系列赛行。
- 系列赛比分渲染只做展示副本。
- Bo1/Bo3/Bo5 胜负始终由 `result-rules` 和地图事实驱动。
- 系列赛比分更正必须先预览、再锁事实、最后审计与提交。
- 阶段过渡在冻结 Swiss 后再生成下一阶段数据，不把对阵问题下沉到运行时猜测。

## 附录：BO5 对阵链示例

下面用一个概念性的四队 BO5 两阶段演示链条如何推进：

- 半决赛 A vs B 的胜者进入决赛。
- 半决赛 C vs D 的胜者与 A/B 的败者进入败者组决赛。
- 败者组决赛胜者与 A/B 的败者参加最终决赛。

| 位置 | 角色 | 边界 |
|---|---|---|
| 半决赛 1 | 胜者 → 决赛 | 败者 → 败者组决赛 |
| 半决赛 2 | 胜者 → 决赛 | 败者 → 败者组决赛 |
| 败者组决赛 | 两场半决赛败者对决 | 胜者 → 最终决赛 |
| 最终决赛 | 半决赛胜者 vs 败者组决赛胜者 | 决定冠军 |

在该链条中，每场比赛的推进依赖：

1. 单图结果通过 `recordCanonicalMapResultInTx` 或更正流程写入 `matchMaps`。
2. 单图胜负进入 `computeSeriesScoreAfterMap` / `computeSeriesProgress`。
3. 系列赛比分通过 `validateSeriesScore` 校验。
4. 系列赛结束后，调用 `advanceStageBracket` 得到新节点。
5. 新节点再通过 `collectResolvedMatches` 关联到稳定参赛队。
6. 展示层用 `projectBracketDisplayScores` 填入回合分，但绝不改变真实比赛事实。

```mermaid
flowchart TD
    SemiA["半决赛 A vs B"] --> Final["最终决赛"]
    SemiB["半决赛 C vs D"] --> LoserFinal["败者组决赛"]
    LoserFinal --> Final
    Final --> Champion["冠军确定"]
    SemiA -.-> LoserFinal
    SemiB -.-> LoserFinal
```

[无图表来源；此为概念示例，不对应源码中的固定节点布局]

**本节来源**
- [src/lib/bracket/index.ts:199-250](file://src/lib/bracket/index.ts#L199-L250)
- [src/lib/bracket/index.ts:545-624](file://src/lib/bracket/index.ts#L545-L624)
- [src/lib/bracket/display-scores.ts:1-56](file://src/lib/bracket/display-scores.ts#L1-L56)
- [src/lib/matches/result-rules.ts:1-124](file://src/lib/matches/result-rules.ts#L1-L124)