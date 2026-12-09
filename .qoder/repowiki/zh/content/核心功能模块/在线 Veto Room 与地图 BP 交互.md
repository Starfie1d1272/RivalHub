# 在线 Veto Room 与地图 BP 交互

<cite>
**本文档引用的文件**   
- [src/app/api/matches/[matchId]/veto-room/route.ts](file://src/app/api/matches/[matchId]/veto-room/route.ts)
- [src/lib/matches/veto-room/service.ts](file://src/lib/matches/veto-room/service.ts)
- [src/lib/matches/veto-room/access.ts](file://src/lib/matches/veto-room/access.ts)
- [src/lib/matches/veto-sequence.ts](file://src/lib/matches/veto-sequence.ts)
- [src/lib/matches/veto-presentation.ts](file://src/lib/matches/veto-presentation.ts)
- [src/lib/matches/veto-result.ts](file://src/lib/matches/veto-result.ts)
- [src/lib/matches/map-start.ts](file://src/lib/matches/map-start.ts)
- [src/lib/matches/veto-room/read-model.ts](file://src/lib/matches/veto-room/read-model.ts)
- [src/lib/matches/veto-room/client.ts](file://src/lib/matches/veto-room/client.ts)
- [src/lib/matches/veto-room/interaction.ts](file://src/lib/matches/veto-room/interaction.ts)
- [src/lib/matches/veto-room/appeal-lifecycle.ts](file://src/lib/matches/veto-room/appeal-lifecycle.ts)
</cite>

## 目录

1. [文档目标](#文档目标)
2. [模块职责总览](#模块职责总览)
3. [服务接入与访问控制](#服务接入与访问控制)
4. [BP 生命周期、回合定义与分页投影](#bp-生命周期回合定义与分页投影)
5. [客户端请求协议与连接管理](#客户端请求协议与连接管理)
6. [完整 Ban/Pick/Ban 序列示例](#完整-banpickban-序列示例)
7. [断线续传、超时与申诉流程](#断线续传超时与申诉流程)
8. [最终 BP 结果与地图执行约束](#最终-bp-结果与地图执行约束)
9. [只读模型如何供页面与裁判面板消费](#只读模型如何供页面与裁判面板消费)
10. [性能与可靠性特征](#性能与可靠性特征)
11. [故障排查建议](#故障排查建议)

### 文档目标

本文说明 RivalHub 中“在线 Veto Room”的交互设计，重点覆盖五类内容：

| 类别 | 对应实现位置 | 关注点 |
|---|---|---|
| 服务接入与访问控制 | `route.ts`、`access.ts` | 只允许合法赛事比赛进入 BP，禁止跨源伪造提交 |
| 状态机与回合分段 | `service.ts`、`veto-sequence.ts` | `ban`、`pick`、`side_pick`、`decider`、`role_select` 的顺序、队伍归属和倒计时 |
| 客户端消息协议 | `client.ts`、`interaction.ts` | `start`、`command`、`reconcile` 三种操作及幂等字段 |
| 申诉流程 | `appeal-lifecycle.ts`、`read-model.ts` | 超时记录、待裁定状态、对局开始后强制关闭 |
| 结果落库与后续约束 | `veto-result.ts`、`map-start.ts` | 完成后的 map plan、正式地图起始校验 |

该模块同时承担三类角色：**选手侧 BP 界面**、**观赛界面**和**赛事管理员裁判面板**。因此它必须支持未登录查询、已登录操作、断线重连、重复提交和服务器重新投影等复杂场景。

### 模块职责总览

整个 Veto Room 由一条清晰的分层链路组成：HTTP 路由只做入参验证和来源校验；`interaction.ts` 统一处理 `start`、`command`、`reconcile`；核心状态机在 `service.ts` 中通过事务和乐观版本锁保证一致性；`read-model.ts` 从多张表聚合出面向展示的对象；而 `veto-sequence.ts` 和 `veto-result.ts` 负责不可变的回合规则以及最终 BP 结果的数学校验。

```mermaid
graph TB
    Route["路由<br/>matches/[matchId]/veto-room"]
    Access["访问控制<br/>assertVetoRoomReadable"]
    Interaction["交互编排<br/>runVetoInteraction"]
    Service["核心状态机<br/>requestVetoStartReceipt<br/>submitVetoCommandReceipt"]
    Sequence["回合定义<br/>getVetoTurnDefinitions"]
    Result["最终结果<br/>completedVetoMaps"]
    ReadModel["只读模型<br/>projectVetoRoomView"]
    DB[("数据库<br/>匹配、会话、步骤、申诉")]
    Client["浏览器客户端"]
    Admin["裁判面板"]
    GameStart["地图开始<br/>startCanonicalMapInTx"]

    Client --> Route
    Admin --> Route
    Route --> Access
    Route --> Interaction
    Interaction --> Service
    Interaction --> ReadModel
    Service --> Sequence
    Service --> DB
    ReadModel --> DB
    Result --> Service
    Result --> MapStart["地图起始校验"]
    MapStart --> GameStart
```

**图源**

- [src/app/api/matches/[matchId]/veto-room/route.ts:1-125](file://src/app/api/matches/[matchId]/veto-room/route.ts#L1-L125)
- [src/lib/matches/veto-room/interaction.ts:1-123](file://src/lib/matches/veto-room/interaction.ts#L1-L123)
- [src/lib/matches/veto-room/service.ts:94-112](file://src/lib/matches/veto-room/service.ts#L94-L112)
- [src/lib/matches/veto-sequence.ts:1-120](file://src/lib/matches/veto-sequence.ts#L1-L120)
- [src/lib/matches/veto-result.ts:1-52](file://src/lib/matches/veto-result.ts#L1-L52)
- [src/lib/matches/veto-room/read-model.ts:1-200](file://src/lib/matches/veto-room/read-model.ts#L1-L200)

**本节来源**

- [src/app/api/matches/[matchId]/veto-room/route.ts:1-125](file://src/app/api/matches/[matchId]/veto-room/route.ts#L1-L125)
- [src/lib/matches/veto-room/interaction.ts:1-123](file://src/lib/matches/veto-room/interaction.ts#L1-L123)

### 服务接入与访问控制

#### HTTP 入口与请求体积限制

路由端点 `/api/matches/[matchId]/veto-room` 同时提供 GET 与 POST：

| 方法 | 用途 | 关键行为 |
|---|---|---|
| `GET` | 拉取当前 BP 视图、等待状态和可用动作 | 先解析 matchId，再调用 `assertVetoRoomReadable`，最后返回 `getVetoRoomView` |
| `POST` | 发起 start、command、reconcile | 读取输入、验证 Origin、使用 Zod 做结构化校验，并交给 `runVetoInteraction` |

请求体流式读取被显式保护：

- 读取超过 5000 毫秒会取消流并抛出“请求内容无效”。
- 累计字节超过 8192 时立即取消读取并拒绝请求。
- JSON 解析失败会被转换回统一错误响应。

这些限制不是简单超时，而是“边接收边保护”，避免超长 body 占用服务端资源。

**本节来源**

- [src/app/api/matches/[matchId]/veto-room/route.ts:1-125](file://src/app/api/matches/[matchId]/veto-room/route.ts#L1-L125)

#### 读取权限判定逻辑

`assertVetoRoomReadable` 是访问控制的唯一权威入口。它在一次 `Promise.all` 中并行完成两件事：

1. 从 `matches` 与 `seasons` 联表取出比赛的赛季、双方战队、阶段及队伍 ID。
2. 取出当前会话授权信息。

随后要求：

- 比赛必须是赛事比赛，否则通过 `assertCompetitionMatch` 拦截。
- 赛季必须可被当前用户公开或授权访问。
- 若最终可读赛季 ID 与实际比赛所属赛季不一致，则抛出“比赛不存在”。

值得注意的是，这个函数明确标注“作用域和数据库派生权限仅属于本次请求，不接受 HTTP 输入作为权限依据”。因此，真正的权限来自 `seasonId` 与当前会话，而不是前端传递的 role、isCaptain 等字段。

| 输入假设 | 服务端行为 |
|---|---|
| 非 UUID matchId | GET 路径直接返回验证失败 |
| 比赛不存在 | 返回 404 与 MATCH_NOT_FOUND |
| 队伍无法访问赛事 | 返回 403 |
| 已认证但无权查看 | 路由根据错误码映射为 401 或 403 |

```mermaid
flowchart TD
    Start(["收到 GET /veto-room"])
    Parse["解析并校验 matchId"]
    ReadDB["并发读取比赛赛季与用户授权"]
    Assert["断言赛事比赛"]
    PublicOrAuthorized["检查公共或授权赛季"]
    Match{"赛季与授权有效"}
    View["返回 VetoRoomView"]
    NotFound["返回比赛不存在"]
    Forbidden["返回无权限"]

    Start --> Parse
    Parse --> ReadDB
    ReadDB --> Assert
    Assert --> PublicOrAuthorized
    PublicOrAuthorized --> Match
    Match -->|是| View
    Match -->|否| NotFound
```

**图源**

- [src/lib/matches/veto-room/access.ts:1-35](file://src/lib/matches/veto-room/access.ts#L1-L35)
- [src/app/api/matches/[matchId]/veto-room/route.ts:24-45](file://src/app/api/matches/[matchId]/veto-room/route.ts#L24-L45)

**本节来源**

- [src/lib/matches/veto-room/access.ts:1-35](file://src/lib/matches/veto-room/access.ts#L1-L35)
- [src/app/api/matches/[matchId]/veto-room/route.ts:24-45](file://src/app/api/matches/[matchId]/veto-room/route.ts#L24-L45)

#### POST 的来源与幂等保护

POST 的路径有两个重要保护：

1. **Origin 白名单校验**：实际允许的 Origin 由运行时配置中的 `NEXT_PUBLIC_APP_URL` 决定，并以协议安全判断过滤。开发环境也要求有效的 URL 结构；若 Origin 不匹配，则返回 `FORBIDDEN`。这是为了防止其他站点伪造请求发送禁选指令。
2. **Zod 结构化校验**：所有输入都必须满足 `vetoInteractionInput` 定义的 operation 判别联合类型。

这一设计意味着浏览器页面是唯一可信来源，任何直调端点的脚本只要 Origin 不正确都会被拒绝；同时，即使 Origin 正确，命令仍需要进入 `submitVetoCommandReceipt` 的版本号与回合校验。

**本节来源**

- [src/app/api/matches/[matchId]/veto-room/route.ts:80-125](file://src/app/api/matches/[matchId]/veto-room/route.ts#L80-L125)
- [src/lib/matches/veto-room/interaction.ts:20-36](file://src/lib/matches/veto-room/interaction.ts#L20-L36)

### BP 生命周期、回合定义与分页投影

#### 动作类型体系

BP 内部将一次操作抽象为以下动作：

| 动作类型 | 含义 | 是否修改地图池 |
|---|---|---|
| `role_select` | 指定谁成为先禁图方 | 否 |
| `ban` | 禁用地图 | 是 |
| `pick` | 选择一场待进行的地图 | 是 |
| `side_pick` | 为该图选定 CT 或 T 开局 | 否 |
| `decider` | 刀赛决胜图 | 否 |

`veto-presentation.ts` 对外提供稳定的人类可读标签与帮助文案。队内历史数据应保持动作代码不变，而人类可见的阶段标签可以独立演进；这一点由常量集合与文案函数共同保障。

**本节来源**

- [src/lib/matches/veto-presentation.ts:1-39](file://src/lib/matches/veto-presentation.ts#L1-L39)

#### 不同赛制的回合序列

`veto-sequence.ts` 用 `VetoTurnDefinition` 描述每个回合的定义，包括：

- 回合键名。
- 动作类型。
- 执行角色。
- 计数。
- 限时秒数。
- 某些 side_pick 需要从先前 pick 继承 mapName 的关系。

| 赛制 | 主要阶段 |
|---|---|
| BO1 | A 先 ban 2 张 → B 再 ban 3 张 → A 最后 ban 1 张 → 系统选出 decider → B 决定起始边 |
| BO3 | 双方各 ban 1 张后进入 PICK → map 1 的 STARTING SIDE 由对手选择，依次类推 → 完成后 ban 收尾 → 刀赛定图 |
| BO5 | 两侧各自 picks 两张图，第四张确定后仍由刀赛选择最后一图的起始边 |

其中 `role_select` 不是普通回合，而是一个前置状态：如果尚未确定“先禁图方”，系统必须先让拥有特权的参赛方选择自己还是对手成为 vetoTeamA。

```mermaid
stateDiagram-v2
    [*] --> RoleSelect : "尚未确定先禁图方"
    RoleSelect --> OpeningBan : "选择先禁图方"
    OpeningBan --> BanOrPick : "按赛制进入 ban 或 pick"
    BanOrPick --> SidePick : "完成 pick 后"
    SidePick --> FinalBan : "继续推进回合"
    FinalBan --> Decider : "所有可选地图被决定"
    Decider --> MapPlan : "确定决胜图"
    MapPlan --> Completed : "BP 完成"
    RoleSelect --> RoleSelect : "玩家反复重试"
    BanOrPick --> BanOrPick : "回合未到达或参数无效"
```

**图源**

- [src/lib/matches/veto-sequence.ts:12-120](file://src/lib/matches/veto-sequence.ts#L12-L120)
- [src/lib/matches/veto-sequence.ts:121-190](file://src/lib/matches/veto-sequence.ts#L121-L190)

**本节来源**

- [src/lib/matches/veto-sequence.ts:1-200](file://src/lib/matches/veto-sequence.ts#L1-L200)
- [src/lib/matches/veto-sequence.ts:201-373](file://src/lib/matches/veto-sequence.ts#L201-L373)

#### 当前回合推导与可选地图

`deriveCurrentVetoTurn` 是服务端计算“现在该谁做什么”的核心函数。它的输入包括格式、双方战队、特权战队、已完成的步骤和地图池快照。其关键特性为：

- 未确定特权战队时，返回 `role_select`，actor 为 system，actorEntryId 指向特权战队。
- 已确定先禁图方后，遍历该格式的回合定义，统计已完成次数。
- `decider` 会排除所有 non-side_pick 的 mapName，并在剩余地图池中推演决胜图。
- `side_pick` 可以从 `mapFromTurnKey` 继承 pick 环节决定的 mapName。

`getEligibleVetoMaps` 同样基于“非 side_pick 步骤已使用的 mapName 集合”，生成客户端应渲染的可选列表。

**本节来源**

- [src/lib/matches/veto-sequence.ts:121-190](file://src/lib/matches/veto-sequence.ts#L121-L190)
- [src/lib/matches/veto-sequence.ts:191-210](file://src/lib/matches/veto-sequence.ts#L191-L210)

### 客户端请求协议与连接管理

#### 统一的三操作接口

所有写请求都走同一个 POST 端点，并通过 `operation` 字段区分：

| operation | 输入关键字段 | 典型用途 |
|---|---|---|
| `start` | `matchId`、`entryId`、`expectedRevision`、`expectedTurnKey` | 初始化 BP 会话、锁定首次可操作方 |
| `command` | `matchId`、`expectedRevision`、`expectedTurnKey`、`clientRequestId`、`command.kind` | 提交 ban/pick/side_pick/role_select |
| `reconcile` | `matchId`、`expectedRevision`、`expectedTurnKey` | 恢复会话、补齐遗漏写入或刷新投影 |

`expectedTurnKey` 的作用是防止“旧画面提交已失效的回合”。例如客户端已经看到下一回合，但仍因网络抖动重发上一回合按钮请求，服务端会把该提交标记为 `stale`，不会破坏进度。

`clientRequestId` 的作用则是**命令级幂等**。对于同一次用户点击生成的 UUID，多次重试不会创建重复步骤。

#### 交互编排与投影补偿

`runVetoInteraction` 负责把认证、读写和展示拆分到可靠阶段：

- `reconcile` 直接使用读取权限而非会话认证，适合离线重连。
- `start` 与 `command` 必须通过会话取得 actorId。
- 无论变更是否改变 session revision，都会尝试投递投影失效通知。
- 投影投递失败不会回滚业务写入；它会以 `refreshFailed` 与 postCommit 的 `pending` 告诉上层仍可重试刷新。

```mermaid
sequenceDiagram
    participant Client as "BP 客户端"
    participant Route as "veto-room 路由"
    participant Interaction as "runVetoInteraction"
    participant Service as "veto-room service"
    participant Projection as "投影失效投递"
    participant Read as "projectVetoRoomView"

    Client->>Route: POST operation=command
    Route->>Interaction: 传入输入与模式
    Interaction->>Service: submitVetoCommandReceipt
    Service->>Service: 校验 expectedRevision、expectedTurnKey、clientRequestId
    Service-->>Interaction: outcome + changed
    Interaction->>Projection: deliverMatchProjectionInvalidations
    Projection-->>Interaction: complete 或 pending
    Interaction->>Read: getVetoRoomView
    Read-->>Client: room + refreshFailed + postCommit
```

**图源**

- [src/lib/matches/veto-room/interaction.ts:37-123](file://src/lib/matches/veto-room/interaction.ts#L37-L123)
- [src/app/api/matches/[matchId]/veto-room/route.ts:99-125](file://src/app/api/matches/[matchId]/veto-room/route.ts#L99-L125)

**本节来源**

- [src/lib/matches/veto-room/interaction.ts:1-123](file://src/lib/matches/veto-room/interaction.ts#L1-L123)
- [src/lib/matches/veto-room/client.ts:1-96](file://src/lib/matches/veto-room/client.ts#L1-L96)

### 完整 Ban/Pick/Ban 序列示例

下面以 BO3 为例，构造一次完整的 Ban/Pick/Ban 交互请求和响应形态。由于服务端只做严格校验，示例侧重字段契约与语义。

#### BO3 顺序约定

BO3 通常包含：

1. A 队 ban。
2. B 队 ban。
3. A 队 pick map 1。
4. B 队为 map 1 选择 starting side。
5. B 队 pick map 2。
6. A 队为 map 2 选择 starting side。
7. B 队 final ban。
8. A 队 final ban。
9. 系统决定 map 3。
10. B 队决定 map 3 的 starting side。

`expectedTurnKey` 应当跟随服务器返回的 `currentTurnKey`，`expectedRevision` 应当使用上一次响应中的 session revision。

#### command 请求体示例

以下为一次 `actionType=pick` 的请求体结构示意：

```json
{
  "matchId": "UUID",
  "operation": "command",
  "expectedRevision": 4,
  "expectedTurnKey": "pick-veto-a-map-1",
  "clientRequestId": "UUID",
  "command": {
    "kind": "step",
    "actionType": "pick",
    "mapName": "Dust II"
  }
}
```

若当前处于 starting side 阶段，请求体应改为：

```json
{
  "matchId": "UUID",
  "operation": "command",
  "expectedRevision": 5,
  "expectedTurnKey": "side-pick-map-1",
  "clientRequestId": "UUID",
  "command": {
    "kind": "step",
    "actionType": "side_pick",
    "mapName": "Dust II",
    "side": "ct"
  }
}
```

其中 `side` 必须是 `t` 或 `ct`，且 `actionType` 仅允许 `ban`、`pick`、`side_pick`。`role_select` 不在 `step` 分支，而是独立的 `role_select` 动作。

#### command 成功响应体示例

```json
{
  "success": true,
  "data": {
    "outcome": "applied",
    "room": {
      "session": {
        "matchId": "UUID",
        "revision": 5,
        "currentTurnKey": "side-pick-map-1",
        "mapPoolSnapshot": ["Dust II", "Mirage", "Inferno", "Nuke", "Ancient", "Vertigo"],
        "completedAt": null,
        "serverNow": "2026-12-09T08:10:00.000Z"
      },
      "steps": [
        {
          "turnKey": "ban-veto-a-opening",
          "actionType": "ban",
          "mapName": "Overpass"
        },
        {
          "turnKey": "ban-veto-b-opening",
          "actionType": "ban",
          "mapName": "Train"
        },
        {
          "turnKey": "pick-veto-a-map-1",
          "actionType": "pick",
          "mapName": "Dust II",
          "entryId": "UUID",
          "side": null
        }
      ],
      "currentTurnLabel": "选取地图",
      "currentTurnAction": "side_pick",
      "currentTurnMapName": "Dust II",
      "currentTurnCount": 1
    },
    "receipt": {
      "outcome": "applied",
      "changed": true,
      "committedRevision": 5,
      "affectedFacts": ["veto_step"]
    },
    "refreshFailed": false,
    "postCommit": {
      "invalidation": "complete",
      "projection": "complete"
    }
  }
}
```

这里的 `outcome` 可能是 `applied`、`idempotent` 或 `stale`：

| outcome | 含义 | 是否需要重试 command |
|---|---|---|
| `applied` | 本次提交产生新状态 | 否 |
| `idempotent` | 使用相同 `clientRequestId` 再次提交 | 不再重复执行，但需重新获取 room |
| `stale` | `expectedRevision` 或 `expectedTurnKey` 已过期 | 应先 reconcile，再重试 |

注意 `room` 中的 `steps` 可能同时包含 `pick`、`ban`、`side_pick`、`decider`，而 `currentTurnKey` 才是下一步的真实入口。

#### reconcile 请求与恢复响应

当客户端连接恢复时，不应盲目重放 command。正确的做法是先 reconcile，然后依据新的 `currentTurnKey` 刷新 UI。

```json
{
  "matchId": "UUID",
  "operation": "reconcile",
  "expectedRevision": 5,
  "expectedTurnKey": "side-pick-map-1"
}
```

如果客户端在上次响应后已经退出浏览器，服务器可能没有持久化这次 command。此时 reconcile 可能返回 `stale`，但客户端也应优先接受 server 返回的最新 `currentTurnKey`，而不是死守本地记录的回合。

#### stale 响应示例

```json
{
  "success": true,
  "data": {
    "outcome": "stale",
    "room": null,
    "refreshFailed": false,
    "postCommit": {
      "invalidation": "complete",
      "projection": "complete"
    }
  }
}
```

客户端接到 `stale` 时应重新触发 GET 或 reconcile，不要将旧命令再次发送到服务器。

**本节来源**

- [src/lib/matches/veto-room/interaction.ts:20-36](file://src/lib/matches/veto-room/interaction.ts#L20-L36)
- [src/lib/matches/veto-sequence.ts:21-40](file://src/lib/matches/veto-sequence.ts#L21-L40)
- [src/lib/matches/veto-result.ts:1-52](file://src/lib/matches/veto-result.ts#L1-L52)

### 断线续传、超时与申诉流程

#### 乐观版本与回合键双重校验

`service.ts` 在服务端保存一个 session revision。每次写入前会对比：

- `expectedRevision` 是否与当前一致。
- `expectedTurnKey` 是否等于当前回合。
- `turn.key` 是否符合服务端导出的回合定义。
- 同一 `clientRequestId` 是否已被应用。

任一校验失败都会返回 `stale`，并附带 info 级别的命令陈旧日志，方便运维识别“画面陈旧导致的冲突提交”。

```mermaid
flowchart TD
    Receive["收到 command"]
    FindSession["查找并锁定会话"]
    CheckRevision{"expectedRevision 一致"}
    CheckTurn{"expectedTurnKey 一致"}
    CheckStep{"步骤属于当前回合"}
    IdemCheck{"clientRequestId 是否幂等"}
    Apply["写入步骤并递增 revision"]
    Stale["返回 stale"]

    Receive --> FindSession
    FindSession --> CheckRevision
    CheckRevision -->|否| Stale
    CheckRevision -->|是| CheckTurn
    CheckTurn -->|否| Stale
    CheckTurn -->|是| CheckStep
    CheckStep -->|否| Stale
    CheckStep -->|是| IdemCheck
    IdemCheck -->|已存在| Stale
    IdemCheck -->|可用| Apply
```

**图源**

- [src/lib/matches/veto-room/service.ts:1201-1228](file://src/lib/matches/veto-room/service.ts#L1201-L1228)
- [src/lib/matches/veto-room/service.ts:1323-1390](file://src/lib/matches/veto-room/service.ts#L1323-L1390)
- [src/lib/matches/veto-room/service.ts:1468-1495](file://src/lib/matches/veto-room/service.ts#L1468-L1495)

#### 超时处理的断点续传语义

超时会形成 `timeoutIncident`，并与当前 turnKey、队伍、选中选项一起持久化。这类事件本身不是 BP 步骤，而是裁决证据。

客户端不应把 timeout 解释为自动生效的最终结果，而应根据最新的 room 状态继续显示：

- 已有 `incidents` 的标题和状态。
- `currentTurnKey` 是否仍在活跃回合。
- 是否仍存在未解决的申诉。
- BP 是否已经完成。

`fetchVetoRoom` 使用 `AbortSignal` 支持请求取消，避免多个轮询竞争。同时，`isCurrentVetoResponse` 利用 response 级别的时间上限比较 revision 和 `serverNow`，判断后到先到的旧响应是否可以丢弃。这里的设计非常谨慎：**响应延迟只是不确定性边界，不会被当作服务端处理时间**，因此也不会影响公平性推断。

**本节来源**

- [src/lib/matches/veto-room/client.ts:20-96](file://src/lib/matches/veto-room/client.ts#L20-L96)
- [src/lib/matches/veto-room/service.ts:116-128](file://src/lib/matches/veto-room/service.ts#L116-L128)

#### 申诉的生命周期闭环

申诉流程由 `appeal-lifecycle.ts` 管理，并与地图对局生命周期强耦合：

- `vetoGameplayExists` 检测比赛是否已经开始，既看 matches 的 `gameplayStartedAt`，也看单张地图是否存在 `startedAt`、分数或 `completedAt`。
- `hasVetoGameplayInTx` 提供事务内的布尔查询。
- `closeVetoAppealsAfterGameplayInTx` 会在“允许发布关闭策略开启、比赛确实已开始、存在待裁定申诉”时，将申诉关闭。

关闭不是删除申诉，也不是撤销 BP 结果。它只是结束申诉恢复窗口，并写入审计日志。这条注释尤其重要：**BP 完成和对局开始并不构成真实对局的充分证据；而一旦地图开始，申诉恢复窗口才真正结束。**

```mermaid
stateDiagram-v2
    [*] --> Pending : "超时发生并提交申诉"
    Pending --> Accepted : "平台或组织者接受"
    Pending --> Rejected : "参与者或未验证方驳回"
    Pending --> Closed : "正式对局开始"
    Accepted --> Closed : "正式对局开始"
    Rejected --> Closed : "正式对局开始"
    Closed --> [*]
```

**图源**

- [src/lib/matches/veto-room/appeal-lifecycle.ts:1-77](file://src/lib/matches/veto-room/appeal-lifecycle.ts#L1-L77)

`appeal-lifecycle.ts` 中还提供了 `VETO_APPEAL_CLOSURE_NOTE`，用于向裁判和管理员展示标准化结束语。申诉恢复失败的提示不应由客户端拼装，应由只读模型或后台统一暴露。

**本节来源**

- [src/lib/matches/veto-room/appeal-lifecycle.ts:1-77](file://src/lib/matches/veto-room/appeal-lifecycle.ts#L1-L77)
- [src/lib/matches/map-start.ts:30-53](file://src/lib/matches/map-start.ts#L30-L53)

### 最终 BP 结果与地图执行约束

#### 官方 BP 结果的结构

`veto-result.ts` 定义了 `OfficialVetoResult` 和 `OfficialVetoStep`：

| 字段 | 语义 |
|---|---|
| `completedAt` | 完成时间；为空表示未完成 |
| `pendingAppeal` | 是否存在未关闭的申诉 |
| `mapPoolSnapshot` | 本场 BP 的地图池快照 |
| `steps` | 按 `stepOrder` 排序的 pick 和 decider 记录 |

`completedVetoMaps` 会对上述数据进行严格校验：

1. 必须有完成时间。
2. 不得有未完成申诉。
3. mapPool 长度必须大于等于 total。
4. pick 数量必须是 total 减一。
5. 最后一个步骤必须是 decider。
6. stepOrder 必须是整数且取值合理。
7. mapName 必须在池内。
8. stepOrder 不能重复。
9. mapName 不能重复。

只有全部校验通过，才会把 BP 翻译为一张从 map 1 到决胜图的地图顺序数组。

**本节来源**

- [src/lib/matches/veto-result.ts:1-52](file://src/lib/matches/veto-result.ts#L1-L52)
- [src/lib/matches/veto-sequence.ts:201-210](file://src/lib/matches/veto-sequence.ts#L201-L210)

#### 地图执行的硬性约束

地图开始路径 `startCanonicalMapInTx` 承担了“只有 BP 完成后才能开始地图”的硬约束：

| 前置条件 | 失败行为 |
|---|---|
| 比赛存在 | 返回 VALIDATION_FAILED |
| 比赛状态为 in_progress | 返回 VALIDATION_FAILED |
| `veto.completedAt` 不为空 | 返回 VALIDATION_FAILED |
| 当前存在未完成地图 | 找不到 next，返回 VALIDATION_FAILED |
| 请求 mapId 不等于 next.mapId | 返回 VALIDATION_FAILED |

此外，若该地图已经被其他请求启动过，第二次启动不会重复覆盖 `startedAt`，而是直接关闭申诉并完成必要审计。这就是所谓“第一个接受的启动保持生效、后续重连视为确认”的设计。

一旦地图开始，系统会清理该比赛下所有仍处于 pending 状态的 BP 申诉，并把 BP 恢复窗口永久关闭。

```mermaid
flowchart TD
    Start(["准备开始地图"])
    Load["加载比赛、BP 会话与地图行"]
    ValidState{"比赛进行中"}
    VetoDone{"BP 已完成"}
    NextMap{"存在待进行地图"}
    MapId{"请求 mapId 等于下一张地图"}
    Invalidate["使地图快照失效"]
    AlreadyStarted{"地图是否已启动"}
    Apply["写入 startedAt"]
    CloseAppeals["关闭 BP 申诉恢复窗口"]
    Error["返回校验失败"]

    Start --> Load
    Load --> ValidState
    ValidState -->|否| Error
    ValidState -->|是| VetoDone
    VetoDone -->|否| Error
    VetoDone -->|是| NextMap
    NextMap -->|否| Error
    NextMap -->|是| MapId
    MapId -->|否| Error
    MapId -->|是| Invalidate
    Invalidate --> AlreadyStarted
    AlreadyStarted -->|是| CloseAppeals
    AlreadyStarted -->|否| Apply
    Apply --> CloseAppeals
```

**图源**

- [src/lib/matches/map-start.ts:1-53](file://src/lib/matches/map-start.ts#L1-L53)

**本节来源**

- [src/lib/matches/map-start.ts:1-53](file://src/lib/matches/map-start.ts#L1-L53)

### 只读模型如何供页面与裁判面板消费

#### 视图组装方式

`read-model.ts` 首先并发读取：

1. 核心快照，包括 match、session、steps、incidents、appeals 和 currentTurn。
2. 当前会话授权。

随后一次性聚合四组数据：

- 双方战队行。
- 阵容与替补行列。
- 测试配置中的操作员行列。
- 已完成的地图行列。

这种“单次 SQL 聚合 + 内存映射”的方式显著降低了 N+1 查询风险。同时，只有在 `session.completedAt` 存在时才拉取地图结果，减少未开赛时的无用数据。

#### 观众、队长代表与裁判视图差异

`projectVetoRoomView` 通过 viewerId 计算不同视角：

- 如果观察者既是裁判操作者之一，则将其绑定至对应战队。
- 如果观察者是队伍代表人，或首发选手，则返回对应的 entryId。
- 是否为赛事超级管理员或拥有赛季 ID 的会员，决定高阶能力展示。
- 只有当前回合 actorEntryId 与自己绑定的 entry 相符时，才认为该用户是当前操作方。

这意味着页面无需自行猜测“我能不能点 BAN”：服务端已根据阵容、代表关系和会话角色算出可操作项。

```mermaid
classDiagram
    class VetoRoomCoreSnapshot {
        +match
        +session
        +steps
        +incidents
        +appeals
        +currentTurn
        +serverNow
        +gameplayStarted
        +effectiveForceAt
    }

    class ProjectedRoom {
        +session
        +steps
        +entries
        +rosters
        +incidents
        +currentTurnKey
        +currentTurnAction
        +currentTurnLabel
        +currentTurnEntryName
        +currentTurnMapName
        +mapPool
        +viewerIsOperator
        +viewerCanAct
    }

    class SequenceDefinition {
        +getVetoTurnDefinitions()
        +deriveCurrentVetoTurn()
        +getEligibleVetoMaps()
        +chooseVetoOptions()
        +projectVetoMapPlan()
    }

    ProjectedRoom --> VetoRoomCoreSnapshot : "投影自"
    ProjectedRoom --> SequenceDefinition : "共享动作标签与术语"
```

**图源**

- [src/lib/matches/veto-room/read-model.ts:1-200](file://src/lib/matches/veto-room/read-model.ts#L1-L200)
- [src/lib/matches/veto-room/read-model.ts:400-477](file://src/lib/matches/veto-room/read-model.ts#L400-L477)
- [src/lib/matches/veto-sequence.ts:1-210](file://src/lib/matches/veto-sequence.ts#L1-L210)

#### 页面与裁判面板的最佳消费方式

推荐的分层使用方式是：

| 层级 | 数据来源 | 目的 |
|---|---|---|
| 初始挂载 | GET | 获得完整 room，不含敏感事务细节 |
| 回合变化 | reconcile | 使用期望版本同步最新回合 |
| 玩家操作 | command | 提交带 clientRequestId 的动作 |
| 异常恢复 | GET + reconcile | 结合 isCurrentVetoResponse 淘汰旧响应 |
| 裁判面板 | 只读 room 中的 incidents | 查看超时、申诉和状态标签 |
| 地图执行 | map-start 相关 API | 仅读取 projected maps 和 session.completedAt |

客户端还应根据 `currentTurnDurationSeconds`、`currentTurnCompleted`、`currentTurnCount` 更新倒计时和动作按钮。当 `session.completedAt` 出现后，不应再允许 `start` 或 `command`。

**本节来源**

- [src/lib/matches/veto-room/read-model.ts:1-200](file://src/lib/matches/veto-room/read-model.ts#L1-L200)
- [src/lib/matches/veto-room/read-model.ts:200-477](file://src/lib/matches/veto-room/read-model.ts#L200-L477)
- [src/lib/matches/veto-room/client.ts:60-96](file://src/lib/matches/veto-room/client.ts#L60-L96)

### 性能与可靠性特征

| 关注点 | 实现策略 | 代价或限制 |
|---|---|---|
| 连接中断 | GET 不带缓存，reconcile 可无认证重试 | 需要客户端保留 lastRoom 和 AbortSignal |
| 重复点击 | `clientRequestId` 幂等 | 旧重试可能得到 stale 或 idempotent |
| 乱序响应 | `isCurrentVetoResponse` 比较 revision 和 serverNow | 比较的是响应时刻上界，不是处理耗时 |
| 投影丢失 | `finishVetoInteraction` 容忍失效投递失败 | 前端必须能再次刷新 |
| 请求膨胀 | POST 流式读取，5 秒超时，8192 字节上限 | 不适合作为批量提交通道 |
| 高并发写入 | `service.ts` 通过 session revision 和 `MAX_RECONCILE_TURNS` 限制循环 | 超过重试上限时不再继续追赶 |
| 时间源 | 使用数据库 clock_timestamp | 避免因 Node 时钟漂移导致回合误判 |

`TIMEOUT_SETTLEMENT_MS`、`MAX_RECONCILE_TURNS` 和服务端 databaseNow 都体现了一个设计倾向：**BP 是竞赛流程，一致性优先于吞吐**。服务端宁可返回 stale 让客户端重新 fetch，也不应让两个并发按钮同时推进同一步骤。

**本节来源**

- [src/lib/matches/veto-room/service.ts:48-66](file://src/lib/matches/veto-room/service.ts#L48-L66)
- [src/lib/matches/veto-room/service.ts:67-112](file://src/lib/matches/veto-room/service.ts#L67-L112)
- [src/lib/matches/veto-room/client.ts:1-96](file://src/lib/matches/veto-room/client.ts#L1-L96)
- [src/lib/matches/veto-room/interaction.ts:85-123](file://src/lib/matches/veto-room/interaction.ts#L85-L123)

### 故障排查建议

| 现象 | 可能原因 | 排查方向 |
|---|---|---|
| 提交返回 stale | 画面落后、回合键过期或版本不一致 | 先 GET/reconcile，再用新的 expectedTurnKey |
| 按钮点击重复产生多条记录 | 缺少 clientRequestId 或使用了固定 UUID | 检查客户端随机生成与请求去重逻辑 |
| POST 返回 FORBIDDEN | Origin 与 NEXT_PUBLIC_APP_URL 不匹配 | 检查部署环境变量与反向代理转发 |
| 页面无法加载 BP | matchId 非法、赛事不可见或会话过期 | 检查 access 断言抛出的 MATCH_NOT_FOUND 或 FORBIDDEN |
| BP 已完成却仍可操作 | 客户端未及时丢弃旧 room | 使用 isCurrentVetoResponse 与 completedAt 判断 |
| 申诉结束后仍显示可进行申诉 | 裁判面板未刷新 | reconcile 后再刷新项目投影 |
| 地图无法开始 | BP 未完成或 mapId 不符合 next | 查看 session.completedAt 与 matchMaps.mapOrder |
| 申诉被关闭但原因不可见 | 对局已开始导致强制关闭 | 查看 closed 状态和 VETO_APPEAL_CLOSURE_NOTE |
| 投影一直 pending | 投影失效投递失败 | 检查 refreshFailed 与 logEvent 的 pending 指标 |
| 计时器偏差 | 客户端依赖本机时钟 | 应以 room.session.serverNow 计算倒计时 |

最稳妥的恢复流程是：

1. 发现断开后立即调用 `fetchVetoRoom`。
2. 若本地仍有未提交的 command，则用 reconcile 对齐服务器状态。
3. 若 reconcile 返回 stale，则以服务器 currentTurnKey 为准。
4. 重新生成新的 `clientRequestId`，不要复用失败请求的 ID。
5. 若 `refreshFailed` 为 true，等待下次重试后再刷新 UI。

**本节来源**

- [src/lib/matches/veto-room/interaction.ts:85-123](file://src/lib/matches/veto-room/interaction.ts#L85-L123)
- [src/lib/matches/veto-room/client.ts:20-96](file://src/lib/matches/veto-room/client.ts#L20-L96)
- [src/lib/matches/veto-room/appeal-lifecycle.ts:20-77](file://src/lib/matches/veto-room/appeal-lifecycle.ts#L20-L77)
- [src/lib/matches/map-start.ts:1-53](file://src/lib/matches/map-start.ts#L1-L53)

## 结论

RivalHub 的在线 Veto Room 把“规则、会话、投影和裁判证据”分开处理。它的关键价值在于：

- **规则集中**：`veto-sequence.ts` 是唯一的事实来源，BO1/BO3/BO5 通过 `VetoTurnDefinition` 表达。
- **写入可恢复**：`expectedRevision`、`expectedTurnKey` 与 `clientRequestId` 共同保护 BP 进程。
- **展示可容错**：`interaction.ts` 区分了领域提交、投影投递与响应投影三种独立结果。
- **申诉可追溯**：timeout 与 appeal 不是软状态，它们是受审核追踪的长期事实。
- **执行有硬约束**：只有 `completedVetoMaps` 和 `startCanonicalMapInTx` 都放行后，地图才会真正开始。

对于接入团队，最需要注意的不是字段名称，而是三个易错点：**不要重放失败 command、不要用浏览器本地时间计算回合截止、不要把 stale 当作网络错误直接重试原命令**。正确的解法是始终以房间快照为准，用 reconcile 对齐状态，再通过新的回合键发起下一次操作。