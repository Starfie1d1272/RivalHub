# 预测与 Pick'Em（Paid Predictions）

<cite>
**本文引用的文件**   
- [src/lib/predictions/types.ts](file://src/lib/predictions/types.ts)
- [src/lib/predictions/baseline.ts](file://src/lib/predictions/baseline.ts)
- [src/lib/predictions/qualification-baseline.ts](file://src/lib/predictions/qualification-baseline.ts)
- [src/lib/predictions/match-selection.ts](file://src/lib/predictions/match-selection.ts)
- [src/lib/predictions/stage-projection.ts](file://src/lib/predictions/stage-projection.ts)
- [src/lib/predictions/lifecycle.ts](file://src/lib/predictions/lifecycle.ts)
- [src/lib/predictions/rules.ts](file://src/lib/predictions/rules.ts)
- [src/lib/predictions/simulator.ts](file://src/lib/predictions/simulator.ts)
- [src/lib/predictions/context-simulator.ts](file://src/lib/predictions/context-simulator.ts)
- [src/lib/predictions/reconciliation.ts](file://src/lib/predictions/reconciliation.ts)
- [src/lib/predictions/market-resolution.ts](file://src/lib/predictions/market-resolution.ts)
- [src/lib/predictions/achievements.ts](file://src/lib/predictions/achievements.ts)
- [src/lib/predictions/data.ts](file://src/lib/predictions/data.ts)
- [src/lib/predictions/request-read.ts](file://src/lib/predictions/request-read.ts)
- [src/lib/predictions/service.ts](file://src/lib/predictions/service.ts)
- [src/lib/major/playoff.ts](file://src/lib/major/playoff.ts)
</cite>

## 目录

1. [文档目的与适用范围](#文档目的与适用范围)
2. [项目结构](#项目结构)
3. [核心类型契约](#核心类型契约)
4. [基线与数据入口](#基线与数据入口)
5. [阶段投影](#阶段投影)
6. [比赛选择](#比赛选择)
7. [生命周期与窗口状态](#生命周期与窗口状态)
8. [规则与得分模型](#规则与得分模型)
9. [模拟、回退校验与一致性回放](#模拟、回退校验与一致性回放)
10. [市场结算](#市场结算)
11. [成就、排名与展示读模型](#成就排名与展示读模型)
12. [完整示例：选手提交单败 Bracket 预测](#完整示例选手提交单败-bracket-预测)
13. [依赖关系分析](#依赖关系分析)
14. [常见故障点排查](#常见故障点排查)
15. [结论](#结论)

### 文档目的与适用范围

RivalHub 的付费预测模块把“赛事事实”和“用户预测”解耦：数据库只保存赛程、比分与预测记录，而 `Baseline`、`SimStage`、`Pick`、`PredictionRules` 等对象则承载当前赛季的真实结果、可模拟结果以及用户的挑战目标。文档面向需要实现前端面板、对账任务或新增预测规则的开发者，重点说明从外部赛程落库到最终评分、成就能量展示的调用链，并给出版本升级时的兼容性注意事项。

该模块同时支持两大类上下文：

| 上下文 | `kind` | 输入来源 | 主要用途 |
|---|---|---|---|
| 正赛 Major | `major` | `baseline.ts` | Swiss 分组 + 八强后单败淘汰 |
| 预选赛短瑞士 | `qualification-short-swiss` | `qualification-baseline.ts` | Play-in 直挂池子 |

二者通过 `SimulationContext` 统一进入模拟器与读取层，因此前端只需判断 `context.kind`，不必关心底层差异。

**本节不直接分析源码文件。**

### 项目结构

```mermaid
graph TB
    Request["请求入口<br/>request-read"] --> Data["读模型组装<br/>data"]
    Data --> Baseline["正赛基线<br/>baseline"]
    Data --> QualBaseline["预选赛基线<br/>qualification-baseline"]
    Baseline --> StageProjection["阶段投影<br/>stage-projection"]
    QualBaseline --> ContextSim["上下文模拟器<br/>context-simulator"]
    Data --> Lifecycle["生命周期<br/>lifecycle"]
    Data --> Rules["规则<br/>rules"]
    Data --> Simulator["Major 模拟器<br/>simulator"]
    Data --> Service["事务与写路径<br/>service"]
    Service --> Reconcile["对账任务<br/>reconciliation"]
    Service --> Resolution["市场结算<br/>market-resolution"]
    Service --> Achievements["成就与排名<br/>achievements"]
```

**图表来源**
- [src/lib/predictions/request-read.ts:21-45](file://src/lib/predictions/request-read.ts#L21-L45)
- [src/lib/predictions/data.ts:26-30](file://src/lib/predictions/data.ts#L26-L30)
- [src/lib/predictions/lifecycle.ts:5-41](file://src/lib/predictions/lifecycle.ts#L5-L41)
- [src/lib/predictions/service.ts:17-36](file://src/lib/predictions/service.ts#L17-L36)

数据流向可分为四个阶段：

1. **读取入口**仅暴露最小参数，由 `request-read.ts` 进行鉴权与超时保护。
2. **快照读取**在单次 `repeatable read` 事务内加载程序、基线、历史预测、榜单与市场数据。
3. **投影与模拟**根据当前视图计算可选阶段、窗口截止时间、用户草稿、实际结果及模拟面板。
4. **写路径与对账**由 `service.ts` 与 `reconciliation.ts` 负责锁定、计分、市场结算和重试幂等。

**章节来源**
- [src/lib/predictions/request-read.ts:1-45](file://src/lib/predictions/request-read.ts#L1-L45)
- [src/lib/predictions/data.ts:1-30](file://src/lib/predictions/data.ts#L1-L30)
- [src/lib/predictions/service.ts:1-36](file://src/lib/predictions/service.ts#L1-L36)

### 核心类型契约

#### `SIMULATION_VERSION`

`SIMULATION_VERSION` 是当前算法版本的唯一常量。它被写入 `Baseline.version`，并在每次模拟时校验。如果外部传入或旧快照的 version 不一致，`simulateMajor` 会立即拒绝执行，防止旧算法与新数据库行为混合。

#### `Baseline`

`Baseline` 是静态世界线快照，包含版本号、赛季名称、采集时间、阶段清单、官方参赛队伍、每阶段的运行记录以及正式比赛事实。`revision` 字段是对稳定字段的哈希值，便于快速识别数据是否发生变更，但 JSONB 中的数组顺序不应当被视为业务语义；比较相等性时应使用专门的判定函数。

| 字段 | 含义 |
|---|---|
| `version` | 参与模拟器计算的算法版本 |
| `stages` | 投影后的公开阶段拓扑 |
| `teams` | 已确认种子位置的队伍 |
| `runs` | 各阶段运行记录的最终轮次与入队选手 |
| `matches` | 正式比赛列表，含状态、分数、对阵方和计划时间 |

#### `PublicStage` 与 `PublicMatch`

`PublicStage` 描述预测引擎可以理解的阶段拓扑，而不暴露内部运行细节。`directSeeds` 表示直挂种子区间；`previousKey` 与 `nextKey` 形成链表；`finalFormat` 仅在决赛为 BO5 时非空。

`PublicMatch` 用于向浏览器或模拟器公开比赛关键信息，包括 `a`、`b`、`winner`、`round`、`status`、`scheduledAt` 以及可选的实际比分显示信息。

#### `Pick` 两种形态

`Pick` 是联合类型，不能混用两种形态：

| 形态 | 适用阶段 | 要求 |
|---|---|---|
| `perfect` / `advance` / `eliminated` | Swiss | 槽位数量必须严格等于规则配置 |
| `bracket` | 单败 | 固定长度为 7，必须逐轮合法推导 |

Bracket 形态的前 4 项为四分之一决赛，第 5 至 6 项为半决赛，第 7 项为冠军。校验器会根据历史胜者逐步生成对阵，从而约束下游候选。

#### `samePick`

`samePick` 是比较两次 Pick 的等价语义函数。它在 Bracket 形态下比较整个 bracket 数组的字符串表示；在非 Bracket 形态下分别比较三个槽位数组；若形态不同则视为不相等。该函数适合用于避免重复提交或提示“无变化”，不应替代数据库主键或版本比较。

**章节来源**
- [src/lib/predictions/types.ts:1-129](file://src/lib/predictions/types.ts#L1-L129)

### 基线与数据入口

#### 正赛基线 `baseline.ts`

`loadBaselineRead` 从赛季、阶段运行、种子名单和匹配表中构建 `Baseline`，并从正式匹配集合中筛选与当前 stage run 关联的比赛。`officialWinner` 是确定性 Winner 决策函数：只有当比赛完成、具备完成时间与合法系列赛后，才返回胜者；否则返回 `null`，供模拟器标记为待定或预览结果。

构造完成后，系统会对版本、阶段、按种子排序的队伍、按 key 排序的运行、按 id 排序的比赛计算 SHA-256 存入 `revision`。这种规范化排序确保相同逻辑生成的修订码不会因为 JavaScript 对象属性顺序而变化。

#### 预选赛基线 `qualification-baseline.ts`

Play-in 使用独立的 `loadQualificationRead`。它的产出不是标准阶段拓扑，而是只有一个名为 `play-in` 的 Swiss 阶段；团队集合来自预选赛直通池，`teamId` 映射到 `competitionEntryId`，队伍标签仍尽量携带 logo。

该路径有两个重要保护：

1. 只要存在取消或未确定胜者的已结束比赛，就认为 Play-in 不完整。
2. 若预选赛已开始但没有匹配记录，或已完成但未得到完整投影，就会抛出运行时错误。

#### 匹配读取切片 `match-selection.ts`

`predictionMatchSelection` 是明确的读取列白名单，只取出预测所需字段，并把视频录制、录屏、MVP、测试配置等隐私或展示专用字段从类型中排除。这使 `Baseline.matches` 和模拟器输入保持最小可见面。

```mermaid
flowchart TD
    LoadSeason["加载赛季"] --> ResolvePlan["解析冻结阶段计划"]
    ResolvePlan --> ProjectStages["投影 PublicStage"]
    ProjectStages --> Teams["查询确认种子队伍"]
    Teams --> Entrants["查询各阶段参赛者种子"]
    Entrants --> OfficialMatches["读取正式比赛切片"]
    OfficialMatches --> Winner["计算确定胜者"]
    Winner --> Revision["计算稳定字段哈希"]
    Revision --> Baseline["输出 Baseline"]
```

**图表来源**
- [src/lib/predictions/baseline.ts:25-166](file://src/lib/predictions/baseline.ts#L25-L166)
- [src/lib/predictions/match-selection.ts:1-39](file://src/lib/predictions/match-selection.ts#L1-L39)

**章节来源**
- [src/lib/predictions/baseline.ts:1-166](file://src/lib/predictions/baseline.ts#L1-L166)
- [src/lib/predictions/qualification-baseline.ts:1-133](file://src/lib/predictions/qualification-baseline.ts#L1-L133)
- [src/lib/predictions/match-selection.ts:1-39](file://src/lib/predictions/match-selection.ts#L1-L39)

### 阶段投影

`stage-projection.ts` 只做两件事：

1. 将 `StagePlan` 转为 `PublicStage`，并检查阶段类型必须是 Swiss 或单败、赛制必须是 BO1 或 BO3。
2. 通过 `orderedPredictionStages` 验证根阶段唯一性、拓扑无环、下一跳存在且双向一致、图连通。

`directSeedRange` 根据上一阶段的出队人数决定本轮直挂种子区间。第一轮的直挂数量取 `stage.teamCount`，后续轮次取上一阶段的 `entrySeeds`。这意味着 UI 应按 `key` 访问拓扑，而不是假设阶段在数组中的位置固定不变。

**章节来源**
- [src/lib/predictions/stage-projection.ts:1-51](file://src/lib/predictions/stage-projection.ts#L1-L51)

### 比赛选择

“用户可预测比赛集合”并不是一个独立表，而是由两层组合而成：

- **基线匹配集合**：由 `predictionMatchSelection` 过滤后的正式比赛组成，再经 `officialPickEmStages` 限定到 eligible 阶段。
- **用户提交范围**：由 `validation` 层按阶段类型决定槽位数量和候选队伍。Swiss 必须填满 `perfect`、`advance`、`eliminated` 三项；Bracket 必须填写七个胜出者，且每项候选都必须来源于上游已确定的对阵双方。

 Bracket 校验通过 `generateMajorPlayoffNextRound` 逐步构造历史事实，随后逐项检查候选是否在合法对阵中。这样即使用户只看到部分匹配，也能阻止跨轮猜测。

```mermaid
flowchart TD
    Start["收到 Pick"] --> CheckKind{"检测形态"}
    CheckKind -->|"Swiss"| ValidateSwiss["校验槽位数量与队伍有效性"]
    CheckKind -->|"Bracket"| BuildFacts["按轮次生成对阵事实"]
    BuildFacts --> ValidateBracket["逐项检查候选人是否为对手之一"]
    ValidateSwiss --> Done["校验通过"]
    ValidateBracket --> Done
```

**图表来源**
- [src/lib/predictions/rules.ts:98-173](file://src/lib/predictions/rules.ts#L98-L173)
- [src/lib/major/playoff.ts:126-167](file://src/lib/major/playoff.ts#L126-L167)

**章节来源**
- [src/lib/predictions/rules.ts:1-196](file://src/lib/predictions/rules.ts#L1-L196)

### 生命周期与窗口状态

#### `officialPickEmStages`

该函数决定哪些阶段真正开放预测。它会先默认对整个基线执行一次 `simulateMajor(base, {})` 以获得投影结果，然后过滤每个阶段：

| 条件 | 行为 |
|---|---|
| 存在 `previousKey`，但前一阶段未达成 `finalizedRound === 5` | 本阶段不出现在开放列表中 |
| 投影不存在 | 本阶段不出现在开放列表中 |
| Swiss 选手数不等于 16，或单败选手数不等于 8 | 本阶段不出现在开放列表中 |
| 其他情况 | 返回 `{ key, kind, stageRunId, entrants }` |

因此，即使管理员手工建立了 contest 条目，不符合人数要求的阶段也不会被认定为 official Pick’Em 阶段。

#### `pickEmWindowState`

窗口三态如下：

| 字段 | 语义 |
|---|---|
| `locked` | 已锁定或至少有一场首轮及以上比赛处于进行中或已完成时不可提交 |
| `deadline` | 优先使用用户自定义截止日期或锁定时间；否则回退到该阶段最早的非取消比赛开赛时间 |
| `deadlineTentative` | 尚未 locked，且已有预计 deadline，但首轮有效比赛不足或存在缺少 `scheduledAt` 的比赛 |

`expectedFirstRound` 由 contestants 或阶段类型决定：单败为 8 进 4，即 4 场；非单败为 16 进 8，即 8 场。当首轮缺失导致场次不够时，不立即锁定，而是打开暂定截止标志，让界面提示“截止时间暂不确定”。

#### `samePredictionEntrants`

该函数以长度与配对方式比较两个选手序列，只关注 `teamId` 与 `seed`。当官方选手变更时，`service.ts` 会把原 contest 标记作废，不再继续参与评分。

**章节来源**
- [src/lib/predictions/lifecycle.ts:1-77](file://src/lib/predictions/lifecycle.ts#L1-L77)

### 规则与得分模型

`PredictionRules` 是一个显式数值契约，所有字段都受 `rulesSchema` 约束，其中还包含跨字段合理性校验：

| 字段 | 默认值 | 说明 |
|---|---|---|
| `perfect` | 2 | Swiss 完美获胜队伍数量 |
| `advance` | 6 | 3 胜但非全胜队伍数量 |
| `eliminated` | 2 | 0 胜被淘汰队伍数量 |
| `swissTarget` | 5 | Swiss 阶段命中基准 |
| `silver` / `gold` / `diamond` | 动态 | 铜、银、金、钻石门槛，钻石最大等于挑战容量 |
| `initialPoints` | 1000 | 初始积分 |
| `stagePoints` | 300 | 阶段开通时的基础积分 |
| `participationPoints` | 0 | 截止前成功提交的参与积分 |
| `cutoffMinutes` | 5 | 市场预测截止前移分钟数 |

默认规则会自动按阶段数量计算总挑战容量，再把 silver/gold 按容量比例分配，使扩展新阶段时不会破坏原有等级分布。

#### `judgePick` 评分语义

评分分为两种分支：

1. **Swiss**：对 `perfect`、`advance`、`eliminated` 三组分别求交集，汇总命中的总数。
2. **Bracket**：每个槽位独立判定。四分之一决赛至少命中 2 场、半决赛至少命中 1 场、决赛命中冠军才会分别满足阶段挑战；最终 total hits 是所有槽位命中数量的总和。

对于 Bracket 中尚未确定的轮次，对应挑战记为 `null`，表示“暂未达成也非失败”，避免在赛程进行中误判为 `failed`。

#### `coinLevel`

硬币等级按“完整提交次数 + 已完成挑战次数”计算；未完成挑战不计入。其顺序为钻石 ≥ 黄金 > 白银 > 青铜 > 未获得。

```mermaid
flowchart TD
    JudgeStart{"Pick 类型"} --> SwissCheck{"是否 Swiss"}
    SwissCheck -->|"是"| CountGroups["统计 perfect / advance / eliminated 交集"]
    SwissCheck -->|"否"| BracketSlots["逐槽比较 Bracket"]
    BracketSlots --> RoundChecks["分别检查八强 / 四强 / 冠军"]
    CountGroups --> Hits["汇总 hit 数量"]
    RoundChecks --> Hits
    Hits --> Level["按提交数与挑战数计算 coin 等级"]
```

**图表来源**
- [src/lib/predictions/rules.ts:98-196](file://src/lib/predictions/rules.ts#L98-L196)

**章节来源**
- [src/lib/predictions/rules.ts:1-196](file://src/lib/predictions/rules.ts#L1-L196)

### 模拟、回退校验与一致性回放

#### `simulateMajor`

`simulateMajor` 首先检查 `base.version === SIMULATION_VERSION`。随后按 `orderedPredictionStages` 依次推进：

1. 第一轮从 `base.teams` 中按直挂种子区间抽取并初始化选手。
2. Swiss 阶段按最多 5 轮生成对阵，把官方结果、用户假设与预览结果合并到一个时间线中。
3. 一旦发现用户假设与官方结果冲突，就设置 `hypothetical` 状态，并对单败阶段标记后续 bracket 节点失效。
4. 第五轮结束后从投影中提取 3 胜 0 负、3 胜 1 至 2 负、0 胜 3 负的三类队伍，作为 `resultPick`。
5. 只有五轮全部落定、没有上游预览分支影响时，`complete` 才为真。

`SimMatch.source` 可区分以下来源：

| source | 含义 |
|---|---|
| `official` | 与实际结果一致 |
| `assumption` | 明确的用户假设 |
| `preview` | 未与用户假设冲突时的推测 |
| `pending` | 尚无胜负 |

#### `context-simulator.ts`

`simulateContext` 是一个调度门面：Major 走 `simulateMajor(baseline, choices, true)`，预选赛 Short Swiss 走 `simulateQualification`。`replaceContextChoice` 允许在预览模式下替换某场比赛的结果，并自动裁剪掉未来轮次的无效选项。

#### `reconciliation.ts` 的一致性策略

对账任务不会直接锁住外部赛事数据，而是：

1. 从 `predictionJobs` 查出到期任务。
2. 在事务中通过 `lockPredictionProgram` 获取节目锁。
3. 调用 `reconcileDuePredictionProgram` 重新加载基线、同步窗口、生成裁判指纹、写入参与奖。
4. 如果失败，更新队列时间并记录可重试异常，让上层调度器继续排队。
5. 最后联动 Bet 侧对账，任何失败都会向上抛出，保证健康检查能感知。

关键点在于：同一 season 的对账结果是幂等的。judgement 写入前会比较 `{ void, actual }` 的 fingerprint，只有实际结果变化才会产生新的评判记录。

```mermaid
sequenceDiagram
    participant Scheduler as "调度器"
    participant Job as "reconciliation"
    participant Tx as "数据库事务"
    participant Program as "program 锁"
    participant Reconcile as "reconcileDuePredictionProgram"
    participant Windows as "预测窗口同步"
    participant Ledger as "账本与评判"

    Scheduler->>Job: 拉取到期任务
    Job->>Tx: 开启事务
    Tx->>Program: lockPredictionProgram
    Program-->>Tx: program
    Tx->>Reconcile: 重放基线与运行事实
    Reconcile->>Windows: syncPickEmWindowsInTx
    Windows-->>Reconcile: 更新 contest 状态
    Reconcile->>Ledger: 写入参与奖与评判指纹
    Ledger-->>Job: 完成
    Job->>Scheduler: 上报完成或失败
```

**图表来源**
- [src/lib/predictions/reconciliation.ts:1-57](file://src/lib/predictions/reconciliation.ts#L1-L57)
- [src/lib/predictions/service.ts:180-240](file://src/lib/predictions/service.ts#L180-L240)

**章节来源**
- [src/lib/predictions/simulator.ts:1-200](file://src/lib/predictions/simulator.ts#L1-L200)
- [src/lib/predictions/context-simulator.ts:1-30](file://src/lib/predictions/context-simulator.ts#L1-L30)
- [src/lib/predictions/reconciliation.ts:1-57](file://src/lib/predictions/reconciliation.ts#L1-L57)

### 市场结算

`market-resolution.ts` 本身只导出 Bet 侧结算适配器。Predictions 的市场结算流程由 `service.ts` 控制，主要步骤为：

1. 根据市场绑定的比赛找到官方事实。
2. 如果比赛缺失、所属 stage run 不一致、对阵方不一致或被取消，市场变为 `void`。
3. 若比赛已结束且符合阶段轮次承诺，使用 `officialWinner` 生成 `confirmed` 事实。
4. 委托 `resolveMarketOptions` 把用户持有的 option 分类为获胜与非获胜。
5. 当获胜池中既无注额也无分母时，结算状态提升为 `refunded`；否则维持 `settled`。

市场本身的截止时间还会受到 `effectivePredictionMarketDeadline` 影响：如果比赛已有 `scheduledAt`，且提前 `cutoffMinutes` 小于市场 deadline，则以更早的时间为准。

**章节来源**
- [src/lib/predictions/market-resolution.ts:1](file://src/lib/predictions/market-resolution.ts#L1)
- [src/lib/predictions/service.ts:240-350](file://src/lib/predictions/service.ts#L240-L350)
- [src/lib/predictions/rules.ts:54-72](file://src/lib/predictions/rules.ts#L54-L72)

### 成就、排名与展示读模型

#### `achievements.ts`

`stageTasks` 生成“赛前完整提交”以及后续挑战子任务：

- Swiss 的目标是“猜对至少 swissTarget 项”。
- 单败目标是“八强至少命中 2 场、四强至少命中 1 场、猜中冠军”。

任务状态遵循 void → missed/active/upcoming → complete/failed 的优先级。当舞台已被清空时，无论历史结果如何，任务都被标记为 void。

`rankPickEmAchievements` 以 `challenges` 为主排序键，`hits` 只在并列时作为次级排序键，然后是名字和 account id。这样可以避免某个命中极多但挑战较少的用户挤占更高名次。

#### `data.ts` 的读取组装

`readPredictionSnapshot` 是公共 RSC / Action 的唯一投影出口。它按视图模式加载：

| 视图 | 效果 |
|---|---|
| `sim` | 加载模拟和当前用户信息 |
| `record` | 加入历史记录与全部账号 |
| `points` | 加入资金池可见性 |
| `all` | 加载全部余额、交易流水、市场与结算批次 |

`projectPredictionBoard` 则进一步拼装：

- 候选阶段来自 `officialPickEmStages(base)`；
- 窗口状态来自 `pickEmWindowState(base, contest, now)`；
- 用户最新草稿与已提交预测按 `accountId` + `contestId` + `submitted` 最高 version 取得；
- 实际结果来自 judgement 表的 `actual`；
- `samePredictionEntrants` 检测到选手变更后设置 `voidReason`；
- `simulation` 仅在允许查看的视图中执行 `simulateMajor(base, {}, true)`。

最终对外暴露 `choices`、`resultPick`、阶段任务、排行榜、资金余额与市场选项等结构。客户端不应直接消费 snapshot 内部的 database clock 或 private account 字段。

```mermaid
classDiagram
    class Baseline {
        +number version
        +string seasonId
        +string name
        +string capturedAt
        +PublicStage[] stages
        +TeamInfo[] teams
        +RunEntry[] runs
        +PublicMatch[] matches
        +string revision
    }

    class SimStage {
        +string key
        +Entrant[] entrants
        +boolean officialEntrants
        +SimMatch[] matches
        +boolean complete
        +StandingsItem[] standings
        +Pick resultPick
    }

    class Pick {
        +string[] perfect
        +string[] advance
        +string[] eliminated
        +string[] bracket
    }

    class PredictionRules {
        +number perfect
        +number advance
        +number eliminated
        +number swissTarget
        +number silver
        +number gold
        +number diamond
        +number initialPoints
        +number stagePoints
        +number participationPoints
        +number cutoffMinutes
    }

    Baseline --> SimStage : "模拟产出"
    SimStage --> Pick : "结果候选"
    PredictionRules --> Pick : "校验与评分"
```

**图表来源**
- [src/lib/predictions/types.ts:1-129](file://src/lib/predictions/types.ts#L1-L129)
- [src/lib/predictions/simulator.ts:16-43](file://src/lib/predictions/simulator.ts#L16-L43)
- [src/lib/predictions/rules.ts:1-53](file://src/lib/predictions/rules.ts#L1-L53)

**章节来源**
- [src/lib/predictions/achievements.ts:1-103](file://src/lib/predictions/achievements.ts#L1-L103)
- [src/lib/predictions/data.ts:1-439](file://src/lib/predictions/data.ts#L1-L439)
- [src/lib/predictions/request-read.ts:1-45](file://src/lib/predictions/request-read.ts#L1-L45)

### 完整示例：选手提交单败 Bracket 预测

以下流程以选手 A 提交八强单败 Bracket 为例，覆盖从数据准备到最终展示的端到端链路。

#### 第一阶段：加载 Baseline

1. `readPredictionRequest` 解析赛季与视图参数。
2. `snapshot` 启动 `repeatable read` 事务，设置 5 秒语句超时。
3. `readPredictionSnapshot` 调用 `loadBaselineRead`。
4. `baseline.ts` 从 season、stage run、seeding、entrants 与 match 切片中构造 `Baseline`。
5. `base.stages` 由 `stage-projection.ts` 生成，`directSeeds` 基于前一轮出队规模计算。

#### 第二阶段：确定开放阶段

`officialPickEmStages(base)` 对每一阶段检查：

- 前一阶段 `finalizedRound === 5`；
- 投影存在且选手数等于 8。

符合条件的阶段才会成为可用 contest。此时若该阶段首轮只有 2 场比赛，`deadlineTentative` 会被设为 `true`。

#### 第三阶段：窗口状态与提交

`pickEmWindowState` 计算：

- `deadline` 为最早非取消比赛的 `scheduledAt`；
- 首轮比赛出现 `in_progress`、`finished` 或任意首轮缺少 `scheduledAt` 时，`locked` 或 `deadlineTentative` 被更新。

UI 应禁止在 `locked` 时保存并提交，并在 `deadlineTentative` 为真时显示临时提示。

#### 第四阶段：保存预测

提交时服务层调用 `validatePick(pick, entrants, 'single_elim', rules)`：

1. 校验 `bracket.length === 7`；
2. 从第 0 局开始循环生成 QF/SF/GF 对阵；
3. 每步检查候选是否为该轮对阵的一方；
4. 成功后写入 `predictionPicks`，包含 `submission`、`version` 和 `pick`。

#### 第五阶段：模拟 Major

`simulateMajor(base, choices)`：

1. 校验 `base.version === SIMULATION_VERSION`；
2. 按拓扑顺序推进轮次；
3. 对单败阶段维护 `invalidated` 集合，一旦用户假设与官方不符，就中断后续候选；
4. 对 Swiss 阶段生成 `resultPick`，但本次示例为单败，因此主要使用 Bracket 结果。

#### 第六阶段：市场结算

对调用的 Bet 结算器传入比赛真实胜者、run 与轮次承诺。若比赛未结束或轮次未达成共识，市场保持 `pending`；若胜者确定，`resolveMarketOptions` 计算获胜 option 集。

#### 第七阶段：成就刷新

`judgePick` 对比 submitted pick 与实际结果，得到 `hit` 数组、`challenges` 与 `roundHits`。`stageTasks` 据此把“八强命中 ≥ 2”、“四强命中 ≥ 1”“冠军正确”分别置为 complete/failed/pending。`rankPickEmAchievements` 把所有账号按 challenges → hits → name → accountId 排序并生成排名。

#### 第八阶段：展示组装

`projectPredictionBoard` 输出：

- `choices`：用户最新草案与已提交内容；
- `resultPick`：系统填充的系统胜利结果；
- `contingency`：deadline、deadlineTentative、locked、voidReason；
- `progress`：每阶段 hits、challenge 数与 task 列表；
- `achievement`：个人评级、排名与 isMe；
- `markets`：选项注额、我的选项、锁定状态与结算批次；
- `balance` 与 `ledger`：用户余额与最近流水。

```mermaid
sequenceDiagram
    participant UI as "选手界面"
    participant Read as "request-read"
    participant Snap as "data.snapshot"
    participant Base as "baseline.loadBaselineRead"
    participant Life as "lifecycle"
    participant Save as "service.savePick"
    participant Sim as "simulator.simulateMajor"
    participant Res as "market-resolution"
    participant Ach as "achievements"
    participant Board as "data.projectPredictionBoard"

    UI->>Read: 读取赛季面板
    Read->>Snap: readPredictionSnapshot
    Snap->>Base: 载入 Baseline
    Snap->>Life: officialPickEmStages 与 windowState
    UI->>Save: 提交 Bracket Pick
    Save->>Sim: 校验与模拟假设
    Save->>Res: 按比赛结果结算市场
    Snap->>Ach: judgePick 与 stageTasks
    Snap->>Board: 聚合 choices/resultPick/成就/市场
    Board-->>UI: 返回展示视图
```

**图表来源**
- [src/lib/predictions/request-read.ts:21-45](file://src/lib/predictions/request-read.ts#L21-L45)
- [src/lib/predictions/data.ts:26-30](file://src/lib/predictions/data.ts#L26-L30)
- [src/lib/predictions/lifecycle.ts:5-41](file://src/lib/predictions/lifecycle.ts#L5-L41)
- [src/lib/predictions/simulator.ts:16-43](file://src/lib/predictions/simulator.ts#L16-L43)
- [src/lib/predictions/rules.ts:98-173](file://src/lib/predictions/rules.ts#L98-L173)

[此流程图映射的是仓库中现有函数的协作关系，不代表额外实现的隐藏逻辑。]

**章节来源**
- [src/lib/predictions/service.ts:1-350](file://src/lib/predictions/service.ts#L1-L350)
- [src/lib/predictions/simulator.ts:1-200](file://src/lib/predictions/simulator.ts#L1-L200)
- [src/lib/predictions/rules.ts:1-196](file://src/lib/predictions/rules.ts#L1-L196)
- [src/lib/predictions/data.ts:440-492](file://src/lib/predictions/data.ts#L440-L492)

### 依赖关系分析

```mermaid
graph LR
    Types["types"] --> Baseline
    Types --> Rules
    Types --> Simulator
    MatchSel["match-selection"] --> Baseline
    StageProj["stage-projection"] --> Simulator
    Baseline --> Data
    QualBaseline["qualification-baseline"] --> Data
    Lifecycle["lifecycle"] --> Data
    Simulator --> Data
    Rules --> Data
    Achievements --> Data
    Data --> RequestRead
    Service --> Reconcile
    Service --> MarketResolution
    Service --> Simulation
    Service --> Achievements
    Playoff["major.playoff"] --> Rules
    Playoff --> Simulator
```

**图表来源**
- [src/lib/predictions/types.ts:1-20](file://src/lib/predictions/types.ts#L1-L20)
- [src/lib/predictions/simulator.ts:1-15](file://src/lib/predictions/simulator.ts#L1-L15)
- [src/lib/predictions/data.ts:1-30](file://src/lib/predictions/data.ts#L1-L30)
- [src/lib/predictions/service.ts:17-36](file://src/lib/predictions/service.ts#L17-L36)

依赖方向清晰：`types.ts` 是公共契约根，`baseline.ts` 与 `stage-projection.ts` 提供输入，`simulator.ts` 和 `rules.ts` 提供纯函数计算，`data.ts` 组合这些结果，`service.ts` 承担事务副作用，`request-read.ts` 做边界认证与流量标注。

需要注意的是 `data.ts` 与 `service.ts` 都引用了 `simulator`、`lifecycle`、`rules` 与 `baseline`，但它们职责不同：前者负责只读投影，后者负责写入、锁定和对账。

**章节来源**
- [src/lib/predictions/data.ts:1-30](file://src/lib/predictions/data.ts#L1-L30)
- [src/lib/predictions/service.ts:17-36](file://src/lib/predictions/service.ts#L17-L36)

### 常见故障点排查

| 现象 | 可能原因 | 定位方式 | 建议处理 |
|---|---|---|---|
| “赛事规则已变化，请刷新赛况” | `base.version !== SIMULATION_VERSION` | 查看 baseline 与 types 的 `SIMULATION_VERSION` | 刷新页面并重载新版快照，不要复用旧缓存的 Baseline |
| 阶段未开放 | 前一阶段未达 `finalizedRound === 5`，或选手数不是 16/8 | 检查 `lifecycle.officialPickEmStages` | 等待上一阶段打完五轮，并核对直挂种子与出队人数 |
| Bracket 校验报错“请填写全部七个淘汰赛胜者” | `bracket` 数组不是 7 项 | 调用 `validatePick` | 保证前端始终提交 7 个占位，未选时也应填充合法 null/空槽约定 |
| Bracket 校验报错“下游胜者必须来自自己的上游选择” | 某项候选不在该轮候选集中 | 查看 `validatePick` 的 bracket 推导循环 | 用户只能基于上游已确定胜者向下猜测 |
| 首轮缺少 `scheduledAt` 导致截止时间不准确 | `match.scheduledAt` 为空 | 检查 `lifecycle.pickEmWindowState` | 运维先补齐赛程时间；界面通过 `deadlineTentative` 告知用户 |
| 比赛开始后 `locked` 被意外触发 | 首轮出现 `in_progress` 或 `finished` | 检查 `base.matches.status` | 这是预期行为；提交必须在首轮开始前完成 |
| 预测被标记作废 | 选手或 stage run 发生变化 | 查看 `samePredictionEntrants` 与 `voidReason` | 需重新提交新区间对应的预测 |
| 对账任务反复重试 | 某一 season 事务抛错 | 检查 `captureException("predictions.reconcile_failure")` | 查看日志后可观察 job.updatedAt 是否被修正并再次调度 |
| 市场一直 pending | 比赛未结束或轮次承诺未达成 | 查看 service 中的 `accepted` 与 `officialWinner` | 待 stage 轮次承诺或 final confirmed 后再结算 |
| 排名波动 | `hits` 作为并列次级排序 | 查看 `rankPickEmAchievements` | 属于设计约定，无法凭 hit 数量直接突破同 challenge 并列 |

关于 `locked` 的常见误解：`pickEmWindowState` 不仅检查用户自己的 deadline，还检查官方赛程中任何尚未取消的第一轮或之后比赛的 `scheduledAt` 与 status。因此不能仅依赖“用户 deadline 未到就可以保存”，必须以返回值中的 `locked` 为准。

**章节来源**
- [src/lib/predictions/simulator.ts:16-18](file://src/lib/predictions/simulator.ts#L16-L18)
- [src/lib/predictions/lifecycle.ts:43-71](file://src/lib/predictions/lifecycle.ts#L43-L71)
- [src/lib/predictions/rules.ts:98-173](file://src/lib/predictions/rules.ts#L98-L173)
- [src/lib/predictions/reconciliation.ts:22-57](file://src/lib/predictions/reconciliation.ts#L22-L57)
- [src/lib/predictions/service.ts:240-350](file://src/lib/predictions/service.ts#L240-L350)

### 结论

RivalHub 的付费预测模块以 `SIMULATION_VERSION` 为算法边界，以 `Baseline` 为静态事实源，以 `SimulationContext` 统一 Major 与 Short Swiss 两条数据路径。它没有把复杂的生命周期放进前端，而是用 `officialPickEmStages`、`pickEmWindowState`、`validatePick`、`judgePick`、`stageTasks` 和 `rankPickEmAchievements` 等命名明确的纯函数表达语义。

开发时可遵循三条原则：

1. 所有与赛事相关的阶段枚举都应读取 `PublicStage.key`，不得依赖数组顺序。
2. 所有“结果”都要区分 `pending`、`official`、`assumption`、`preview`，前端不应把 preview 当作最终结果。
3. 版本升级时修改 `SIMULATION_VERSION`，并确保 `baseline.ts`、`qualification-baseline.ts`、`simulator.ts` 与类型定义的稳定排序保持一致。

当问题发生在生产环境时，优先考虑 `SIMULATION_VERSION`、选手数是否为 16/8、首轮是否缺少 `scheduledAt`、以及 stage run 是否变化导致选手迁移。这三类因素覆盖了大多数看似“随机”的开放阶段或锁定异常。

[本节为总结，不直接引用具体源码片段。]