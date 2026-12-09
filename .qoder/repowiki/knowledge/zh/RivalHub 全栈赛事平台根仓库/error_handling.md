## 系统概览

RivalHub 采用**单一中心化错误枚举 + `AppError` 类型 + Server Action `ActionResult` 契约**的模式处理后端到前端的错误。所有 Server Action 必须返回 `{ success: T | error }` 而不能把原生 `Error` 抛给客户端；只有应用层面的预期错误才通过 `AppError` 携带结构化 `code`，真正的意外异常由 Next.js `error.tsx` / `global-error.tsx` 捕获并由 `extractErrorDigest` 生成安全排查编号。

## 关键文件与包

- `src/lib/errors.ts`：唯一的应用错误代码注册表（`ErrorCode`）、`AppError` 类、`ErrorPresentation` 结构体、`ERROR_MESSAGES` 中文提示映射，以及 `isAppErrorCode` / `isExpectedAuthFailure` 守卫函数。
- `src/types/action.ts`：`ActionResult<T>`、`ActionError`、`ok()` / `fail()` 工厂——文档注释明确要求“禁止抛出异常给客户端”，并列出 ✅/❌ 示例作为约束。
- `src/db/errors.ts`：解析 PostgreSQL 错误链，提供 `extractPgError()`（最多追踪 8 层 `cause`，且仅读取 `code/constraint/schema/table/column`）和 `isPgUniqueViolation(error, constraints)`，避免把查询文本或参数泄露给日志。
- `src/lib/ocr/errors.ts`：领域子域的错误封装 `OCRFailure`（带 `kind/phase/reason/httpStatus/requestId/retryable/errorChain/diagnostics/responseSummary`），并通过 `presentOCRFailure()` 映射为统一的 `ActionError`。
- `src/app/error.tsx`、`src/app/global-error.tsx`：Next.js App Router 的全局错误边界，统一使用 `ErrorState` 组件展示，并用 `extractErrorDigest` 提取安全排查编号。
- `src/lib/observability/error-digest.ts`：仅接受长度 1–20 的纯数字字符串 `digest`，其他一律丢弃。

## 架构与约定

### 1. 错误代码集中化
`ErrorCode` 是一个 `as const` 对象，按「通用 / Steam identity / Season / Registration / Captain Voting / Draft / Match」分块注册。调用方不能自创字符串，只能从该枚举取值，因此前后端错误语义天然保持一致。

### 2. `AppError` 的双层结构
`AppError(code, message, meta?, presentation?)` 将 **机器可读的 `code`** 与 **面向产品的 `presentation.message`** 解耦：
- `code` 用于逻辑分支（例如 `isAppErrorCode`、`isExpectedAuthFailure`）；
- `presentation` 是可选的 `{ owner, key, params, message }` 结构，由业务域自行维护，不替代全局翻译表；
- `ERROR_MESSAGES` 提供默认中文文案，但被标注为“可被覆盖”。

### 3. Server Action 错误契约
`types/action.ts` 通过 TypeScript 接口强制：Server Action 的返回类型必须是 `ActionResult<T>`。常见写法有两套并存：
- 显式 `throw new AppError(ErrorCode.X, msg)`，在 action 内 catch 后转为 `fail({ code, message })`（如 `seasons.ts`、`register.ts`）；
- 直接 `return fail({ code, message })` 走短路路径（如 `teams.ts`、`scheduler.ts`）。
两种方式最终都落到相同的 `success:false` 形态。

### 4. 第三方错误的分类桥接
- PostgreSQL：数据库调用方捕获原始错误后调用 `isPgUniqueViolation(err, ['xxx'])` 判定具体唯一约束冲突，否则视为 `INTERNAL_ERROR`。
- OCR 上游：`OCRFailure` 用 `kind ∈ {configuration,authentication,rate_limit,network,timeout,upstream,image}` 做固定分类，再由 `presentOCRFailure` 归一为 `VALIDATION_FAILED`（图片问题）或 `OCR_UNAVAILABLE`（其余）。

### 5. 前端呈现
`error.tsx` 与 `global-error.tsx` 只渲染兜底页，不会直接暴露堆栈；`extractErrorDigest` 会尝试读取错误对象的 `digest` 字段，但只接受长度 1–20 的数字串，其他情形返回 `undefined`，防止调试信息泄漏。

## 约定与约束

- **Server Action 不得把异常抛给客户端**：`src/types/action.ts` 的模块级注释明确写出 ❌ `throw new Error(...)`，应转为 `success: false`。（文件级文档约束）
- **新错误必须先在 `ErrorCode` 声明**：`src/lib/errors.ts` 顶部注释规定“所有 Server Action 抛出的错误必须使用这里定义的代码”。（文件级文档约束）
- **唯一性违规必须在校验点显式匹配约束名**：`db/errors.ts` 中 `isPgUniqueViolation` 要求传入期望的约束名列表，而非泛化判断（实现强制）。
- **PostgreSQL 错误链截取深度上限为 8**：`MAX_CAUSE_DEPTH = 8`，超过则停止（实现常量）。
- **错误诊断不得包含查询文本/参数/detail/raw object**：`db/errors.ts` 注释说明 `extractPgError` 刻意不读取这些字段（文件级设计约束）。
- **OCR 故障诊断只保留最多 8 条条目**：`OCRFailure` 构造函数内 `.slice(0, 8)`（实现常量）。
- **OCR `retryable` 白名单**：仅 `rate_limit | network | timeout | upstream` 标记可重试（实现条件）。
- **Next.js 错误 digest 过滤**：仅接受长度 1–20 的纯数字字符串（`error-digest.ts` 实现）。