# RivalHub 结构化日志系统

## 采用方式
仓库没有引入第三方 logger 框架（未见 bunyan、winston、pino 等），而是以**自实现的 JSON 结构化事件**作为日志机制。核心实现在 `src/lib/observability/logger.ts`，对外只通过 `src/lib/observability/server.ts` 暴露 `captureException` 与 `logEvent` 两个入口（后者被 Next.js instrumentation 及大量业务模块导入），保证 "Next server code" 只能通过这些入口写日志。

## 关键文件
- `src/lib/observability/logger.ts` — 事件构建、JSON 序列化、背压保护、写入 sink
- `src/lib/observability/server.ts` — server-only 入口，导出 `captureException` / `logEvent` / `getRuntimeHealthSnapshot` / live-outcomes / mizar-rejections
- `src/lib/observability/context.ts` — `getObservabilityContext()`、`normalizeRequestId()`、`normalizeRoute()`，为每个请求注入 `route`、`requestId`
- `src/lib/observability/redact.ts` — `redactText`、`sanitizeSafeContext`、`extractSafeException`，防止敏感信息外泄
- `src/instrumentation.ts` — Next.js 运行时初始化，`onRequestError` 使用统一的 error-capture 流程
- `docs/operations/observability.md` — observability 运维文档

## 架构与约定

### 1. 结构化事件字段固定
日志统一输出符合 `StructuredEvent` 接口（`logger.ts`）的 JSON 行：
- 必填：`timestamp`、`level`、`event`、`scope`、`operation`、`environment`
- 请求级关联：`route`、`requestId`、`release`、`deployment`
- 错误语义：`errorClass`、`errorCode`、`retryable`、`exception`（经 `sanitizeException` 过滤）、`safeContext`
- 时序：`durationMs`（被钳制到 0–86_400_000 ms）
所有标识字段都经过 `safeIdentifier`，避免把非安全的字符串写入日志流。

### 2. 全局上下文自动填充
`buildStructuredEvent` 读取 `getObservabilityContext()`，从请求上下文中补充 `route`、`requestId`，无需调用方手写，也避免了各模块自行拼请求 ID。

### 3. 输出 sink 是原生 process.stdout/stderr
`writeEvent` 通过 `getRuntimeStreams()` 取得 stdout/stderr，并按级别分流：`debug` / `info` 写 stdout，其它写 stderr；由上游进程管理器（Vercel/Nuxt/自定义）负责收集。**不依赖任何中间 logger 库**。

### 4. 内置背压与 backpressure 告警
当底层 stream.write 返回 false（如控制台被缓冲饱和）时，会进入 blocked 状态，累计 dropped 计数并记录一条 `runtime.log.backpressure` 警告事件，drain 后恢复；若连续失败则重试写入。异常一律被 try/catch 吞掉，确保 **logging 永不阻断主业务流**（注释明确要求 `logging is best effort and must never change the core request result`）。

### 5. `tryLogEvent` 与 `logEvent` 双 API
- `logEvent`：同步构造并写入，内部 `try/return event`。
- `tryLogEvent`：捕获写入期任何抛错并返回 false，用于高频路径上做最轻量的“尽力而为”记录。

### 6. 错误上报集中入口
`server.ts` 导出的 `captureException` 配合 `classifyError`（来自 `errors.ts`）生成标准化的 `errorClass` / `errorCode`；Next.js `instrumentation.ts` 的 `onRequestError` 在 Node 运行时走 `captureException`，在 Edge 运行时退化为直接 `console.error(JSON.stringify(...))`，说明对运行时有分支兼容策略。

### 7. 调用分布
grep 结果可见该 logger 被广泛消费于：scheduler 执行与健康检查、mizar heartbeat、match veto-room、bet service、ocr siliconflow、demo-integration HTTP 回滚、action-utils、数据库池、seed、live outcomes 等几乎所有横向能力域，形成“领域库 + action → observability.logger”的统一出口模式。

## 约定与约束
1. **新日志点必须使用 `logEvent` / `tryLogEvent` / `captureException`**，禁止散落 `console.log`（`server.ts` 顶部注释显式声明：This is the only public observability entrypoint for Next server code）。
2. **事件三件套 `event/scope/operation` 必须由调用方显式提供**，类型上无默认值，构成可检索索引键。
3. **安全前置**：`message` 经 `redactText`，异常经 `sanitizeException`，任意 `safeContext` 经 `sanitizeSafeContext`，标识类字段经 `safeIdentifier`——任何外部输入都要先过这层净化。
4. **日志永远 best-effort**：`tryLogEvent`、`writeEvent` 的顶层 try/catch 保证抛错不影响请求结果；背压状态下允许丢日志并以一条警告告警。
5. **级别分流规则**：`debug|info` → stdout，其余 → stderr，下游应据此区分标准流与错误流。
6. **Edge 运行时降级**：`instrumentation.ts` 中 edge 分支不用 `captureException` 而改直写 console，属于已知的实现分支，不应在其他 edge 场景复制此写法。
7. **`durationMs` 限制范围**：`Math.max(0, Math.min(round(input), 86_400_000))`，超出一天会被截断而非拒绝。