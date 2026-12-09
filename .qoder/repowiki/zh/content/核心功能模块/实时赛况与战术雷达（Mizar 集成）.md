# 实时赛况与战术雷达（Mizar 集成）

<cite>
**本文引用的文件**   
- [installation.ts](file://src/lib/mizar/installation.ts)
- [source.ts](file://src/lib/mizar/source.ts)
- [source-management.ts](file://src/lib/mizar/source-management.ts)
- [protocol.ts](file://src/lib/mizar/protocol.ts)
- [protocol-v2.ts](file://src/lib/mizar/protocol-v2.ts)
- [reliable.ts](file://src/lib/mizar/reliable.ts)
- [reliable-v2.ts](file://src/lib/mizar/reliable-v2.ts)
- [live-viewer.ts](file://src/lib/mizar/live-viewer.ts)
- [live-viewer-subscriptions.ts](file://src/lib/mizar/live-viewer-subscriptions.ts)
- [live-viewer-state.ts](file://src/lib/mizar/live-viewer-state.ts)
- [live-presentation.ts](file://src/lib/mizar/live-presentation.ts)
- [live.ts](file://src/lib/mizar/live.ts)
- [context.ts](file://src/lib/mizar/context.ts)
- [heartbeat.ts](file://src/lib/mizar/heartbeat.ts)
- [stats.ts](file://src/lib/mizar/stats.ts)
- [stats-scope.ts](file://src/lib/mizar/stats-scope.ts)
- [stats-support.ts](file://src/lib/mizar/stats-support.ts)
- [manual-takeover.ts](file://src/lib/mizar/manual-takeover.ts)
- [rejection.ts](file://src/lib/mizar/rejection.ts)
- [asset-url.ts](file://src/lib/mizar/asset-url.ts)
- [mizar-contract-check.mjs](file://scripts/mizar-contract-check.mjs)
</cite>

## 目录

1. [功能定位与整体边界](#功能定位与整体边界)
2. [项目结构](#项目结构)
3. [核心组件](#核心组件)
4. [架构总览](#架构总览)
5. [详细组件分析](#详细组件分析)
6. [依赖关系分析](#依赖关系分析)
7. [接口与消息语义](#接口与消息语义)
8. [性能与安全特性](#性能与安全特性)
9. [故障排查指南](#故障排查指南)
10. [结论与运维建议](#结论与运维建议)

## 功能定位与整体边界

RivalHub 的 Mizar 集成分为两条主线：

- **制播源接入线**：用于认证 Mizar 安装、认领比赛数据来源、接收可靠的比赛事件，并把这些数据转化为官方赛果、玩家表现和可靠接收记录。
- **观众展示线**：接收或轮询实时快照，生成去重、防延迟、可退化的公共投影，最终呈现比分、回合时钟、C4 状态、战术雷达和队伍名单。

Mizar 的协议内容被“冻结拷贝”到 RivalHub 中，并通过脚本在构建检查阶段比较生产端代码体及常量是否一致。因此，修改协议时不仅要改 `protocol.ts`，还需要让脚本验证 RivalHub 与真实 Mizar 发布版本保持一致。

## 项目结构

Mizar 相关实现集中在 `src/lib/mizar`；观看端订阅封装在 viewer 模块；展示逻辑独立于状态机；统计聚合通过赛事上下文、支持字段和对战历史组装；来源管理提供管理员可操作的会话列表、闭源判定与健康摘要。

```mermaid
graph TB
    Producer["Mizar 制播器"]
    Installer["安装配对<br/>installation.ts"]
    Source["来源认领与释放<br/>source.ts"]
    Manager["来源会话管理<br/>source-management.ts"]
    Protocol["协议 Schema<br/>protocol.ts"]
    ReliableV1["可靠上报 V1<br/>reliable.ts"]
    ReliableV2["可靠上报 V2<br/>reliable-v2.ts"]
    LiveIngest["实时帧摄入<br/>live.ts"]
    Viewer["观看法拉<br/>live-viewer.ts"]
    Subscriptions["订阅复用<br/>live-viewer-subscriptions.ts"]
    State["观察者状态<br/>live-viewer-state.ts"]
    Projection["公共投影<br/>live-projection.ts"]
    Context["赛事上下文<br/>context.ts"]
    Stats["广播统计<br/>stats.ts"]
    Presentation["画面文案<br/>live-presentation.ts"]
    Heartbeat["心跳<br/>heartbeat.ts"]

    Producer -->|HTTP/WebSocket| Installer
    Producer -->|来源管理| Source
    Source --> Manager
    Producer -->|实时帧| LiveIngest
    Producer -->|可靠事件| ReliableV1
    Producer -->|可靠事件| ReliableV2
    ReliableV1 --> Protocol
    ReliableV2 --> Protocol
    LiveIngest --> Protocol
    LiveIngest --> Projection
    Viewer --> State
    Subscriptions --> Viewer
    State --> Projection
    Stats --> Context
    Presentation --> Projection
    Source --> Heartbeat
    Installer --> Heartbeat
```

**图表来源**
- [installation.ts:1-120](file://src/lib/mizar/installation.ts#L1-L120)
- [source.ts:1-120](file://src/lib/mizar/source.ts#L1-L120)
- [reliable.ts:1-100](file://src/lib/mizar/reliable.ts#L1-L100)
- [reliable-v2.ts:1-100](file://src/lib/mizar/reliable-v2.ts#L1-L100)
- [live.ts:1-120](file://src/lib/mizar/live.ts#L1-L120)
- [live-viewer.ts:1-110](file://src/lib/mizar/live-viewer.ts#L1-L110)
- [live-viewer-state.ts:1-80](file://src/lib/mizar/live-viewer-state.ts#L1-L80)
- [stats.ts:1-80](file://src/lib/mizar/stats.ts#L1-L80)
- [context.ts:1-80](file://src/lib/mizar/context.ts#L1-L80)

**章节来源**
- [installation.ts:1-200](file://src/lib/mizar/installation.ts#L1-L200)
- [source.ts:1-200](file://src/lib/mizar/source.ts#L1-L200)
- [protocol.ts:1-200](file://src/lib/mizar/protocol.ts#L1-L200)
- [mizar-contract-check.mjs:1-200](file://scripts/mizar-contract-check.mjs#L1-L200)

## 核心组件

- **安装与配对**：`startMizarPairing`、`authorizeMizarPairing`、`pollMizarPairing` 完成来源授权、凭证哈希存储、轮询结果与审计日志。
- **来源控制**：`source.ts` 定义来源认领、释放、历史恢复与状态读取；`source-management.ts` 提供管理员会话列表、闭源资格判定与健康信息。
- **协议契约**：`protocol.ts` 冻结 V1 快照与雷达模式；`protocol-v2.ts` 提供 V2 可靠事件 discriminated union。
- **可靠传输**：`reliable.ts` 处理 V1 幂等回执、地图结束事件、临时统计数据绑定；`reliable-v2.ts` 增加封闭后 7 天晚交窗口、序列校验和更严格的权威变更控制。
- **观众连接**：`live-viewer.ts` 负责轮询频率、可见性控制、跨标签广播转发和断线状态；`live-viewer-subscriptions.ts` 对同一比赛的多次订阅合并为单条数据通道。
- **状态与画面**：`live-viewer-state.ts` 维护水线、新鲜度与播放时钟；`live-presentation.ts` 将内部 phase 映射为中文界面文案。
- **实时摄入**：`live.ts` 限制每场比赛并发事务上限，使用行级咨询锁、时间预算、身份/队伍/能力矩阵校验后写入公共快照池。
- **统计聚合**：`stats.ts` 加载赛事上下文、队史、选手属性基准、支持投注分布，再输出广播兼容的统计包。
- **心跳**：`heartbeat.ts` 只做只读无阻塞显示刷新，失败必须降级为警告事件。

**章节来源**
- [installation.ts:1-200](file://src/lib/mizar/installation.ts#L1-L200)
- [source.ts:1-200](file://src/lib/mizar/source.ts#L1-L200)
- [source-management.ts:1-180](file://src/lib/mizar/source-management.ts#L1-L180)
- [protocol.ts:1-200](file://src/lib/mizar/protocol.ts#L1-L200)
- [protocol-v2.ts:1-78](file://src/lib/mizar/protocol-v2.ts#L1-L78)
- [reliable.ts:1-200](file://src/lib/mizar/reliable.ts#L1-L200)
- [reliable-v2.ts:1-200](file://src/lib/mizar/reliable-v2.ts#L1-L200)
- [live-viewer.ts:1-157](file://src/lib/mizar/live-viewer.ts#L1-L157)
- [live-viewer-subscriptions.ts:1-53](file://src/lib/mizar/live-viewer-subscriptions.ts#L1-L53)
- [live-viewer-state.ts:1-155](file://src/lib/mizar/live-viewer-state.ts#L1-L155)
- [live-presentation.ts:1-78](file://src/lib/mizar/live-presentation.ts#L1-L78)
- [live.ts:1-200](file://src/lib/mizar/live.ts#L1-L200)
- [stats.ts:1-160](file://src/lib/mizar/stats.ts#L1-L160)
- [heartbeat.ts:1-38](file://src/lib/mizar/heartbeat.ts#L1-L38)

## 架构总览

下面这条时序图描述了从 Mizar 安装到观众看到实时画面的主要调用链：

```mermaid
sequenceDiagram
    participant Admin as "赛事管理员"
    participant Installation as "安装配对"
    participant Source as "来源认领"
    participant Ingest as "实时帧摄入"
    participant Snapshot as "公共快照池"
    participant Client as "浏览器客户端"
    participant State as "观众状态机"

    Admin->>Installation: "创建配对并返回授权 URL"
    Admin->>Installation: "提交授权并写入安装凭证"
    Installation-->>Admin: "轮询已授权或过期结果"
    Admin->>Source: "认领比赛来源"
    Source-->>Admin: "返回权威修订与开放会话"
    Client->>Ingest: "轮询 /api/matches/:matchId/live-viewer"
    Ingest->>Snapshot: "查询最新有效快照"
    Snapshot-->>Client: "返回 public-live.v1 帧"
    Client->>State: "输入带 ageMs 的帧"
    State-->>Client: "返回 connection、snapshot、watermark"
```

**图表来源**
- [installation.ts:60-140](file://src/lib/mizar/installation.ts#L60-L140)
- [source.ts:120-220](file://src/lib/mizar/source.ts#L120-L220)
- [live-viewer.ts:30-120](file://src/lib/mizar/live-viewer.ts#L30-L120)
- [live-viewer-state.ts:70-140](file://src/lib/mizar/live-viewer-state.ts#L70-L140)
- [live.ts:20-120](file://src/lib/mizar/live.ts#L20-L120)

## 详细组件分析

### 安装与配对流程

安装过程采用“意图令牌 + 服务端哈希 + 服务端计算凭证”的模式：

1. `startMizarPairing` 校验来源 origin，仅接受 http 或 https，且不包含用户名或密码。
2. 生成随机 pollToken，删除已过期且未产生安装的旧配对意图。
3. 插入配对意图，保存 token 哈希和到期时间。
4. 生成授权地址，由外部页面完成账号选择。
5. `authorizeMizarPairing` 检查 super_admin 或赛事成员权限，随后写入 `mizarInstallations`。
6. `pollMizarPairing` 按 polling-token 哈希反查意图，成功则返回正式安装凭证、展示名称与可选登录用户信息。

凭证构造方式统一来自 `installationCredential`；测试辅助方法允许导出测试凭证，但生产路径不直接暴露原始令牌。

```mermaid
flowchart TD
    Start["发起配对"] --> ValidateOrigin["校验 HTTP 来源"]
    ValidateOrigin --> CreateIntent["写入配对意图"]
    CreateIntent --> ReturnURL["返回 pairingId 与授权地址"]
    ReturnURL --> Poll["轮询配对状态"]
    Poll --> Authorized{"已授权？"}
    Authorized -->|"否"| Pending["等待管理员审批"]
    Pending --> Poll
    Authorized -->|"是"| VerifyInstallation["校验安装与撤销状态"]
    VerifyInstallation --> Credential["计算安装凭证"]
    Credential --> Result["返回安装结果"]
```

**图表来源**
- [installation.ts:60-180](file://src/lib/mizar/installation.ts#L60-L180)

**章节来源**
- [installation.ts:1-200](file://src/lib/mizar/installation.ts#L1-L200)

### 来源发现、认领与管理

`source.ts` 中的来源模型同时承担以下职责：

- 校验认领请求：`sourceClaimSchema` 要求 matchId、producerInstanceId、liveSessionId、programSourceGeneration、mapEpoch、contextRevision 等完整来源标识。
- 认领恢复：`recoverMizarClaim` 会先使已有来源失效，然后根据请求 id 查找或创建认领回执，避免重复元组歧义。
- 历史兼容：`recoverLegacyMizarClaim` 为旧来源保留围栏语义，并判断当前会话是否已被编号认领。
- 状态查询：`readMizarSourceStatus` 区分活动来源与非活动来源，用 SQL 表达式给出关闭原因。
- 健康检测：当 lineupSteam64 非空时触发阵容校验，必要时进入待审状态。

`source-management.ts` 的管理侧逻辑包括：

- 版本号基于来源、比赛终态、得分和可靠回执拼接 SHA-256。
- 闭源候选需处于已完成状态、有明确完成时间、双方分数有效、最近 15 分钟内没有持续活动。
- 会话列表结合最近可靠回执计数，以及 `identityHealth`、`lineupHealth`、`continuityHealth` 指标。

**章节来源**
- [source.ts:1-220](file://src/lib/mizar/source.ts#L1-L220)
- [source-management.ts:1-200](file://src/lib/mizar/source-management.ts#L1-L200)
- [manual-takeover.ts:1-15](file://src/lib/mizar/manual-takeover.ts#L1-L15)

### 连接协议与可靠重传

**V1 协议** (`protocol.ts`)

V1 主要服务于公开实时快照。其关键约束包括：

- `schemaVersion` 必须是 `mizar.live-snapshot.v1`。
- radar 层必须在 `single`、`upper`、`lower` 之间声明。
- 雷达最多容纳 64 名选手、128 项投掷物、总计不超过 512 处火焰坐标。
- 活跃层与所有位置层都必须属于已声明层集合。
- `publicRadarV1Schema` 通过 `superRefine` 做火焰总数、可用层、层唯一性和层数量的联合校验。

**V2 可靠事件** (`protocol-v2.ts`)

V2 引入判别式联合：

- `kind` 只能是 `match_started`、`map_started` 或 `map_ended`。
- `parseReliableEventV2` 会把输入序列化后再做长度检查，超过 32KB 直接抛出。
- `map_ended` 可以包含双方得分、CT/T 分差、战队阵容和最多 10 条玩家的击杀、助攻、死亡。

**可靠接入 v1** (`reliable.ts`)

V1 摄入流程包含：

- 解析事件后校验比赛归属。
- 锁定比赛并使旧来源失效。
- 以更新锁读取活动来源，确认安装、团队和 session 一致。
- 用 `idempotencyKey` 做幂等回执表查重。
- `map_player_snapshot` 依赖 `map_ended`，若父事件不存在或未确认可观测，拒绝统计暂存。
- 选手通过有效阵容映射为用户 ID，只在结果数量合法时才写入暂存玩家。

**可靠接入 v2** (`reliable-v2.ts`)

V2 相比 v1 增加了：

- 明确的 `session.producerInstanceId`、`liveSessionId`、`authorityRevision`。
- 资源关闭后的 `map_ended` 仍可接受，但须在 7 天内。
- 关闭原因如果是 `revoked`，不得再次提交。
- 如果存在更新的 `authorityRevision`，标记为覆写但仍尝试晚交落库。
- 队伍阵容通过 `resolveAuthorizedRegisteredLineup` 强制验证每队各 5 人、首发不能替换为其他账号。

```mermaid
flowchart TD
    Input["收到可靠事件"] --> Parse["解析 Schema"]
    Parse --> Valid{"校验通过？"}
    Valid -->|"否"| Reject["返回 ReliableRejection"]
    Valid -->|"是"| Authority["验证赛事、战队、来源权威"]
    Authority --> Lease["失效已有来源"]
    Lease --> Idempotent{"已接收过？"}
    Idempotent -->|"是"| Duplicate["返回重复结果"]
    Idempotent -->|"否"| Apply["写入幂等回执"]
    Apply --> Kind{"事件类型"}
    Kind -->|"Map Ended"| Finalize["记录结果范围"]
    Kind -->|"Player Snapshot"| Bound["校验父事件与会话一致性"]
    Bound --> Write["写入暂存玩家或标记需人工关注"]
    Finalize --> Accept["返回稳定结果"]
    Write --> Accept
    Reject --> End(["结束"])
    Duplicate --> End
    Accept --> End
```

**图表来源**
- [protocol.ts:1-200](file://src/lib/mizar/protocol.ts#L1-L200)
- [protocol-v2.ts:1-78](file://src/lib/mizar/protocol-v2.ts#L1-L78)
- [reliable.ts:1-200](file://src/lib/mizar/reliable.ts#L1-L200)
- [reliable-v2.ts:1-200](file://src/lib/mizar/reliable-v2.ts#L1-L200)
- [rejection.ts:1-39](file://src/lib/mizar/rejection.ts#L1-L39)

**章节来源**
- [protocol.ts:1-200](file://src/lib/mizar/protocol.ts#L1-L200)
- [protocol-v2.ts:1-78](file://src/lib/mizar/protocol-v2.ts#L1-L78)
- [reliable.ts:1-200](file://src/lib/mizar/reliable.ts#L1-L200)
- [reliable-v2.ts:1-200](file://src/lib/mizar/reliable-v2.ts#L1-L200)
- [rejection.ts:1-39](file://src/lib/mizar/rejection.ts#L1-L39)

### 观众侧 Viewers 与订阅模型

Viewer 连接入口是 `connectLiveViewer`：

- 首次调用环境提供的 `relay` 获取消息通道。
- 通过 `/api/matches/${matchId}/live-viewer` 周期轮询，默认间隔 750 毫秒。
- 网络错误、404 或非成功响应表示不可用；204 表示已订阅但没有帧。
- 帧对象必须包含 `snapshot` 与数值型 `ageMs`，否则被丢弃。
- `receivePublicLive` 用 `watermark` 过滤旧帧，并按 authorityRevision、generation、epoch、地图 ID 计算可视边界，仅在边界变化时增加 `revision`。
- `liveFreshness` 在 3 秒内视为新鲜，3 至 10 秒视为陈旧，10 秒以上视为不可用。
- 浏览器环境可通过 BroadcastChannel 把一标签页的数据中继到同比赛的其它标签页，并使用 `navigator.locks` 保证同一比赛不会同时启动多个轮询。
- 当页面隐藏或离线时暂停控制器；恢复到前台时恢复轮询。

`live-viewer-subscriptions.ts` 把同一 `matchId` 的所有监听者共享一个底层连接；最后一个订阅者释放时才关闭网络通道。

```mermaid
flowchart TD
    Subscribe["创建订阅"] --> HasEntry{"已有比赛通道？"}
    HasEntry -->|"否"| Connect["建立轮询控制器"]
    HasEntry -->|"是"| AddListener["添加监听者"]
    Connect --> Visible{"页面可见且在线？"}
    Visible -->|"否"| Sleep["暂停控制器"]
    Visible -->|"是"| Poll["发送 HTTP 请求"]
    Poll --> Response{"响应状态"}
    Response -->|"204"| NullFrame["推送 null"]
    Response -->|"成功"| Process["更新水线并生成新状态"]
    Response -->|"失败"| Unavailable["推送 false"]
    Process --> Relay["通过 relay 转发"]
    NullFrame --> Relay
    Unavailable --> Relay
    Relay --> UpdateUI["通知所有监听者"]
```

**图表来源**
- [live-viewer.ts:1-157](file://src/lib/mizar/live-viewer.ts#L1-L157)
- [live-viewer-subscriptions.ts:1-53](file://src/lib/mizar/live-viewer-subscriptions.ts#L1-L53)
- [live-viewer-state.ts:1-120](file://src/lib/mizar/live-viewer-state.ts#L1-L120)

**章节来源**
- [live-viewer.ts:1-157](file://src/lib/mizar/live-viewer.ts#L1-L157)
- [live-viewer-subscriptions.ts:1-53](file://src/lib/mizar/live-viewer-subscriptions.ts#L1-L53)
- [live-viewer-state.ts:1-155](file://src/lib/mizar/live-viewer-state.ts#L1-L155)
- [live-presentation.ts:1-78](file://src/lib/mizar/live-presentation.ts#L1-L78)

### 实时画面呈现与心跳

`live.ts` 的 `ingestMizarLive` 是服务端实时帧的唯一入口，其保护机制包括：

- 帧距接收时间超过 500 毫秒即视为过期。
- 进程内同一 matchId 最多并发处理有限事务。
- 数据库层面使用 advisory lock 防止同一比赛被多事务交叉写。
- 比赛必须在进行中、格式一致、遥测新鲜、上下文新鲜、队伍身份匹配且队伍不能相同。
- 若来源无法贡献数据，返回 200 但不产出快照，让 Mizar 继续推送直至事实恢复。
- 成功后才投影公共快照并写入运行时快照池。

心跳 `touchMizarInstallation` 刻意避免持有领域锁：它检查数据库连接池空闲状态，只更新时间戳，并把失败降级为 `mizar.heartbeat.unavailable` 事件。这保证了显示新鲜度不会拖慢来源认证事务。

`live-presentation.ts` 把 phase 转为中文状态文本，把 C4 状态转换为操作说明，并提供按 CT/T 换算后的公钥分值与选手序号标签。

**章节来源**
- [live.ts:1-200](file://src/lib/mizar/live.ts#L1-L200)
- [context.ts:1-200](file://src/lib/mizar/context.ts#L1-L200)
- [heartbeat.ts:1-38](file://src/lib/mizar/heartbeat.ts#L1-L38)
- [live-presentation.ts:1-78](file://src/lib/mizar/live-presentation.ts#L1-L78)

### 观战统计数据聚合

`loadBroadcastStats` 以单次只读可重复读事务聚合：

1. 加载 Mizar 文档与双战队条目。
2. 查询赛事级别队伍详情与对手列表。
3. 读取投注支持行并转为支持契约对象。
4. 为每个参赛者整理首发名单、地图胜率、近 5 场对战、选手属性值、评分样本、ADR 样本和团队分析指标。
5. 只包含满足 `playerStatsAvailable` 的选手，避免把空 Rating 误报为可用。
6. 支持金额使用 BigInt 计算，并在比值时使用固定精度除法，防止浮点漂移。
7. 对手 Logo URL 通过 `mizarAssetUrl` 转换为应用站点可访问路径。

`stats-support.ts` 会拒绝缺少任一侧、两侧总额不一致的投注支持数据。

`stats-scope.ts` 是一个极简判断：只有有 Rating 样本、评分存在且有限时才认为选手统计可用。

```mermaid
flowchart TD
    Request["加载广播统计"] --> Transaction["开启只读可重复读事务"]
    Transaction --> Document["加载 Mizar 文档"]
    Document --> Details["查询队伍详情与对手"]
    Details --> Support["加载投注支持"]
    Support --> Players["整理首发与属性"]
    Players --> Scope["过滤不可用选手"]
    Scope --> Maps["整理地图胜率与历史"]
    Maps --> Teams["汇总团队分析"]
    Teams --> Output["输出广播统计包"]
```

**图表来源**
- [stats.ts:1-160](file://src/lib/mizar/stats.ts#L1-L160)
- [stats-support.ts:1-27](file://src/lib/mizar/stats-support.ts#L1-L27)
- [stats-scope.ts:1-6](file://src/lib/mizar/stats-scope.ts#L1-L6)

**章节来源**
- [stats.ts:1-160](file://src/lib/mizar/stats.ts#L1-L160)
- [stats-support.ts:1-27](file://src/lib/mizar/stats-support.ts#L1-L27)
- [stats-scope.ts:1-6](file://src/lib/mizar/stats-scope.ts#L1-L6)
- [context.ts:1-200](file://src/lib/mizar/context.ts#L1-L200)

### 人工接管与拒绝处理

`canTakeOverReportedMap` 只允许接管“首个未完成官方地图”，并且当前地图要么尚未开始，要么已经完成且 mapOrder 落后于下一个未完成任务地图。这是为了防止误取未来地图数据。

`rejection.ts` 集中定义了可靠事件的错误原因和恢复策略：

- `context_stale` → 刷新上下文。
- `sequence_stale`、`generation_fence`、`epoch_fence` → 重新对齐。
- 其它原因如 `authority_changed`、`invalid_schema`、`snapshot_*` 一律返回 `none`，需要上层重试、切换来源或提示刷新。

这一抽象使 V1 和 V2 两种可靠接入可以在不同错误上复用相同的回退语义。

**章节来源**
- [manual-takeover.ts:1-15](file://src/lib/mizar/manual-takeover.ts#L1-L15)
- [rejection.ts:1-39](file://src/lib/mizar/rejection.ts#L1-L39)

### 资产 URL 解析

`mizarAssetUrl` 不改变相对路径本身，而是先把字符串交给 `parsePublicAssetPath` 做白名单校验，再通过 `requireApplicationOrigin()` 拼接绝对 URL；null 原样返回。这样既阻止了任意域名跳转，又能让前端拿到可被部署站点直接请求的完整地址。

**章节来源**
- [asset-url.ts:1-6](file://src/lib/mizar/asset-url.ts#L1-L6)
- [context.ts:1-80](file://src/lib/mizar/context.ts#L1-L80)

## 依赖关系分析

Mizar 模块之间遵循“输入校验 → 来源权威 → 领域锁 → 事务持久化 → 只读观察”的分层设计：

- 协议层不依赖业务表。
- 可靠事件层依赖协议 Schema、安装凭证、来源租赁、比赛生命周期和幂等回执表。
- 实时摄入层依赖协议 Schema、公共投影、快照池、顾问锁和比赛状态。
- 观众连接层依赖 fetch、visible 信号、relayer 环境和状态机。
- 统计层依赖上下文、赛事详情、投注支持和只读事务。

```mermaid
graph LR
    Protocol["协议<br/>protocol.ts"]
    ProtocolV2["协议 V2<br/>protocol-v2.ts"]
    Reliable["可靠接入<br/>reliable.ts"]
    ReliableV2["可靠接入 V2<br/>reliable-v2.ts"]
    Live["实时摄入<br/>live.ts"]
    Viewer["观众连接<br/>live-viewer.ts"]
    State["状态机<br/>live-viewer-state.ts"]
    Stats["统计<br/>stats.ts"]
    Context["上下文<br/>context.ts"]
    Source["来源<br/>source.ts"]
    Rejection["拒绝模型<br/>rejection.ts"]

    Protocol --> Reliable
    Protocol --> Live
    ProtocolV2 --> ReliableV2
    Reliable --> Rejection
    ReliableV2 --> Rejection
    Live --> State
    Viewer --> State
    Stats --> Context
    Source --> Rejection
```

**图表来源**
- [protocol.ts:1-200](file://src/lib/mizar/protocol.ts#L1-L200)
- [protocol-v2.ts:1-78](file://src/lib/mizar/protocol-v2.ts#L1-L78)
- [reliable.ts:1-100](file://src/lib/mizar/reliable.ts#L1-L100)
- [reliable-v2.ts:1-100](file://src/lib/mizar/reliable-v2.ts#L1-L100)
- [live.ts:1-120](file://src/lib/mizar/live.ts#L1-L120)
- [live-viewer-state.ts:1-80](file://src/lib/mizar/live-viewer-state.ts#L1-L80)
- [stats.ts:1-80](file://src/lib/mizar/stats.ts#L1-L80)
- [context.ts:1-80](file://src/lib/mizar/context.ts#L1-L80)
- [rejection.ts:1-39](file://src/lib/mizar/rejection.ts#L1-L39)

**章节来源**
- [reliable.ts:1-200](file://src/lib/mizar/reliable.ts#L1-L200)
- [reliable-v2.ts:1-200](file://src/lib/mizar/reliable-v2.ts#L1-L200)
- [live.ts:1-200](file://src/lib/mizar/live.ts#L1-L200)
- [stats.ts:1-160](file://src/lib/mizar/stats.ts#L1-L160)

## 接口与消息语义

### HTTP 接口

- **实时观众轮询**

  - 方法：GET
  - 路径：`/api/matches/{matchId}/live-viewer`
  - 缓存：禁止缓存
  - 状态码：
    - 200：返回 `{ snapshot, ageMs }`
    - 204：已订阅但暂无帧
    - 非成功：视为连接不可用

  响应帧由 `live-viewer.ts` 消费，其中 `ageMs` 由后端记录，客户端用 `now - ageMs` 还原服务器采集时间。

- **来源相关 API**

  本仓库未发现直接的 `app/api/mizar` 路由示例，但 `source.ts`、`installation.ts` 和 `source-management.ts` 定义了受校验的请求 Schema 与事务返回值，实际路由由服务端 action 或 Next Route Handler 调用这些函数。调用时必须传入 `installationId`、`competitionId`，以及来源身份字段。

### WebSocket 事件语义

源代码中没有内置 WebSocket 服务端实现；当前浏览器侧使用 HTTP 轮询加可选 `BroadcastChannel` 中继。协议常量表明 RivalHub 预留了可靠事件版本和快照版本，WebSocket 可作为上层扩展通道，但必须符合以下契约。

#### 消息帧类型

| 通道 | 方向 | 用途 | 关键字段 | 备注 |
|---|---|---|---|---|
| 实时帧 | 服务端 → 客户端 | 推送比赛快照 | `snapshot`、`ageMs` | 缺失或 `ageMs` 非法会被丢弃 |
| 订阅标志 | 服务端 → 客户端 | 表示连接已订阅但未推送 | `null` | 对应 204 语义 |
| 断连标志 | 服务端 → 客户端 | 表示连接或数据不可用 | `false` | 进入 unavailable 状态 |
| 可靠事件 V1 | Mizar → 服务端 | 报告比赛事件 | `kind`、`cursor`、`evidence`、`payload` | 依赖幂等回执 |
| 可靠事件 V2 | Mizar → 服务端 | 报告比赛事件 | `schemaVersion`、`kind`、`session`、`payload` | 最大载荷 32KB |
| 安装配对 | 客户端 → 服务端 | 初始化连接意图 | `origin` | 仅允许 http/https |
| 授权回调 | 管理员 → 服务端 | 确认安装 | `pairingId`、`competitionId` | 需具备赛事权限 |

#### 认证与权限

- 安装凭证以 SHA-256 哈希形式存放，不传递明文凭证。
- 实时帧必须通过 `credentialHash`、安装行、比赛所属赛事、来源权威修订和 session 五重校验。
- 观众侧轮询无需 Mizar 凭证，只返回已投影的公开快照。
- 管理员操作需要 `requireSeasonAdmin` 或 `super_admin`。

#### 限流与容量

- 每场比赛进程内同时处理的实时事务最多 4 次。
- 超时帧超过 500 毫秒丢弃。
- 数据库顾问锁只等待极短时间，争用事务返回 `contended`。
- 观众轮询默认 750 毫秒一次，并随上次请求耗时补偿。
- V2 可靠事件 JSON 序列化后不能超过 32KB。
- 雷达最大帧大小由协议限定；火焰总数、玩家数、投掷物数和层集合都受校验。

**章节来源**
- [live-viewer.ts:30-120](file://src/lib/mizar/live-viewer.ts#L30-L120)
- [live.ts:20-120](file://src/lib/mizar/live.ts#L20-L120)
- [protocol.ts:1-200](file://src/lib/mizar/protocol.ts#L1-L200)
- [protocol-v2.ts:1-78](file://src/lib/mizar/protocol-v2.ts#L1-L78)
- [source-management.ts:1-180](file://src/lib/mizar/source-management.ts#L1-L180)
- [installation.ts:60-180](file://src/lib/mizar/installation.ts#L60-L180)

## 性能与安全特性

- **只读优先**：统计加载使用 `repeatable read` 只读事务，减少锁竞争。
- **进程内互斥**：`live.ts` 用全局 Set 限制同一比赛并行事务，配合 PG advisory lock 降低热点写。
- **帧时效控制**：`LIVE_FRAME_BUDGET_MS` 切断过期帧，避免陈旧数据污染投影池。
- **水线与边界**：`watermark` 只递增，`liveBoundary` 用元组确保只有真正变化的数据引起视图刷新。
- **内存安全**：V2 事件先做字节长度检查，`parsePublicLiveProjection` 也限制投影体积，防止异常大负载耗尽堆空间。
- **显示心跳降级**：心跳失败不影响主事务结果，只发警告事件。
- **路径白名单**：资产 URL 通过 `parsePublicAssetPath` 放行已知路径，避免 SSRF 与跨站跳转。
- **契约冻结**：`mizar-contract-check.mjs` 要求产端与消费端输出 body 完全一致，并用 fixture 双向校验 adapter、parser 和常量。

**章节来源**
- [live.ts:20-120](file://src/lib/mizar/live.ts#L20-L120)
- [live-viewer-state.ts:60-140](file://src/lib/mizar/live-viewer-state.ts#L60-L140)
- [protocol-v2.ts:50-78](file://src/lib/mizar/protocol-v2.ts#L50-L78)
- [heartbeat.ts:1-38](file://src/lib/mizar/heartbeat.ts#L1-L38)
- [asset-url.ts:1-6](file://src/lib/mizar/asset-url.ts#L1-L6)
- [mizar-contract-check.mjs:100-200](file://scripts/mizar-contract-check.mjs#L100-L200)

## 故障排查指南

### 场景一：来源断开

常见原因包括：

- `authority_changed`：来源身份、生产实例、现场会话或权威修订与数据库记录不一致。
- `lease_expired`：来源租约过期且无新的活动来源。
- `closedAt` 存在且关闭原因不是合法的晚交场景。
- 心跳长时间不更新导致显示“连接断开”。

排查步骤：

1. 查看 `source-management.ts` 返回的 `closeReason` 与 `active`。
2. 检查 `last_seen_at` 是否与 `heartbeat.ts` 的 30 秒阈值吻合。
3. 核对 Mizar 是否仍持有相同的 `producerInstanceId`、`liveSessionId`、`authorityRevision`。
4. 如果是比赛关闭后的晚交，确认未超过 7 天且关闭原因不是 `revoked`。
5. 管理员可在会话列表中点击关闭，使新来源能够进入排队闭源判定。

```mermaid
stateDiagram-v2
    [*] --> 开放
    开放 --> 已关闭 : "管理员或租约关闭"
    开放 --> 续期 : "心跳与可靠事件到达"
    已关闭 --> 晚交窗口 : "仅 map_ended 且在期限内"
    晚交窗口 --> 开放 : "未超出窗口且未被撤销"
    晚交窗口 --> 拒绝 : "超出窗口或被撤销"
```

**图表来源**
- [reliable-v2.ts:80-180](file://src/lib/mizar/reliable-v2.ts#L80-L180)
- [heartbeat.ts:1-38](file://src/lib/mizar/heartbeat.ts#L1-L38)
- [source-management.ts:40-120](file://src/lib/mizar/source-management.ts#L40-L120)

### 场景二：统计指标为空

可能原因：

- 该选手的 `ratingSamples` 为 0，或 `avgRating` 为空、非有限值。
- 对阵历史中缺少已完成的比赛、地图得分缺失或对方队伍 ID 无法找到。
- 支持投注行缺失某侧，或两侧金额合计不一致。
- 地图统计中没有 `results.played > 0`。
- 统计加载事务因只读隔离而返回干净快照，但这不会影响数据完整性，只会反映某个查询时刻的事实。

排查步骤：

1. 用 `playerStatsAvailable` 判断基础评分可用性。
2. 检查 `stats-support.ts` 的双侧合计是否相等。
3. 查看 `stats.ts` 中近 5 场对局的排序条件，确认 `completedAt` 是否为空。
4. 如果只缺少 ADR，应单独检查该选手的 ADR 样本行数而非整体评分。

**章节来源**
- [stats.ts:1-160](file://src/lib/mizar/stats.ts#L1-L160)
- [stats-support.ts:1-27](file://src/lib/mizar/stats-support.ts#L1-L27)
- [stats-scope.ts:1-6](file://src/lib/mizar/stats-scope.ts#L1-L6)

### 场景三：画面卡顿

可能原因：

- `receivedAt` 距今超过 10 秒，状态变为 `unavailable`。
- 服务器返回了 `telemetry_stale`、`context_stale`、`teams_uncanonical` 或 `identity_unmatched`，导致摄入帧被丢弃而不更新快照池。
- 观众标签页处于后台或离线，`live-viewer.ts` 主动中止轮询。
- 广播频道中继的 `ageMs` 累积后超过客户端容忍范围。
- 雷达图层不在 `layers` 中，`parsePublicLiveProjection` 退回只保留雷达外的公开字段。

排查步骤：

1. 检查 `liveFreshness` 的 3 秒和 10 秒边界。
2. 检查 `live.ts` 中 `recordLiveDropReason` 的 drop 原因。
3. 确认浏览器 visibility、online 状态和 `BroadcastChannel` 是否在正常打开。
4. 核对 radar 的 `mapName` 是否等于当前地图名称。
5. 如果存在大量 204 无帧情况，应确认比赛仍处于 `in_progress` 且 Mizar 正在产出快照。

**章节来源**
- [live-viewer.ts:30-120](file://src/lib/mizar/live-viewer.ts#L30-L120)
- [live-viewer-state.ts:60-140](file://src/lib/mizar/live-viewer-state.ts#L60-L140)
- [live.ts:80-200](file://src/lib/mizar/live.ts#L80-L200)
- [protocol.ts:60-160](file://src/lib/mizar/protocol.ts#L60-L160)

## 结论与运维建议

Mizar 集成在 RivalHub 中被拆分为清晰可审计的五条通道：安装授权、来源认领、可靠事件、实时快照和公共投影。每一层都有独立的边界——协议只负责数据结构，可靠层负责幂等和权威，实时摄入负责资源预算，观众连接负责帧时间校正，统计层负责只读聚合。

针对实际运维，建议如下：

1. **始终通过 schemaVersion 和权威修订识别来源**，不要仅凭 productionInstanceId 决定信任。
2. **保持 protocol.ts 与 Mizar 产端冻结内容一致**，任何手动编辑都应经过 `mizar-contract-check.mjs`。
3. **观察 `heartbeat.unavailable` 事件**，它代表显示链路失败，但不会掩盖真实来源事务结果。
4. **对 closed 会话谨慎使用晚交窗口**，只在 `map_ended` 且未撤销的情况下允许。
5. **对高频观众端页面启用 BroadcastChannel 中继**，避免同一台设备出现重复 HTTP 轮询风暴。
6. **在报表中出现空指标时优先检查 `playerStatsAvailable`**，而不是直接扩大统计 SQL 范围。
7. **把画面卡顿首先当作新鲜度问题处理**，然后再回到服务器端的 `telemetry_stale`、`context_stale` 或 `identity_unmatched` 诊断来源产出能力。

[本节不直接分析具体源码文件，仅提供总结与运维建议]