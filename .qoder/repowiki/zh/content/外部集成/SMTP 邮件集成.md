# SMTP 邮件集成

<cite>
**本文引用的文件**
- [src/lib/auth/mail.ts](file://src/lib/auth/mail.ts)
- [src/actions/auth.ts](file://src/actions/auth.ts)
- [src/actions/identity.ts](file://src/actions/identity.ts)
- [src/actions/auth-confirmation.ts](file://src/actions/auth-confirmation.ts)
- [src/actions/password-recovery.ts](file://src/actions/password-recovery.ts)
- [.env.example](file://.env.example)
- [compose.yaml](file://compose.yaml)
- [docs/getting-started-self-hosting.md](file://docs/getting-started-self-hosting.md)
- [docs/deployment.md](file://docs/deployment.md)
- [docs/auth-and-permissions.md](file://docs/auth-and-permissions.md)
</cite>

## 目录

1. [简介](#简介)
2. [项目结构](#项目结构)
3. [核心组件](#核心组件)
4. [架构总览](#架构总览)
5. [详细组件分析](#详细组件分析)
6. [依赖关系分析](#依赖关系分析)
7. [性能考虑](#性能考虑)
8. [故障排查指南](#故障排查指南)
9. [结论](#结论)

## 简介

RivalHub 的邮件能力目前集中在**认证与身份类邮件**这一条路径：账号注册确认、密码重置、重验邮箱，以及绑定二级邮箱。整个发送链路由 `sendAuthEmail` 单一函数对外暴露，配置项全部来自环境变量中的 `SMTP_*` 前缀变量。比赛数据变更、队伍报名、审计通知等并未接入同一套 SMTP 通道；这些领域的消息大多通过数据库或外部系统集成处理。

本文从运维和二次开发两个角度，说明如何正确配置 SMTP、理解触发时机、设计后续模板约定，并在发送失败时定位问题。

## 项目结构

邮件功能在仓库中呈“薄配置 + 单实现”的分布：

| 职责 | 文件 | 说明 |
| --- | --- | --- |
| SMTP 配置校验与 nodemailer 连接 | `src/lib/auth/mail.ts` | 仅导出 `sendAuthEmail` |
| 注册、找回密码、重验邮件入口 | `src/actions/auth.ts` | 使用 `after(...)` 将发送放在事务外异步执行 |
| 二级邮箱绑定邮件入口 | `src/actions/identity.ts` | 复用 `sendAuthEmail("link_identity", ...)` |
| 邮件链接消费端点 | `src/actions/auth-confirmation.ts`、`src/app/auth/confirmation/page.tsx` | 消费 token，不发送邮件 |
| 密码重置消费端点 | `src/actions/password-recovery.ts` | 校验、更新密码，不发送邮件 |
| 运行时环境变量声明 | `.env.example`、`compose.yaml` | 集中列出 `SMTP_HOST / PORT / SECURE / USER / PASS / FROM` |
| 部署文档 | `docs/deployment.md`、`docs/getting-started-self-hosting.md` | 给出端口、授权码与自托管示例 |

```mermaid
graph TB
    subgraph "业务入口层"
        AuthAction["登录 / 注册 / 找回密码"]
        IdentityAction["二级邮箱绑定"]
        Confirmation["邮箱确认页"]
        Recovery["重置密码页"]
    end

    subgraph "邮件基础设施"
        MailHelper["sendAuthEmail<br/>SMTP 配置校验"]
        Nodemailer["nodemailer.createTransport"]
    end

    subgraph "外部环境"
        SmtpServer["SMTP 服务器"]
        Observability["可观测性日志"]
    end

    Confirmation --> AuthAction
    Recovery --> AuthAction
    IdentityAction --> MailHelper
    AuthAction --> MailHelper
    MailHelper --> Nodemailer
    Nodemailer --> SmtpServer
    MailHelper --> Observability
```

**图表来源**
- [src/lib/auth/mail.ts:1-79](file://src/lib/auth/mail.ts#L1-L79)
- [src/actions/auth.ts:20-23](file://src/actions/auth.ts#L20-L23)
- [src/actions/identity.ts:1-26](file://src/actions/identity.ts#L1-L26)

**本节源**
- [src/lib/auth/mail.ts:1-79](file://src/lib/auth/mail.ts#L1-L79)
- [src/actions/auth.ts:1-325](file://src/actions/auth.ts#L1-L325)
- [src/actions/identity.ts:1-234](file://src/actions/identity.ts#L1-L234)
- [compose.yaml:1-110](file://compose.yaml#L1-L110)

## 核心组件

### sendAuthEmail：唯一 SMTP 出口

所有出站邮件都经过 `sendAuthEmail(purpose, email, token, query?)`，它负责：

1. 从 `process.env` 解构 `SMTP_HOST`、`SMTP_PORT`、`SMTP_SECURE`、`SMTP_USER`、`SMTP_PASS`、`SMTP_FROM`。
2. 把 `SMTP_SECURE` 当作字符串 `"true"` 处理，否则按端口默认值推断：隐式 TLS 用 `465`，STARTTLS 用 `587`。
3. 做前置校验：主机不能为空、发件人不能为空、端口必须是合法整数且落在 1–65535 范围内，`SMTP_USER` 与 `SMTP_PASS` 必须同时存在或同时为空。
4. 构造跳转 URL：`password_reset` 目标为 `/reset-password`，其余目的统一指向 `/auth/confirmation`，并把 `flow=purpose&token=...` 写入查询串。
5. 创建 nodemailer 传输对象，设置 host、port、secure、auth、`requireTLS`、三项超时（连接 10 秒、问候 10 秒、socket 15 秒）。
6. 发出纯文本邮件；失败时只记录一个 `dependency` 级别的 provider 错误事件，返回 `false`。

当前模板只有 **subject** 与 **instruction** 两段占位内容，最终邮件体是固定顺序拼接：指令文字、换行、验证链接、若非本人操作请忽略的提示。

```mermaid
flowchart TD
    Start(["调用 sendAuthEmail"]) --> ReadEnv["读取 SMTP_* 环境变量"]
    ReadEnv --> Validate{"主机、FROM、端口、用户配对校验通过？"}
    Validate -->|否| ThrowConfig["抛出 Invalid SMTP configuration"]
    Validate -->|是| BuildUrl["构建 /auth/confirmation 或 /reset-password 链接"]
    BuildUrl --> CreateTransport["创建 nodemailer 传输对象"]
    CreateTransport --> SendMail["发送纯文本邮件"]
    SendMail --> Success{"发送成功？"}
    Success -->|是| ReturnTrue["返回 true"]
    Success -->|否| LogFailure["记录 auth.mail.provider_failure 日志"]
    LogFailure --> ReturnFalse["返回 false"]
```

**图表来源**
- [src/lib/auth/mail.ts:24-79](file://src/lib/auth/mail.ts#L24-L79)

**本节源**
- [src/lib/auth/mail.ts:1-79](file://src/lib/auth/mail.ts#L1-L79)

### 环境变量清单

| 环境变量 | 必需 | 说明 | 默认值行为 |
| --- | --- | --- | --- |
| `SMTP_HOST` | 是 | SMTP 服务器地址 | 为空时立即报错 |
| `SMTP_PORT` | 否 | SMTP 端口 | 未提供时按 `SMTP_SECURE` 决定 465 或 587 |
| `SMTP_SECURE` | 否 | 是否为隐式 TLS | 非 `"true"` 即 `false` |
| `SMTP_USER` | 条件 | 发信账号；若填写则 `SMTP_PASS` 也必须填写 | 与 `SMTP_PASS` 成对检查 |
| `SMTP_PASS` | 条件 | 发信密码或服务商授权码 | 与 `SMTP_USER` 成对检查 |
| `SMTP_FROM` | 是 | 发件人邮箱地址 | 为空时立即报错 |

在 `compose.yaml` 中，这六项以 `${VAR:-}` 形式注入到 `rivalhub` 容器；`.env.example` 提供了完整注释样例。

**本节源**
- [src/lib/auth/mail.ts:31-43](file://src/lib/auth/mail.ts#L31-L43)
- [.env.example:29-37](file://.env.example#L29-L37)
- [compose.yaml:51-56](file://compose.yaml#L51-L56)

## 架构总览

下图展示了“业务动作 → token 申请 → 后置异步发送 → SMTP → 失败告警”的完整时序。关键点是：注册流程会把发送放入 `after(async ...)`，因此请求立即返回，真正的投递发生在 Next.js 响应提交之后；而重验邮箱与重置密码在调用点同步等待结果，以便向客户端返回明确的投递状态。

```mermaid
sequenceDiagram
    participant Client as "客户端"
    participant AuthAction as "auth.ts 动作"
    participant DB as "数据库"
    participant Token as "email-tokens"
    participant Mail as "sendAuthEmail"
    participant SMTP as "SMTP 服务器"

    Client->>AuthAction: 注册 / 找回密码 / 重新验证
    AuthAction->>DB: 校验并锁定邮箱
    DB-->>AuthAction: 准备待发令牌
    AuthAction->>Token: issueEmailTokenInTx(...)
    Token-->>AuthAction: delivery {token, expiresAt}
    AuthAction->>DB: 写入待签 / 过期记录
    alt 注册场景
        AuthAction->>AuthAction: after(发送)
        Note over AuthAction: 响应先返回客户端
    else 重置密码 / 重验邮箱
        AuthAction->>Mail: sendAuthEmail(..., sync)
    end
    Mail->>Mail: 校验 SMTP_* 环境变量
    Mail->>SMTP: createTransport + sendMail
    SMTP-->>Mail: 成功 或 抛错
    Mail->>Mail: 失败时记录 provider_failure
    Mail-->>AuthAction: 返回 true 或 false
    AuthAction-->>Client: 转发结果或返回错误消息
```

**图表来源**
- [src/actions/auth.ts:145-225](file://src/actions/auth.ts#L145-L225)
- [src/actions/auth.ts:200-325](file://src/actions/auth.ts#L200-L325)
- [src/lib/auth/mail.ts:24-79](file://src/lib/auth/mail.ts#L24-L79)

## 详细组件分析

### 邮件触发时机

#### 1. 验证码 / 邮箱确认（signup）

注册接口收到邮箱与密码后，会先生成口令哈希与邮箱确认 token，再调用 `queueSignupEmail`，把真正发送交给 `after(async ...)`。这样做是为了避免外部 SMTP 延迟拖慢注册请求。如果 `prepareSignupEmailInTx` 发现该邮箱已有有效凭证或 pending 记录已过期，直接返回空，此时不发送邮件。

 resend 注册确认同样走 `prepareSignupEmailInTx`，因此受同一封禁与去重逻辑保护。

#### 2. 密码重置（password_reset）

忘记密码流程首先进入 `verifyPasswordRecovery` 进行链接有效性校验；实际发信由 `sendPasswordResetEmail` 负责，它只对状态为 `active` 的账号发放 token，并再次用 `lockAuthEmail` 防并发。随后把发送放到 `after(...)` 中执行。

#### 3. 重新验证（reverify）

重验入口是 `resendCurrentEmailVerification`。它要求用户当前会话对应的账号处于 active 且尚未完成邮箱确认；成功后调用 `issueEmailTokenInTx` 生成带 `credentialId` 与 `userId` 的 reverify 令牌，并**同步**调用 `sendAuthEmail`。当 SMTP 不可用时，函数返回包含明确错误提示的业务结果，而不是静默降级。

#### 4. 二级邮箱绑定（link_identity）

`requestSecondaryEmailIdentity` 会先清理同账号同邮箱的旧 pending 请求，再插入新的 `identityLinkRequests` 记录，并把其 id 回写到 `authEmailTokens.linkRequestId`。这个字段让收件链接可以被路由到绑定完成流程。发送邮件后，若返回 false，则返回“投递结果尚未确认”的错误，由客户端决定是否让用户重试。

#### 5. 验证码消费路径

- `/auth/confirmation` 接收 `flow=signup/reverify/link_identity&token=...`，进入 `confirmEmailVerification`。
- `confirmEmailConfirmation` 在同一事务内消费 token：signup 流程删除 pending 注册并创建凭证；reverify 流程更新 `emailConfirmedAt`；两者都会在事务结束后建立应用会话。
- 二级邮箱链接由 `identity.ts` 中的 confirm 逻辑校验 `linkRequestId` 与 `userId` 一致性后再合并身份。
- `/reset-password` 由 `resetUserPassword` 消费 token 并更新密码。

```mermaid
flowchart TD
    Start(["用户点击邮件链接"]) --> Route["路由到确认页"]
    Route --> ParseFlow{"flow = signup / reverify / link_identity"}
    ParseFlow -->|signup| ConsumeSignup["消费 signup 令牌"]
    ConsumeSignup --> CheckPending{"是否有未过期待签？"}
    CheckPending -->|有| CreateCredential["创建 authCredentials"]
    CreateCredential --> IssueSession["发放会话"]
    IssueSession --> Done(["跳转到首页"])
    CheckPending -->|无| Error(["无效令牌"])

    ParseFlow -->|reverify| Reverify["消费 reverify 令牌"]
    Reverify --> UpdateConfirm["写入 emailConfirmedAt"]
    UpdateConfirm --> IssueSession2["发放会话"]
    IssueSession2 --> Redirect(["跳转到设置页"])

    ParseFlow -->|link_identity| LinkIdentity["校验 linkRequestId 与 userId"]
    LinkIdentity --> Complete["完成二级邮箱绑定"]
    Complete --> ClearPasswordHash["清空原账号密码哈希"]
    ClearPasswordHash --> Done2(["跳转到对应页面"])
```

**图表来源**
- [src/actions/auth-confirmation.ts:1-76](file://src/actions/auth-confirmation.ts#L1-L76)
- [src/actions/identity.ts:130-234](file://src/actions/identity.ts#L130-L234)

#### 6. 关于比赛相关通知

仓库中没有发现独立的比赛结果或赛况通知 SMTP 入口。比赛相关的输出主要通过以下机制实现：

| 领域 | 当前机制 |
| --- | --- |
| 选手信息 | 数据库字段，如 `competitionEntries` 中的 `emailVerifiedAt` |
| 操作审计 | `writeAuditInTx` 与审计读模型 |
| 后台提醒 | 管理控制台数据展示 |
| 系统健康 | 服务健康与遥测资源 |

如需新增比赛通知，应在对应领域动作中追加 `sendAuthEmail` 或新建专用邮件入口，而不是沿用当前认证令牌体系。

**本节源**
- [src/actions/auth.ts:145-325](file://src/actions/auth.ts#L145-L325)
- [src/actions/auth-confirmation.ts:1-76](file://src/actions/auth-confirmation.ts#L1-L76)
- [src/actions/identity.ts:60-234](file://src/actions/identity.ts#L60-L234)
- [src/actions/password-recovery.ts:1-86](file://src/actions/password-recovery.ts#L1-L86)

### 邮件模板结构与占位符

当前实现没有加载 HTML 模板文件，而是使用内置 subject/instruction 映射 + 静态结尾提示拼装纯文本：

| 用途 | subject | instruction |
| --- | --- | --- |
| signup | 验证 RivalHub 注册邮箱 | 打开链接并确认，完成 RivalHub 注册 |
| password_reset | 重置 RivalHub 密码 | 打开链接，设置新的登录密码 |
| reverify | 重新验证 RivalHub 账号邮箱 | 打开链接并确认，验证当前账号的邮箱 |
| link_identity | 确认绑定 RivalHub 二级邮箱 | 请先登录发起绑定的账号，再打开链接确认 |

最终邮件体格式为三段，彼此用双换行分隔：

1. instruction
2. 完整 URL
3. 若非本人操作，请忽略此邮件

URL 上的查询参数包括 `flow`（取值等于 purpose）和 `token`；注册与二级邮箱还会附加可选的 `next` / `returnTo` / `request`。

如果需要扩展出 HTML 渲染、品牌样式或更复杂的字段（用户名、战队名、比赛名称），建议的做法是：

- 在 `templates` 映射旁增加 `htmlTemplate(purpose, context)` 函数。
- 在 `sendAuthEmail` 的调用点传入结构化上下文，例如 `{ user, competition }`。
- 为每个 `EmailTokenPurpose` 定义独立的上下文类型。
- 保持 `subject`、`text` 与 `html` 三者共存，以满足各邮箱客户端的解析差异。

当前代码没有对邮件标题或正文做 SPF/DKIM 控制，这些必须由所选 SMTP 提供商或自建邮件服务器负责。

**本节源**
- [src/lib/auth/mail.ts:9-78](file://src/lib/auth/mail.ts#L9-L78)

### 发送失败的重试与告警路径

| 失败阶段 | 行为 |
| --- | --- |
| SMTP 配置非法 | 直接抛错；上层没有捕获时会走服务端异常通道 |
| 网络连接 / 握手 / 认证失败 | 进入 catch，调用 `logEvent` 记录 `auth.mail.provider_failure`，operation 为 `auth.mail_send`，errorClass 为 `dependency` |
| 调用方返回值 | `sendAuthEmail` 始终返回布尔值；业务层选择是否继续 |
| 注册流程 | 发送被丢进 `after(async ...)`，不会阻塞注册响应，也不会因为 SMTP 失败而退回“注册成功” |
| 密码重置 | 同理，发信失败不会影响密码下发请求的响应语义 |
| 重验邮箱 | 同步分支会判断返回值，并向客户端返回“暂时无法发送，请稍后重试” |
| 二级邮箱绑定 | 返回“投递结果尚未确认”，客户端可自行重试 |

代码中**没有指数退避式自动重试**。若需要重试策略，建议在 `sendAuthEmail` 外层封装，并以安全上下文记录重试次数与最后一次错误原因，避免把原始错误详情带入响应。

注意：`sendAuthEmail` 的 catch 块未打印堆栈，只写了一条结构化日志。生产排查时应查看 `scope=provider, operation=auth.mail_send` 的事件；不要依赖浏览器网络面板，因为 SMTP 调用发生在 Node 侧。

**本节源**
- [src/lib/auth/mail.ts:60-79](file://src/lib/auth/mail.ts#L60-L79)
- [src/actions/auth.ts:201-310](file://src/actions/auth.ts#L201-L310)
- [src/actions/identity.ts:110-128](file://src/actions/identity.ts#L110-L128)

### 开发环境测试 SMTP

最简单的方式是使用本地收信容器：

| 步骤 | 说明 |
| --- | --- |
| 启动本地 SMTP 模拟容器 | 推荐使用支持 465 / 587 的 MailHog 或类似容器镜像 |
| 设置 `SMTP_HOST` | 指向容器的 hostname 与暴露端口 |
| 设置 `SMTP_PORT` | 本地通常为 `1025` 或容器暴露的 SMTP 端口 |
| 设置 `SMTP_SECURE=false` | 本地明文收发时使用 STARTTLS 模式，或关闭 TLS |
| 设置 `SMTP_USER` / `SMTP_PASS` | 大多数本地 SMTP 模拟器不需要鉴权，可省略这对字段；但若强制开启，必须同时填写 |
| 设置 `SMTP_FROM` | 任意用于显示的邮箱地址 |
| 访问 Web 界面 | 查看拦截到的全部收件，包括主题、正文与完整链接 |
| 验证链接 | 可直接复制正文中的链接粘贴到浏览器 |

对于本地快速开发，也可以在 `.env` 中保留 `SMTP_USER` 与 `SMTP_PASS` 为空，使 `auth` 配置段跳过鉴权，从而最小化连通性问题；但务必确认 `SMTP_HOST` 与 `SMTP_FROM` 非空。

生产环境的安全建议如下：

1. 优先使用服务商提供的加密通道；`SMTP_SECURE=true` 对应 465 隐式 TLS，`SMTP_SECURE=false` 对应 587 且代码会自动启用 `requireTLS`。
2. `SMTP_PASS` 使用服务商的独立授权码，不使用主账号登录密码。
3. 使用密钥管理服务或平台 secret 注入，不要把凭证写入镜像或提交到版本库。
4. `SMTP_FROM` 的域名应完成 DKIM 签名，并在 DNS 中发布正确的 SPF 与 DMARC 记录。
5. 使用独立子域（例如 `mail.rivalhub.example`）作为发信域名，降低与其他服务的信誉风险。
6. 为 SMTP 凭据设置最短必要权限，必要时限定允许使用的 IP 白名单。
7. 将 `auth.mail.provider_failure` 接入统一的告警通道，阈值不应只设为“首次失败”，还应关注持续下降率。
8. 定期观察供应商拒绝码，区分临时失败与永久失败，并据此决定是否加入重试。

**本节源**
- [src/lib/auth/mail.ts:29-58](file://src/lib/auth/mail.ts#L29-L58)
- [.env.example:29-37](file://.env.example#L29-L37)
- [compose.yaml:51-56](file://compose.yaml#L51-L56)
- [docs/getting-started-self-hosting.md:104-156](file://docs/getting-started-self-hosting.md#L104-L156)

### 常见问题排查

#### 1. SSL 握手失败

| 可能原因 | 排查方式 |
| --- | --- |
| 端口与服务商协议不一致 | 465 必须设置 `SMTP_SECURE=true`，587 必须使用 `SMTP_SECURE=false` |
| 防火墙阻止出站 465 / 587 | 从宿主机直接 telnet 或 nc 测试目标主机与端口 |
| 容器内部无法解析域名 | 检查编排中是否启用了 DNS 与服务发现 |
| 中间代理终止 TLS 又重试失败 | 关闭代理的额外 TLS 层，改用单次端到端加密 |
| 证书颁发机构不被系统信任 | 在服务端证书链中添加受信任根证书 |
| hello 或 socket 超时 | 默认问候超时 10 秒、socket 超时 15 秒；网络延迟较大时可适度调大 |

#### 2. 发件域名被拒

重点检查以下几点：

- `SMTP_FROM` 与 `SMTP_USER` 所属域名一致。
- 发信域名已在 DNS 中发布 SPF 记录，允许当前服务器公网 IP 或厂商发信网段。
- 已发布 DKIM 记录，并在服务商侧完成签名绑定。
- 若服务商要求账号名与发件人相同（常见于企业邮箱与部分国内邮箱），请保持两者相等。
- 使用新域名时，先从低发送量开始，逐步提升权重。
- 使用 `dig` 与在线诊断工具分别校验 TXT、SPF、DKIM 与 DMARC。

#### 3. SPF / DKIM 校验失败

建议按以下顺序复现：

1. 先用本地 MailHog 或服务商 Web 前端确认邮件能到达收件箱。
2. 切换到真实 SMTP，开启全量日志，记录回复中的 `X-Envelope-To`、`Received` 头与 SMTP 回复码。
3. 核对 `smtp-auth` 与 `from` 是否在同一个可信域名。
4. 在收件方的邮件头部查看 `Authentication-Results`，定位是哪一项未通过。
5. 若只有 DKIM 失败，重新签发 DKIM 密钥并更新 TXT；若只有 SPF 失败，修正 `v=spf1` 包含项。
6. 对 DMARC，先置于 `p=none`，收集失败报告后再收紧策略。
7. 若仍无法送达，暂时改用已知受信的发信通道进行交付，并单独排查域名配置。

#### 4. 日志中出现 provider_failure

出现 `auth.mail.provider_failure` 时，先看 errorClass 是否为 `dependency`，再确认 scope 与 operation 是否正确。由于实现中未输出原始错误，若需要更细信息，请在生产构建中补充一次 `safeContext` 枚举式摘要，例如“connection refused”“authentication failed”“rate limited”，而不直接记录账户名、授权码或完整收件人列表。

**本节源**
- [src/lib/auth/mail.ts:29-79](file://src/lib/auth/mail.ts#L29-L79)
- [docs/getting-started-self-hosting.md:104-156](file://docs/getting-started-self-hosting.md#L104-L156)
- [docs/deployment.md:1-40](file://docs/deployment.md#L1-L40)
- [docs/auth-and-permissions.md:60-80](file://docs/auth-and-permissions.md#L60-L80)

## 依赖关系分析

邮件模块的耦合面比较窄：业务侧只依赖 `sendAuthEmail`，而该函数依赖运行时配置、application origin、nodemailer 以及可观测性日志。

```mermaid
classDiagram
    class SendAuthEmail {
        +purpose
        +email
        +token
        +query
        +boolean
    }

    class MailModule {
        -Record templates
        +sendAuthEmail(purpose, email, token, query) boolean
    }

    class AuthActions {
        +signUp()
        +resendSignupConfirmation()
        +resendCurrentEmailVerification()
        +sendPasswordResetEmail()
        +claimInviteCode()
    }

    class IdentityActions {
        +requestSecondaryEmailIdentity()
        +confirmSecondaryEmailIdentity()
    }

    class EmailTokens {
        +issueEmailTokenInTx()
        +consumeEmailTokenInTx()
        +lockAuthEmail()
    }

    class MailTransport {
        +createTransport()
        +sendMail()
    }

    MailModule --> SendAuthEmail : "实现"
    AuthActions --> MailModule : "依赖"
    IdentityActions --> MailModule : "依赖"
    AuthActions --> EmailTokens : "申请令牌"
    IdentityActions --> EmailTokens : "申请令牌"
    MailModule --> MailTransport : "创建连接并发送"
```

**图表来源**
- [src/lib/auth/mail.ts:1-79](file://src/lib/auth/mail.ts#L1-L79)
- [src/actions/auth.ts:1-325](file://src/actions/auth.ts#L1-L325)
- [src/actions/identity.ts:1-234](file://src/actions/identity.ts#L1-L234)

依赖关系的关键风险点：

- `sendAuthEmail` 直接读取 `process.env`，单元测试需要通过环境变量或进程作用域覆盖，不能通过参数注入，增加了局部隔离难度。
- application origin 由 `requireApplicationOrigin()` 在运行时获取，若站点域名未配置，构造 URL 会在运行期失败。
- 注册流程使用 `after(async ...)` 延后发送，如果进程在 `after` 任务结束前被关闭，邮件不会投递；队列重试需要额外的持久化层。
- 其他领域（比赛、队伍、审计通知）目前没有共享该模块的显式引用，属于跨域扩展点。

**本节源**
- [src/lib/auth/mail.ts:1-79](file://src/lib/auth/mail.ts#L1-L79)
- [src/actions/auth.ts:1-325](file://src/actions/auth.ts#L1-L325)

## 性能考虑

| 方面 | 当前表现 | 建议 |
| --- | --- | --- |
| 注册响应耗时 | SMTP 发送被 `after` 移出主流程，影响较小 | 确保应用池不会被长时间持有 |
| 连接建立 | 每次发送创建新 transport，含 10 秒连接与 10 秒 greeting 超时 | 可在模块级复用 transport，但仍需容忍并发断开 |
| socket 超时 | 15 秒 | 高延迟地区可上调，但不宜掩盖上游宕机 |
| 令牌刷新频率 | `lockAuthEmail` 防止同一邮箱短时间内重复发放 | 结合 `NEXT_PUBLIC_AUTH_EMAIL_RESEND_COOLDOWN_SECONDS` 限制前端按钮 |
| 日志开销 | 失败路径只写一条 provider 级别事件 | 高频失败时应接入采样与熔断 |
| 体积 | 纯文本邮件体积小，适合弱网与批量通知 | HTML 版模板应压缩字体与外链图片 |

对于未来可能出现的批量赛事通知，应避免在每个业务请求中依次连接 SMTP，改为按批次或作业单元聚合，并结合队列控制峰值速率。

[本节无具体代码片段，仅提供通用指导]

## 故障排查指南

推荐的操作清单如下：

1. 核对 `.env` 中六个 `SMTP_*` 是否齐全：主机、端口、TLS、用户名、密码、发件人。
2. 确认 `SMTP_SECURE` 与实际端口协议一致。
3. 用命令行直连 SMTP 服务器，观察 hello、AUTH、MAIL FROM 阶段的具体报错。
4. 检查 `auth.mail.provider_failure` 日志，确认 scope、operation、errorClass 与 purpose。
5. 检查 `SMTP_FROM` 域名对应的 SPF、DKIM 与 DMARC。
6. 对比本地容器收发与远程真实 SMTP 的差异，缩小到网络、证书或域名三个方向。
7. 如果注册成功但收不到确认邮件，检查 `after` 任务是否在生命周期中被中断。
8. 如果重置密码链接显示“无效”，检查令牌是否已被消费、过期或被并发刷新。
9. 如果二级邮箱绑定失败，检查 `identityLinkRequests` 中是否存在活跃 pending 记录。
10. 如果频繁出现 provider 失败，临时切换到备用 SMTP 通道，同时上报供应商拒绝码趋势。

**本节源**
- [src/lib/auth/mail.ts:24-79](file://src/lib/auth/mail.ts#L24-L79)
- [src/actions/auth.ts:200-325](file://src/actions/auth.ts#L200-L325)
- [src/actions/identity.ts:100-234](file://src/actions/identity.ts#L100-L234)

## 结论

RivalHub 当前的邮件实现是一个面向认证的轻量 SMTP 适配层：环境变量清晰、发送入口唯一、失败路径可观测，且通过 `after` 与锁机制降低了外部依赖对前台交互的影响。它不适合作为比赛数据通知的通用通道，也不提供模板渲染、HTML 内容或自动重试能力。

若要在现有基础上扩展：

- 新增邮件目的时应先在 `templates` 映射中注册 subject 与 instruction。
- 在业务动作中通过 `issueEmailTokenInTx` 派发令牌，再由 `sendAuthEmail` 统一出站。
- 把 HTML 渲染、品牌占位符与外部资源加载抽到单独的模板函数中。
- 在 `sendAuthEmail` 外层增加带退避与计数器策略的重试适配器。
- 通过结构化日志记录可检索的失败原因摘要，而不是透传敏感上下文。
- 对比赛与队伍通知使用独立的通知队列与发信别名，避免与认证通道的限频策略互相影响。