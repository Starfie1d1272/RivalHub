# TLS 与安全策略

<cite>
**本文档引用的文件 **
- [src/db/postgres-connection.ts](file://src/db/postgres-connection.ts)
- [compose.yaml](file://compose.yaml)
- [scripts/db/local-environment.ts](file://scripts/db/local-environment.ts)
</cite>

## 目录

1. [安全设计目标](#安全设计目标)
2. [连接参数与数据流](#连接参数与数据流)
3. [loopback 白名单分析](#loopback-白名单分析)
4. [URL 严格校验机制](#url-严格校验机制)
5. [防覆盖检测与 tlsOverrides 列表](#防覆盖检测与-tlsoverrides-列表)
6. [sslmode 决策树](#sslmode-决策树)
7. [明文与加密连接输出形态](#明文与加密连接输出形态)
8. [生产与开发环境变量组合建议](#生产与开发环境变量组合建议)
9. [常见问题排查](#常见问题排查)
10. [与 compose.yaml、Caddy 反向代理的关系说明](#与-composeyamlcaddy-反向代理的关系说明)
11. [最小变更检查清单](#最小变更检查清单)

---

## 安全设计目标

`postgresConnection` 是 RivalHub PostgreSQL 客户端的唯一 TLS 决策点。它不负责网络栈细节，而是把「运行环境如何允许或拒绝明文连接」这一安全策略集中实现，并向下输出给 Node.js `pg` driver 使用的连接字符串和 SSL 配置对象。

其核心安全约束包括：

| 策略 | 行为 |
|---|---|
| 协议白名单 | 仅接受 `postgres:` 与 `postgresql:` |
| host 约束 | host 不能为空，不能包含 `%`，不允许 URL hash |
| loopback 特例 | 指向 `localhost`、`127.0.0.1`、`::1` 时，可放宽到明文连接 |
| 禁止外部 TLS 覆盖 | 显式 `host`、`ssl*`、`uselibpqcompat`、`sslnegotiation` 等查询参数会被拒绝 |
| sslmode 契约 | 仅支持 `require`、`verify-full`，或由 loopback / 本地别名 `postgres` 推导出的明文模式 |
| 非明文连接的默认加固 | 启用 `rejectUnauthorized`、使用系统 CA、强制最低 TLS 1.2 |

这套逻辑同时服务于运行时应用和数据库脚本，例如迁移、统计投影和数据回填工具都会调用相同的连接工厂。因此，修改该函数会影响全部数据库入口，不应视为普通工具方法。

```mermaid
flowchart TD
    Start["接收 DATABASE_URL"] --> Parse["解析为 URL 对象"]
    Parse --> ProtocolCheck{"协议是否为 postgres 或 postgresql"}
    ProtocolCheck -->|否| RejectUrl["抛出 Invalid PostgreSQL URL"]
    ProtocolCheck --> HostCheck{"host 有效且不含 % 且无 hash"}
    HostCheck -->|否| RejectUrl
    HostCheck --> OverrideCheck{"存在被禁止的 TLS 查询参数"}
    OverrideCheck -->|是| RejectOverride["抛出无法覆盖 TLS"]
    OverrideCheck --> ModeDecision["按 sslmode 与 loopback 判断明文或加密"]
    ModeDecision --> Plaintext{"应使用明文"}
    Plaintext -->|是| OutputPlain["返回明文连接字符串"]
    Plaintext -->|否| OutputTls["返回带 CA、servername、checkServerIdentity 与最低版本的加密配置"]
```

[该图展示整体控制流，不直接对应单段源代码结构]

## 连接参数与数据流

该模块通过单一公开函数对外暴露策略。输入是完整 PostgreSQL 连接 URL，输出是驱动所需的连接对象；内部同时维护循环地址集合与受保护 TLS 参数名称集合。

关键组成如下：

| 项目 | 类型 | 作用 |
|---|---|---|
| `loopback` | Set | 记录被视为本地节点的 host 值 |
| `tlsOverrides` | string[] | 禁止由 URL 查询参数显式控制的 TLS/主机相关键名 |
| `postgresConnection` | Function | 统一完成 URL 校验、明文判断与 SSL 配置构造 |
| 外部依赖 | `node:net` | 用于 `isIP(host)`，区分 IP 与域名 |
| 外部依赖 | `node:tls` | 用于获取系统默认 CA 证书、SNI 校验与证书标识检查 |

连接处理的整体职责可以拆解为五个阶段：URL 解析、URL 合法性校验、TLS 覆盖防护、sslmode 决策、输出构建。

```mermaid
graph TB
    UrlInput["DATABASE_URL"] --> Parser["new URL(databaseUrl)"]
    Parser --> Validity["验证协议、host、%、hash"]
    Validity --> OverrideGuard["校验 tlsOverrides 与重复 sslmode"]
    OverrideGuard --> Mode["解析 sslmode 并判断明文"]
    Mode --> Builder["删除 url.searchParams 中的 sslmode<br/>生成 connectionString 与 ssl 配置"]
    Builder --> Driver["Node pg driver 建立实际连接"]
```

**图表来源**
- [src/db/postgres-connection.ts:1-61](file://src/db/postgres-connection.ts#L1-L61)

**章节来源**
- [src/db/postgres-connection.ts:1-61](file://src/db/postgres-connection.ts#L1-L61)

## loopback 白名单分析

### 支持的本地 host

循环地址集合只包含三个值：`localhost`、`127.0.0.1` 和 `::1`。所有比较均基于小写化后的 host。这意味着：

- 大小写无关的比较已包含在 host 处理之后；
- IPv4 环回地址与普通 `localhost` 文本都会被放行；
- IPv6 环回地址 `::1` 可进入明文分支；
- 未在集合中的其它 host 不会自动被当作本地节点。

### host 规范化

URL hostname 可能以方括号包裹的形式出现，例如 IPv6 URL。代码通过正则去除首尾方括号后再进行比较，避免 `[::1]`、`[localhost]` 形式的边界差异影响明文判定。

### loopback 放行的边界

loopback 只是「明文分支的准入条件之一」，不是无条件开关。是否真的发送明文 SQL，还取决于后续 sslmode：

- `sslmode=disable` 时，只要 host 属于 loopback 就允许明文；
- `sslmode` 未提供且 host 属于 loopback 时，也允许明文；
- 非 loopback 的非 null mode 必须走明文以外的加密路径；
- 当 host 恰好为字符串 `postgres` 时，`sslmode=disable` 也会放行，这主要是为了 Docker Compose 容器内服务名连通场景。

```mermaid
flowchart TD
    Host["规范化 host"] --> IsLoopback{"属于 localhost、127.0.0.1 或 ::1"}
    IsLoopback -->|是| LoopAllowed["loopback = true"]
    IsLoopback -->|否| Remote["loopback = false"]
    LoopAllowed --> Mode["进入 sslmode 决策"]
    Remote --> Mode
```

[该图为 loopback 判定概念流程，不直接映射独立源码片段]

**章节来源**
- [src/db/postgres-connection.ts:4-6](file://src/db/postgres-connection.ts#L4-L6)
- [src/db/postgres-connection.ts:22-23](file://src/db/postgres-connection.ts#L22-L23)

## URL 严格校验机制

### 协议白名单

只接受两个 PostgreSQL 专用协议前缀：`postgres:` 和 `postgresql:`。`http:`、`https:`、`tcp:` 或其他扩展 URI 都会被拒绝。

### host 空值与占位符防御

host 必须存在，并且不能包含 `%`。这一限制有两层含义：

1. 防止空 host 形成弱语义连接；
2. 防止连接字符串中出现类似模板占位符的内容。由于 URL 中 `%` 具有百分号编码语义，保留它会增加拼接引擎产生异常连接串或注入路径的风险。拒绝而非尝试解码更符合“严格契约”的安全原则。

### URL hash 检查

URL hash 部分（`#` 之后的内容）必须不存在。这是因为 `pg` 的连接语义不包含 fragment，如果上层在 URL 尾部附加注释或调试标记，应当提前失败而不是静默忽略。

### 异常语义

上述三项任一失败，统一抛出错误消息：

> Invalid PostgreSQL URL.

这种归一化方式对故障排查很有价值：无论失败原因是协议、host、占位符还是 hash，运维人员都可以通过相同错误标签定位到 URL 组装位置。

```mermaid
flowchart TD
    Input["databaseUrl"] --> TryParse["new URL(databaseUrl)"]
    TryParse --> ParseOk{"解析成功"}
    ParseOk -->|否| ThrowInvalid["抛出 Invalid PostgreSQL URL"]
    ParseOk --> CheckProtocol{"协议为 postgres 或 postgresql"}
    CheckProtocol -->|否| ThrowInvalid
    CheckProtocol --> CheckHost{"host 非空且不含 %"}
    CheckHost -->|否| ThrowInvalid
    CheckHost --> HasHash{"是否存在 URL hash"}
    HasHash -->|是| ThrowInvalid
    HasHash --> Pass["进入 TLS 覆盖检测"]
```

**图表来源**
- [src/db/postgres-connection.ts:14-23](file://src/db/postgres-connection.ts#L14-L23)

**章节来源**
- [src/db/postgres-connection.ts:14-23](file://src/db/postgres-connection.ts#L14-L23)

## 防覆盖检测与 tlsOverrides 列表

### 受保护参数集合

下列参数一旦出现在查询字符串中，即表示有外部来源试图显式控制主机或 TLS 行为，函数会直接拒绝：

| 参数 | 风险 |
|---|---|
| `host` | 重定向到未受信任的数据库 |
| `ssl` | 绕过本模块的统一 TLS 决策 |
| `sslcert` | 引入自定义客户端证书 |
| `sslkey` | 泄露客户端私钥路径或密钥 |
| `sslrootcert` | 替换根证书链，降低 MITM 风险屏障 |
| `sslpassword` | 以不安全方式传递证书密码 |
| `uselibpqcompat` | 触发底层 libpq 兼容层，可能改变 TLS 实现路径 |
| `sslnegotiation` | 改变握手协商行为，破坏固定最小版本策略 |

### 多值 sslmode 检测

除了键名黑名单，函数还检查 `sslmode` 是否出现多次。PostgreSQL URL 通常只应声明一个 sslmode；若同一 key 有多个 value，说明 URL 拼接逻辑不够确定。为避免最终选择哪个值成为不可复现的黑盒行为，实现选择直接拒绝。

### 错误信息

该路径的错误消息为：

> PostgreSQL URL cannot override the host or TLS configuration.

这条消息明确表达了安全意图：主机与 TLS 行为应由程序集中管理，URL 只能表达“是否关闭加密”的可选开关，而不能替代配置中心。

```mermaid
flowchart TD
    Url["解析后的 URL"] --> CheckKeys["遍历 tlsOverrides"]
    CheckKeys --> FoundKey{"发现任一受保护键"}
    FoundKey -->|是| ThrowOverride["抛出无法覆盖 TLS"]
    FoundKey -->|否| CountMode["统计 sslmode 出现次数"]
    CountMode --> Multiple{"出现多于一次"}
    Multiple -->|是| ThrowOverride
    Multiple -->|否| Continue["继续进入 sslmode 决策"]
```

**图表来源**
- [src/db/postgres-connection.ts:5-12](file://src/db/postgres-connection.ts#L5-L12)
- [src/db/postgres-connection.ts:24-27](file://src/db/postgres-connection.ts#L24-L27)

**章节来源**
- [src/db/postgres-connection.ts:5-12](file://src/db/postgres-connection.ts#L5-L12)
- [src/db/postgres-connection.ts:24-27](file://src/db/postgres-connection.ts#L24-L27)

## sslmode 决策树

### 三种决策结果

函数计算两个中间变量：

- `mode`：来自 `url.searchParams.get("sslmode")`，可为字符串或 `null`；
- `local`：host 是否位于 loopback 集合。

明文判断的完整语义为：

1. `sslmode === "disable"` 且 （host 属于 loopback 或 host 等于 `postgres`）时，使用明文；
2. `sslmode` 为 `null` 且 host 属于 loopback 时，使用明文；
3. 否则进入加密路径。

### 非明文路径的合法取值

在非明文模式下，`sslmode` 的取值只能是 `require` 或 `verify-full`。任何其它非 null 值都会抛出：

> PostgreSQL SSL mode conflicts with the canonical TLS contract.

这一限制保证“非明文”分支永远不会落入宽松或未知的 TLS 语义。即使运行环境传入 `prefer`、`allow`、`verify-ca` 等值，也会被拒绝。

### verify-full 的意义

当选择 `verify-full` 时，服务端证书必须：

- 通过系统 CA 链校验；
- SNI servername 与证书中主体名称匹配；
- 至少满足 TLS 1.2 最低版本。

这是生产环境推荐使用的高置信度模式。

```mermaid
flowchart TD
    ReadMode["读取 sslmode"] --> Disable{"sslmode 是否为 disable"}
    Disable -->|是| DisableLocal{"host 为 loopback 或 host 等于 postgres"}
    DisableLocal -->|是| Plain["明文连接"]
    DisableLocal -->|否| TlsPath["进入加密路径"]
    Disable -->|否| NullOrOther{"sslmode 是否为 null"}
    NullOrOther -->|是| NullLocal{"host 是否为 loopback"}
    NullLocal -->|是| Plain
    NullLocal -->|否| TlsPath
    NullOrOther -->|否| Allowed{"sslmode 是 require 或 verify-full"}
    Allowed -->|是| TlsPath
    Allowed -->|否| Reject["抛出与 TLS 契约冲突"]
```

**图表来源**
- [src/db/postgres-connection.ts:28-32](file://src/db/postgres-connection.ts#L28-L32)

**章节来源**
- [src/db/postgres-connection.ts:28-32](file://src/db/postgres-connection.ts#L28-L32)

## 明文与加密连接输出形态

### 明文输出

当 `plaintext` 为真时，函数：

1. 从 `url.searchParams` 删除 `sslmode`；
2. 调用 `url.toString()` 生成连接字符串；
3. 返回 `{ connectionString, ssl: false }`。

删除 `sslmode` 的原因很直接：URL 中已经声明过 `sslmode=disable`，而驱动同时收到显式的 `ssl: false` 时会存在语义冗余。先清理查询参数，再交给驱动处理，可以降低不同驱动版本的行为差异。

需要注意的是，虽然 `ssl` 字段为 `false`，连接字符串本身仍可能被传递给更上游的日志或监控组件，因此部署时应确保 DATABASE_URL 不被写入不受信任的系统日志。

### 加密输出

当 `plaintext` 为假时，函数返回如下 SSL 配置：

| 字段 | 值 | 安全含义 |
|---|---|---|
| `rejectUnauthorized` | `true` | 禁用匿名或未校验端点的加密连接 |
| `ca` | 系统默认 CA 集合 | 使用操作系统默认信任库，不再手工注入 CA |
| `servername` | IP 地址时为 `undefined`，域名为 host | 正确设置 SNI |
| `checkServerIdentity` | 调用 `checkServerIdentity(host, certificate)` | 执行标准证书身份检查 |
| `minVersion` | `"TLSv1.2"` | 拒绝弱版本握手 |

### servername 与 SNI

当 host 通过 `node:net.isIP` 判定为纯 IP 地址时，`servername` 被置为 `undefined`；只有域名才把 host 作为 SNI 发送。这样做的原因是 IP 地址无法可靠绑定证书主题，证书校验应以 `checkServerIdentity` 与系统 CA 为主，而不宜强行向服务器报告错误的 SNI。

相反，当 host 是域名时，必须携带 SNI，这样远程 AWS RDS、Cloudflare Tunnel、CDN 或云厂商托管数据库才能返回与域名对应的证书。

```mermaid
flowchart TD
    Decision{"plaintext 是否为真"}
    Decision -->|是| DeleteMode["删除 searchParams 中的 sslmode"]
    DeleteMode --> BuildString["生成 connectionString"]
    BuildString --> ReturnPlain["返回明文连接对象"]
    Decision -->|否| BuildSsl["构造 rejectUnauthorized、CA、servername、checkServerIdentity、minVersion"]
    BuildSsl --> ReturnTls["返回加密连接对象"]
```

**图表来源**
- [src/db/postgres-connection.ts:34-60](file://src/db/postgres-connection.ts#L34-L60)

**章节来源**
- [src/db/postgres-connection.ts:34-60](file://src/db/postgres-connection.ts#L34-L60)

## 生产与开发环境变量组合建议

### 生产环境

推荐把加密语义写进 `DATABASE_URL` 的查询参数，并由平台注入：

```text
postgresql://app:rH*Password@rds-host.rds.amazonaws.com:5432/rivalhub?sslmode=require
```

其中：

- 用户名不应是 `postgres`；
- 密码应避免出现在 shell 历史中，建议使用环境变量或平台凭据服务；
- 生产实例的 `sslmode` 建议使用 `require`，并可升级到 `verify-full`；
- 服务器证书需由受信任 CA 签发，且 SAN 或 CN 包含 `rds-host.rds.amazonaws.com`；
- 不建议在生产中通过 `sslrootcert` 手动覆盖系统 CA。

### Docker Compose 内部数据库

`compose.yaml` 当前将数据库放在 `database` 内网网络，且通过 `docker` 的服务名 `postgres` 访问：

```text
DATABASE_URL=postgres://rivalhub:${RIVALHUB_DB_PASSWORD}@postgres:5432/rivalhub?sslmode=disable
```

这种写法配合以下机制可以被策略函数接受：

1. host 为 `postgres`，不等于 loopback；
2. 查询参数中没有 `tlsOverrides` 中的键；
3. `sslmode=disable` 存在但未被禁止；
4. 因此进入明文分支。

需要注意：这个 compose 配置文件代表的是本地或宿主机编排场景，并非公共互联网的出站数据库连接。生产部署应当改用受信任证书与 `verify-full`。

### 开发与测试数据库

本地开发更适合两种方式：

#### 方式一：RIVALHUB_LOCAL_DATABASE_URL

`scripts/db/local-environment.ts` 提供面向本地的数据库 URL 断言与开发环境构建工具。它要求：

- 协议必须是 `postgres:` 或 `postgresql:`；
- host 必须是 `localhost`、`127.0.0.1`、`::1` 或 `[::1]`；
- 开发脚本会把 `RIVALHUB_LOCAL_DATABASE_URL` 转换为 `DATABASE_URL`。

这种方式的优势是可以在启动时再次确认连接目标是本机数据库，从而减少误连测试库的风险。

#### 方式二：直接 DATABASE_URL

可以直接把开发 PostgreSQL 指向本机：

```text
DATABASE_URL=postgresql://...@localhost:5432/...
```

由于 `localhost` 位于 loopback 集合，且没有 TLS 覆盖参数，策略函数会返回明文连接。开发机上的 PostgreSQL 应保持最小权限账号，不要复用生产密码。

```mermaid
graph TB
    DevEnv["开发环境变量"] --> LocalAssert["RIVALHUB_LOCAL_DATABASE_URL 断言"]
    LocalAssert --> LoopbackOnly{"host 是否在本地白名单"}
    LoopbackOnly -->|是| DevelopDb["明文连接到本地 PostgreSQL"]
    LoopbackOnly -->|否| RejectLocal["拒绝本地数据库 URL"]
    ProdEnv["生产环境变量"] --> CloudUrl["AWS RDS 或云托管 PostgreSQL"]
    CloudUrl --> RequireMode["sslmode=require 或 verify-full"]
    RequireMode --> VerifyFull["系统 CA + 证书身份校验"]
```

**章节来源**
- [compose.yaml:42-43](file://compose.yaml#L42-L43)
- [scripts/db/local-environment.ts:9-42](file://scripts/db/local-environment.ts#L9-L42)
- [scripts/db/local-environment.ts:60-92](file://scripts/db/local-environment.ts#L60-L92)
- [src/db/postgres-connection.ts:4-6](file://src/db/postgres-connection.ts#L4-L6)
- [src/db/postgres-connection.ts:24-32](file://src/db/postgres-connection.ts#L24-L32)

## 常见问题排查

### ERR_CERT_COMMON_NAME_INVALID

该错误通常意味着 SNI 与服务端证书的主体不匹配。常见原因包括：

| 原因 | 解决方向 |
|---|---|
| 把 IP 地址当作域名放入数据库 URL | 使用正式域名并通过 DNS 解析到云服务地址 |
| 证书仅签发到旧域名 | 申请包含真实 host 的 SAN 证书 |
| CNAME 链路缺少正确 SNI | 保持 database URL 中的 host 为最终可达域名 |
| 自签名证书未加入系统 CA | 生产不使用 self-signed；如需临时验证，应仅在受控环境操作 |

`postgresConnection` 在加密路径中对域名 host 设置 `servername`，并对证书执行标准身份检查。如果 host 是 IP 地址，则改为依靠 `checkServerIdentity` 与系统 CA，因此 IP 地址更适合作为内部直连用途，不建议用于公网验证。

### ENOTFOUND

DNS 解析失败通常来自：

- database URL 中的主机名拼写错误；
- 容器环境中缺少 DNS 上下文；
- AWS RDS 私有域名在应用侧不可解析；
- VPC、防火墙或 outbound proxy 阻止了 DNS 请求。

可以先用 `nslookup` 或 `dig` 验证 `rds-host.rds.amazonaws.com`，再确认应用在相同网络命名空间中具备一致解析能力。

### ECONNREFUSED

连接被拒绝通常表示目标端口不可达，而不是证书问题。应检查：

1. PostgreSQL 是否正在监听预期端口；
2. 防火墙是否放行了 5432；
3. 云服务是否开启了公网访问；
4. 负载均衡或隧道是否指向健康后端；
5. 容器网络是否仍在 `database` 网络中。

注意，`ECONNREFUSED` 发生在 TCP 层之前或握手之前，与 TLS 版本、CA、SNI 没有直接关系。

### connectionTimeoutMillis 告警

握手超时可能由以下情况导致：

- 数据库 CPU 或锁等待过高；
- 云端实例规格不足；
- TLS 握手涉及长证书链加载；
- 出口代理限流或空闲超时；
- `pg` client 的 `connectionTimeoutMillis` 小于网络往返时间。

这类告警应先观察数据库负载与证书链大小，再考虑调大连接超时阈值。不要把超时问题误判为证书问题。

### verify-full 因 CA 过期失败

当 `sslmode=verify-full` 时报证书链无效，可能是：

- 操作系统或容器基础镜像的 CA 包未更新；
- 云服务轮换根证书后，应用未重新拉取镜像；
- CA bundle 被缓存但未刷新；
- 使用了已被吊销或已过期的中间证书。

修复顺序建议为：

1. 确认 `node --tls-info` 或 `node -e "..."` 可观察到最新系统 CA；
2. 更新镜像与操作系统 CA 包；
3. 重启应用进程；
4. 若确为过渡期证书，可在审计后短期注入受控 CA，但不应用于长期生产。

### 无法覆盖 TLS 参数

若日志出现“PostgreSQL URL cannot override the host or TLS configuration”，应检查 URL 拼接过程中是否插入了：

- `host`
- `ssl`
- `sslcert`
- `sslkey`
- `sslrootcert`
- `sslpassword`
- `uselibpqcompat`
- `sslnegotiation`
- 多个 `sslmode`

这些键必须由程序或部署平台控制，不应由用户输入、URL 片段或第三方中间件拼接。

### Invalid PostgreSQL URL

该错误意味着 URL 不符合策略契约，可能来自：

- 使用了 `http:` 或 `https:`；
- host 为空；
- host 包含 `%`；
- URL 尾部带有 `#`；
- 初始 `new URL` 解析失败。

排查时可按错误发生的位置快速缩小范围：先打印 URL 长度、协议段、host 段、是否有 hash 后缀。

[本节为通用故障排查指导，不直接分析具体代码实现]

## 与 compose.yaml、Caddy 反向代理的关系说明

`compose.yaml` 中的 Caddy 负责 HTTP 与 HTTPS 入口，以及 `RIVALHUB_DOMAIN` 的域名路由。它与 PostgreSQL TLS 是两个完全独立的网络安全边界：

| 层次 | 职责 |
|---|---|
| Caddy 反向代理 | 终止 HTTP/HTTPS，转发到 Next.js 应用 |
| PostgreSQL TLS | 终止于应用进程，使用系统 CA 校验数据库服务器 |
| `compose.yaml` 数据库网络 | 隔离数据库容器与外部网络 |
| `DATABASE_URL` | 定义 Node 应用连接 PostgreSQL 时的主机、认证与 TLS 模式 |

`compose.yaml` 中的 `DATABASE_URL` 使用 `sslmode=disable`，是因为 compose 场景下应用与 PostgreSQL 在同一编排环境中，数据库通过 `database` 内网 network 和 `postgres` 服务名可达。此时明文连接的风险面主要由容器网络与主机文件系统权限收敛。

而生产环境的 PostgreSQL 通常在云服务商提供的可信网络或受 VPC 控制的主机族上运行，出站连接会经过公网或专有云通道，因此必须使用受信任证书进行双向身份校验。

```mermaid
graph LR
    Client["外部客户端"] --> Caddy["Caddy 反向代理"]
    Caddy --> App["Next.js 应用"]
    App --> DbTls["PostgreSQL TLS 决策"]
    DbTls -->|明文| LocalPg["本地或 compose 内 PostgreSQL"]
    DbTls -->|加密| CloudPg["AWS RDS 或托管 PostgreSQL"]
```

[该图为架构关系示意，不反映单一源码文件的类结构]

**章节来源**
- [compose.yaml:4-87](file://compose.yaml#L4-L87)
- [src/db/postgres-connection.ts:24-32](file://src/db/postgres-connection.ts#L24-L32)

## 最小变更检查清单

修改数据库连接相关安全行为前，请逐项核对：

1. 是否新增了对 URL 的假设，而没有同步提升校验。
2. 是否把新的 TLS 相关查询参数加入 `tlsOverrides`。
3. 是否新增了除 `require`、`verify-full` 之外的合法 sslmode。
4. 是否扩大了 loopback 集合，使原本外部的 host 被当作本地节点。
5. 是否影响数据库迁移、备份、统计回填或测试工具。
6. 是否清楚明文模式只在 loopback、`host === 'postgres'` 或显式 `sslmode=disable` 的特定条件下生效。
7. 是否检查了 CA 信任库、SNI、证书 SAN 与系统镜像更新。
8. 是否排除了 URL 中隐藏的第一个 `sslmode` 或多个 `sslmode` 参数。
9. 是否确认错误消息能清晰区分“URL 非法”“TLS 覆盖”与“sslmode 不合法”。
10. 是否确认该函数仅承担连接策略，不自行创建 socket、代理或加密上下文。

**章节来源**
- [src/db/postgres-connection.ts:1-61](file://src/db/postgres-connection.ts#L1-L61)
- [scripts/db/local-environment.ts:9-42](file://scripts/db/local-environment.ts#L9-L42)
- [compose.yaml:42-43](file://compose.yaml#L42-L43)