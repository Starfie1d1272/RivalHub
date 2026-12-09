# Mizar 实时数据源集成

<cite>
**本文引用的文件**   
- [installation.ts](file://src/lib/mizar/installation.ts)
- [source-management.ts](file://src/lib/mizar/source-management.ts)
- [source.ts](file://src/lib/mizar/source.ts)
- [protocol.ts](file://src/lib/mizar/protocol.ts)
- [protocol-v2.ts](file://src/lib/mizar/protocol-v2.ts)
- [live.ts](file://src/lib/mizar/live.ts)
- [live-projection.ts](file://src/lib/mizar/live-projection.ts)
- [reliable.ts](file://src/lib/mizar/reliable.ts)
- [reliable-v2.ts](file://src/lib/mizar/reliable-v2.ts)
- [live-viewer.ts](file://src/lib/mizar/live-viewer.ts)
- [live-viewer-state.ts](file://src/lib/mizar/live-viewer-state.ts)
- [live-viewer-subscriptions.ts](file://src/lib/mizar/live-viewer-subscriptions.ts)
- [stats-contract.ts](file://src/lib/mizar/stats-contract.ts)
- [stats.ts](file://src/lib/mizar/stats.ts)
- [stats-scope.ts](file://src/lib/mizar/stats-scope.ts)
- [manual-takeover.ts](file://src/lib/mizar/manual-takeover.ts)
- [asset-url.ts](file://src/lib/mizar/asset-url.ts)
- [heartbeat.ts](file://src/lib/mizar/heartbeat.ts)
- [rejection.ts](file://src/lib/mizar/rejection.ts)
- [lineup-display.ts](file://src/lib/mizar/lineup-display.ts)
- [mizar-live-fixture.ts](file://scripts/db/mizar-live-fixture.ts)
</cite>

## 目录

1. [文档目的与范围](#文档目的与范围)
2. [项目结构](#项目结构)
3. [Mizar 安装与发现流程](#mizar-安装与发现流程)
4. [WebSocket 与 SSE 流式接入协议](#websocket-与-sse-流式接入协议)
5. [消息格式与事件类型](#消息格式与事件类型)
6. [v1 与 v2 双协议版本差异及重传保障](#v1-与-v2-双协议版本差异及重传保障)
7. [Live Viewer 订阅模型与状态回退](#live-viewer-订阅模型与状态回退)
8. [投影层与前端读模型转换](#投影层与前端读模型转换)
9. [统计契约、统计范围与手动接管](#统计契约统计范围与手动接管)
10. [资产地址与心跳机制](#资产地址与心跳机制)
11. [错误处理与安全考量](#错误处理与安全考量)
12. [故障排查指南](#故障排查指南)
13. [总结](#总结)

## 文档目的与范围

本文面向希望理解 RivalHub 如何接入第三方制播系统“Mizar”的工程师。它把代码仓库中的实现抽象为可执行的协议说明，覆盖以下内容：

| 主题 | 协议含义 |
|---|---|
| 安装与发现 | 制播设备如何通过配对请求获得长期凭证，并如何声明某场比赛的实时控制权限 |
| 来源管理 | 比赛现场如何申请、续租、切换或关闭一个数据源会话 |
| 实时快照 | 服务端如何校验、投影并限制单个实时帧大小 |
| 可靠回执 | Mizar 如何保证胜负、阵容和地图结束数据的幂等提交 |
| 协议版本 | v1 快照、v1 可靠事件与 v2 可靠事件的差异 |
| Live Viewer | 前端轮询连接、共享窗口、断线重建与陈旧帧丢弃 |
| 投影 | 原始制播事实如何转化为 `rivalhub.public-live.v1` 读取模型 |
| 统计契约 | 广播统计包的维度、覆盖率、胜率分母与属性评分范围 |
| 心跳 | 仅展示用途的最近可见时间写入，以及不可用时的降级策略 |

本文不复制具体实现源码；对逻辑边界的引用以源代码路径行号给出。

## 项目结构

Mizar 相关能力集中在 `src/lib/mizar` 中，并通过测试夹具提供本地证据脚本。其职责大致可分为五层：

```mermaid
graph TB
    Producer["Mizar 制播端"] --> Auth["安装配对<br/>installation.ts"]
    Producer --> Source["来源申请与释放<br/>source.ts"]
    Producer --> Stream["实时帧入库<br/>live.ts"]
    Producer --> Reliable["可靠回执<br/>reliable.ts / reliable-v2.ts"]
    Stream --> Project["公开投影<br/>live-projection.ts"]
    Project --> State["Viewer 状态机<br/>live-viewer-state.ts"]
    State --> Sub["浏览器订阅分发<br/>live-viewer-subscriptions.ts"]
    Sub --> UI["匹配界面组件"]
    Source --> Mgmt["来源会话列表<br/>source-management.ts"]
    Reliable --> Stats["统计装配<br/>stats.ts"]
    Stats --> Contract["广播统计契约<br/>stats-contract.ts"]
    Stream --> Heartbeat["心跳<br/>heartbeat.ts"]
    Stream --> Assets["资产地址转换<br/>asset-url.ts"]
```

**图表来源**

- [installation.ts:1-120](file://src/lib/mizar/installation.ts#L1-L120)
- [source.ts:1-60](file://src/lib/mizar/source.ts#L1-L60)
- [live.ts:1-60](file://src/lib/mizar/live.ts#L1-L60)
- [reliable.ts:1-40](file://src/lib/mizar/reliable.ts#L1-L40)
- [reliable-v2.ts:1-60](file://src/lib/mizar/reliable-v2.ts#L1-L60)
- [live-projection.ts:1-40](file://src/lib/mizar/live-projection.ts#L1-L40)
- [live-viewer-state.ts:1-60](file://src/lib/mizar/live-viewer-state.ts#L1-L60)
- [live-viewer-subscriptions.ts:1-30](file://src/lib/mizar/live-viewer-subscriptions.ts#L1-L30)
- [source-management.ts:1-60](file://src/lib/mizar/source-management.ts#L1-L60)
- [stats.ts:1-40](file://src/lib/mizar/stats.ts#L1-L40)
- [stats-contract.ts:1-25](file://src/lib/mizar/stats-contract.ts#L1-L25)
- [heartbeat.ts:1-25](file://src/lib/mizar/heartbeat.ts#L1-L25)
- [asset-url.ts:1-6](file://src/lib/mizar/asset-url.ts#L1-L6)

从模块边界可以看出：

1. **安装层**只负责账号与赛事级别的授权关系，不接触具体比赛。
2. **来源管理层**在事务中持有比赛锁、来源租约与审计记录。
3. **实时层**在框架过期预算内完成鉴权、快照解析、投影与缓存失效。
4. **可靠层**通过幂等键和会话身份约束保证胜负、阵容与地图结束语义不重复生效。
5. **投影层**承担安全裁剪：制播者的会话标识不应进入公开读数。
6. **Viewer 层**是纯客户端无回放消费模型，依赖投递序列判断新旧。

**小节来源**

- [live.ts:1-60](file://src/lib/mizar/live.ts#L1-L60)
- [source-management.ts:1-60](file://src/lib/mizar/source-management.ts#L1-L60)

## Mizar 安装与发现流程

### 安装配对的三个阶段

安装阶段不是每次传输时验证密码，而是采用一次性的配对意图加长期凭证哈希：

1. **开始配对**：服务器生成配对标识与轮询令牌，并把令牌哈希写入意图表。返回授权 URL、到期时间和轮询令牌。
2. **人工授权**：具备超级管理员或对应赛季管理员权限的用户在浏览器确认授权后，创建 `mizarInstallations` 记录，并存储凭证哈希。
3. **轮询获取凭证**：Mizar 使用配对 ID 与轮询令牌计算相同哈希值；若仍匹配且授权未撤销，则返回安装 ID、赛事 ID 和长期凭证。

这个设计的重点是：

- 长期凭证由配对意图 ID、轮询令牌和固定签名共同派生，防止直接泄露完整值后伪造。
- 轮询令牌始终以哈希形式参与判定，生产流程不保留明文轮询结果。
- 授权者必须属于对应赛事，避免跨赛事误授权。
- 配对意图有清理条件：已过期且未被任何安装占用的旧意图会被批量回收。

### 安装发现序列

```mermaid
sequenceDiagram
    participant Browser as "管理员浏览器"
    participant Server as "RivalHub 安装接口"
    participant Intent as "配对意图表"
    participant Install as "安装记录表"

    Browser->>Server: "发起配对请求并携带来源页面地址"
    Server->>Intent: "插入配对意图并哈希轮询令牌"
    Intent-->>Server: "返回配对 ID 和到期时间"
    Server-->>Browser: "返回授权地址、配对 ID 与轮询令牌"

    Browser->>Server: "通过授权地址完成账号与赛事选择"
    Server->>Install: "创建安装记录并保存凭证哈希"
    Install-->>Server: "记录授权用户和赛事"

    Server->>Browser: "授权成功"
    Browser->>Server: "轮询配对状态并携带轮询令牌"
    Server->>Intent: "校验意图存在、未过期且令牌哈希一致"
    Server-->>Browser: "返回安装 ID、凭证、归属信息"
```

**图表来源**

- [installation.ts:40-120](file://src/lib/mizar/installation.ts#L40-L120)
- [installation.ts:120-220](file://src/lib/mizar/installation.ts#L120-L220)
- [installation.ts:220-300](file://src/lib/mizar/installation.ts#L220-L300)

### 重要边界

| 条件 | 行为 |
|---|---|
| 来源页面协议不为 http 或 https | 拒绝配对请求 |
| 页面地址包含用户名或密码 | 拒绝配对请求 |
| 授权者没有超级管理员或目标赛事成员资格 | 拒绝授权 |
| 配对意图已过期 | 视为过期状态 |
| 安装已被撤销 | 轮询返回禁止访问 |
| 凭证哈希计算不一致 | 视为过期 |

此外，`installation.ts` 还暴露了用于合约测试的凭证推导辅助函数。生产配对流程不会直接持久化原始轮询令牌。

**小节来源**

- [installation.ts:1-300](file://src/lib/mizar/installation.ts#L1-L300)

## WebSocket 与 SSE 流式接入协议

本仓库同时实现两条流：

1. **后端接收**：Mizar 向服务器推送 `LiveSnapshot` 与可靠事件。
2. **前端消费**：前端通过 `/api/matches/:matchId/live-viewer` 进行轮询；浏览器内还支持 BroadcastChannel 共享。

### 连接建立

Mizar 并不通过 HTTP 查询参数长期传递敏感凭证；握手依赖以下身份信息：

| 层级 | 必要字段 | 作用 |
|---|---|---|
| 安装级 | 凭证哈希或安装 ID + 赛事 ID | 验证制播设备是否仍然有效 |
| 会话级 | `producerInstanceId`、`liveSessionId` | 绑定到当前来源会话 |
| 权威级 | `authorityRevision` | 要求数据来自当前掌握权威的会话 |
| 事实级 | `matchId`、`competitionId`、`format`、队伍 ID | 防止跨界推送 |

### 握手校验顺序

```mermaid
flowchart TD
    Start(["收到实时帧"]) --> Parse["解析并校验实时快照格式"]
    Parse --> Fresh{"框架是否在预算时间内到达"}
    Fresh -->|否| Expired["标记帧过期"]
    Fresh -->|是| Contend{"是否存在同比赛并发帧"}
    Contend -->|是| Dropped["标记被竞争淘汰"]
    Contend -->|否| Advisory["尝试比赛级 advisory 锁"]
    Advisory --> Lock{"是否取得锁"}
    Lock -->|否| Dropped
    Lock -->|是| Install["核验安装记录"]
    Install --> ValidSource{"来源会话身份是否与权威一致"}
    ValidSource -->|否| Forbidden["返回权限拒绝"]
    ValidSource -->|是| Match["核验比赛状态、赛制与队伍身份"]
    Match --> Capability{"遥测与上下文是否新鲜"}
    Capability -->|否| DeliveryDropped["返回投递被丢弃"]
    Capability -->|是| Project["生成公开投影"]
    Project --> Size{"公开负载是否超过上限"}
    Size -->|是| Reject["拒绝该投影"]
    Size -->|否| Store["写入运行期快照"]
```

**图表来源**

- [live.ts:40-140](file://src/lib/mizar/live.ts#L40-L140)
- [live.ts:140-220](file://src/lib/mizar/live.ts#L140-L220)

### 关键协议约束

| 约束 | 值或行为 |
|---|---|
| 单帧预算 | 接收到处理的间隔超过 500 毫秒视为过期 |
| 单进程并发帧 | 最多 4 个未完成事务 |
| 比赛粒度锁 | 同一比赛的快照使用 advisory 锁串行 |
| 公开负载上限 | 经过投影后不得超过 192 KB |
| 实时帧上限 | 原始快照上限为 256 KB |
| 雷达玩家数量 | 最大 64 |
| 雷达武器弹数量 | 最大 128 |
| 火焰总数 | 所有武器弹火焰合计不超过 512 |
| 队内选手数 | 公共投影按原始快照限制在 64 人 |

### subscribe 与 unsubscribe 语义

前端侧没有独立的双向订阅通道。它的工作方式是：

1. 调用订阅 API 时会话注册到一个内存映射。
2. `connectLiveViewer` 启动轮询循环，默认每 750 毫秒请求一次。
3. 如果浏览器支持 locks 和 BroadcastChannel，多个标签页会共享同一轮询，并向其他标签投递画面。
4. React 组件卸载时调取消订，最后一个监听者断开后才关闭底层轮询。
5. 页面不可见或网络离线时中止轮询；可见性恢复后重新建立连接。
6. 收到空响应表示暂无可用数据；收到非 2xx 表示暂时不可用；两者都不产生有效画面。

这意味着 `subscribe` 是“建立轮询持有态”，`unsubscribe` 是“移除监听器并在无人使用时释放连接”。由于没有服务端长连接管理，重连成本很低，但也不具备队列保证。

**小节来源**

- [live-viewer.ts:1-157](file://src/lib/mizar/live-viewer.ts#L1-L157)
- [live-viewer-subscriptions.ts:1-53](file://src/lib/mizar/live-viewer-subscriptions.ts#L1-L53)
- [live.ts:1-80](file://src/lib/mizar/live.ts#L1-L80)

## 消息格式与事件类型

### 实时快照

实时快照使用固定版本标识。它描述当前比赛、当前图、回合阶段、队伍、选手、炸弹、雷达与能力元数据。

| 类别 | 主要字段 | 协议意义 |
|---|---|---|
| 版本 | schemaVersion、cursor | 版本与投送定位 |
| 比赛 | matchId、competitionId、format | 比赛身份与赛制 |
| 系列 | scoreA、scoreB、currentMapOrder | 系列比分 |
| 回合历史 | mapOrder、completeness、rounds | 已完成或尚不完整的回合摘要 |
| 地图 | mapId、name、phase、roundNumber、scoreCT、scoreT | 当前图事实 |
| 回合 | roundPhase、clock | 游戏计时与阶段 |
| 队伍 | ct、t | 双方条目 ID 与名称 |
| 选手 | sourcePlayerId、canonicalPlayerId、side、lifeState、stats | 制播端观测到的个体事实 |
| 炸弹 | state、carrier、action | 拆弹阶段 |
| 雷达 | layers、activeLayer、players、bomb、utility | 公开视角坐标 |
| 能力 | telemetryFresh、contextFresh、identity、lineupComplete、radarCurrent | 数据可用性信号 |

### Scoreboard Receipt 类型

可靠事件用于写入记分板所需的事实。v1 的事件分类由协议模块定义；v2 将顶层 kind 收敛为三种高层语义。

| 事件 | 典型用途 |
|---|---|
| `map_ended` | 提供胜负分数、阵容与可选玩家明细 |
| `match_started` | 宣告整场比赛开始 |
| `map_started` | 宣告当前地图开始 |
| `map_player_snapshot`（v1） | 提交与已结束地图绑定的临时玩家统计 |

### Heartbeat

心跳不是业务事件，也不是权威信号。它更新安装记录的 `last_seen_at`，用于展示 Mizar 制播设备是否还在线。该写入在权威事务之后异步执行，并带有数据库空闲池检查与短超时保护。

### Rejection

可靠回执失败通过 `ReliableRejection` 表达，包含错误码、人类可读原因和细分 `reason`。消费者可以据此决定刷新上下文、发起对账或静默丢弃。

**小节来源**

- [protocol.ts:1-80](file://src/lib/mizar/protocol.ts#L1-L80)
- [protocol.ts:80-200](file://src/lib/mizar/protocol.ts#L80-L200)
- [protocol-v2.ts:1-78](file://src/lib/mizar/protocol-v2.ts#L1-L78)
- [rejection.ts:1-39](file://src/lib/mizar/rejection.ts#L1-L39)
- [heartbeat.ts:1-38](file://src/lib/mizar/heartbeat.ts#L1-L38)

## v1 与 v2 双协议版本差异及重传保障

### 版本清单

| 资源 | v1 | v2 |
|---|---|---|
| 实时快照 | `mizar.live-snapshot.v1` | 无独立新版本快照 |
| 可靠事件 | `mizar.reliable-event.v1` | `mizar.reliable-event.v2` |
| 公开投影 | `rivalhub.public-live.v1` | 不变 |
| 广播统计 | `rivalhub.broadcast-stats.v1` | 后续可通过新增 version 演进 |

### v2 的重构重点

v2 可靠事件不再依赖散乱的详细 kind，而把比赛、地图开始与结束统一为一个判别联合体：

- `match_started` 携带可选开局 Steam64 名单。
- `map_started` 同样携带可选名单。
- `map_ended` 必填双方小分、半区比分、开局阵容，并提供可选的玩家击杀、助攻与死亡汇总。

此外，v2 将身份绑定从 cursor 迁移到显式 session 对象，并把赛事 ID、双方条目 ID、地图 ID 等提升到根级别。这样可以在更严格的输入阶段发现比赛事实不一致。

### 重传保障

两种实现都遵循“接收即幂等”的原则：

1. 每个事件带唯一 idempotencyKey。
2. 服务器先查询是否有同名键收据。
3. 若已存在，比较哈希；内容冲突时报幂等冲突。
4. 若完全相同，返回已知结果，不重复修改比赛。
5. v2 额外允许在来源被关闭后的有限窗口内提交 `map_ended`，前提是关闭原因不是被撤销，并且没有更高权威 revision 的新来源替代。

#### v2 迟交提交流程图

```mermaid
flowchart TD
    Input["收到 v2 可靠事件"] --> Validate["校验 JSON 长度与 schema"]
    Validate --> Session["核验赛事与比赛身份"]
    Session --> Source["锁定来源会话"]
    Source --> Closed{"来源是否已关闭"}
    Closed -->|否| Idempotent["查询幂等收据"]
    Closed -->|是| Window{"是否处于迟交窗口"}
    Window -->|否| Rejected["拒绝并重连"]
    Window -->|是| Reason{"关闭原因是否为撤销"}
    Reason -->|是| Rejected
    Reason -->|否| Replace{"是否存在更高修订的来源"}
    Replace -->|是| Rejected
    Replace -->|否| AcceptLate["接受已结束地图提交"]
    Idempotent --> Same{"内容哈希是否一致"}
    Same -->|是| Duplicate["返回重复结果"]
    Same -->|否| Conflict["返回幂等冲突"]
```

**图表来源**

- [reliable-v2.ts:60-200](file://src/lib/mizar/reliable-v2.ts#L60-L200)
- [reliable.ts:20-120](file://src/lib/mizar/reliable.ts#L20-L120)

### v2 返回值

| 返回值 | 含义 |
|---|---|
| `accepted` | 首次写入成功 |
| `duplicate` | 已存在相同幂等事件 |
| `canonicalized` | 结果已标准化并落库 |
| `canonicalized_with_warning` | 结果有效但附带警告 |
| `consistent` | 数据与权威来源一致 |
| `needs_attention` | 需要人工查看，例如缺少有效选手映射 |

可能附带的警告包括阵容不匹配、结果冲突、手动接管、地图不存在或未完成的BP。

**小节来源**

- [protocol-v2.ts:1-78](file://src/lib/mizar/protocol-v2.ts#L1-L78)
- [reliable-v2.ts:1-120](file://src/lib/mizar/reliable-v2.ts#L1-L120)
- [reliable.ts:1-140](file://src/lib/mizar/reliable.ts#L1-L140)

## Live Viewer 订阅模型与状态回退

### 状态机

```mermaid
stateDiagram-v2
    [*] --> 连接中
    连接中 --> 已订阅 : "轮询返回快照"
    连接中 --> 不可用 : "非成功或解析失败"
    已订阅 --> 已订阅 : "收到更新的交付序列"
    已订阅 --> 陈旧 : "超过十秒无更新"
    陈旧 --> 不可用 : "超过十秒仍无更新"
    不可用 --> 连接中 : "页面可见且网络恢复"
    不可用 --> 已订阅 : "收到新快照"
```

`LiveViewerState` 的核心字段包括：

| 字段 | 作用 |
|---|---|
| connection | `connecting`、`subscribed`、`unavailable` |
| snapshot | 最新公开投影 |
| watermark | 最新通过的新旧比较边界 |
| receivedAt | 最后一次可信快照的服务端接收时间 |
| revision | 仅在画面关键边界变化时递增 |
| acceptedFrames | 通过的受信任帧计数 |

### 时间回退与去重

状态机不使用单调序列号来判断先后，而是使用四个有序字段：

1. `authorityRevision`
2. `generation`
3. `epoch`
4. `sequence`

只有当这些字段全部相等时才退化为按服务器接收时间比较。这种设计让心跳场景也能保持稳定排序：生产端机器时钟无法作为跨机器的先后依据，服务器收到时间才是唯一的顺序事实。

### 陈旧判定

| 时间 | 结论 |
|---|---|
| 3 秒以内 | 新鲜 |
| 3 至 10 秒 | 陈旧 |
| 超过 10 秒 | 不可用 |

客户端根据 `receivedAt` 与当前时间做本地推断，因此即使上游没有心跳，也不会把不可用画面误认为真实比赛进展。

### 关键边界过滤

`parsePublicLiveProjection` 会把以下不满足条件的输入视为无效：

- 解码后为空或 UTF-8 字节数超过 192 KB。
- `schemaVersion` 不是 `rivalhub.public-live.v1`。
- `matchId` 与订阅比赛不一致。
- 遥测或上下文不新鲜。
- 身份不是已匹配，而且也没有符合规则的观察阵容。
- 队伍不是规范化队伍。
- radar 的图层与当前地图不符时回退为空。
- 回合历史与当前图序不一致时回退为空。

### 订阅分配

`createLiveViewerSubscriptions` 维护按 `matchId` 的唯一订阅项。第一个监听者创建底层轮询，之后的监听者复用同一帧与状态。只有当所有监听者都移除后才真正停止连接。

**小节来源**

- [live-viewer-state.ts:1-155](file://src/lib/mizar/live-viewer-state.ts#L1-L155)
- [live-viewer.ts:1-157](file://src/lib/mizar/live-viewer.ts#L1-L157)
- [live-viewer-subscriptions.ts:1-53](file://src/lib/mizar/live-viewer-subscriptions.ts#L1-L53)

## 投影层与前端读模型转换

原始 `LiveSnapshotV1` 不能直接交给所有观察者。投影层要完成三件事：

1. **删除隐私字段**：制播实例 ID、会话 ID 和投递游标属于接入面。
2. **隐藏未确认身份**：只有在团队身份可确认的情况下才返回 `canonicalPlayerId`。
3. **降低可疑能力**：只出现阵容不匹配异常时使用受限能力描述。

### 公开投影输出

公开产物使用固定的 `rivalhub.public-live.v1` 标识，包含：

- `matchId`、`producedAt`、`receivedAt`
- `delivery.authorityRevision`、`generation`、`epoch`、`sequence`
- `series`、`map`、`roundPhase`、`clock`、`teams`
- `players`、`roundHistory`、`bomb`、`radar`
- `capability`

### 阵容不匹配降级

当制播端报告“仅限阵容不匹配”时：

1. 只在 `identityEvidence` 为 `canonical` 且 Steam64 确实指向同一规范账户时保留 `canonicalPlayerId`。
2. radar 中的选手 `canonicalPlayerId` 也按同一映射裁剪。
3. `capability.identity` 强制降级为 `degraded`。
4. `capability.lineupMismatchOnly` 设置为 `true`。

### 前后端新旧比较

`isNewerLiveProjection` 依次比较权威性、生成序号、地图纪元与投递序列。只有当四者都相等时才回退到服务器接收时间。这保证了心跳重复投递不会产生虚假前进。

**小节来源**

- [live-projection.ts:1-82](file://src/lib/mizar/live-projection.ts#L1-L82)
- [protocol.ts:1-40](file://src/lib/mizar/protocol.ts#L1-L40)
- [lineup-display.ts:1-38](file://src/lib/mizar/lineup-display.ts#L1-L38)

## 统计契约、统计范围与手动接管

### 广播统计契约

`BroadcastStatsBundle` 是一个面向广播的稳定契约，具有以下特征：

| 字段 | 范围与约定 |
|---|---|
| schemaVersion | 固定为 `rivalhub.broadcast-stats.v1` |
| scope.kind | 当前实现为 `competition` |
| generatedAt | 生成时刻 |
| revision | 包版本号 |
| entrants | 双方条目统计数据 |
| mapPool | 可选 BP 地图池 |
| support | 可选比赛支持扩展 |
| starter | 仅首发选手 |
| playerPerformance.player[].attributes.values | 七个唯一属性的评分集合 |
| attributes.scope | `competition` |
| attributes.benchmark | `rivalhub-all-time-qualified` |

胜率使用 0 到 1 的小数，机会数是分母；数量率使用成功次数、尝试次数与实际比率三元组。

### 样本可用性

`playerStatsAvailable` 的判据要求：

- 数据行存在；
- `ratingSamples` 大于 0；
- `avgRating` 不是 null；
- `avgRating` 是有限数值。

也就是说，只有拥有有效 Rating 样本的选手才被认为具有可用统计。ADR 单独持有样本分母，可以为 null，因此 ADR 不可用时不影响其它属性的可用性。

### 范围划分

范围在当前实现中明确为赛事范围：

- 统计包 `scope.kind` 为 `competition`。
- 各概率块 `scope` 也为 `competition`。
- 属性基准标记为“全联盟已合格”，而不是当前比赛的样本均值。
- 属性样本只报告轮次数量，不承诺比赛之外的排名。

这种分离意味着“七维属性”的值域建立在统一基准上，但比赛内对比仍要以覆盖率与 `no-data`/`limited`/`qualified` 三种状态一起解释。

### 手动接管

`canTakeOverReportedMap` 限定“收集失败只能接管第一张未完成的正式地图”。

规则如下：

1. 在所有地图中按 `mapOrder` 排序，找到下一张尚未完成的地图。
2. 如果接管地图不是下一张未完成任务，不允许接管。
3. 如果当前还没有进行中地图，或者当前就是目标地图，允许接管。
4. 如果当前地图已经完成且其顺序早于下一张地图，也可以接管。
5. 否则拒绝。

**小节来源**

- [stats-contract.ts:1-120](file://src/lib/mizar/stats-contract.ts#L1-L120)
- [stats.ts:1-140](file://src/lib/mizar/stats.ts#L1-L140)
- [stats-scope.ts:1-6](file://src/lib/mizar/stats-scope.ts#L1-L6)
- [manual-takeover.ts:1-15](file://src/lib/mizar/manual-takeover.ts#L1-L15)

## 资产地址与心跳机制

### asset-url

`mizarAssetUrl` 对资产字符串做白名单校验。只有经 `parsePublicAssetPath` 允许的公开相对路径才会被拼接为应用域名前缀；不符合要求的值原样返回，从而避免开放任意域名跳转。

这是典型的“先校验再插值”策略，常用于图片、Logo、回放等从外部资产路径生成的公开链接。

### heartbeat

心跳的生命周期有三点需要注意：

1. **不参与权威决策**。它不在来源租约或比赛锁的事务中同步执行。
2. **不阻塞可靠写入**。心跳写入失败只会记一条不可重试告警，不会使已提交的可靠收据失败。
3. **写节流**。它先从数据库连接池快照判断当前是否空闲；如果池忙或已有等待者，直接放弃本次显示更新。

内部更新使用 `GREATEST(last_seen_at, clock_timestamp())`，因此多进程并发不会影响最近可见时间的单调增长；外层也要求至少间隔 30 秒才更新。

```mermaid
flowchart TD
    Commit(["权威事务已提交"]) --> Pool["检查数据库连接池是否空闲"]
    Pool --> Busy{"是否空闲"}
    Busy -->|否| Skip["跳过心跳写"]
    Busy -->|是| Tx["开启短时显示事务"]
    Tx --> Limit["设置 lock_timeout 与 statement_timeout"]
    Limit --> Update["用 GREATEST 更新 last_seen_at"]
    Update --> Done(["完成"])
    Update --> Fail["捕获异常"]
    Fail --> Warn["记录不可重试的告警"]
    Warn --> Done
```

**图表来源**

- [heartbeat.ts:1-38](file://src/lib/mizar/heartbeat.ts#L1-L38)
- [asset-url.ts:1-6](file://src/lib/mizar/asset-url.ts#L1-L6)

**小节来源**

- [asset-url.ts:1-6](file://src/lib/mizar/asset-url.ts#L1-L6)
- [heartbeat.ts:1-38](file://src/lib/mizar/heartbeat.ts#L1-L38)

## 错误处理与安全考量

### 断线与重连

后端没有双向订阅连接，因此“断线”概念适用于前端轮询：

- 请求抛错时把 frame 设为 `false`，进而把连接状态改为 `unavailable`。
- 每次轮询循环结束后都会等待剩余预算后再重试。
- 超时时使用 `AbortSignal.timeout(3000)` 避免长请求堆积。
- `pageshow`、`online`、`offline`、`visibilitychange` 事件会触发重新检查。
- 共享模式下失败会退回到普通轮询模式。

Mizar 端的协议级断线通常表现为权威变更、来源租约到期、数据源被关闭或凭证被撤销。此时可靠回执会返回 `authority_changed`，客户端应刷新上下文并重新申请来源。

### 反序列化失败

- 实时快照解析失败会走 `parseLiveSnapshotV1` 的 zod 校验。
- v1 可靠事件失败会抛出 `ReliableRejection`，原因是 `invalid_schema`，恢复策略是 `refresh_context`。
- v2 可靠事件在体积超过 32 KB 时会抛出 `output_payload_too_large`。
- 公开投影在序列化后超过 192 KB 或字段不合法时直接丢弃，不污染播放器状态。

### 鉴权方式

三层鉴权相互独立：

| 层级 | 校验入口 | 失败后果 |
|---|---|---|
| 安装级 | `assertInstallationInTx`、凭证哈希 | 无法获得赛事范围内的操作权限 |
| 会话级 | `liveSessionId`、`producerInstanceId`、`authorityRevision` | 实时帧返回 FORBIDDEN |
| 事实级 | `matchId`、`competitionId`、队伍 ID、赛制 | 实时帧被丢弃；可靠回执被拒绝 |

### 安全边界建议

1. 永远不要直接把 producer ID 或 live session ID 放入前端可见投影。
2. 对外资产路径必须先做路径白名单校验，再拼接域名。
3. 对大负载使用 JSON 字节级上限，而不只是对象深度上限。
4. 对可靠事件使用 idempotencyKey 哈希比对，避免幂等键冲突继续落库。
5. 对心跳这类仅展示写入使用独立的短超时事务，不得阻塞核心写入。
6. 对来源列表中的关闭原因应合并 `closedAt` 与 `leaseExpiresAt`，以避免因租约过期导致的悬空会话显示为打开。
7. 对实时帧使用 advisory 锁防止同一比赛的多副本互相覆盖。
8. 对闭源或比赛结束的来源关闭窗口设定时间上限，防止过期数据被无限延迟消费。
9. 所有认证失败必须是 403 语义；纯数据陈旧不应阻止生产端继续重推，以免无关紧要的能力回退造成频繁重连风暴。
10. 对于 `publicMatch` 等跨表查询应保持在单条 SQL 中，避免把安装、赛季、比赛和来源的查找拆成多次往返。

**小节来源**

- [live.ts:80-220](file://src/lib/mizar/live.ts#L80-L220)
- [reliable.ts:20-160](file://src/lib/mizar/reliable.ts#L20-L160)
- [reliable-v2.ts:60-200](file://src/lib/mizar/reliable-v2.ts#L60-L200)
- [live-projection.ts:1-82](file://src/lib/mizar/live-projection.ts#L1-L82)
- [rejection.ts:1-39](file://src/lib/mizar/rejection.ts#L1-L39)
- [source-management.ts:1-140](file://src/lib/mizar/source-management.ts#L1-L140)

## 故障排查指南

| 现象 | 可能原因 | 建议检查 |
|---|---|---|
| 前端一直显示“连接中” | 页面不可见、无网络、轮询 3 秒无响应 | 检查 `document.visibilityState`、网络状态和 `/api/matches/{id}/live-viewer` 响应 |
| 前端周期性出现“不可用” | 连续两次以上无效帧 | 检查后端日志中的 `contended`、`frame_expired`、`delivery_dropped` |
| 画面突然静止并显示陈旧 | 超过 10 秒没有新 `receivedAt` | 确认 Mizar 仍在推送；检查安装是否被撤销 |
| 实时帧频繁被丢弃 | 队伍不匹配、赛制不一致、遥测或上下文陈旧 | 检查 `telemetryFresh`、`contextFresh` 与 `capability.identity` |
| 实时帧报“不属于当前连接” | `liveSessionId` 与数据库来源不一致 | 检查来源会话是否被释放或过期 |
| 可靠回执返回权限变化 | 数据来源被关闭、授权人或赛事发生变化 | 刷新上下文并重新申请来源 |
| 可靠回执返回幂等冲突 | 相同的 idempotencyKey 内容不同 | 检查 Mizar 事件生成器是否在不稳定状态下重复发送 |
| `map_player_snapshot` 失败 | 地图结束收据不存在或临时数据范围不一致 | 检查父事件结果状态与 mapId、contextRevision |
| 统计选手属性全部无数据 | 没有七条有效属性，或缺少基准 | 检查属性集合数量、分数有限性与 `qualified` 状态 |
| 手动接管被拒绝 | 接管地图不是下一张未完成地图 | 检查 `mapOrder`、`completedAt` 与 `currentMapId` |
| 心跳长时间未更新 | 数据库连接池繁忙 | 这不是数据失败，可忽略；若始终为 0，检查数据库连接配置 |

### 诊断步骤建议

1. 先确认安装是否仍有效：`revokedAt` 为空、凭证哈希仍可匹配。
2. 再确认来源是否活跃：`matchLiveSessions` 中对应 `producerInstanceId` 和 `liveSessionId` 是否仍是当前活跃来源。
3. 然后核对权威修订号是否与推送帧一致。
4. 随后检查比赛状态、赛制、队伍 ID 是否精确匹配。
5. 最后看投影是否因雷达图层、回合历史或能力降级而被裁剪。

本地调试建议使用 `scripts/db/mizar-live-fixture.ts` 提供的证据构造方式。它会自动创建赛季、比赛、地图、配对意图、安装和活跃来源，然后把测试快照注入实时摄入管道。

**小节来源**

- [mizar-live-fixture.ts:1-120](file://scripts/db/mizar-live-fixture.ts#L1-L120)
- [source-management.ts:60-160](file://src/lib/mizar/source-management.ts#L60-L160)
- [live.ts:120-220](file://src/lib/mizar/live.ts#L120-L220)

## 总结

Mizar 实时数据源集成的核心思路是“分层约束、幂等落地、投影隔离、轻量消费”：

- **安装层**通过配对意图与凭证哈希建立长期、可撤销、可审计的授权。
- **来源层**在事务中持有比赛锁、来源租约与修订号，确保只有一个制播会话能影响一场比赛。
- **实时层**在 500 毫秒预算内完成解析、鉴权与投影，并用 advisory 锁避免同比赛竞争。
- **可靠层**通过 idempotencyKey 和会话身份保证胜负、阵容与地图结束结果不重复生效；v2 把事件收敛为比赛、地图开始、结束三类，并允许短时间内的迟交结束结果。
- **投影层**只输出 `rivalhub.public-live.v1`，删除制播会话隐私、裁剪未确认身份，并限制负载体积。
- **Viewer 层**采用轮询加局部共享，用权威修订、生成序号、地图纪元和投递序列判断新旧，再用服务器接收时间兜底排序。
- **统计契约**以赛事范围为尺度，把胜率、数量率和七维属性评分放在独立的可解释范围内。
- **资产地址**采用白名单校验后再拼接域名。
- **心跳**保持只读展示特性，绝不反向影响事务正确性。

未来如果引入真正的 WebSocket 或 SSE，应当在现有投影与视图状态机之上增加：连接级鉴权、消息序列、断线缓冲、按 `authorityRevision` 与 `session` 的重放对账，以及订阅优先级。但就当前实现而言，这套基于幂等回执和投影帧的版本体系已经足够支撑稳定的公开比分、雷达与统计广播。