# OCR / SiliconFlow 集成

<cite>
**本文档引用的文件**   
- [src/lib/ocr/index.ts](file://src/lib/ocr/index.ts)
- [src/lib/ocr/siliconflow.ts](file://src/lib/ocr/siliconflow.ts)
- [src/lib/ocr/types.ts](file://src/lib/ocr/types.ts)
- [src/lib/ocr/errors.ts](file://src/lib/ocr/errors.ts)
- [src/lib/ocr/diagnostics.ts](file://src/lib/ocr/diagnostics.ts)
- [src/lib/ocr/input-contract.ts](file://src/lib/ocr/input-contract.ts)
- [src/lib/ocr/scoreboard-contract.ts](file://src/lib/ocr/scoreboard-contract.ts)
- [src/lib/ocr/scoreboard-receipts.ts](file://src/lib/ocr/scoreboard-receipts.ts)
- [src/lib/ocr/scoreboard-recovery.ts](file://src/lib/ocr/scoreboard-recovery.ts)
- [src/lib/ocr/scoreboard-version.ts](file://src/lib/ocr/scoreboard-version.ts)
- [src/actions/player-stats.ts](file://src/actions/player-stats.ts)
- [src/db/schema/scoreboard-receipts.ts](file://src/db/schema/scoreboard-receipts.ts)
- [src/app/admin/settings/page.tsx](file://src/app/admin/settings/page.tsx)
- [tests/unit/ocr-input-budget.test.ts](file://tests/unit/ocr-input-budget.test.ts)
- [tests/unit/ocr-response-failure.test.ts](file://tests/unit/ocr-response-failure.test.ts)
- [tests/unit/scoreboard-version.test.ts](file://tests/unit/scoreboard-version.test.ts)
</cite>

## 目录

1. [引言](#引言)
2. [项目结构](#项目结构)
3. [核心组件](#核心组件)
4. [架构总览](#架构总览)
5. [关键组件详解](#关键组件详解)
6. [依赖关系分析](#依赖关系分析)
7. [性能与预算约束](#性能与预算约束)
8. [错误分类与诊断日志](#错误分类与诊断日志)
9. [失败边界与降级路径](#失败边界与降级路径)
10. [常见问题排查](#常见问题排查)
11. [结论](#结论)

## 引言

本仓库的 `src/lib/ocr` 模块负责把 CS2 完美平台记分板截图转换为结构化选手数据，并通过 SiliconFlow 提供的云端推理能力完成图像文字识别。OCR 结果不是直接落库；它会生成管理员可确认的草稿数据、客户端待处理操作定位器，以及数据库中的计分板持久化回执和版本摘要。

OCR 的设计目标是：

- 输入有明确尺寸、编码和图片格式契约。
- 请求可诊断，错误信息包含受限诊断码，不包含原始图片、凭据或响应体。
- 上游限流、网络或超时故障可重试。
- 校验失败或置信度不足时返回人工编辑草稿，由管理员手工录入或修正。
- 每次成功提交都有幂等回执、快照版本与载荷摘要，防止重复提交或版本错配。

OCR 流程的起点是 `extractStatsFromScreenshot` Server Action，它调用 `extractScoreboardFromBase64`，最终进入按运行时配置选择的提供程序实现。当前默认及唯一注册实现为 SiliconFlow。

**本节来源**
- [src/lib/ocr/index.ts:1-54](file://src/lib/ocr/index.ts#L1-L54)
- [src/actions/player-stats.ts:1-100](file://src/actions/player-stats.ts#L1-L100)

## 项目结构

OCR 相关代码集中在 `src/lib/ocr` 中，职责划分如下：

| 文件 | 主要职责 |
|---|---|
| `index.ts` | 导出公共接口 `extractScoreboardFromBase64`，实现提供程序注册表、输入编解码与签名检查、图片预算保护。 |
| `siliconflow.ts` | 构造 SiliconFlow 对话请求、鉴权、超时控制、JSON 提取、行列展开、行数限制、模型降级与结果校验。 |
| `types.ts` | Zod 数据契约，包括严格行模式、宽松行模式、响应对象模式和 `OCRProvider` 抽象。 |
| `errors.ts` | `OCRFailure`、消息映射、`ActionError` 呈现函数与响应摘要类型。 |
| `diagnostics.ts` | 对异常链进行受保护投影、密钥和数据 URL 脱敏。 |
| `input-contract.ts` | `7 MiB` 原始图片预算、Base64 长度上限与允许 MIME 类型。 |
| `scoreboard-contract.ts` | 计分板命令、快照、回执和回执状态的共享类型。 |
| `scoreboard-receipts.ts` | 回执查询、冲突判断、版本断言和事务内持久化。 |
| `scoreboard-recovery.ts` | 浏览器 `localStorage` 中的未决计分板操作定位器。 |
| `scoreboard-version.ts` | 基于玩家统计数据的稳定内容摘要与载荷摘要。 |

```mermaid
graph TB
    AdminUI["管理端操作面板"] --> ExtractAction["player-stats.extractStatsFromScreenshot"]
    ExtractAction --> PublicAPI["lib/ocr.index.extractScoreboardFromBase64"]
    PublicAPI --> ProviderRegistry["OCR 提供程序注册表"]
    ProviderRegistry --> SiliconFlow["siliconflow.ts"]
    SiliconFlow --> HTTP["SiliconFlow HTTPS 推理接口"]
    SiliconFlow --> Diagnostics["diagnostics.ts"]
    ExtractAction --> Draft["编辑器草稿<br/>PlayerRowOCR[]"]
    Draft --> Submit["计分板提交事务"]
    Submit --> ReceiptDB["operator_scoreboard_receipts"]
    Submit --> Snapshot["scoreboardVersion<br/>scoreboardPayloadDigest"]
    Submit --> Browser["scoreboard-recovery localStorage 定位器"]
```

**图表来源**
- [src/lib/ocr/index.ts:10-54](file://src/lib/ocr/index.ts#L10-L54)
- [src/lib/ocr/siliconflow.ts:1-22](file://src/lib/ocr/siliconflow.ts#L1-L22)
- [src/lib/ocr/scoreboard-receipts.ts:1-94](file://src/lib/ocr/scoreboard-receipts.ts#L1-L94)
- [src/lib/ocr/scoreboard-recovery.ts:1-73](file://src/lib/ocr/scoreboard-recovery.ts#L1-L73)
- [src/actions/player-stats.ts:1-100](file://src/actions/player-stats.ts#L1-L100)

**本节来源**
- [src/lib/ocr/index.ts:1-54](file://src/lib/ocr/index.ts#L1-L54)
- [src/lib/ocr/siliconflow.ts:1-22](file://src/lib/ocr/siliconflow.ts#L1-L22)
- [src/lib/ocr/types.ts:1-59](file://src/lib/ocr/types.ts#L1-L59)

## 核心组件

### 公共入口与提供程序注册

`extractScoreboardFromBase64` 接受 Base64 字符串和显式 MIME 类型，不信任客户端传入的类型。校验步骤包括：

1. 必须是字符串且非空。
2. 长度不得超过 `OCR_MAX_ENCODED_LENGTH`。
3. 必须满足 Base64 四字节对齐。
4. 必须仅包含 `A-Za-z0-9+/` 及最多两位 `=` 补位字符。
5. 重新编码后必须与原文一致。
6. PNG、JPEG、WebP 文件头必须匹配。
7. 解码后的字节不能超过 `OCR_MAX_IMAGE_BYTES`。

通过所有检查后，调用当前已注册提供程序的 `extract`。

```mermaid
flowchart TD
    Input["base64Image 与 mimeType"] --> ValidateString["检查字符串、空值与长度"]
    ValidateString --> LengthOK{"不超过 Base64 上限？"}
    LengthOK -->|否| InvalidEncoding["抛出 invalid_image_encoding"]
    LengthOK -->|是| Base64Format{"符合 Base64 正则与长度？"}
    Base64Format -->|否| InvalidEncoding
    Base64Format --> Decode["Buffer.from base64 解码"]
    Decode --> Reencode{"重编码一致？"}
    Reencode -->|否| InvalidEncoding
    Reencode --> Signature{"图片签名有效？"}
    Signature -->|否| InvalidSignature["抛出 invalid_image_signature"]
    Signature --> SizeOK{"不超过 7 MiB？"}
    SizeOK -->|否| InvalidSignature
    SizeOK --> CallProvider["调用已注册 OCRProvider.extract"]
    CallProvider --> Result["ScoreboardOCRResult"]
```

**图表来源**
- [src/lib/ocr/index.ts:19-53](file://src/lib/ocr/index.ts#L19-L53)
- [src/lib/ocr/input-contract.ts:1-11](file://src/lib/ocr/input-contract.ts#L1-L11)

### SiliconFlow 提供程序

`siliconflowProvider` 是默认实现，名称为 `siliconflow`，可通过 `OCR_PROVIDER` 环境变量切换到其他提供程序。当前只有 SiliconFlow 注册项，因此非法 `OCR_PROVIDER` 会立即抛出不支持的错误。

SiliconFlow 流程：

1. 读取 `SILICONFLOW_API_KEY`，缺失则报告配置错误。
2. 可选使用 `SILICONFLOW_API_URL` 和 `SILICONFLOW_MODEL`，其余回退到内置常量。
3. 校验 URL 协议必须是 `https:`，不允许用户名和密码。
4. 构造 Chat Completions 请求体。
5. 设置约 180 秒的请求截止时间，并使用 `AbortController`。
6. 优先携带 `response_format.json_object`。
7. 若上游拒绝 JSON response format，则记录日志并尝试纯文本模式。
8. 解析内容，清理 Markdown 围栏，再提取 JSON。
9. 支持顶层数组和带 `players` 的对象包装。
10. 展开每行为固定列名，过滤空昵称，最多保留 20 行有效数据。
11. 若无合法行则抛出形状错误。

### 数据契约

#### 输入契约

| 配置项 | 取值范围或形式 | 作用 |
|---|---|---|
| `base64Image` | Base64 字符串 | 上传的 JPEG、PNG 或 WebP 图片。 |
| `mimeType` | `image/jpeg`、`image/png`、`image/webp` | 声明图片格式；服务器仍校验文件头。 |
| 原始图片大小 | 不超过 7 MiB | 超过后抛出 `invalid_image_signature`。 |
| Base64 长度 | 不超过 `4 × ceil(7 MiB / 3)` | 超过后抛出 `invalid_image_encoding`。 |
| MIME 字段 | 服务器白名单 | 非白名单值会被拒绝。 |

#### 输出契约

`ScoreboardOCRResult` 定义 `players` 数组。每行是 `PlayerRowOCR`，字段如下：

| 字段 | 含义 | 类型与取值约束 |
|---|---|---|
| `perfectName` | 玩家昵称 | 非空字符串 |
| `kills` | 击杀数 | 数字，可为 null |
| `deaths` | 死亡数 | 数字，可为 null |
| `assists` | 助攻数 | 数字，可为 null |
| `hsPercent` | 爆头率 | 数字，可为 null |
| `firstKills` | 首杀数 | 数字，可为 null |
| `multiKills` | 多杀数 | 数字，可为 null |
| `clutches` | 残局数 | 数字，可为 null |
| `adr` | ADR | 数字，可为 null |
| `rws` | RWS | 数字，可为 null |
| `ratingPro` | Rating | 数字，可为 null |
| `we` | WE | 数字，可为 null |

严格模式要求整数与非负数值，但宽松模式主要用于 OCR 草稿，允许未知数字段转为 null，不强制上下界。严格模式适合最终校验，宽松模式更适合展示与人工修正。

**本节来源**
- [src/lib/ocr/index.ts:19-53](file://src/lib/ocr/index.ts#L19-L53)
- [src/lib/ocr/siliconflow.ts:1-30](file://src/lib/ocr/siliconflow.ts#L1-L30)
- [src/lib/ocr/siliconflow.ts:201-330](file://src/lib/ocr/siliconflow.ts#L201-L330)
- [src/lib/ocr/types.ts:1-59](file://src/lib/ocr/types.ts#L1-L59)
- [src/lib/ocr/input-contract.ts:1-11](file://src/lib/ocr/input-contract.ts#L1-L11)

## 架构总览

OCR 从管理端触发，经过 Action、OCR 通用入口、SiliconFlow 上层逻辑，再到外部 HTTP 服务，最后回到本地草稿或持久化回执。

```mermaid
sequenceDiagram
    participant Admin as "管理端"
    participant Action as "player-stats Action"
    participant OCR as "lib/ocr.index"
    participant SF as "siliconflow.ts"
    participant API as "SiliconFlow 推理服务"
    participant DB as "PostgreSQL"

    Admin->>Action: "提交地图截图"
    Action->>OCR: "extractScoreboardFromBase64"
    OCR->>OCR: "编码与图片签名校验"
    OCR->>SF: "extract(base64, mimeType)"
    SF->>API: "POST chat/completions"
    API-->>SF: "包含 players 的 JSON"
    SF->>SF: "清理 Markdown 与抽取 JSON"
    SF->>SF: "展开固定列与宽松校验"
    SF-->>Action: "ScoreboardOCRResult"
    Action->>Admin: "返回玩家草稿与选择列表"
    Admin->>Action: "确认并提交"
    Action->>DB: "写入收据、版本和审计"
```

**图表来源**
- [src/actions/player-stats.ts:100-200](file://src/actions/player-stats.ts#L100-L200)
- [src/lib/ocr/index.ts:19-53](file://src/lib/ocr/index.ts#L19-L53)
- [src/lib/ocr/siliconflow.ts:201-592](file://src/lib/ocr/siliconflow.ts#L201-L592)
- [src/db/schema/scoreboard-receipts.ts:1-43](file://src/db/schema/scoreboard-receipts.ts#L1-L43)

## 关键组件详解

### 环境变量与配置项

| 变量名 | 必需性 | 作用域 | 默认值 | 说明 |
|---|---|---|---|---|
| `OCR_PROVIDER` | 可选 | 服务端运行时 | `siliconflow` | 决定选用的 `OCRProvider`；未注册时抛出 `unsupported_provider`。 |
| `SILICONFLOW_API_KEY` | 必需（启用 SiliconFlow） | 服务端运行时 | 无 | 请求 `Authorization: Bearer` 头。缺失时抛出 `missing_credentials`。 |
| `SILICONFLOW_API_URL` | 可选 | 服务端运行时 | `https://api.siliconflow.cn/v1/chat/completions` | 必须为 `https:` 且不包含用户名或密码。 |
| `SILICONFLOW_MODEL` | 可选 | 服务端运行时 | `Qwen/Qwen3.5-27B` | 用于构建推理请求的 model 字段。 |

环境变量的实际读取点位于 SiliconFlow `extract` 函数：先读取 `SILICONFLOW_API_KEY`，再根据可选变量确定 endpoint 与模型，并执行 `new URL` 规范校验。管理端设置页以 `SILICONFLOW_API_KEY` 作为键，向使用者提示当出现鉴权失败时应检查环境变量、地址和模型。

注意：仓库代码只直接读取这三个 SiliconFlow 变量。`OCR_PROVIDER` 在 `index.ts` 中决定注册表条目，没有单独的 `SILICONFLOW_` 前缀开关对应它；扩展新提供商时需同时更新提供程序注册表和运行期环境变量约定。

**本节来源**
- [src/lib/ocr/index.ts:12-21](file://src/lib/ocr/index.ts#L12-L21)
- [src/lib/ocr/siliconflow.ts:201-230](file://src/lib/ocr/siliconflow.ts#L201-L230)
- [src/app/admin/settings/page.tsx:20-183](file://src/app/admin/settings/page.tsx#L20-L183)

### 请求构造与令牌鉴权

请求体使用 SiliconFlow Chat Completions 接口。系统消息要求模型输出紧凑 JSON，只包含 `players` 对象，并按固定顺序输出每行的 12 个字段；用户消息中包含一个图片节点和一张简短文字指令。

关键构造要点：

- `model` 来自环境变量或默认 `Qwen/Qwen3.5-27B`。
- `max_tokens` 为 2048。
- `temperature` 默认为 0。
- 当 model 以 `Qwen/Qwen3.5-` 开头时，会关闭 thinking，并调整温度、top-p、top-k。
- 首次请求携带 `response_format.type = json_object`。
- 鉴权通过 `Authorization: Bearer SILICONFLOW_API_KEY`。
- 请求事件通过 `logEvent` 上报，其中图片二进制与配置对象都转换为不可逆摘要。

```mermaid
flowchart LR
    Config["环境变量<br/>KEY、URL、MODEL"] --> Builder["请求体构造器"]
    Image["Base64 图片"] --> Payload["image_url 数据 URI"]
    Builder --> Messages["system + user"]
    Payload --> Messages
    Messages --> Headers["application/json<br/>Bearer token"]
    Headers --> HTTP["POST /v1/chat/completions"]
```

**图表来源**
- [src/lib/ocr/siliconflow.ts:19-42](file://src/lib/ocr/siliconflow.ts#L19-L42)
- [src/lib/ocr/siliconflow.ts:246-278](file://src/lib/ocr/siliconflow.ts#L246-L278)

### 分片与限速设计

OCR 模块当前不做逐图分片。单次请求会把完整 Base64 图片放入单个 `image_url` 节点。分片约束体现在三个层面：

1. **输入预算**：原始图片最大 7 MiB；Base64 最大长度由该预算推导。
2. **请求体限制**：`max_tokens` 被设为 2048，响应体被限制读取。
3. **行数上限**：解析出多于 20 行的结果后会被裁剪，单批最多参与校验的行数为 20。

速率限制处理方式是：HTTP 429 映射为 `rate_limit`；如果错误体包含配额、额度、余额相关关键词，则进一步细化为 `quota_exceeded`，否则归类为 `rate_limited`。`OCRFailure.retryable` 会将 `rate_limit` 标记为可重试。

此外，响应摘要记录输出字符数、空白比例、token 用量和最后 8192 字符内的重复片段百分比，便于区分“正常返回”和“长文本重复循环”。

**本节来源**
- [src/lib/ocr/input-contract.ts:1-11](file://src/lib/ocr/input-contract.ts#L1-L11)
- [src/lib/ocr/siliconflow.ts:100-170](file://src/lib/ocr/siliconflow.ts#L100-L170)
- [src/lib/ocr/siliconflow.ts:256-278](file://src/lib/ocr/siliconflow.ts#L256-L278)
- [src/lib/ocr/errors.ts:12-88](file://src/lib/ocr/errors.ts#L12-L88)

### 分数板识别与 receipt 持久化

计分板提交使用三类版本概念：

- **载荷摘要**：由 `scoreboardPayloadDigest` 基于地图 ID、操作类型、命令、期望版本和玩家身份列表计算。
- **基础版本**：操作开始时持有的玩家统计数据版本摘要。
- **结果版本**：持久化成功后记录的新的玩家统计数据版本摘要。

回执表存储以下关键字段：

| 字段 | 含义 |
|---|---|
| `actorUserId` | 发起操作的服务器账号 |
| `operationId` | 本次客户端操作的 UUID |
| `mapId` | 目标地图记录 |
| `operation` | `save` 或 `clear` |
| `payloadDigest` | 输入载荷摘要 |
| `baseVersion` | 操作起始的版本摘要 |
| `resultVersion` | 操作结果版本摘要 |
| `resultCount` | 生效的玩家数据行数 |
| `createdAt` | 数据库时间戳 |

事务提交时使用 `actorUserId` 加 `operationId` 主键，并以 `on conflict do nothing` 保证幂等。重复使用同一 `operationId` 会在服务端返回 `conflict`。

恢复阶段通过 `findScoreboardReceipt` 查找回执，再通过 `presentScoreboardReceipt` 生成不含数据库内部字段的公开 DTO。

```mermaid
erDiagram
  OPERATOR_SCOREBOARD_RECEIPTS {
    uuid actor_user_id PK
    uuid operation_id PK
    uuid map_id FK
    text operation
    text payload_digest
    text base_version
    text result_version
    integer result_count
    timestamp created_at
  }
  MATCH_MAPS {
    uuid id PK
  }
  USERS {
    uuid id PK
  }
  OPERATOR_SCOREBOARD_RECEIPTS ||--o{ MATCH_MAPS : "map_id"
  OPERATOR_SCOREBOARD_RECEIPTS ||--|| USERS : "actor_user_id"
```

**图表来源**
- [src/db/schema/scoreboard-receipts.ts:1-43](file://src/db/schema/scoreboard-receipts.ts#L1-L43)
- [src/lib/ocr/scoreboard-receipts.ts:20-94](file://src/lib/ocr/scoreboard-receipts.ts#L20-L94)

**本节来源**
- [src/lib/ocr/scoreboard-contract.ts:1-33](file://src/lib/ocr/scoreboard-contract.ts#L1-L33)
- [src/lib/ocr/scoreboard-receipts.ts:1-94](file://src/lib/ocr/scoreboard-receipts.ts#L1-L94)
- [src/db/schema/scoreboard-receipts.ts:1-43](file://src/db/schema/scoreboard-receipts.ts#L1-L43)

### scoreboard-version 版本兼容与降级策略

版本号不是一个单调递增序列，而是按以下规则生成的稳定哈希：

- scope 固定为 `operator-scoreboard-v1`。
- 包含地图 ID。
- 玩家统计数据行按 `id` 排序。
- 对象属性按键字典序排列后再序列化。

这样做的目的是让同一条比赛玩家统计数据在不同服务器节点上得到相同摘要，即使内存顺序不同。

`assertScoreboardVersion` 将实际版本与命令中的期望版本做严格相等比较。任何不一致都会抛出冲突错误，从而阻止覆盖陈旧数据。

目前实现中没有渐进式降级分支。版本不一致的唯一结果是拒绝写操作，而不是自动回退到旧 schema 或旧字段集合。需要降级时，应由迁移层保证历史字段仍可计算新版本，或由管理员重新执行计分板提交。

测试覆盖了版本计算稳定性，因此新增字段排序或字段名变化会直接反馈到单元测试。

**本节来源**
- [src/lib/ocr/scoreboard-version.ts:1-54](file://src/lib/ocr/scoreboard-version.ts#L1-L54)
- [tests/unit/scoreboard-version.test.ts](file://tests/unit/scoreboard-version.test.ts)

### 输入合同与 scoreboard 合同对比

`input-contract.ts` 控制进入 OCR 之前的图片和网络边界；`scoreboard-contract.ts` 控制提交、快照和回执的业务契约。前者面向传输与解码安全，后者面向事务幂等和业务一致性。

| 维度 | input-contract | scoreboard-contract |
|---|---|---|
| 关注点 | 图片编码、文件大小、MIME、签名 | 操作编号、动作、版本、摘要、计数 |
| 变更传播 | 前端与服务端共同遵守 | 前端、Action、数据库三方协调 |
| 失败表现 | `invalid_image_encoding`、`invalid_image_signature` | 冲突、禁止访问、版本不匹配 |
| 是否可重试 | 输入错误一般应返回前端重新上传 | 冲突通常应引导重新读取后再提交 |

**本节来源**
- [src/lib/ocr/input-contract.ts:1-11](file://src/lib/ocr/input-contract.ts#L1-L11)
- [src/lib/ocr/scoreboard-contract.ts:1-33](file://src/lib/ocr/scoreboard-contract.ts#L1-L33)

## 依赖关系分析

```mermaid
graph TB
    Types["types.ts"] --> Index["index.ts"]
    Types --> Siliconflow["siliconflow.ts"]
    Errors["errors.ts"] --> Index
    Errors --> Siliconflow
    Diagnostics["diagnostics.ts"] --> Siliconflow
    Diagnostics --> Errors
    InputContract["input-contract.ts"] --> Index
    Contract["scoreboard-contract.ts"] --> Receipts["scoreboard-receipts.ts"]
    Contract --> Version["scoreboard-version.ts"]
    Receipts --> Version
    Siliconflow --> Observability["observability/server.logEvent"]
    PlayerStats["actions/player-stats.ts"] --> Index
    PlayerStats --> Errors
    PlayerStats --> Receipts
    PlayerStats --> Version
```

**图表来源**
- [src/lib/ocr/index.ts:1-10](file://src/lib/ocr/index.ts#L1-L10)
- [src/lib/ocr/siliconflow.ts:1-18](file://src/lib/ocr/siliconflow.ts#L1-L18)
- [src/lib/ocr/scoreboard-receipts.ts:1-8](file://src/lib/ocr/scoreboard-receipts.ts#L1-L8)
- [src/actions/player-stats.ts:1-100](file://src/actions/player-stats.ts#L1-L100)

耦合关系特点：

- `index.ts` 不依赖任何具体上游 API，只依赖 `OCRProvider` 接口。
- `siliconflow.ts` 是唯一对外部 HTTP 的感知点。
- 错误传播统一经过 `OCRFailure`，便于上层转换为 `ActionError`。
- 诊断数据与敏感值通过 `diagnostics.ts` 与 `redactText` 保护。
- 分数板写入依赖事务语义、表约束和锁机制，不只是应用层校验。

## 性能与预算约束

### 时间预算

| 阶段 | 约束 |
|---|---|
| 端到端 OCR 请求 | 约 180 秒 |
| `max_tokens` | 2048 |
| 诊断原因体读取 | 最多 8 KiB |
| 响应摘要中的字符数 | 上限 1,000,000 |
| token 数 | 非负安全整数，上限 1,000,000 |
| 诊断数组 | 最多保留 8 条 |
| 错误链 | 最多 4 层 |

180 秒包含 `fetch`、响应头部读取和响应体读取。若剩余时间小于等于 0，会在发起请求前抛出 `request_timeout`。

### 空间预算

| 指标 | 值 |
|---|---|
| 原始图片 | ≤ 7 MiB |
| Base64 | ≤ 4 × ceil(7 MiB / 3) |
| 有效玩家行数 | 最多 20 行 |
| 诊断深度 | 最多 6 层 |
| 诊断对象数量 | 最多 8 条 |
| 浏览器定位器值 | 最多 1024 字节 |

### 开销建议

- 前端应在上传前压缩和裁剪截图，避免接近 7 MiB 的文件。
- 高分辨率截图更可能触发截断、JSON 解析失败或空结果。
- 对于超大比分或附加统计的图片，建议截取标准记分板区域。
- 遇到 429 应实施指数退避，不应高频重试。
- `refresh` 缓存失效失败不会使成功的写变成失败，但会在可观测性中记录。

**本节来源**
- [src/lib/ocr/siliconflow.ts:256-278](file://src/lib/ocr/siliconflow.ts#L256-L278)
- [src/lib/ocr/siliconflow.ts:281-380](file://src/lib/ocr/siliconflow.ts#L281-L380)
- [src/lib/ocr/siliconflow.ts:382-592](file://src/lib/ocr/siliconflow.ts#L382-L592)
- [src/lib/ocr/errors.ts:1-88](file://src/lib/ocr/errors.ts#L1-L88)

## 错误分类与诊断日志

### OCRFailure 分类

`kind` 定义错误类别：

| kind | 常见 phase | reason | 是否可重试 |
|---|---|---|---|
| `configuration` | `configuration` | `missing_credentials`、`unsupported_provider` | 否 |
| `authentication` | `response` | `invalid_credentials` | 否 |
| `rate_limit` | `response` | `quota_exceeded`、`rate_limited` | 是 |
| `network` | `request`、`response` | `network_failure` | 是 |
| `timeout` | `request`、`response` | `request_timeout`、`response_timeout` | 是 |
| `upstream` | `response`、`json_parse`、`shape` | 上游 JSON、结束原因、行列、空结果等 | 视情况 |
| `image` | `image` | `invalid_image_encoding`、`invalid_image_signature` | 否 |

### HTTP 状态码映射

| HTTP 状态 | 内部映射 |
|---|---|
| 401 | `invalid_credentials` → `authentication` |
| 403 | `permission_denied` → `authentication` |
| 429 | `quota_exceeded` 或 `rate_limited` → `rate_limit` |
| 5xx | `upstream_failure` → `upstream` |
| 400 与 response_format 相关拒接 | `response_format_rejected` → 触发二次文本请求 |
| 400 与无效图片相关 | `invalid_image` → `image` |

### 诊断输出

`readFailureReason` 只读取有限数量的错误响应体，并在解析成对象后交给 `extractOCRDiagnostics`。诊断收集遵循以下原则：

- 最多遍历 6 层异常链。
- 每个对象只读 `name`、`message`、`code`。
- 这些标量经过统一的 `redactText` 和自定义脱敏。
- Base64 图片、API key 会被替换为 `[REDACTED_DATA]`、`[REDACTED_KEY]`。
- URL 被缩减到 origin 并去掉具体路径。
- 诊断数组最多保留 8 条。
- `action` 层只保留安全的 `errorClass`、`errorCode`、`phase`、`reason`、`httpStatus`、token 摘要和诊断 code/name/message 数组。

`presentOCRFailure` 会把 `image` 类错误呈现为 `VALIDATION_FAILED`，其它 OCR 错误呈现为 `OCR_UNAVAILABLE`。它还附带 `requestId`，并指示配置类和错误是否需要超级管理员介入。

**本节来源**
- [src/lib/ocr/errors.ts:1-88](file://src/lib/ocr/errors.ts#L1-L88)
- [src/lib/ocr/diagnostics.ts:1-82](file://src/lib/ocr/diagnostics.ts#L1-L82)
- [src/lib/ocr/siliconflow.ts:100-170](file://src/lib/ocr/siliconflow.ts#L100-L170)
- [src/actions/player-stats.ts:160-200](file://src/actions/player-stats.ts#L160-L200)

## 失败边界与降级路径

### 输入层失败

| 输入问题 | 抛出原因 | 前端应对 |
|---|---|---|
| 非字符串、空串、非 Base64 | `invalid_image_encoding` | 提示重新上传图片 |
| 非 4 字节对齐或含非法字符 | `invalid_image_encoding` | 提示重新上传图片 |
| 图片签名不符 | `invalid_image_signature` | 提示重新上传图片 |
| 超过 7 MiB | `invalid_image_signature` | 压缩或裁剪后重试 |
| MIME 不在白名单 | `invalid_image_signature` | 转为 JPEG/PNG/WebP 再上传 |

### 上游推理失败

| 现象 | 错误原因 | 建议降级 |
|---|---|---|
| Token 为空或鉴权失败 | `invalid_credentials`、`missing_credentials` | 检查 `SILICONFLOW_API_KEY` 和环境 |
| 超出限额 | `quota_exceeded` | 等待后重试，或联系管理员检查账号额度 |
| 超限节流 | `rate_limited` | 退避重试 |
| 响应截断 | `output_truncated` | 提高 `max_tokens` 或缩小截图 |
| 内容过滤或工具调用 | `unexpected_finish_reason` | 降低提示敏感性并重试 |
| 空响应文本 | `empty_response` | 重新上传清晰截图 |
| 无法解析 JSON | `invalid_response_json` | 重试或检查上游服务 |
| 玩家列为空 | `empty_players` | 改为手工录入 |
| 全部行均被拒绝 | `invalid_player_rows` | 改为手工录入 |
| 网络中断 | `network_failure` | 重试 |
| 请求或响应超时 | `request_timeout`、`response_timeout` | 重试 |

### 置信度不足时的降级

OCR 模块不会维护一个显式“置信度分数”字段。实际上的置信度判定来自三条硬边界：

1. 响应是否返回 JSON 和 `players`。
2. 至少有一行通过宽松 schema。
3. 每行必须有非空昵称。

当这三条中的任何一条不满足时，`extractScoreboardFromBase64` 抛出错误，而 `extractStatsFromScreenshot` 捕获 `OCRFailure`，调用 `presentOCRFailure` 返回错误结果。此时管理端不会进入已提交的计分板状态，管理员可以退回手动编辑界面，手工录入各玩家击杀、死亡、助攻、ADR 等字段。

这是一种**保守降级**：宁可返回人工录入界面，也不接受空数据或低质量识别结果作为正式数据。

### 版本与并发失败

- 版本不一致：抛出冲突，管理员需重新读取计分板，再进行保存。
- 同一 `operationId` 复用：抛出差错并在服务端拒绝写入。
- 登录身份发生变化：禁止提交，必须重新读取快照。
- 回放检查失败：说明原操作的目标地图、动作或载荷摘要不匹配，不应重用编号。

```mermaid
stateDiagram-v2
    [*] --> 输入校验
    输入校验 --> 请求上游 : 图片合法
    输入校验 --> 重新上传 : 编码或签名错误
    请求上游 --> 解析结果 : HTTP 成功
    请求上游 --> 重试或报告 : 鉴权、限流、超时、网络
    解析结果 --> 草稿编辑 : 存在有效玩家行
    解析结果 --> 报告失败 : 空响应、JSON 失败、全行拒绝
    草稿编辑 --> 版本检查
    版本检查 --> 提交回执 : 版本一致
    版本检查 --> 重新读取 : 版本不一致
    提交回执 --> 完成
    完成 --> [*]
```

**图表来源**
- [src/lib/ocr/index.ts:19-53](file://src/lib/ocr/index.ts#L19-L53)
- [src/lib/ocr/siliconflow.ts:201-592](file://src/lib/ocr/siliconflow.ts#L201-L592)
- [src/lib/ocr/scoreboard-receipts.ts:18-94](file://src/lib/ocr/scoreboard-receipts.ts#L18-L94)
- [src/lib/ocr/scoreboard-recovery.ts:1-73](file://src/lib/ocr/scoreboard-recovery.ts#L1-L73)
- [src/actions/player-stats.ts:100-200](file://src/actions/player-stats.ts#L100-L200)

**本节来源**
- [src/lib/ocr/errors.ts:1-88](file://src/lib/ocr/errors.ts#L1-L88)
- [src/lib/ocr/index.ts:19-53](file://src/lib/ocr/index.ts#L19-L53)
- [src/lib/ocr/siliconflow.ts:201-592](file://src/lib/ocr/siliconflow.ts#L201-L592)
- [src/actions/player-stats.ts:100-200](file://src/actions/player-stats.ts#L100-L200)

## 常见问题排查

### 问题一：图片尺寸超出预算

**典型症状：**

- 前端提示图片或 Base64 过长。
- 后端抛出 `invalid_image_encoding` 或 `invalid_image_signature`。
- `meta.configurationRequired` 为假，因为它属于输入验证类错误。

**根本原因：**

- 原始图片大于 7 MiB。
- Base64 长度超过 `4 × ceil(7 MiB / 3)`。
- 图片不符合 JPEG、PNG 或 WebP 签名。
- 客户端 MIME 与实际文件头不一致。

**处理建议：**

1. 前端用 canvas 或图片转换组件压缩分辨率。
2. 裁剪掉记分板外多余区域。
3. 确保使用 JPEG、PNG 或 WebP。
4. 不要信任客户端 MIME，始终在服务端重新检查文件头。
5. 观察请求日志中的 `imageBytes`、`mimeType` 和 `imageDigest`。

**相关测试：**  
`tests/unit/ocr-input-budget.test.ts` 用于保护输入体积约束。

**本节来源**
- [src/lib/ocr/input-contract.ts:1-11](file://src/lib/ocr/input-contract.ts#L1-L11)
- [src/lib/ocr/index.ts:19-53](file://src/lib/ocr/index.ts#L19-L53)
- [src/lib/ocr/siliconflow.ts:201-230](file://src/lib/ocr/siliconflow.ts#L201-L230)

### 问题二：文本识别结果为空

**典型症状：**

- 响应 HTTP 成功，但 `players` 为空。
- 抛出 `empty_players`。
- 或抛出 `invalid_result_shape`、`missing_players`。
- 或抛出 `invalid_model_json`。

**根本原因：**

- 记分板截图模糊、分辨率过低或裁剪不完整。
- 模型返回了非 JSON 正文。
- Markdown 围栏清理后仍无法解析。
- JSON 存在但未包含数组或 `players`。
- 每行缺少昵称，导致被宽松校验拒绝。
- 返回行数为 0，或未包含至少一行有效昵称。

**处理建议：**

1. 使用官方平台截图而非二次压缩图片。
2. 确保 10 行数据完整。
3. 不要裁剪掉队名或列标题。
4. 查看诊断日志中的 `count`、`rowIndex`、`reason` 和 `emptyNameRows`。
5. 若 JSON 结构异常，检查上游是否因内容过滤返回 `content_filter` 或 `tool_calls`。
6. 如始终返回空行，改用手工录入。

**相关测试：**  
`tests/unit/ocr-response-failure.test.ts` 用于覆盖上游响应异常场景。

**本节来源**
- [src/lib/ocr/siliconflow.ts:281-430](file://src/lib/ocr/siliconflow.ts#L281-L430)
- [src/lib/ocr/siliconflow.ts:431-592](file://src/lib/ocr/siliconflow.ts#L431-L592)

### 问题三：网络超时与 429 限流

**典型症状：**

- 长时间无响应。
- 出现 `request_timeout`、`response_timeout`。
- 出现 `rate_limited` 或 `quota_exceeded`。
- 响应摘要中 `outputWhitespacePercent` 较高或 `completionTokens` 与 `promptTokens` 异常。

**根本原因：**

- 图片过大导致请求体和网络传输增加。
- 上游算力紧张。
- 账号达到配额。
- 180 秒超时会主动中止连接。

**处理建议：**

1. 首次失败后可用有限次数和指数退避重试。
2. 将重复大图压缩后再提交。
3. 检查上游账号额度。
4. 监控 `provider.siliconflow.request_started`、`response_received` 和 `result` 三个遥测事件。
5. 若是认证问题，请先修复 `SILICONFLOW_API_KEY`，不要把错误当成普通网络问题无限重试。

**本节来源**
- [src/lib/ocr/siliconflow.ts:256-380](file://src/lib/ocr/siliconflow.ts#L256-L380)
- [src/lib/ocr/siliconflow.ts:281-330](file://src/lib/ocr/siliconflow.ts#L281-L330)

### JSON 示例

由于模型输出可能返回两种布局，解析器同时接受以下两种结构：

**第一种：顶层玩家数组**

```json
{
  "players": [
    ["Zyw", 12, 8, 4, 45, 2, 1, 0, 91.3, 14.2, 1.27, 11.0],
    ["nobody", 9, 10, 6, 20, 1, 0, 1, 73.1, 10.8, 0.99, 8.4]
  ]
}
```

**第二种：嵌套 players 对象**

```json
{
  "players": [
    ["Zyw", 12, 8, 4, 45, 2, 1, 0, 91.3, 14.2, 1.27, 11.0]
  ]
}
```

若模型输出 Markdown 围栏，解析器会移除常见标记：

```text
```json
{"players":[...]}
```
```

如果字段丢失，应填 null，不能省略位置。例如 `null` 占位的击杀列仍能保持列索引对齐。

**本节来源**
- [src/lib/ocr/siliconflow.ts:19-42](file://src/lib/ocr/siliconflow.ts#L19-L42)
- [src/lib/ocr/siliconflow.ts:60-99](file://src/lib/ocr/siliconflow.ts#L60-L99)
- [src/lib/ocr/types.ts:1-59](file://src/lib/ocr/types.ts#L1-L59)

## 结论

OCR 与 SiliconFlow 集成采用“严格输入边界 + 宽松结果容错 + 保守降级到手工录入”的设计思路。它在三个方面特别谨慎：

1. **输入边界**：图片编码、签名、MIME、长度和大小全部在服务端再次校验。
2. **诊断边界**：异常链只取出有限的标量字段，并对密钥、URL 和大数据做脱敏。
3. **数据边界**：OCR 只生成草稿和回执摘要，真正的比赛数据通过版本摘要、载荷摘要和操作编号共同保障。

对于运维人员和办赛人员来说，最实用的操作要点是：

- 先在服务器环境中确认 `SILICONFLOW_API_KEY`、`SILICONFLOW_API_URL` 和 `SILICONFLOW_MODEL`。
- 上传前压缩记分板截图。
- 遇到鉴权或额度失败时，不要频繁重复提交。
- 遇到空结果或全部行被拒绝时，退回手工录入，不要用空 OCR 数据继续推进。
- 若计分板提交报冲突，应先重新读取当前版本摘要，再重新提交。
- 排查问题时，结合 `requestId`、HTTP 状态码、`phase`、`reason`、`diagnostics` 和遥测事件进行定位。

这套分层设计使得 OCR 上游暂时不可用时，业务不会静默地写入错误数据，而是明确暴露为可重试的错误或人工可编辑的草稿。