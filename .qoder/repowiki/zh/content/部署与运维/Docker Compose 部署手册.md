# Docker Compose 部署手册

<cite>
**本文引用的文件**
- [compose.yaml](file://compose.yaml)
- [compose.host-caddy.yaml](file://compose.host-caddy.yaml)
- [Dockerfile](file://Dockerfile)
- [Caddyfile](file://Caddyfile)
- [.env.example](file://.env.example)
- [init-postgres.sh](file://scripts/ops/init-postgres.sh)
- [client-ip.ts](file://src/lib/http/client-ip.ts)
</cite>

## 目录

1. [简介](#简介)
2. [项目结构](#项目结构)
3. [核心组件](#核心组件)
4. [架构总览](#架构总览)
5. [详细组件分析](#详细组件分析)
6. [依赖关系与健康检查链](#依赖关系与健康检查链)
7. [环境变量配置说明](#环境变量配置说明)
8. [部署步骤](#部署步骤)
9. [故障排查指南](#故障排查指南)
10. [结论](#结论)
11. [附录：端口、网络与卷清单](#附录端口网络与卷清单)

## 简介

本手册面向使用 `docker compose` 在宿主机上运行 RivalHub 的个人服务器与小型团队环境，目标是在一个仓库中完成三个服务的端到端部署：

| 服务 | 容器角色 | 对外或关键端口 | 持久化与隔离 |
|---|---|---:|---|
| `caddy` | HTTP/HTTPS 边界与反向代理 | 宿主 `80/tcp`、`443/tcp`、`443/udp` | Caddy 数据与配置位于 `caddy_data`、`caddy_config` |
| `rivalhub` | Next.js 应用与服务端后端 | 仅 `3000/tcp`，默认不暴露到宿主 | 可选开发模式下通过 `compose.host-caddy.yaml` 绑定回环地址 |
| `postgres` | PostgreSQL 17 数据库 | 仅 `5432/tcp`，对 `rivalhub` 可见 | 数据卷 `postgres_data` |

其中 `database` 网络被标记为 `internal: true`，这意味着该网络上的容器不可被外部直接访问。RivalHub 同时属于 `default` 与 `database` 两个网络：它可以访问 Postgres，而 Caddy 只能通过 `default` 网络解析并反向代理 `rivalhub:3000`。这一分层设计避免了对应用容器的额外公网入口。

## 项目结构

与部署直接相关的顶层文件和脚本如下。其余源码目录（如 `src/`、`workers/`、`tests/`）参与构建镜像和应用逻辑，但不在本部署手册的范围内展开。

```mermaid
graph TB
    A["宿主机"] --> B["Caddy 80/443"]
    B --> C["RivalHub Next 应用<br/>内部端口 3000"]
    C --> D["PostgreSQL 17<br/>database 隔离网络"]
    B --> E["Caddyfile 反向代理规则"]
    C --> F["Drizzle 迁移与应用数据库连接"]
    D --> G["postgres_data 数据卷"]
```

**图表数据来源**
- [compose.yaml:1-110](file://compose.yaml#L1-L110)
- [Caddyfile:1-17](file://Caddyfile#L1-L17)

**章节来源**
- [compose.yaml:1-110](file://compose.yaml#L1-L110)
- [compose.host-caddy.yaml:1-7](file://compose.host-caddy.yaml#L1-L7)
- [Caddyfile:1-17](file://Caddyfile#L1-L17)

## 核心组件

### Caddy 边界服务

Caddy 负责处理外部流量、TLS 生命周期和请求转发。它读取 `RIVALHUB_DOMAIN` 环境变量作为站点主机名，将 `/api/cron/*` 返回 `404`，并将剩余请求转发给 `rivalhub:3000`。错误分支会对健康检查与超时等上游失败进行包装，并对公共 API 统一返回 `application/problem+json` 类型响应。

需要强调的是：当前 `Caddyfile` 未显式声明证书获取方式。它依赖于 Caddy 根据 `RIVALHUB_DOMAIN` 自动探测 DNS 并进行证书管理；若域名无法解析或无法验证，将无法完成 HTTPS 握手。

**章节来源**
- [compose.yaml:4-19](file://compose.yaml#L4-L19)
- [Caddyfile:1-17](file://Caddyfile#L1-L17)

### RivalHub 应用服务

RivalHub 容器由 `Dockerfile` 构建，采用 Node.js Slim 基础镜像，先安装依赖并执行前端构建及数据库迁移，再暴露 `3000` 端口并启动应用。其健康检查会周期调用 `/api/health`。

在服务侧客户端 IP 识别方面，应用通过 `RIVALHUB_TRUST_CADDY_CLIENT_IP` 决定是否信任 Caddy 注入的自定义请求头。当该变量等于字符串 `"1"` 时，解析器从 `x-rivalhub-client-ip` 获取真实客户端 IP；否则忽略该头部。这是 Caddy 与 Next 之间安全协作的关键点。

**章节来源**
- [Dockerfile:1-31](file://Dockerfile#L1-L31)
- [compose.yaml:20-77](file://compose.yaml#L20-L77)
- [client-ip.ts:1-13](file://src/lib/http/client-ip.ts#L1-L13)

### PostgreSQL 数据库服务

PostgreSQL 使用官方 `postgres:17` 镜像，默认数据库名为 `rivalhub`，并通过初始脚本为应用创建专用角色、授予 `rivalhub` 数据库和 `public` 模式的所有权。初始化脚本要求 `RIVALHUB_DB_PASSWORD` 符合特定长度格式，若不符合会立即退出初始化流程。

**章节来源**
- [compose.yaml:78-96](file://compose.yaml#L78-L96)
- [init-postgres.sh:1-14](file://scripts/ops/init-postgres.sh#L1-L14)

## 架构总览

下面的架构图展示容器、网络和健康检查之间的实际关系。

```mermaid
graph TB
    subgraph "Default 网络"
        Caddy["Caddy<br/>80、443"]
        App["RivalHub<br/>3000"]
    end

    subgraph "Internal database 网络"
        Postgres["PostgreSQL 17<br/>5432"]
    end

    Browser["浏览器"] --> Caddy
    Caddy --> App
    App --> Postgres
```

**图表数据来源**
- [compose.yaml:4-110](file://compose.yaml#L4-L110)

该图反映以下部署契约：

1. 用户仅可直接到达 Caddy。
2. RivalHub 不向宿主机暴露默认端口。
3. PostgreSQL 仅通过 `database` 内部网络被应用访问。
4. Caddy 与 RivalHub 位于同一默认网络，因此可以互相通过服务名解析。

## 详细组件分析

### 网络连接矩阵

| 发起方 | 目标 | 目标服务名 | 端口 | 是否可外网访问 |
|---|---|---:|---:|---|
| 浏览器 | Caddy | 本机 | `80`、`443` | 是 |
| 浏览器 | RivalHub | 本机 | — | 否，除非启用 host-caddy 配置文件中的端口映射 |
| RivalHub | Postgres | `postgres` | `5432` | 仅 `database` 网络可达 |
| Caddy | RivalHub | `rivalhub` | `3000` | 仅默认网络可达 |

**章节来源**
- [compose.yaml:4-110](file://compose.yaml#L4-L110)

### 反向代理与 X-Forwarded-* 安全含义

Caddy 通过 `header_up` 把 `http.vars.client_ip` 写入 `X-RivalHub-Client-IP`。RivalHub 只有在明确开启信任开关时才读取该头，并且会进一步校验它是否为合法 IPv4 或 IPv6 地址；不合法或非预期场景将返回空值，从而降级为更保守的客户端地址判断。

`RIVALHUB_TRUST_CADDY_CLIENT_IP="1"` 的安全语义可以概括为：**“我只信任由我控制的边界代理传入的请求头”**。它不应与开放的外部入口混用。只要 RivalHub 没有对 `3000` 端口做宿主机暴露，该变量通常保持安全。

`allowedDevOrigins` 目前仅应用于本地数据库目标，用于允许来自回环地址的开发请求。生产环境应确保只通过受控域名与已配置的代理访问应用。

```mermaid
flowchart TD
    Start["收到请求"] --> TrustCheck{"是否开启<br/>Caddy 客户端 IP 信任"}
    TrustCheck -->|"否"| Ignore["忽略自定义客户端 IP"]
    TrustCheck -->|"是"| ReadHeader["读取<br/>x-rivalhub-client-ip"]
    ReadHeader --> Validate["是否为合法 IP"]
    Validate -->|"是"| UseIp["使用该真实 IP"]
    Validate -->|"否"| Ignore
```

**图表数据来源**
- [client-ip.ts:1-13](file://src/lib/http/client-ip.ts#L1-L13)
- [Caddyfile:1-17](file://Caddyfile#L1-L17)

**章节来源**
- [client-ip.ts:1-13](file://src/lib/http/client-ip.ts#L1-L13)
- [Caddyfile:1-17](file://Caddyfile#L1-L17)
- [next.config.ts:8-8](file://next.config.ts#L8-L8)

### Caddy TLS 与证书来源

当前实现依赖域名解析和 Caddy 的内置机制获得证书。部署时应确认：

- `RIVALHUB_DOMAIN` 必须能解析到当前服务器公网地址。
- 入站 `80/tcp` 与 `443/tcp` 未被其他程序占用。
- 防火墙与云平台安全组放行上述端口。
- 若使用自签或私有证书，需在现有策略基础上额外提供证书路径与域名匹配设置；原 `Caddyfile` 本身不含显式证书段落。

```mermaid
sequenceDiagram
    participant Client as "浏览器"
    participant Caddy as "Caddy"
    participant App as "RivalHub"

    Client->>Caddy: "HTTP / HTTPS 请求"
    Caddy->>Caddy: "检查域名与可用证书"
    alt "上游服务正常"
        Caddy->>App: "转发到 rivalhub:3000"
        App-->>Caddy: "业务响应"
        Caddy-->>Client: "加密响应"
    else "上游返回 502/503/504"
        Caddy->>Caddy: "错误处理器封装响应"
        Caddy-->>Client: "标准问题详情响应"
    end
```

**图表数据来源**
- [Caddyfile:1-17](file://Caddyfile#L1-L17)
- [compose.yaml:4-19](file://compose.yaml#L4-L19)

**章节来源**
- [Caddyfile:1-17](file://Caddyfile#L1-L17)

### PostgreSQL 初始化与权限模型

首次挂载的空数据卷会被初始化脚本处理。它会：

1. 校验 `RIVALHUB_DB_PASSWORD`。
2. 创建具有登录能力的 `rivalhub` 角色。
3. 将 `rivalhub` 数据库所有权交给该角色。
4. 将 `public` 模式所有权交给该角色。

`DATABASE_URL` 中使用的用户名是 `rivalhub`，而非 `POSTGRES_PASSWORD` 对应的超级用户密码。后者适合仅在容器内部维护，不应暴露给非特权用途。

**章节来源**
- [init-postgres.sh:1-14](file://scripts/ops/init-postgres.sh#L1-L14)
- [compose.yaml:78-96](file://compose.yaml#L78-L96)
- [compose.yaml:31-33](file://compose.yaml#L31-L33)

## 依赖关系与健康检查链

Compose 中定义的服务启动顺序与连通性如下：

```mermaid
flowchart LR
    PG["postgres<br/>pg_isready"] -->|"service_healthy"| RH["rivalhub<br/>/api/health"]
    RH -->|"service_healthy"| CD["caddy<br/>反向代理"]
```

**图表数据来源**
- [compose.yaml:20-96](file://compose.yaml#L20-L96)

| 阶段 | 探测方式 | 默认间隔 | 默认超时 | 重试次数 |
|---|---|---:|---:|---:|
| Postgres 就绪 | `pg_isready -h 127.0.0.1 -U rivalhub -d rivalhub` | `5s` | `3s` | `12` |
| RivalHub 就绪 | 调用 `http://127.0.0.1:3000/api/health` | `30s` | `5s` | 由 Compose 使用引擎默认值 |
| Caddy | 未定义健康检查 | 由引擎默认行为决定 | 由引擎默认行为决定 | 由引擎默认行为决定 |

健康检查的意义在于避免 Caddy 在 RivalHub 尚未连接数据库时就开始接收外部流量。Postgres 的重试窗口约为 `12 × 5 = 60 秒`，随后才可能触发 RivalHub 健康检查。

**章节来源**
- [compose.yaml:20-96](file://compose.yaml#L20-L96)
- [Dockerfile:26-30](file://Dockerfile#L26-L30)

## 环境变量配置说明

### 必填项

| 变量 | 所在服务 | 作用 | 填写建议 |
|---|---|---|---|
| `RIVALHUB_DOMAIN` | Caddy、RivalHub | 对外域名与 HTTPS 主机名 | 可全局解析的完整域名 |
| `POSTGRES_PASSWORD` | Postgres | 容器内超级用户密码 | 至少随机生成一次 |
| `RIVALHUB_DB_PASSWORD` | Postgres、RivalHub | 应用专用角色的强密码 | 建议使用十六进制长密码 |
| `ADMIN_SESSION_SECRET` | RivalHub | 会话与 Cookie 加密密钥 | 重新轮换会使所有会话失效 |

`DATABASE_URL` 由 Compose 直接拼写，无需手工编辑。它的用户名是 `rivalhub`，主机是 `postgres`，端口为 `5432`，且关闭了 SSL 传输加密——因为连接发生在同一 Docker 主机上的容器间。

### 可选项

| 变量 | 默认值或范围 | 说明 |
|---|---:|---|
| `SMTP_HOST` | 无 | SMTP 主机 |
| `SMTP_PORT` | 无 | SMTP 端口 |
| `SMTP_SECURE` | `false` | SMTP 是否使用隐式 TLS |
| `SMTP_USER` | 无 | SMTP 用户名 |
| `SMTP_PASS` | 无 | SMTP 密码 |
| `SMTP_FROM` | 无 | 邮件发件人 |
| `STEAM_API_KEY` | 无 | Steam 平台集成密钥 |
| `OCR_PROVIDER` | `siliconflow` | 图像内容识别提供方 |
| `SILICONFLOW_API_KEY` | 无 | Siliconflow 接口鉴权 |
| `SILICONFLOW_API_URL` | 无 | Siliconflow 服务地址 |
| `SILICONFLOW_MODEL` | `Qwen/Qwen3.5-27B` | 默认 OCR 模型名 |
| `PRODUCT_TELEMETRY_ENVIRONMENT` | `production` | 遥测环境标识 |
| `PRODUCT_TELEMETRY_ENABLED` | `0` | 默认关闭产品遥测 |
| `PRODUCT_TELEMETRY_ORIGIN` | 无 | 遥测上报域名 |
| `PRODUCT_TELEMETRY_ENDPOINT` | 无 | 遥测上报路径 |
| `PRODUCT_TELEMETRY_SIGNING_KEY` | 无 | 遥测签名密钥 |
| `PRODUCT_TELEMETRY_ACCOUNT_KEY` | 无 | 遥测账户密钥 |
| `DB_TRAFFIC_KEY` | 无 | 可选数据库流量遥测标识 |
| `DB_TRAFFIC_SPOOL_DIRECTORY` | 无 | 可选缓冲目录 |
| `RIVALHUB_IMAGE` | GitHub Container Registry 最新发布标签 | 应用镜像版本 |
| `RIVALHUB_PULL_POLICY` | `always` | 镜像拉取策略 |
| `RIVALHUB_PUBLIC_API_ENABLED` | `1` | 公开数据 API 路由开关 |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | 无 | Turnstile 人机验证站点密钥 |
| `TURNSTILE_SECRET_KEY` | 无 | Turnstile 后端密钥 |

**章节来源**
- [compose.yaml:20-77](file://compose.yaml#L20-L77)
- [.env.example:1-66](file://.env.example#L1-L66)

## 部署步骤

### 前置条件

1. 准备 `.env` 文件：复制示例文件并填入必填域与密码。
2. 保证 `RIVALHUB_DOMAIN` 能解析到服务器公网地址。
3. 保证 `80` 与 `443` 端口空闲。
4. 保留 `5432` 不被宿主机上非容器 Postgres 占用，因为它会通过内部网络供容器使用。
5. 确保系统中有 `docker` 与 `docker compose v2`。

### 第一步：生成环境变量

```text
cp .env.example .env
```

随后编辑 `.env`，至少填写：

- `RIVALHUB_DOMAIN`
- `POSTGRES_PASSWORD`
- `RIVALHUB_DB_PASSWORD`
- `ADMIN_SESSION_SECRET`
- `SMTP_*` 中的必要项
- `STEAM_API_KEY`
- `OCR_PROVIDER` 及其提供商所需密钥
- 如需遥测，填写 `PRODUCT_TELEMETRY_*`

**章节来源**
- [.env.example:1-66](file://.env.example#L1-L66)

### 第二步：准备 Caddy 配置

项目已提供 `Caddyfile`，其中已包含基本反向代理和错误处理。如果需要在本地测试而不占用 `80/443`，应首先通过修改站点域名或使用已有端口转发方案进行验证，不要直接把未解析域名指向生产配置。

### 第三步：拉起数据库与应用

```text
docker compose up --detach postgres rivalhub caddy
```

此命令会依据 `depends_on` 条件依次等待数据库健康检查通过、应用健康检查通过，最后启动 Caddy。首次运行会自动拉取镜像、构建 RivalHub 应用镜像、执行迁移并创建数据库角色。

### 第四步：等待服务完全就绪

```text
docker compose ps
```

期望输出中 `postgres` 处于健康状态，`rivalhub` 也处于健康状态。Caddy 未定义健康检查，可通过端口可用性验证。

### 第五步：验证反向代理与 TLS

```text
curl --silent --head https://$RIVALHUB_DOMAIN/
curl --silent --resolve "$RIVALHUB_DOMAIN:443:<服务器公网IP>" https://$RIVALHUB_DOMAIN/
```

若域名尚未解析，浏览器会显示连接错误或证书错误。此时应优先检查 DNS 是否正确记录服务器地址。

### 第六步：验证数据库连接

```text
docker compose exec postgres pg_isready -h 127.0.0.1 -U rivalhub -d rivalhub
docker compose logs rivalhub | tail -n 200
```

RivalHub 日志应出现数据库连接成功信息，且不再报连接拒绝或认证失败。

### 第七步：检查客户端 IP 是否正确透传

若已完成 SMTP、Steam 或业务动作，可在应用日志中核对记录到的真实客户端 IP 是否与 Caddy 注入的一致。若未设置 `RIVALHUB_TRUST_CADDY_CLIENT_IP="1"`，应用不会读取自定义客户端头。

**章节来源**
- [compose.yaml:20-77](file://compose.yaml#L20-L77)
- [client-ip.ts:1-13](file://src/lib/http/client-ip.ts#L1-L13)

## 故障排查指南

### 域名未解析

症状：

- 浏览器提示无法连接。
- Caddy 日志持续报告证书获取失败。
- `curl https://$RIVALHUB_DOMAIN/` 超时或解析失败。

排查顺序：

1. 确认 `RIVALHUB_DOMAIN` 的值与 DNS 记录完全一致。
2. 使用 `nslookup` 或 `dig` 查询该域名是否解析为服务器公网地址。
3. 确认运营商和云服务商安全组放行 `80` 与 `443`。
4. 若近期更换过域名，执行一次完整的容器重启以便 Caddy 重新尝试证书申请。

### TLS 握手失败

常见原因包括：

- 域名未解析到本机。
- 已有 Nginx 或另一个 Caddy 实例占用了 `80` 或 `443`。
- 证书颁发机构通信被防火墙拦截。
- 证书尚未签发成功，但端口仍被占用。

可用命令：

```text
docker compose logs caddy --tail 100
sudo ss -ltnp | grep -E ':(80|443)'
```

若端口被其他进程占用，应先停止冲突服务，再恢复容器。

**章节来源**
- [compose.yaml:4-19](file://compose.yaml#L4-L19)

### Postgres 卷权限问题

症状：

- 数据库反复重启。
- 初始化脚本打印密码长度不符错误。
- 数据库日志中出现 `FATAL: could not create shared memory segment` 或文件系统权限错误。

处理方法：

1. 确认 `RIVALHUB_DB_PASSWORD` 符合要求长度。
2. 删除本地残留卷后重建：

```text
docker compose down -v
docker compose up --detach postgres rivalhub caddy
```

3. 若数据盘由不同用户挂载，需调整宿主目录下 `postgres_data` 所属用户与权限，使 PostgreSQL 可写入数据目录。

**章节来源**
- [compose.yaml:78-96](file://compose.yaml#L78-L96)
- [init-postgres.sh:1-14](file://scripts/ops/init-postgres.sh#L1-L14)

### 容器间 DNS 不可达

若看到 `getaddrinfo ENOTFOUND rivalhub`：

1. 确认 RivalHub 已经健康。
2. 查看应用日志：`docker compose logs rivalhub`。
3. 手动进入容器测试连通性：

```text
docker compose exec rivalhub sh -c "wget -qO- http://postgres:5432 || echo port-test"
```

注意只能对同属 `database` 网络的 `postgres` 解析，Caddy 也无法访问该网络。反之，RivalHub 也无法访问 `caddy` 以外的非指定服务。

**章节来源**
- [compose.yaml:97-99](file://compose.yaml#L97-L99)
- [compose.yaml:60-63](file://compose.yaml#L60-L63)
- [compose.yaml:91-95](file://compose.yaml#L91-L95)

### 内存不足导致 OOM Kill

症状：

- `rivalhub` 容器不断重启。
- 系统日志中出现 OOM Kill。
- `docker compose logs` 中频繁看到进程被终止。

缓解措施：

1. 检查 RivalHub 镜像拉取策略和资源限制。
2. 减小并发请求量或关闭不必要的可选功能，例如遥测。
3. 为 `rivalhub` 添加 CPU 与内存上限，防止单个实例耗尽宿主机资源。
4. 观察内核日志中的 OOM 事件以确认是哪一容器进程被终止。

注意：Compose 文件中当前未为这三个服务设置显式 `deploy.resources` 或 `mem_limit`。在生产服务器上应按工作负载调优。

**章节来源**
- [compose.yaml:4-110](file://compose.yaml#L4-L110)

### 会话因密钥变更全部失效

`ADMIN_SESSION_SECRET` 变更后，所有已签发 Cookie 都会失效，用户将被强制登出。应在计划维护时段操作，并向用户发出通知。

**章节来源**
- [.env.example:16-24](file://.env.example#L16-L24)

## 结论

该部署方案的边界控制集中在 Caddy，数据库连接限制在 `database` 内部网络，RivalHub 只在默认网络中提供内部 `3000` 端口。健康检查链确保外部流量不会在数据库与应用未完成初始化前进入。`RIVALHUB_TRUST_CADDY_CLIENT_IP` 提供了清晰的安全边界：只有经过明确信任的代理才会贡献客户端真实地址。

部署完成后，请至少验证四层连通性、TLS 证书、应用健康检查以及数据库初始化结果。后续生产部署还建议固定 RivalHub 镜像标签或 SHA 摘要、配置资源限制、定期备份 `postgres_data`，并审查日志轮转与磁盘空间。

[本节不引用具体代码文件]

## 附录：端口、网络与卷清单

### 端口映射

| 容器 | 端口 | 绑定位置 | 用途 |
|---|---:|---|---|
| Caddy | `80` | 宿主 | HTTP |
| Caddy | `443` | 宿主 | HTTPS |
| Caddy | `443/udp` | 宿主 | HTTP/3 |
| RivalHub | `3000` | 仅容器网络 | 默认不暴露 |
| PostgreSQL | `5432` | 仅容器网络 | 内部应用连接 |

若仅需本地调试，可加载 `compose.host-caddy.yaml` 配置文件，将 RivalHub 绑定到宿主回环地址 `127.0.0.1:3000`，避免把应用暴露到其他网卡。

**章节来源**
- [compose.yaml:4-19](file://compose.yaml#L4-L19)
- [compose.yaml:60-63](file://compose.yaml#L60-L63)
- [compose.host-caddy.yaml:1-7](file://compose.host-caddy.yaml#L1-L7)

### 数据卷

| 卷名 | 挂载路径 | 用途 |
|---|---|---|
| `postgres_data` | Postgres 数据目录 | 表、索引与角色对象 |
| `caddy_data` | Caddy 数据目录 | 证书与运行时状态 |
| `caddy_config` | Caddy 配置目录 | 扩展配置 |

**章节来源**
- [compose.yaml:98-110](file://compose.yaml#L98-L110)