# Demo 质量评审、注释与结果面板

<cite>
**本文档引用的文件**
- [demo-personas.ts](file://src/lib/admin/matches/demo-personas.ts)
- [demo-quality-read.ts](file://src/lib/admin/matches/demo-quality-read.ts)
- [demo-quality.ts](file://src/lib/admin/matches/demo-quality.ts)
- [demo-review-read.ts](file://src/lib/admin/matches/demo-review-read.ts)
- [demo-review.ts](file://src/lib/admin/matches/demo-review.ts)
- [commentary.ts](file://src/lib/admin/matches/commentary.ts)
- [operations.ts](file://src/lib/admin/matches/operations.ts)
- [types.ts](file://src/lib/admin/matches/types.ts)
</cite>

## 目录

1. [引言](#引言)
2. [模块边界与项目结构](#模块边界与项目结构)
3. [Demo 人设识别](#demo-人设识别)
4. [Demo 质量判定与诊断](#demo-质量判定与诊断)
5. [Demo 评测队列与选手状态机](#demo-评测队列与选手状态机)
6. [评论员覆盖率与有效性指标](#评论员覆盖率与有效性指标)
7. [操作面板汇总](#操作面板汇总)
8. [返回上下文包装](#返回上下文包装)
9. [端到端排查操作流程](#端到端排查操作流程)
10. [常见问题定位指南](#常见问题定位指南)
11. [结论](#结论)

## 引言

本章聚焦 RivalHub 后台工作区中「Demo 回放—评测—结果」的中间链路。这段代码负责：

- 把当前已解析或已确认的 `matchDemoImports` 行，投影成人类可读的 Demo 质量记录；
- 按每条 Demo 导入中的参与者数据，对齐赛事阵容、Steam 身份和首发名单；
- 把“谁可以认领评论员、谁需要修正身份或阵容”整理为后台评审候选；
- 生成评论员的比赛覆盖情况；
- 汇总赛季内所有仍可调度的官方比赛动作；
- 用统一返回形式向 Action 与页面暴露成功数据和错误提示。

后端只暴露稳定、受约束的数据投影。真实修改（重新确认、取消评论、更正阵容等）仍走原有的锁定提交流程；这些读取方法负责在事务上下文中收集证据，使界面能够区分“当前事实”和“已存储的历史发现”。

## 模块边界与项目结构

```mermaid
graph TB
    quality_read["demo-quality-read.ts<br/>校验地图、当前 Demo 与权限"] --> project_quality["demo-quality.ts<br/>读取存储证据并投影质量摘要"]
    review_read["demo-review-read.ts<br/>重复可读事务中装载评审快照"] --> review_core["demo-review.ts<br/>构建参与者和五态"]
    review_core --> personas["demo-personas.ts<br/>补充 Steam 个人资料展示"]
    commentary["commentary.ts<br/>加载比赛评论者与认领条件"] --> operations["operations.ts<br/>汇总调度与冲突"]
    project_quality --> types["types.ts<br/>质量与评审类型契约"]
    review_core --> types
    operations --> types
```

**图表来源**
- [demo-quality-read.ts:1-63](file://src/lib/admin/matches/demo-quality-read.ts#L1-L63)
- [demo-quality.ts:1-89](file://src/lib/admin/matches/demo-quality.ts#L1-L89)
- [demo-review-read.ts:1-123](file://src/lib/admin/matches/demo-review-read.ts#L1-L123)
- [demo-review.ts:1-241](file://src/lib/admin/matches/demo-review.ts#L1-L241)
- [demo-personas.ts:1-35](file://src/lib/admin/matches/demo-personas.ts#L1-L35)
- [commentary.ts:1-215](file://src/lib/admin/matches/commentary.ts#L1-L215)
- [operations.ts:1-192](file://src/lib/admin/matches/operations.ts#L1-L192)
- [types.ts:80-160](file://src/lib/admin/matches/types.ts#L80-L160)

本模块采用分层组织方式：

| 层次 | 文件 | 职责 |
|---|---|---|
| 入口读取层 | `demo-quality-read.ts`、`demo-review-read.ts` | 检查季节性管理员权限、验证比赛和地图、保护当前导入 ID |
| 核心投影层 | `demo-quality.ts`、`demo-review.ts` | 从已存储证据导出质量摘要、参与者和评审消息 |
| 辅助增强层 | `demo-personas.ts` | 在非事务后追加 Steam 个人资料展示，失败不遮挡主业务 |
| 评论与操作层 | `commentary.ts`、`operations.ts` | 评论员认领、赛程建议、回复截止、跨场冲突 |
| 类型契约层 | `types.ts` | 暴露给页面的评审参与者、地图、质量与工作桌面摘要 |

**本节来源**
- [demo-quality-read.ts:1-63](file://src/lib/admin/matches/demo-quality-read.ts#L1-L63)
- [demo-review-read.ts:1-123](file://src/lib/admin/matches/demo-review-read.ts#L1-L123)
- [demo-personas.ts:1-35](file://src/lib/admin/matches/demo-personas.ts#L1-L35)
- [demo-quality.ts:1-89](file://src/lib/admin/matches/demo-quality.ts#L1-L89)
- [demo-review.ts:1-241](file://src/lib/admin/matches/demo-review.ts#L1-L241)
- [commentary.ts:1-215](file://src/lib/admin/matches/commentary.ts#L1-L215)
- [operations.ts:1-192](file://src/lib/admin/matches/operations.ts#L1-L192)
- [types.ts:80-200](file://src/lib/admin/matches/types.ts#L80-L200)

## Demo 人设识别

Demo 回放中记录的是 `steamId64`，而后台需要把它对应到具体的选手账号、赛事成员、演示名字和可展示的 Steam 资料。人设增强分为两步：

1. `demo-review.ts` 在完成选手去重、冲突、首发归属和状态机判断后，先把参与者信息写入评审结果。此时只保存结构化字段，不等待外部 Steam 个人资料；
2. `demo-personas.ts` 在所有事务结束后，再调用玩家身份查询，把每个参与者的 `observedSteam64` 映射为 `personaName`、`avatarUrl` 和 `profileUrl`。

```mermaid
sequenceDiagram
    participant 调用方 as "工作区调用者"
    participant 评审读取 as "demo-review-read.ts"
    participant 评审核心 as "demo-review.ts"
    participant 人设增强 as "demo-personas.ts"

    调用方->>评审读取: 请求指定场次、图序和导入 ID
    评审读取->>评审读取: 校验赛季管理员、比赛和地图
    评审读取->>评审核心: 载入评测快照
    评审核心-->>评审读取: 包含 participant 的评审结果
    评审读取->>人设增强: 批量传入 participants.observedSteam64
    人设增强-->>评审读取: 填充 observedSteamProfile
    评审读取-->>调用方: 最终评审快照
```

**图表来源**
- [demo-review-read.ts:1-123](file://src/lib/admin/matches/demo-review-read.ts#L1-L123)
- [demo-review.ts:90-241](file://src/lib/admin/matches/demo-review.ts#L90-L241)
- [demo-personas.ts:1-35](file://src/lib/admin/matches/demo-personas.ts#L1-L35)

### Steam64 到选手对齐规则

| 输入 | 处理方式 | 输出影响 |
|---|---|---|
| Demo 参与者中的 `steamId64` | 作为观察到的选手标识 | 出现在每个参赛队对应的参与者条目中 |
| 正式阵容中的选手用户 | 用于计算已确认数量 | 命中时跳过冲突分支 |
| 历史关联或当前关联 | 决定“冲突”是否可退订 | 决定 `conflict-retirable` 还是 `conflict-nonretirable` |
| Steam64 所属事件成员 | 决定 `roster-mismatch` | 提示该玩家已在赛事成员中，但实际出场可能不同 |

人设增强是显示优化步骤，失败只会记录异常，不会把核心评审结果变成不可用。

**本节来源**
- [demo-review.ts:140-220](file://src/lib/admin/matches/demo-review.ts#L140-L220)
- [demo-personas.ts:1-35](file://src/lib/admin/matches/demo-personas.ts#L1-L35)
- [demo-review-read.ts:100-123](file://src/lib/admin/matches/demo-review-read.ts#L100-L123)

## Demo 质量判定与诊断

### 质量读取入口

`readAdminDemoQuality` 承担三件事：

1. 校验请求的 `seasonId` 属于当前会话拥有的赛季；
2. 通过 `matchMaps` 确认地图确实属于请求的 `matchId` 和 `seasonId`；
3. 查询同一图的 Demo 导入元数据，选择当前版本，并要求当前导入 ID 与请求一致且处于 `confirmed` 状态。

只有满足这些前提，才会继续加载具体 Demo 数据并交给 `projectAdminDemoQuality`。

如果当前 Demo 已被替换、状态不再是 `confirmed`，或者地图/导入不存在，函数会抛出语义明确的错误：

| 触发条件 | 返回含义 |
|---|---|
| 地图不属于请求比赛 | 未找到可访问的地图 |
| 当前导入 ID 不匹配或不再确认 | 本图 Demo 状态已变化 |
| 目标导入行不存在 | 这份 Demo 数据已不可用 |

### 质量投影逻辑

`projectAdminDemoQuality` 从不直接信任原始证据哈希后的内容。它会先尝试读取存储证据，再从 `quality.qa` 提取错误数、警告数和概要状态，同时从扩展区域读取诊断项：

```mermaid
flowchart TD
    Start(["载入 matchDemoImports 行"]) --> ReadEvidence["读取存储证据"]
    ReadEvidence --> Success{"读取成功？"}
    Success -->|"否"| Failure["记录 DEMO_QUALITY_READ_FAILED<br/>返回只读失败摘要"]
    Success -->|"是"| ExtractQa["提取 QA 摘要与能力信号"]
    ExtractQa --> BuildSummary["拼装 QA 检查说明"]
    BuildSummary --> CheckNotice["检查详情截断与脱敏"]
    CheckNotice --> ProjectCapability["拼装高级击杀信息可用性"]
    ProjectCapability --> ProjectCoverage["统计事件、扩展标记与当前武器事件数"]
    ProjectCoverage --> End(["返回 AdminDemoQuality"])
    Failure --> End
```

**图表来源**
- [demo-quality.ts:30-89](file://src/lib/admin/matches/demo-quality.ts#L30-L89)

质量响应包含以下关键字段：

| 字段 | 含义 |
|---|---|
| `importId` | 本次回放的唯一导入标识 |
| `summary` | QA 检查通过或失败的中文摘要 |
| `issues` | 逐条问题，标签区分为错误或警告 |
| `capability` | 高级击杀信息是否可用 |
| `capabilityReason` | 为什么没有完整击杀标记 |
| `coverage` | 总击杀事件、含扩展标记的事件数和当前武器可识别事件数 |

### 诊断来源：current 与 stored

评审质量并不只使用最近一次校验结果，还会同时携带已经落库的发现：

- `validation.issues` 来自当前读取的证据与目标，被标记为 `current`；
- `row.issues` 来自 Demo 导入存储时保留的历史发现，被标记为 `stored`。

两者都经过白名单过滤与长度限制，防止把自由文本、日志路径或未授权标识发送到界面。不能安全显示的 code 会被替换为占位符。

对于 `message`，当前只允许显示预定义的人类可读说明。未知 code 的提示要求操作者提供问题编号与字段，而不是直接展示底层诊断字符串。

**本节来源**
- [demo-quality-read.ts:1-63](file://src/lib/admin/matches/demo-quality-read.ts#L1-L63)
- [demo-quality.ts:1-89](file://src/lib/admin/matches/demo-quality.ts#L1-L89)
- [demo-review.ts:30-90](file://src/lib/admin/matches/demo-review.ts#L30-L90)

## Demo 评测队列与选手状态机

### 评测构建事务

`readAdminDemoReview` 在一个 `repeatable read` 事务中完成以下顺序动作：

```mermaid
sequenceDiagram
    participant 工作区 as "管理面板"
    participant 读取 as "demo-review-read.ts"
    participant 数据库 as "事务化数据源"
    participant 评审 as "demo-review.ts"

    工作区->>读取: 提交 seasonId、matchId、mapId、importId
    读取->>数据库: 读取比赛和地图
    读取->>数据库: 按时间倒序拉取 demoImport 元数据
    读取->>读取: selectCurrentDemoImport 校验当前导入
    读取->>数据库: 加载有效阵容与事件成员
    读取->>评审: loadAdminDemoReview
    评审->>评审: validateCanonicalTarget + identity 细节
    评审-->>读取: 评审地图
    读取->>读取: 装载质量投影并结束事务
    读取->>读取: 在事务外执行人设增强
    读取-->>工作区: 评审与质量快照
```

**图表来源**
- [demo-review-read.ts:30-123](file://src/lib/admin/matches/demo-review-read.ts#L30-L123)
- [demo-review.ts:90-241](file://src/lib/admin/matches/demo-review.ts#L90-L241)

### 参与者五态

每个 Demo 参与者最终落在五种状态之一。这个状态由“是否已有解析结果”“是否在正确赛事成员中”“关联是否可退订”“是否存在可确认的身份问题”共同决定。

```mermaid
stateDiagram-v2
    [*] --> Blocked : "无解析结果且无法确认"
    Blocked --> Confirmable : "存在可确认的身份问题"
    Confirmable --> Resolved : "选手命中本期首发"
    Resolved --> Blocked : "资源不可用导致重新失败"
    Confirmable --> ConflictRetirable : "检测到历史关联且可退订"
    Confirmable --> ConflictNonRetirable : "检测到不可退订的历史关联"
    ConflictRetirable --> RosterMismatch : "已关联用户不在当前首发阵容"
    ConflictNonRetirable --> RosterMismatch : "已关联用户不在当前首发阵容"
    RosterMismatch --> Resolved : "调整首发记录后重新核对"
    RosterMismatch --> Blocked : "无法进一步自动处理"
```

**图表来源**
- [demo-review.ts:120-210](file://src/lib/admin/matches/demo-review.ts#L120-L210)

### 各状态的业务含义

| 状态 | 典型原因 | 操作建议 |
|---|---|---|
| `confirmable` | Demo 未解析到该选手，但本场首发列表有可确认选手 | 进入候选阵容，选择实际出场选手 |
| `conflict-retirable` | Demo 选手已与另一身份关联，但该关联可撤销 | 核对当前关联后可退订，再重新认领 |
| `conflict-non-retirable` | 关联来自主账户或不允许退订的历史变更 | 通常需要选手或平台管理员介入 |
| `roster-mismatch` | 已关联到正确队伍，但不属于本场首发 | 以实际出场为准，修正首发记录 |
| `blocked` | 无法确定选手或不符合上述路径 | 优先排查基础诊断与 `blockingIssues` |

### 已解决计数与阻塞问题

- `resolvedCount` 表示 Demo 参与者中已成功对应到本期首发的选手数；
- `blockingIssues` 由当前校验问题和 `CONTENT_CONFLICT` 类型历史问题合并去重而来，且排除 `participants.` 前缀的路径；
- 最终消息根据 `requiresRecheck`、未确认人数、冲突人数、首发不一致人数综合给出；
- 若当前还找不到任何需要处理的参与者也没有其他问题，则报告“当前选手与比分已匹配”。

当存储证据无法读取时，函数提前返回 `invalidPayload: true`，并给出带排查编号的消息；其余部分保持为空集合，避免把不完整状态误认为有效评审。

**本节来源**
- [demo-review.ts:1-241](file://src/lib/admin/matches/demo-review.ts#L1-L241)
- [demo-review-read.ts:1-123](file://src/lib/admin/matches/demo-review-read.ts#L1-L123)
- [types.ts:80-160](file://src/lib/admin/matches/types.ts#L80-L160)

## 评论员覆盖率与有效性指标

`loadAdminMatchCommentary` 是面向季度级后台视图的加载入口。它只做季节权限校验，并把具体查询委托给 `readAdminMatchCommentary`。

### 数据来源

| 数据 | 来源表或表达式 |
|---|---|
| 待展示比赛 | `matches` |
| 队伍名称 | `competitionEntries` 别名 `commentary_team_a` / `commentary_team_b` |
| 直播活跃源 | `matchLiveSessions` 与 `activeSource` |
| 评论员 | `matchCommentators` 与 `users` |
| 玩家身份 | `getPublicPlayerIdentityIds` |
| 评论员资格 | `commentaryAdminEligibility` |

### 认领与取消策略

评论员认领的条件同时依赖管理员资格、比赛阶段以及当前比赛是否已有足够评论员：

- `canClaim` 要求当前用户有评论资格、比赛状态为 `scheduled` 或 `in_progress`、尚未认领，并且该场比赛评论员少于两人；
- `canCancel` 要求当前用户已经认领，并且取消阻断器返回空原因；
- `cancellationBlockedReason` 只在认领者本人查询时返回；
- 非活跃比赛或测试配置不参与公开活动集合，除非显式传入历史比赛 ID；
- `isMine` 取决于 `matchCommentators` 中的 `userId` 与当前用户相等；
- `playerUserId` 会利用公开玩家身份集合，标注该评论员是否也是公开玩家身份。

### 返回结构

`AdminMatchCommentaryData` 把每场比赛的评论员、认领状态、取消状态、可认领比赛和总数一起聚合：

| 字段 | 用途 |
|---|---|
| `currentMatches` | 当前进行且由当前用户认领的比赛 |
| `nextMatch` | 下一场待开始且由当前用户认领的比赛 |
| `claimableMatches` | 所有可以认领的比赛 |
| `claimableCount` | 可认领比赛数量 |
| `byMatchId` | 每场比赛的评论员清单与操作开关 |

评论员有效性评估的核心是 `commentaryAdminEligibility`。它限制哪些用户在当前赛季可以成为后台评论员，因此 `loadAdminMatchCommentary` 和 `readAdminMatchPanelFacts` 都以此布尔条件配合当前用户查询，避免出现“页面可见却没有认领按钮”的不一致视图。

**本节来源**
- [commentary.ts:1-215](file://src/lib/admin/matches/commentary.ts#L1-L215)
- [operations.ts:1-192](file://src/lib/admin/matches/operations.ts#L1-L192)
- [types.ts:80-160](file://src/lib/admin/matches/types.ts#L80-L160)

## 操作面板汇总

`loadAdminMatchOperations` 把新赛季下仍在 `scheduled` 或 `in_progress` 的官方比赛整合为一个可调度的操作列表。它同时使用两种数据输入：

1. 预加载的 `AdminMatchPanelFact[]`，适用于已经拉取过比赛面板事实的场景；
2. 直接从 `matches` 表拉取的轻量列集，仅用于需要重新查询的情况。

对于非测试的官方比赛，函数会继续拉取：

- 双方 `competitionEntries` 及其代表用户、QQ、Display Name 和 Steam Persona；
- 仍处于 `pending` 的时间提议；
- 该比赛的评论员清单；
- 同时间段内的其他官方比赛，以检测评论员时间冲突。

### 关键计算点

| 字段 | 计算方式 |
|---|---|
| `scheduling` | 由 `projectMatchScheduling` 基于比赛时间和待处理提议得到 |
| `responseDueAt` | 存在 pending 提议时，提案创建时间加上固定小时数 |
| `awaitingEntryIds` | 未提议时为双方；已提议时排除已提议队伍 |
| `teams` | 由 `entryAId` 与 `entryBId` 查到的代表队与代表联系人 |
| `conflicts` | 共享相同 `scheduledAt` 且共用同一评论员的其他比赛 |
| `commentators` | 复用评论模块的 `byMatchId` 结果 |

```mermaid
flowchart TD
    Start(["loadAdminMatchOperations"]) --> FilterStatus["筛选 scheduled 与 in_progress"]
    FilterStatus --> IsOfficial["挑出非测试比赛"]
    IsOfficial --> HasOfficial{"存在官方比赛？"}
    HasOfficial -->|"否"| ReturnEmpty["返回空数组"]
    HasOfficial -->|"是"| LoadEntries["查询代表队与代表人员"]
    LoadEntries --> LoadProposals["查询 pending 时间提议"]
    LoadProposals --> ProjectScheduling["计算 scheduling 与 responseDueAt"]
    ProjectScheduling --> CollectCommentators["合并评论员"]
    CollectCommentators --> DetectConflicts["检测时间冲突"]
    DetectConflicts --> ReturnRows(["返回操作行数组"])
```

**图表来源**
- [operations.ts:60-192](file://src/lib/admin/matches/operations.ts#L60-L192)
- [commentary.ts:30-215](file://src/lib/admin/matches/commentary.ts#L30-L215)

**本节来源**
- [operations.ts:1-192](file://src/lib/admin/matches/operations.ts#L1-L192)
- [commentary.ts:1-215](file://src/lib/admin/matches/commentary.ts#L1-L215)

## 返回上下文包装

RivalHub 的后台 Action 与页面通常需要统一的“成功结果 / 错误信息”形态。与 `return-context.ts` 相关的设计原则是：

- 成功数据集中返回，由 Action 处理器或页面加载函数组装；
- 错误信息集中在失败分支处理；
- 与 Demo 相关的错误应优先表达“是否需要刷新、是否需要人工复核、是否还有阻塞问题”，而不是透传内部对象；
- 与评论、评测相关的状态应区分“当前用户能否操作”，例如 `canConfirmCommentaryRoster` 与 `commentaryAdminEligibility`。

虽然本章节主要分析管理评审逻辑，但返回上下文是把这些数据结构推送到界面的共同契约。对调试者而言，应当先在调用层检查 Action 返回值中的错误键或结果键，再深入查看 `diagnostics`、`message`、`blockingIssues`、`resolvedCount` 等业务字段。

**本节来源**
- [demo-quality-read.ts:30-63](file://src/lib/admin/matches/demo-quality-read.ts#L30-L63)
- [demo-review-read.ts:30-123](file://src/lib/admin/matches/demo-review-read.ts#L30-L123)

## 端到端排查操作流程

一条典型的后台 Demo 问题处理流如下：

```mermaid
sequenceDiagram
    participant 管理员 as "后台管理员"
    participant 质量面板 as "质量详情接口"
    participant 评审面板 as "评测队列接口"
    participant 系统 as "Demo 解析与评审"

    管理员->>质量面板: 打开某张地图的 Demo 质量
    质量面板->>系统: 校验地图和当前 importId
    系统-->>质量面板: 返回 summary、issues、capability、coverage
    管理员->>评审面板: 进入 Demo 评测队列
    评审面板->>系统: 读取当前 Demo 与阵容
    系统-->>评审面板: 返回 participants、resolvedCount、blockingIssues、diagnostics
    管理员->>管理员: 根据 message 与状态筛选问题选手
    管理员->>评审面板: 选择 confirmable 或 conflict-retirable 候选人
    评审面板->>系统: 进入原有锁定确认提交流程
    系统-->>管理员: 返回新结果或新的阻塞问题
```

**图表来源**
- [demo-quality-read.ts:30-63](file://src/lib/admin/matches/demo-quality-read.ts#L30-L63)
- [demo-review-read.ts:30-123](file://src/lib/admin/matches/demo-review-read.ts#L30-L123)
- [demo-review.ts:90-241](file://src/lib/admin/matches/demo-review.ts#L90-L241)

### 操作步骤拆解

| 步骤 | 应该看什么 | 可能原因 |
|---|---|---|
| 发现 Demo 解析失败 | `demo-quality.ts` 的 `summary`、`notice` 和 `issues` | DAK 检查未通过、事件缺失或证据读取失败 |
| 进入评测队列 | `diagnostics` 中区分 `current` 与 `stored` 的诊断 | 当前校验失败，或存储了历史问题 |
| 校验阵容冲突 | `participants[].state` | `conflict-retirable`、`conflict-non-retirable` 或 `roster-mismatch` |
| 选择可退订身份 | `retirableIdentityId` 与 `candidates` | 原关联来自管理员确认的备选身份且位于当前赛季 |
| 提交修正 | 回到原有的审核提交通道 | 本读取层只产出候选与状态 |

### 负载无效或阵容不匹配时的定位方法

#### Demo 负载无效

如果出现 `invalidPayload: true`，说明存储证据本身无法被重新读取。此时应：

1. 查看顶层 `message`，其中包含 `DEMO_REVIEW_READ_FAILED` 排查编号；
2. 注意 `resolvedCount` 为 `0`；
3. `blockingIssues` 和 `participants` 都为空；
4. 不要直接复传同一份损坏证据，而是依据比赛与地图当前资料重新获取并解析。

#### 评分或目标不一致

如果 `diagnostics` 出现 `SCORE_MISMATCH`、`SUMMARY_SCORE_MISMATCH`、`TARGET_MAP_ORDER_MISMATCH`、`TARGET_MAP_MISMATCH`、`TARGET_ENTRY_MISMATCH` 或 `MATCH_NOT_FINISHED`，说明 Demo 中的比赛事实与当前比赛不一致。这类问题是全局级别诊断，通常反映数据来源错误或比赛状态已更新。

#### 选手身份未确认

如果 `message` 中出现“需要处理”和若干选手身份未确认，应进入该地图的参赛者列表，找到 `state: "confirmable"` 的行，并检查：

| 字段 | 排查目的 |
|---|---|
| `state` | 确认是否为 `confirmable` |
| `currentPlayer` | 是否已有可显示的实际选手 |
| `candidates` | 可选的首发候选是否合理 |
| `note` | 是否提示当前首发缺少可确认选手 |

#### 阵容冲突

`conflict-retirable` 通常表示历史关联可以撤销，应先撤销确认过的身份后再重新选择选手。  
`conflict-non-retirable` 通常涉及主账号或不受本地管理的身份变更，应转交平台管理员。  
`roster-mismatch` 表示玩家已归属正确队伍，但不是本场首发，应以实际出场名单为准。

#### 无法解析但非负载损坏

如果 `invalidPayload` 为假，但 `message` 提示无法核对选手身份，应查看 `logReadFailure` 记录的 `phase` 和排查编号，通常指向选手身份详情或评审投影阶段的读取失败。

**本节来源**
- [demo-review.ts:1-241](file://src/lib/admin/matches/demo-review.ts#L1-L241)
- [demo-quality.ts:60-89](file://src/lib/admin/matches/demo-quality.ts#L60-L89)
- [demo-personas.ts:10-35](file://src/lib/admin/matches/demo-personas.ts#L10-L35)

## 常见问题定位指南

### Demo 质量详情读取失败

当 `readStoredEvidence` 抛出异常时，`projectAdminDemoQuality` 捕获错误后返回降级数据：

- `summary` 固定为质量详情无法读取；
- `notice` 中包含 `DEMO_QUALITY_READ_FAILED` 请求号；
- `issues`、`capability`、`capabilityReason`、`coverage` 归零或为空。

这不是业务校验错误，而应是运行期读取失败。修复方向包括 Demo 归档文件完整性、证据扩展区域是否可读，以及观测采集是否正确携带请求号。

### 评测队列一直报“状态已变化”

`demo-quality-read.ts` 与 `demo-review-read.ts` 都会比较当前 Demo 导入是否仍是请求的 `importId`。若后台在同一时刻触发了重解析、重新确认或其他后台任务，旧面板会收到验证失败提示。处理方式是刷新工作台，再取得最新的 `importId`。

### Demo 质量已通过，但评审仍有阻塞问题

`projectAdminDemoQuality` 只描述证据质量和 QA 结果；真正的准入阻断仍由评审流程决定。若评审仍返回 `blockingIssues`，请检查：

| 诊断来源 | 常见代码 |
|---|---|
| 当前校验 | `DAK_QA_FAILED`、`ROSTER_*`、`STALE_EVIDENCE` |
| 存储历史 | `CONTENT_CONFLICT` 会参与阻塞合并 |
| 未知诊断 | 界面不会直接暴露底层消息，只提供编号提示 |

### 选手能认领，但团队名称为空

`teamName` 来源于 `entryNames`，而 `demo-review-read.ts` 只读取该比赛双方队伍的 ID。如果 `eventRosterMembers` 查询时没有找到合法事件成员，则参与者列表可能为空，后续 `resolvedCount` 也无法增长。

### 评论员认领按钮不出现

评论员认领是三个条件的交集：管理员具备 `commentaryAdminEligibility`、比赛状态为 `scheduled` 或 `in_progress`、该场比赛评论员少于两人。此外，`excludeMatchId` 会导致正在处理或已排除的比赛不出现在可认领列表中。

### 操作面板显示无调度过

如果预加载数据中没有 `scheduled` 或 `in_progress` 比赛，或官方比赛过滤结果为空，`loadAdminMatchOperations` 会直接返回空数组。即使测试比赛存在，也不会进入操作行。

### 时间冲突

如果两场比赛的 `scheduledAt` 相同，且其中一队存在同名评论员，`conflicts` 会把另一位比赛的选手也列为冲突。管理员应先协商或错开时间，否则可能引发同一评论员同时覆盖多场比赛的问题。

**本节来源**
- [demo-quality.ts:60-89](file://src/lib/admin/matches/demo-quality.ts#L60-L89)
- [demo-quality-read.ts:30-63](file://src/lib/admin/matches/demo-quality-read.ts#L30-L63)
- [demo-review-read.ts:30-123](file://src/lib/admin/matches/demo-review-read.ts#L30-L123)
- [demo-review.ts:90-241](file://src/lib/admin/matches/demo-review.ts#L90-L241)
- [operations.ts:60-192](file://src/lib/admin/matches/operations.ts#L60-L192)
- [commentary.ts:30-215](file://src/lib/admin/matches/commentary.ts#L30-L215)

## 结论

这套后台能力把 Demo 回放的质量检查、选手身份评审与赛后评论安排放在同一个可追踪链路里：

- `demo-quality.ts` 负责把存储证据转换为用户可读的质量摘要、能力信号和事件覆盖率；
- `demo-review.ts` 与 `demo-review-read.ts` 以只读事务保证评审快照与比赛资料一致，并用 `current` 与 `stored` 明确区分“现在看到的结果”和“之前保存的结果”；
- `demo-personas.ts` 在事务结束后补充 Steam 个人资料的展示，同时确保其失败不会影响核心评审；
- 五态参与者模型让管理员可以分辨“待确认”“可退订冲突”“不可退订冲突”“阵容不一致”和“阻塞”；
- `commentary.ts` 与 `operations.ts` 把评论员认领、时间提议、回复截止和评论员时间冲突集中暴露给后台操作面板；
- 所有对外消息都应遵循“先提示编号与分类，再指引下一步核验”的原则，避免直接暴露原始诊断字符串。

当出现 Demo 负载无效或阵容不匹配时，正确的排查顺序是先看 `invalidPayload`、`diagnostics[].source`、`diagnostics[].code`、`blockingIssues`、`resolvedCount` 与参与者 `state`，再决定是否退回数据源、撤销历史身份、调整首发，或转交平台管理员。