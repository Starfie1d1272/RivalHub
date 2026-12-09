# 赛后导入与赛果更正（OCR / DAK Demo）

<cite>
**本文档引用的文件**
- [src/lib/ocr/index.ts](file://src/lib/ocr/index.ts)
- [src/lib/ocr/types.ts](file://src/lib/ocr/types.ts)
- [src/lib/ocr/input-contract.ts](file://src/lib/ocr/input-contract.ts)
- [src/lib/ocr/siliconflow.ts](file://src/lib/ocr/siliconflow.ts)
- [src/lib/ocr/errors.ts](file://src/lib/ocr/errors.ts)
- [src/lib/ocr/diagnostics.ts](file://src/lib/ocr/diagnostics.ts)
- [src/lib/ocr/scoreboard-version.ts](file://src/lib/ocr/scoreboard-version.ts)
- [src/lib/ocr/scoreboard-recovery.ts](file://src/lib/ocr/scoreboard-recovery.ts)
- [src/lib/demo-integration/submit.ts](file://src/lib/demo-integration/submit.ts)
- [src/lib/demo-integration/read.ts](file://src/lib/demo-integration/read.ts)
- [src/lib/demo-integration/archive.ts](file://src/lib/demo-integration/archive.ts)
- [src/lib/demo-integration/validation.ts](file://src/lib/demo-integration/validation.ts)
- [src/lib/demo-integration/semantic-profile.ts](file://src/lib/demo-integration/semantic-profile.ts)
- [src/lib/demo-integration/pairing.ts](file://src/lib/demo-integration/pairing.ts)
- [src/lib/demo-integration/review.ts](file://src/lib/demo-integration/review.ts)
- [src/lib/demo-integration/revision.ts](file://src/lib/demo-integration/revision.ts)
- [src/lib/demo-integration/metadata.ts](file://src/lib/demo-integration/metadata.ts)
- [src/lib/demo-integration/scoreboard.ts](file://src/lib/demo-integration/scoreboard.ts)
- [src/lib/demo-integration/stage-projection.ts](file://src/lib/demo-integration/stage-projection.ts)
- [src/lib/demo-integration/promotion.ts](file://src/lib/demo-integration/promotion.ts)
- [src/lib/demo-integration/revalidation.ts](file://src/lib/demo-integration/revalidation.ts)
- [src/lib/postmatch/service.ts](file://src/lib/postmatch/service.ts)
- [src/actions/postmatch.ts](file://src/actions/postmatch.ts)
- [src/lib/revalidation.ts](file://src/lib/revalidation.ts)
</cite>

## 目录

1. [引言](#引言)
2. [项目结构](#项目结构)
3. [核心组件](#核心组件)
4. [架构总览](#架构总览)
5. [详细组件分析](#详细组件分析)
6. [依赖关系分析](#依赖关系分析)
7. [性能考量](#性能考量)
8. [故障排查指南](#故障排查指南)
9. [结论](#结论)

## 引言

RivalHub 的“赛后导入与赛果更正”由两条互补链路构成：

- **OCR 计分板读取链路**：用户上传一张比赛记分板截图，系统通过 OCR 提供者提取玩家击杀、死亡、助攻、爆头率、ADR、Rating 等数据，写入 `match_player_stats`，并通过内容版本摘要保证幂等与并发安全。
- **DAK Demo 证据链路**：外部 DAK Studio 提交一份赛事证据（Demo Evidence + Research ZIP），系统校验其对比赛目标的引用一致性，自动确认或进入人工审核，最终把回合事实、选手统计投影到 RivalHub 主表。

本文覆盖 OCR 抽象与 SiliconFlow 实现、解析失败降级与恢复、DAK Demo 的提交/只读归档/校验/语义画像/对位信息、人工审核与修订流水线、元数据与阶段投影，以及失效与重新验证路径，并给出上传计分板照片落库的最终路径和字段示例，同时说明分辨率过大、无人脸、文字倾斜等常见 OCR 失败原因。

## 项目结构

该功能分布在三个相邻层次：

```mermaid
graph TB
    subgraph "OCR 层"
        OCRIndex["ocr/index.ts<br/>入口与输入校验"]
        OTypes["ocr/types.ts<br/>PlayerRow / ScoreboardResult"]
        OInput["ocr/input-contract.ts<br/>预算与 MIME 契约"]
        OSF["ocr/siliconflow.ts<br/>SiliconFlow 提供者"]
        OErr["ocr/errors.ts<br/>OCRFailure 与提示"]
        ODia["ocr/diagnostics.ts<br/>诊断投影"]
        OVsn["ocr/scoreboard-version.ts<br/>版本摘要"]
        ORecov["ocr/scoreboard-recovery.ts<br/>待回执持久化"]
    end

    subgraph "DAK Demo 集成层"
        Submit["demo-integration/submit.ts<br/>证据提交"]
        Read["demo-integration/read.ts<br/>只读投影"]
        Archive["demo-integration/archive.ts<br/>Research ZIP 归档"]
        Validate["demo-integration/validation.ts<br/>目标合法性校验"]
        Profile["demo-integration/semantic-profile.ts<br/>语义画像"]
        Pairing["demo-integration/pairing.ts<br/>连接授权与权限"]
        Review["demo-integration/review.ts<br/>人工审核"]
        Revision["demo-integration/revision.ts<br/>证据版本摘要"]
        Meta["demo-integration/metadata.ts<br/>元数据选择器"]
        SBoard["demo-integration/scoreboard.ts<br/>计分板列映射"]
        StageProj["demo-integration/stage-projection.ts<br/>阶段投影"]
        Promote["demo-integration/promotion.ts<br/>推进与线粒追踪"]
        Reval["demo-integration/revalidation.ts<br/>重新验证"]
    end

    subgraph "赛后任务层"
        PostSvc["postmatch/service.ts<br/>解说明细/录像/提交"]
        PostAction["actions/postmatch.ts<br/>Server Action"]
        RevAll["lib/revalidation.ts<br/>缓存失效聚合"]
    end

    OCRIndex --> OSF
    OSF --> OErr
    OSF --> ODia
    OCRIndex --> OInput
    OCRIndex --> OTypes
    OVsn --> OErr
    ORecov --> OErr

    Submit --> Validate
    Submit --> Revision
    Submit --> Promote
    Submit --> Meta
    Submit --> Profile
    Submit --> Pairing

    Archive --> Pairing
    Review --> Reval
    Review --> Validation
    Review --> Revision
    Promotion --> SBoard
    Promotion --> Revision
    Promotion --> Promote

    Read --> StageProj
    Read --> Revision
    Read --> Profile
    Read --> Meta

    PostAction --> PostSvc
    PostAction --> RevAll
```

图表来源
- [src/lib/ocr/index.ts:1-54](file://src/lib/ocr/index.ts#L1-L54)
- [src/lib/ocr/siliconflow.ts:1-60](file://src/lib/ocr/siliconflow.ts#L1-L60)
- [src/lib/demo-integration/submit.ts:1-60](file://src/lib/demo-integration/submit.ts#L1-L60)
- [src/lib/demo-integration/archive.ts:1-40](file://src/lib/demo-integration/archive.ts#L1-L40)
- [src/lib/demo-integration/review.ts:1-40](file://src/lib/demo-integration/review.ts#L1-L40)
- [src/actions/postmatch.ts:1-40](file://src/actions/postmatch.ts#L1-L40)

章节来源
- [src/lib/ocr/index.ts:1-54](file://src/lib/ocr/index.ts#L1-L54)
- [src/lib/demo-integration/submit.ts:1-60](file://src/lib/demo-integration/submit.ts#L1-L60)
- [src/actions/postmatch.ts:1-40](file://src/actions/postmatch.ts#L1-L40)

## 核心组件

### OCR 接入抽象

`ocr/index.ts` 定义了唯一的客户端导出入口 `extractScoreboardFromBase64`，它承担三件事：

1. 拒绝不可信上游：要求 base64 非空、长度不超过 `OCR_MAX_ENCODED_LENGTH`、能被标准 Base64 解码还原，否则抛出 `OCRFailure("image", "image", "invalid_image_encoding")`。
2. 校验图片签名：PNG 必须匹配固定魔数前 8 字节；JPEG 必须以 `FF D8 FF` 开头；WebP 必须以 `RIFF` 开头且第 9 至 12 字节为 `WEBP`，否则抛出 `invalid_image_signature`。
3. 委派给已注册提供者：通过 `getOCRProvider()` 在提供者表中查找，默认 `siliconflow`，未配置时抛出 `unsupported_provider`。

`ocr/types.ts` 定义两个行级 Schema：

| 组件 | 作用 | 约束特点 |
| --- | --- | --- |
| `playerRowSchema` | 严格版 | 数值为非负整数或非负浮点，带业务上下限（如 `hsPercent ∈ [0,100]`，`we ∈ [0,16]`） |
| `playerRowLenientSchema` | 宽松版 | 所有数值字段统一走 `numOrNull`，无法转换即 `null`，仅要求 `perfectName` 非空 |
| `ocrResponseSchema` | 顶层响应 | 仅校验 `players` 是 1 至 20 个元素的数组，逐行校验下放到提供者实现 |
| `PlayerRowOCR` | 类型别名 | 源自宽松 Schema |
| `ScoreboardOCRResult` | 结果形状 | `{ players: PlayerRowOCR[] }` |
| `OCRProvider` | 接入接口 | `{ name, extract(base64Image, mimeType): Promise<ScoreboardOCRResult> }` |

`ocr/input-contract.ts` 给出浏览器与服务端共享的预算约束：最大原始图像 7 MiB，Base64 上限为 `4 * ceil(7MiB/3)`，约 9.34 MiB，从而在服务端 Action 10 MiB 载荷上限内保留信封开销。允许格式限定为 `image/jpeg`、`image/png`、`image/webp`。

章节来源
- [src/lib/ocr/index.ts:1-54](file://src/lib/ocr/index.ts#L1-L54)
- [src/lib/ocr/types.ts:1-59](file://src/lib/ocr/types.ts#L1-L59)
- [src/lib/ocr/input-contract.ts:1-11](file://src/lib/ocr/input-contract.ts#L1-L11)

### SiliconFlow 实现

`ocr/siliconflow.ts` 实现 `OCRProvider`，关键点如下：

- 系统提示强制模型返回紧凑 JSON 结构 `{"players":[[...]]}`，每行严格按截图列序输出 12 个值：昵称、击杀、死亡、助攻、爆头率、首杀、多杀、残局、ADR、RWS、Rating、WE。
- 对于 Qwen3.5 系列模型启用 `enable_thinking = false`，并把温度设为 0.7、`top_p = 0.8`、`top_k = 20`，以平衡稳定性与吞吐。
- `expandPlayerRow` 将长度为 12 的数组转为对象键；若长度不是 12 则直接丢弃该行，避免错位列污染后续字段。
- `extractPlayersArray` 支持顶层数组、`obj.players` 与 `data.players` 三种布局，不识别其它结构则抛出 `invalid_result_shape`。
- `extractJson` 先剥离 Markdown 代码块标记，再尝试整体解析；失败时回退一次正则兜底匹配首个 `{ ... }`，全部失败才报 `invalid_model_json`。
- 网络错误通过 `readFailureReason` 归一化为可展示原因，并按 HTTP 状态区分：401 → `invalid_credentials`，403 → `permission_denied`，429 中如果响应体包含额度相关文本则为 `quota_exceeded`，5xx → `upstream_failure`，`response_format` 被拒绝时为 `response_format_rejected`，图片解码失败为 `invalid_image`。
- 超时通过 `AbortController` 按剩余毫秒切分，超时后抛出 `request_timeout`。
- 异常详情经 `diagnostics.ts` 上溯最多 6 层原型链，剥离 URL、密钥与长 base64 数据段，保留名称、错误码与消息三段式诊断。

章节来源
- [src/lib/ocr/siliconflow.ts:1-200](file://src/lib/ocr/siliconflow.ts#L1-L200)

### 计分板版本识别

`ocr/scoreboard-version.ts` 提供两类内容摘要，用于幂等改写：

| 函数 | 输入 | 输出 | 用途 |
| --- | --- | --- | --- |
| `scoreboardVersion` | `mapId` + `rows` | 64 位十六进制摘要 | 比较同一地图的玩家统计快照是否变化 |
| `scoreboardPayloadDigest` | `mapId` + `operation` + `command` + rows | 64 位十六进制摘要 | 比较一次“保存/清除”命令的预期版本、演员与候选行 |

摘要内部会把对象的所有 key 做字典序稳定排序，因此即使服务端顺序不同也不影响哈希相等性；`verifiedAtExact`/`createdAtExact` 通过 PostgreSQL `extract(epoch)` 取文本秒精度，规避 JS Date 毫秒差异带来的误判。

章节来源
- [src/lib/ocr/scoreboard-version.ts:1-54](file://src/lib/ocr/scoreboard-version.ts#L1-L54)

### 回执记录

`ocr/scoreboard-recovery.ts` 用浏览器 `localStorage` 暂存“待执行”的操作定位符，而非截图草稿或凭据：

- `rememberScoreboardOperation` 先把 `expectedActor === actorScope` 断言通过后写入键 `rivalhub:scoreboard-operation:v1:${mapId}:${actorScope}:${operationId}`。
- `readPendingScoreboardOperation` 反向扫描键前缀，逐字段检查 UUID 格式、`expectedVersion` 必须是 64 位十六进制、`operation` 只能是 `save` 或 `clear`，任一失败返回 `null`。
- `forgetScoreboardOperation` 负责清理，捕获异常以避免破坏既有提交状态。

这种“仅持久化定位符”的设计让刷新标签页后仍可重试操作，而不会泄露大体积凭证或图片。

章节来源
- [src/lib/ocr/scoreboard-recovery.ts:1-73](file://src/lib/ocr/scoreboard-recovery.ts#L1-L73)

### 解析失败降级与恢复

`ocr/errors.ts` 把失败分成七类原因词根，并在构造时计算 `retryable`：

| kind | retryable | 典型 phase |
| --- | --- | --- |
| `configuration` | 否 | configuration |
| `authentication` | 否 | configuration |
| `rate_limit` | 是 | request / response |
| `network` | 是 | request |
| `timeout` | 是 | request |
| `upstream` | 是 | response / json_parse / shape |
| `image` | 否 | image |

对外暴露的 `presentOCRFailure` 把 `image` 类转换为 `VALIDATION_FAILED`，其余归入 `OCR_UNAVAILABLE`；当原因是 `output_truncated` 时会给出专门的提示文案，并在元数据中标注 `configurationRequired`。

错误链由构造函数沿 `cause` 向上拼接，最多保留 4 级；`diagnostics` 切片到 8 条，防止把原始异常或响应体作为错误传播出去。

章节来源
- [src/lib/ocr/errors.ts:1-88](file://src/lib/ocr/errors.ts#L1-L88)
- [src/lib/ocr/diagnostics.ts:1-82](file://src/lib/ocr/diagnostics.ts#L1-L82)

## 架构总览

```mermaid
sequenceDiagram
    participant 前端 as "管理界面/DAK Studio"
    participant Action as "Server Action"
    participant OCR as "ocr/index.ts"
    participant Provider as "ocr/siliconflow.ts"
    participant Version as "ocr/scoreboard-version.ts"
    participant DB as "PostgreSQL"

    前端->>Action: 提交 base64 计分板
    Action->>Action: Zod 参数校验
    Action->>OCR: extractScoreboardFromBase64(image, mime)
    OCR->>OCR: 检查编码长度/模 4/签名
    OCR->>Provider: provider.extract(base64, mime)
    Provider->>Provider: 调用 Chat Completions
    Provider-->>OCR: ScoreboardOCRResult 或 OCRFailure
    OCR-->>Action: players 列表
    Action->>Version: scoreboardPayloadDigest(mapId, op, cmd, rows)
    Version->>DB: SELECT FOR UPDATE match_player_stats
    DB-->>Version: 现有行与精确时间戳
    Version->>Version: 比较摘要决定是否跳过
    Action->>DB: INSERT/UPDATE match_player_stats
    Action->>DB: 写入审计日志
    Action-->>前端: 成功或结构化失败
```

图表来源
- [src/lib/ocr/index.ts:20-54](file://src/lib/ocr/index.ts#L20-L54)
- [src/lib/ocr/siliconflow.ts:120-190](file://src/lib/ocr/siliconflow.ts#L120-L190)
- [src/lib/ocr/scoreboard-version.ts:28-54](file://src/lib/ocr/scoreboard-version.ts#L28-L54)

## 详细组件分析

### DAK Demo 提交（submit.ts）

`submitRivalHubEvidence` 是当前证据提交的主流程，其步骤依次为：

1. 用 `parseSubmission` 反序列化并校验 Demo Evidence V1，校验失败转为 `VALIDATION_FAILED`，其中携带解析器原错误。
2. 校验幂等键长度在 8–200 之间。
3. 加写锁 `lockGameplayIdentityWriteInTx`。
4. 获取当前 DAK 连接 `requireCurrentDakPairingInTx`，再次校验赛季范围。
5. 对目标地图 Demo 线粒取排他事务锁。
6. 若提供幂等键，按 `idempotencyKey` 查询并比对 `demoSha256` 与 payload 摘要，重复使用则抛错。
7. `validateEvidenceForTarget` 加载并校验目标比赛、地图、首发名单、图序、StageRun、QA 指标与回合比分。
8. `resolveDemoImportLineageInTx` 判断是否存在相同 content、已确认的不同 Demo，决定冲突处理策略。
9. 同内容情况下：若已是 `confirmed` 则保持网站接受并更新 issues；若是 `needs_attention` 且新校验无问题则自动推进；否则只更新 issues 摘要。
10. 新内容写入 `match_demo_imports`，根据 issues 数量判定 `confirmed` 或 `needs_attention`。

返回值 `EvidenceSubmissionResponse` 包含 `status`、`importId`、`matchMapId`、`demoSha256` 与 `issues`；只有实际发生状态变更或目标需要无效时才附带 `pendingMatchId`，用于让前端知道对应比赛是否需要重新验证。

章节来源
- [src/lib/demo-integration/submit.ts:1-200](file://src/lib/demo-integration/submit.ts#L1-L200)

### 只读读取（read.ts）

`read.ts` 负责把数据库中的比赛、队伍、阶段与最新 Demo 导入合并为 RivalHub 远端视图：

- `projectDemoStatus` 根据 `map.completedAt` 与双方得分判定初始状态，再把最新 Demo 的状态与语义画像组合为 `finished_pending_demo`、`demo_processing`、`synced`、`needs_attention` 等。
- `selectCurrentDemoImport` 找出当前语义画像且非 `superseded` 的记录；`selectCurrentConfirmedDemoImport` 则进一步限定为已确认，供公开统计与下载消费。
- `isConfirmedDemoImportStale` 通过 `validatedRevision` 对比当前证据版本，判断历史已确认记录是否过期。
- `needsDemoImportReview` 告诉上层是否需要显示人工审核入口。
- `currentImportReceipt` 返回可供展示的最新导入记录指针。
- `projectPlayer` 过滤掉不符合 17 位 Steam64 格式的选手，名称优先取公开展示名，回退到 steam64。

章节来源
- [src/lib/demo-integration/read.ts:1-200](file://src/lib/demo-integration/read.ts#L1-L200)

### 归档（archive.ts）

归档入口要求请求为 `Content-Type: application/zip`，并校验四个头部：

| 头部 | 含义 |
| --- | --- |
| `x-demo-sha256` | 原始 Demo 文件的 SHA-256 |
| `x-archive-sha256` | Research ZIP 本体摘要 |
| `x-schema-version` | `cs2-demo-format/3.0` 或 `3.1` |
| `x-exporter-version` | 发布者版本号，1–64 字符 |

正文读取限制为 10 MiB、30 秒超时；收到 `body_timeout` 返回 408，超负荷返回 413。ZIP 魔数必须匹配，且对整体会话计算摘要后比对头部字段。

`storeDemoArchive` 在事务内：

1. 以 `importId` 取 `for("key share")` 拿到所属赛季与地图。
2. 校验该 Demo 的 SHA-256 一致。
3. 用 `onConflictDoNothing` 插入 `match_demo_archives`，返回 `stored` 或复用已有行。
4. 成功写入时记审计日志，记录 `archiveSha256` 与 `byteSize`。
5. 冲突时若摘要不同则返回 409 明确拒绝覆盖。

`loadArchivedMapIds` 提供批量存在性查找，且不加载二进制体。

章节来源
- [src/lib/demo-integration/archive.ts:1-132](file://src/lib/demo-integration/archive.ts#L1-L132)

### 校验（validation.ts）

`validation.ts` 的核心产出是 `CanonicalTarget` 与 `CanonicalValidationResult`：

| 校验项 | 失败码 | 关键规则 |
| --- | --- | --- |
| 语义画像非当前 | `UNSUPPORTED_SEMANTIC_PROFILE` | 必须等于 `dak-stable/3` |
| 阶段不匹配 | `TARGET_STAGE_MISMATCH` | `stageKey` 与比赛 `stage` 一致 |
| StageRun 变化 | `TARGET_STAGE_RUN_MISMATCH` | `stageRunId` 与 `majorStageRunId` 一致 |
| 图序变化 | `TARGET_MAP_ORDER_MISMATCH` | `mapOrder` 不变 |
| 地图变化 | `TARGET_MAP_MISMATCH` | `expectedMapName` 与 `mapName` 一致 |
| 参赛队变化 | `TARGET_ENTRY_MISMATCH` | `entryAId`/`entryBId` 不变 |
| 比分缺失 | `MAP_RESULT_MISSING` | `scoreA`/`scoreB`/`completedAt` 均需完成 |
| QA 失败 | `DAK_QA_FAILED` | `quality.qa.ok` 必须为 true |
| 回合比分不一致 | `SCORE_MISMATCH` | `sourceFacts.rounds` 汇总与 `scoreA/B` 一致 |
| teamMaps 汇总不一致 | `SUMMARY_SCORE_MISMATCH` | `summaries.teamMaps` 与比分一致 |
| 首发用户重复 | `ROSTER_USER_DUPLICATE` | `userId` 唯一 |
| Steam64 重复 | `ROSTER_STEAM64_DUPLICATE` | 同一 `steam64` 不得指向多人 |
| 人数不符 | `ROSTER_SIZE_MISMATCH` | `participants.length` 必须等于首发人数 |

`hasConfirmableParticipantIdentityIssue` 可以检测某个 Steam64 是否在问题列表里存在可确认身份缺口，这为人工确认提供了精确入口。

`CanonicalTargetUnavailableError` 是显式的“目标不可用”信号，区别于任意依赖读取失败；调用方可把它当作业务发现而非异常。

章节来源
- [src/lib/demo-integration/validation.ts:1-200](file://src/lib/demo-integration/validation.ts#L1-L200)

### 语义画像（semantic-profile.ts）

语义画像是一个极小的演进开关，当前有效值为 `dak-stable/3`，已退役的是 `dak-stable/1` 与 `dak-stable/2`。退役画像仍可通过只读接口读取，但不能重新确认——这条语义决定了导入记录能否从 `needs_attention` 推进到 `confirmed`。

章节来源
- [src/lib/demo-integration/semantic-profile.ts:1-17](file://src/lib/demo-integration/semantic-profile.ts#L1-L17)

### 对位信息（pairing.ts）

`pairing.ts` 维护 DAK 与 RivalHub 之间的连接生命周期：

1. `startDakPairing(origin)` 生成随机 poll token，创建意图并返回授权地址；旧的已过期但未绑定的意图会被定期清理。
2. `authorizeDakPairing(pairingId, authorization)` 在浏览器端确认后写入 `dak_pairings`，用 `hashOpaque(pollTokenHash)` 隐藏原始凭证，仅保存令牌哈希与派生的 `tokenHash`。
3. `requireCurrentDakPairingInTx(tx, pairingId)` 在事务内读取 `userId`、核验账号状态与赛季管理员授予，再把全局 `*` 扩大为交集后的赛季列表。
4. `revokeUserDakPairingsInTx` 批量撤销指定用户的活跃连接。

访问令牌形式为 `rh_dak_<intentId>_<pairingProof>`，浏览器只会得到 `pairingId`，原始凭证永不离开等待进程。

```mermaid
flowchart TD
    Start(["开始配对"]) --> Normalize["规范化 Origin"]
    Normalize --> Gen["生成 poll token 与 expiresAt"]
    Gen --> CleanOld["清理已过期且未绑定的意图"]
    CleanOld --> InsertIntent["写入意图记录"]
    InsertIntent --> ReturnURL["返回 pairingId 与 authorizeUrl"]
    ReturnURL --> Browser["浏览器打开授权页面"]
    Browser --> Confirm["用户授权并回调"]
    Confirm --> VerifyIntent["校验意图存在且未过期"]
    VerifyIntent --> Hash["写入 tokenHash 与 scopes"]
    Hash --> Ready(["连接就绪"])
```

图表来源
- [src/lib/demo-integration/pairing.ts:60-130](file://src/lib/demo-integration/pairing.ts#L60-L130)

章节来源
- [src/lib/demo-integration/pairing.ts:1-200](file://src/lib/demo-integration/pairing.ts#L1-L200)

### 人工审核与修订流水线（review.ts 与 revision.ts）

#### 人工审核 review.ts

`confirmStoredDemoParticipantIdentityInTx` 是唯一能修正 Demo 参与者身份的路径，其前提条件非常严格：

1. `observedSteam64` 必须匹配 17 位数字。
2. 记录必须处于 `needs_attention` 且为当前语义画像。
3. 该 Steam64 必须确实出现在本次导入的 `participants` 中。
4. 目标必须已通过完整校验。
5. 所选 `eventRosterMemberId` 必须在比赛首发名单内。
6. Demo 中报告的一方必须与选手所在队伍一致。
7. 若当前已有决议但不是目标用户，则返回冲突错误，不得静默覆盖。
8. 若不存在可用决议，则在 `provenance = "admin_confirmed_alternate"` 下新建一条 `user_gameplay_steam_ids` 记录，关联 `sourceImportId` 与 `actorId`。

审核前先通过 `readStoredEvidence` 逐项核对九处元数据字段（payload 摘要、Demo SHA、赛季/比赛/地图、契约/画像/分析版本、证据版本），任一处不等都会抛出带 `cause` 的 `VALIDATION_FAILED`。

#### 修订 revision.ts

`buildEvidenceRevisionForTarget` 是“网站当前上下文快照”，与提交的 immutable snapshot 概念分开。它把比赛关键属性与当前首发名单排序后计算 SHA-256；对于已完成地图，即便系列赛稍后结束，也固定使用 `finished` 以保证历史导入继续有效。

`getValidatedDemoRevision` 的语义是：若已显式验证过就返回 `validatedRevision`，否则仅在 `status === "confirmed"` 时回退到 `evidenceRevision`。这个分支让旧写入器仍能在兼容期内命中。

`sha256Json` 使用相同的稳定化策略，确保存储摘要与运行时摘要始终对齐。

章节来源
- [src/lib/demo-integration/review.ts:1-200](file://src/lib/demo-integration/review.ts#L1-L200)
- [src/lib/demo-integration/revision.ts:1-119](file://src/lib/demo-integration/revision.ts#L1-L119)

### 元数据、计分板与阶段投影（metadata.ts、scoreboard.ts、stage-projection.ts）

| 模块 | 职责 |
| --- | --- |
| `metadata.ts` | `demoImportMetadataSelection` 列出工作流与目录读取所需的全部列，注释明确要求不要下载不可变证据实体 |
| `scoreboard.ts` | `dakStableScoreboardValues` 把 DAK 的球员-地图汇总投影到 8 列计分板字段，爆头率按击杀数保护除零，多杀由四档击杀数相加，ADR 按轮次求相对值 |
| `stage-projection.ts` | 把 `RoundRobin standings`、Swiss 瑞士轮模型与括号节点转换成远端阶段形态；`projectOfficialStage` 兼容历史官方阶段定义，但只为已知格式推导类型，不猜测孤儿阶段键 |

章节来源
- [src/lib/demo-integration/metadata.ts:1-33](file://src/lib/demo-integration/metadata.ts#L1-L33)
- [src/lib/demo-integration/scoreboard.ts:1-30](file://src/lib/demo-integration/scoreboard.ts#L1-L30)
- [src/lib/demo-integration/stage-projection.ts:1-106](file://src/lib/demo-integration/stage-projection.ts#L1-L106)

### 失效与重新验证（revalidation.ts）

`revalidateStoredDemoImportInTx` 是“后台主动重算”的统一入口，流程如下：

1. 按 `importId` 取 `matchMapId` 并以之锁住 Demo 线粒。
2. 以 `for("update")` 重读同一行，校验 `matchMapId` 未漂移。
3. 拒绝非当前语义画像与非 `needs_attention`/`confirmed` 状态。
4. `resolveDemoImportLineageInTx` 保证当前 ID 仍是活动提交，否则拒绝。
5. `parseStoredEvidence` 对磁盘中的 Evidence 做一次全量一致性复核，包括 payload 摘要、Demo SHA、契约三元组、证据版本、目标三项。
6. 任一问题直接落盘为 `needs_attention`。
7. 目标不可用且是 `CanonicalTargetUnavailableError` 时记录 `STORED_TARGET_INVALID`。
8. 完整运行 `validateCanonicalTarget`；出现冲突或缺口则落盘问题。
9. 若已是 `confirmed` 且 `validatedRevision` 已与当前环境一致，则直接返回 `confirmed`。
10. 否则走 `promoteDemoImportInTx`，用存储的证据快照与当前网站上下文一起绑定新版本。

该流程把“存储层完整性”与“在线上下文一致性”拆成两步，避免因事务中 SQL 报错而把伪造的业务问题持久化。

章节来源
- [src/lib/demo-integration/revalidation.ts:1-200](file://src/lib/demo-integration/revalidation.ts#L1-L200)

### 赛后任务（src/lib/postmatch/ 与 src/actions/postmatch.ts）

`src/lib/postmatch/service.ts` 提供基于事务的服务方法：

| 方法 | 前置约束 | 副作用 |
| --- | --- | --- |
| `addMatchCommentatorInTx` | 比赛需解锁；未满 2 人 | 插入 `match_commentators` 并写审计 |
| `claimMatchCommentaryInTx` | 状态为 `scheduled`/`in_progress` | 自我认领解说 |
| `cancelMatchCommentaryInTx` | 无活跃源头、无禁选进行、可编辑名单 | 删除解说，释放资源 |
| `removeMatchCommentatorInTx` | 名单可编辑 | 移除指定解说 |
| `setMatchVideoUrlInTx` | 已结束比赛 | 更新 `matches.videoUrl`，审计新增/替换/清空 |
| `submitPostMatchReportInTx` | — | 提交赛后报告 |

`actions/postmatch.ts` 是面向 Next.js Server Action 的薄封装层，统一做参数校验、管理员授权、事务边界包裹，并在成功时调用 `revalidateMatchPaths` 触发赛季与比赛页面缓存失效。若缓存失效失败，动作不会整体回滚，而是把 `refreshPending` 置为 `true` 以便 UI 提示延迟刷新。

可选 API 包括新增/认领/取消/移除解说、更新录像链接、提交赛后报告、撤回提交、增删改录像条目以及读取录像快照。

```mermaid
sequenceDiagram
    participant Admin as "管理员界面"
    participant Action as "actions/postmatch.ts"
    participant Service as "postmatch/service.ts"
    participant Cache as "lib/revalidation.ts"

    Admin->>Action: mutateMatchRecording({ matchId, command })
    Action->>Action: zod 判别 union 校验
    Action->>Service: mutateMatchRecordingInTx(matchId, command, actorId)
    Service->>Service: lockMatchForInspectionInTx
    Service->>Service: 按规则增删改录像条目
    Service->>Cache: revalidateMatchPaths(slug, matchId)
    Cache->>Cache: updateTag / expireTag 聚合
    Cache-->>Action: 完成或上报异常
    Action-->>Admin: ok 或 actionError
```

图表来源
- [src/actions/postmatch.ts:140-195](file://src/actions/postmatch.ts#L140-L195)
- [src/lib/revalidation.ts:170-191](file://src/lib/revalidation.ts#L170-L191)

章节来源
- [src/lib/postmatch/service.ts:1-200](file://src/lib/postmatch/service.ts#L1-L200)
- [src/actions/postmatch.ts:1-195](file://src/actions/postmatch.ts#L1-L195)
- [src/lib/revalidation.ts:1-191](file://src/lib/revalidation.ts#L1-L191)

## 依赖关系分析

```mermaid
graph LR
    Index["ocr/index.ts"] --> Types["ocr/types.ts"]
    Index --> Input["ocr/input-contract.ts"]
    Index --> Errors["ocr/errors.ts"]
    Index --> SF["ocr/siliconflow.ts"]
    SF --> Diagnostics["ocr/diagnostics.ts"]
    SF --> Errors

    Version["ocr/scoreboard-version.ts"] --> Errors
    Recovery["ocr/scoreboard-recovery.ts"] --> Errors

    Submit["demo-integration/submit.ts"] --> Validation["demo-integration/validation.ts"]
    Submit --> Revision["demo-integration/revision.ts"]
    Submit --> Promotion["demo-integration/promotion.ts"]
    Submit --> Metadata["demo-integration/metadata.ts"]
    Submit --> Profile["demo-integration/semantic-profile.ts"]
    Submit --> Pairing["demo-integration/pairing.ts"]

    Archive["demo-integration/archive.ts"] --> Pairing
    Archive --> Submit

    Review["demo-integration/review.ts"] --> Revalidation["demo-integration/revalidation.ts"]
    Review --> Validation
    Review --> Revision

    Promotion --> SBoard["demo-integration/scoreboard.ts"]
    Promotion --> Revision
    Revalidation --> RevalCore["demo-integration/revalidation.ts"]

    Read["demo-integration/read.ts"] --> StageProj["demo-integration/stage-projection.ts"]
    Read --> Profile
    Read --> Metadata

    PostSvc["postmatch/service.ts"] --> Auditing["audit/write"]
    PostAction["actions/postmatch.ts"] --> PostSvc
    PostAction --> CacheReval["lib/revalidation.ts"]
```

图表来源
- [src/lib/ocr/index.ts:1-54](file://src/lib/ocr/index.ts#L1-L54)
- [src/lib/demo-integration/submit.ts:1-60](file://src/lib/demo-integration/submit.ts#L1-L60)
- [src/lib/demo-integration/review.ts:1-40](file://src/lib/demo-integration/review.ts#L1-L40)
- [src/actions/postmatch.ts:1-40](file://src/actions/postmatch.ts#L1-L40)

依赖关系的关键结论：

- OCR 层自包含，仅提供 `extractScoreboardFromBase64`，不感知比赛与 Demo。
- DAK 集成各模块单向依赖：`submission → validation/revision/promotion`，`review → revalidation + validation`，`read → stage-projection`，没有循环引入。
- `promotions.ts` 是写入端汇聚点，因为它要同时落地回合事实、选手统计、审计与统计数据投影，因此集中持有 `scoreboard.ts` 与 `revision.ts`。
- 缓存失效完全下沉到 `lib/revalidation.ts`，Action 层只做透传，便于在路由处理器与 Server Action 间复用。

章节来源
- [src/lib/demo-integration/submit.ts:1-60](file://src/lib/demo-integration/submit.ts#L1-L60)
- [src/lib/demo-integration/promotion.ts:1-60](file://src/lib/demo-integration/promotion.ts#L1-L60)
- [src/lib/revalidation.ts:160-191](file://src/lib/revalidation.ts#L160-L191)

## 性能考量

1. **输入尺寸与编码成本**：OCR 最大原图为 7 MiB，Base64 会膨胀到约 9.34 MiB，客户端在上传前应尽可能裁剪与压缩，避免出现传输慢导致请求超时。
2. **远程调用的死锁风险**：SiliconFlow 调用使用 `AbortController` 并按 `deadline - performance.now()` 计算剩余毫秒，避免永久悬挂阻塞事件循环。
3. **只读路径避免加载大字段**：`metadata.ts` 的 `demoImportMetadataSelection` 明确排除 Payload 与二进制体；`loadArchivedMapIds` 只做匹配 Map 的存在性检查，不碰 archive body。
4. **哈希比较的代价**：`stableValue` 递归排序嵌套对象 key，适合导入证据与计分板行这种有限规模数据集，不适合无限列表。
5. **缓存失效去重**：`expirePublicTag` 接受 `seen` map 避免同一个 Tag 在同一调用栈被重复失效；统计数据失效还通过 `recordStatsInvalidation` 记录成功与失败计数，便于监控。
6. **并发保护**：DAK 导入使用 advisory 锁 `demo-map:<matchMapId>`，并且先取游戏身份写锁，再取比赛赛季锁，避免与线上比赛的修改形成死锁；`lockDemoImportLineageInTx` 显式处理了“目标尚不存在”的空线粒场景。

## 故障排查指南

### 上传计分板照片落库的最终路径与字段示例

一次完整的计分板上传从浏览器到数据库的典型路径为：

1. 前端把截图编码为 Base64，连同 MIME 类型进入 Server Action。
2. `actions/postmatch.ts` 或其他管理者 Action 先用 zod 校验参数。
3. 调用 `ocr/index.ts` 的 `extractScoreboardFromBase64`。
4. 内部完成 base64 合法性与 PNG/JPEG/WebP 魔数验证。
5. 转发到 SiliconFlow，取得紧凑 JSON 后做 `expandPlayerRow` 与宽松 Schema 校验。
6. 用 `scoreboardPayloadDigest` 计算预期版本。
7. 查询 `match_player_stats`，依据摘要决定是否增量更新或跳过。
8. 写入 `match_player_stats` 并记录审计日志。

落库字段示例如下：

| 字段 | 类型 | 取值规则 |
| --- | --- | --- |
| `map_id` | uuid | 来自当前地图 |
| `user_id` | uuid 或 null | 已实名玩家填用户 ID，否则留空 |
| `perfect_name` | text | 必填非空 |
| `kills` | integer | 非负整数或 null |
| `deaths` | integer | 非负整数或 null |
| `assists` | integer | 非负整数或 null |
| `hs_percent` | numeric | 0–100 或 null |
| `first_kills` | integer | 非负整数或 null |
| `multi_kills` | integer | 非负整数或 null |
| `clutches` | integer | 非负整数或 null |
| `adr` | numeric | 非负浮点或 null |
| `rws` | numeric | 非负浮点或 null |
| `rating_pro` | numeric | 非负浮点或 null |
| `we` | numeric | 0–16 或 null |
| `verified_at` | timestamp | 最近一次验证时间 |
| `created_at` | timestamp | 首次写入时间 |

如果同一地图的快照摘要未变化，建议直接跳过写入，避免无意义的审计噪音。

章节来源
- [src/lib/ocr/index.ts:20-54](file://src/lib/ocr/index.ts#L20-L54)
- [src/lib/ocr/types.ts:1-59](file://src/lib/ocr/types.ts#L1-L59)
- [src/lib/ocr/scoreboard-version.ts:1-54](file://src/lib/ocr/scoreboard-version.ts#L1-L54)

### 常见 OCR 失败原因

| 现象 | 最可能原因 | 对应的 error.kind / reason | 处理建议 |
| --- | --- | --- | --- |
| 文件超大 | 原始图片或 base64 超过预算 | `image` / `invalid_image_encoding` 或 `invalid_image_signature` | 压缩到 7 MiB 以内，或裁剪无关区域 |
| 画面中没有记分板 | 主体太小、遮挡或裁掉表格 | `upstream` / `shape` / `missing_players` | 确保画面包含完整十行表格 |
| 完全没有人脸/人物图标 | 截图只截取右上角分数条 | `upstream` / `shape` / `missing_players` | 重新截图，保留完整记分板区域 |
| 文字倾斜 | 摄像头拍屏角度偏差 | `upstream` / `json_parse` / `invalid_model_json` | 正对屏幕拍摄或裁剪后补传 |
| 模型输出多余对话 | 未强制 JSON 返回 | `upstream` / `json_parse` / `invalid_model_json` | 通过 `extractJson` 的 Markdown 剥离回退 |
| 输出被截断 | 请求耗时接近 deadline | `upstream` / `output_truncated` | 降低图片体积或提高超时预算 |
| 鉴权失败 | 环境变量或账号缺少额度 | `authentication` / `invalid_credentials` | 检查 OCR 配置与上游余额 |
| 频繁 429 | 上游限流或额度耗尽 | `rate_limit` / `quota_exceeded` 或 `rate_limited` | 降低并发、扩容额度或更换时段 |
| 上游 5xx | 第三方不稳定 | `upstream` / `upstream_failure` | 自动重试并由后端上报观测 |
| 明文图片进入错误体 | 上游把请求镜像到错误响应 | 由 `diagnostics.ts` 统一 `[REDACTED_DATA]` 掩盖 | 无需修复，诊断已脱敏 |

### 数据不一致排查清单

1. 先判断是存储层损坏还是在线上下文过时：优先运行 `revalidateStoredDemoImportInTx` 重新解析与校验。
2. 若返回 `STORED_PAYLOAD_HASH_MISMATCH` 或 `STORED_DEMO_HASH_MISMATCH`，说明磁盘证据与元数据不对应，属于底层损坏。
3. 若返回 `STORED_EVIDENCE_REVISION_MISMATCH` 或 `STORED_TARGET_MISMATCH`，通常是比赛资料被管理员改动后的正常老化。
4. 若 `CONTENT_CONFLICT` 出现，说明该地图已有一份已确认 Demo 使用了不同证据，必须由管理员显式解决，不得静默覆盖。
5. 若审核阶段返回 `GAMEPLAY_STEAM_CONFLICT_MESSAGE`，说明该 Steam64 已关联另一位选手，应先核对身份归属。

章节来源
- [src/lib/demo-integration/revalidation.ts:1-200](file://src/lib/demo-integration/revalidation.ts#L1-L200)
- [src/lib/demo-integration/review.ts:1-200](file://src/lib/demo-integration/review.ts#L1-L200)
- [src/lib/ocr/diagnostics.ts:1-82](file://src/lib/ocr/diagnostics.ts#L1-L82)

## 结论

RivalHub 的赛后导入体系把“模糊的人眼可读截图”与“严格的比赛目标引用”分层处理：

- OCR 只提供尽力而为的原始玩家行，所有业务约束留在下游 Schema 与 `match_player_stats` 写入路径；失败被收敛进 `OCRFailure` 的稳定分类与可脱敏诊断。
- DAK Demo 证据通过语义画像、证据版本摘要、目标合法性校验与回合/汇总比分双向核对，自动确认或退回人工审核；人工确认只能修正可证明的身份缺口，不得绕过校验。
- 归档层独立承担 Research ZIP 的尺寸、魔数与摘要防护，既不依赖同步提交，也可批量检测已归档地图集合。
- 失效与重新验证把存储完整性和在线一致性拆开，避免在事务中断异常中遗留虚假业务问题。
- 缓存失效集中在 `lib/revalidation.ts`，使 Action、路由处理器与后台任务共享同一份 tag 语义。

理解这张分层视图后，大多数“OCR 失败”“Demo 一直 pending”“已确认却突然变灰”的问题都能定位到具体一层：输入尺寸、上游限额、JSON 回退、证据版本漂移、StageRun 变化、Steam64 冲突或归档摘要不一致。按本指南给出的失败码与修复建议逐步排查，通常无需接触原始请求体。