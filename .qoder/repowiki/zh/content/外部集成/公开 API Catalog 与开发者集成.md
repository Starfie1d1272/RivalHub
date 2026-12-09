# 公开 API Catalog 与开发者集成

<cite>
**本文引用的文件**   
- [src/app/.well-known/api-catalog/route.ts](file://src/app/.well-known/api-catalog/route.ts)
- [src/lib/public-api/discovery.ts](file://src/lib/public-api/discovery.ts)
- [src/lib/public-api/http.ts](file://src/lib/public-api/http.ts)
- [src/lib/public-api/rate-limit.ts](file://src/lib/public-api/rate-limit.ts)
- [src/lib/public-api/instance.ts](file://src/lib/public-api/instance.ts)
- [src/lib/public-api/openapi.ts](file://src/lib/public-api/openapi.ts)
- [src/lib/public-api/schemas.ts](file://src/lib/public-api/schemas.ts)
- [src/lib/public-api/parameters.ts](file://src/lib/public-api/parameters.ts)
- [src/lib/public-api/directory.ts](file://src/lib/public-api/directory.ts)
- [src/lib/public-api/matches.ts](file://src/lib/public-api/matches.ts)
- [src/lib/public-api/statistics.ts](file://src/lib/public-api/statistics.ts)
- [src/lib/public-api/dataset.ts](file://src/lib/public-api/dataset.ts)
- [src/lib/public-api/evidence.ts](file://src/lib/public-api/evidence.ts)
- [src/app/api/public/v1/route.ts](file://src/app/api/public/v1/route.ts)
- [src/app/api/public/v1/meta/route.ts](file://src/app/api/public/v1/meta/route.ts)
- [src/app/api/public/v1/seasons/[slug]/route.ts](file://src/app/api/public/v1/seasons/[slug]/route.ts)
- [src/app/api/public/v1/seasons/[slug]/matches/route.ts](file://src/app/api/public/v1/seasons/[slug]/matches/route.ts)
- [src/app/api/public/v1/matches/[matchId]/route.ts](file://src/app/api/public/v1/matches/[matchId]/route.ts)
- [src/app/api/public/v1/seasons/[slug]/stats/players/route.ts](file://src/app/api/public/v1/seasons/[slug]/stats/players/route.ts)
- [src/app/api/public/v1/seasons/[slug]/stats/teams/route.ts](file://src/app/api/public/v1/seasons/[slug]/stats/teams/route.ts)
- [src/app/api/public/v1/openapi.json/route.ts](file://src/app/api/public/v1/openapi.json/route.ts)
- [src/lib/action-utils.ts](file://src/lib/action-utils.ts)
</cite>

## 目录

1. [介绍](#介绍)
2. [项目结构](#项目结构)
3. [核心组件](#核心组件)
4. [架构总览](#架构总览)
5. [关键组件详细分析](#关键组件详细分析)
6. [依赖关系分析](#依赖关系分析)
7. [请求与响应示例](#请求与响应示例)
8. [版本兼容与向后兼容策略](#版本兼容与向后兼容策略)
9. [限流与错误排查](#限流与错误排查)
10. [结论](#结论)

## 介绍

RivalHub 的公开数据能力位于稳定的 `/api/public/v1` 路径下，同时通过 `/.well-known/api-catalog` 暴露机器可读的能力发现描述。该 API 面向第三方统计、直播或数据分析应用，提供公开赛季、赛事、比分、选手和战队指标、地图证据以及数据集导出能力；它并不直接暴露受修改权限控制的内部命令入口。

对外集成的主要边界是：

- 所有公开路由只接受 GET、HEAD 和 OPTIONS 请求。
- 认证不是客户端 Token 注入模式，实例启用状态由环境变量控制，鉴权以“是否处于公开实例状态”为核心。
- 限流按请求来源 IP 在进程内维护分钟级配额。
- 请求参数、请求体字段和返回字段均由 Zod Schema 严格校验，失败统一转换为结构化问题对象。
- Server Actions 仅作为内部受控命令入口；外部使用者不应把前端表单提交路径视为公开 API。

## 项目结构

公开接口被拆分为三层：

1. **Next.js App Router 路由**：定义实际 HTTP 路径、方法、查询解析和资源读取调用。
2. **`src/lib/public-api/*` 领域库**：封装 OpenAPI 元信息、Schema 集合、参数解析、实例配置、HTTP 封装、限流、目录、比赛、统计、数据集和证据组装逻辑。
3. **数据库与缓存标签**：读取真实赛事、匹配、阵容、统计、证据和数据集，并用 Next Cache 与显式缓存标签控制失效范围。

```mermaid
graph TB
    Client["外部客户端"] --> WellKnown[".well-known/api-catalog"]
    WellKnown --> Discovery["discovery.buildApiCatalog"]
    Client --> PublicV1["/api/public/v1"]
    PublicV1 --> RouteLayer["App Router 路由"]
    RouteLayer --> HttpWrap["http.publicGet<br/>限流与错误映射"]
    HttpWrap --> Directory["directory 季度目录"]
    HttpWrap --> Matches["matches 比赛详情"]
    HttpWrap --> Stats["statistics 选手与战队统计"]
    HttpWrap --> Dataset["dataset 数据集"]
    HttpWrap --> Evidence["evidence 地图证据与归档"]
    HttpWrap --> OpenApi["openapi 构建 OpenAPI"]
    Directory --> Database["数据库与缓存标签"]
    Matches --> Database
    Stats --> Database
    Dataset --> Database
    Evidence --> Database
    OpenApi --> Schemas["schemas 与 openapi 构建器"]
```

**图表来源**

- [src/app/.well-known/api-catalog/route.ts:1-31](file://src/app/.well-known/api-catalog/route.ts#L1-L31)
- [src/lib/public-api/discovery.ts:1-60](file://src/lib/public-api/discovery.ts#L1-L60)
- [src/app/api/public/v1/route.ts:1-34](file://src/app/api/public/v1/route.ts#L1-L34)
- [src/lib/public-api/http.ts:1-155](file://src/lib/public-api/http.ts#L1-L155)

**章节来源**

- [src/app/.well-known/api-catalog/route.ts:1-31](file://src/app/.well-known/api-catalog/route.ts#L1-L31)
- [src/app/api/public/v1/route.ts:1-34](file://src/app/api/public/v1/route.ts#L1-L34)

## 核心组件

| 组件 | 职责 | 相关代码位置 |
|---|---|---|
| `discovery.ts` | 生成 JSON Link Set，给出 API 根、OpenAPI、元信息、文档和服务目录的发现链接 | `src/lib/public-api/discovery.ts` |
| `http.ts` | 提供 `publicGet`、`problem`、`json`、`methodNotAllowed`、`options`、`invalidParameters`、`notFound` | `src/lib/public-api/http.ts` |
| `rate-limit.ts` | 进程内每分钟 IP 配额判断、重复数据集导出飞行保护 | `src/lib/public-api/rate-limit.ts` |
| `openapi.ts` | 将路由表与 Zod Schema 编译为 OpenAPI 3.1 文档 | `src/lib/public-api/openapi.ts` |
| `schemas.ts` | 公开数据的类型契约与错误模型 | `src/lib/public-api/schemas.ts` |
| `parameters.ts` | slug 与 ID 解析及不合法时的 404 转换 | `src/lib/public-api/parameters.ts` |
| `directory.ts` | 公开季度、队伍、赛程和通用查询解析 | `src/lib/public-api/directory.ts` |
| `matches.ts` | 公开比赛详情、选手 Steam 映射、图档汇总和演示档案标记 | `src/lib/public-api/matches.ts` |
| `statistics.ts` | 公开选手与战队统计、Demo 切片与 scoreboard 摘要 | `src/lib/public-api/statistics.ts` |
| `dataset.ts` | 序列化赛季数据集并计算弱 ETag | `src/lib/public-api/dataset.ts` |
| `evidence.ts` | 组装 MapData、覆盖范围和可下载研究包元信息 | `src/lib/public-api/evidence.ts` |
| `instance.ts` | 从环境变量读取组织名、版本和 API 开关 | `src/lib/public-api/instance.ts` |

**章节来源**

- [src/lib/public-api/discovery.ts:1-60](file://src/lib/public-api/discovery.ts#L1-L60)
- [src/lib/public-api/http.ts:1-155](file://src/lib/public-api/http.ts#L1-L155)
- [src/lib/public-api/rate-limit.ts:1-52](file://src/lib/public-api/rate-limit.ts#L1-L52)
- [src/lib/public-api/openapi.ts:1-326](file://src/lib/public-api/openapi.ts#L1-L326)
- [src/lib/public-api/schemas.ts:1-529](file://src/lib/public-api/schemas.ts#L1-L529)
- [src/lib/public-api/parameters.ts:1-14](file://src/lib/public-api/parameters.ts#L1-L14)

## 架构总览

### 标准公开 API 调用序列

```mermaid
sequenceDiagram
    participant Client as "外部客户端"
    participant Route as "App Router 路由"
    participant Http as "http.publicGet"
    participant Limit as "rate-limit.admitPublicRequest"
    participant Domain as "领域处理器"
    participant DB as "数据库与缓存"

    Client->>Route: "GET /api/public/v1/{path}"
    Route->>Http: "包装读取函数"
    Http->>Limit: "IP + heavy 判定"
    alt "超出配额"
        Limit-->>Http: "限制结果"
        Http-->>Client: "429 带 Retry-After"
    else "允许访问"
        Http->>Domain: "执行具体读取"
        Domain->>DB: "查询公共数据"
        DB-->>Domain: "校验后的数据结构"
        Domain-->>Http: "JSON 数据或空资源"
        Http-->>Client: "200 或 304 响应"
    end
```

**图表来源**

- [src/app/api/public/v1/seasons/[slug]/matches/route.ts:1-27](file://src/app/api/public/v1/seasons/[slug]/matches/route.ts#L1-L27)
- [src/lib/public-api/http.ts:100-155](file://src/lib/public-api/http.ts#L100-L155)
- [src/lib/public-api/rate-limit.ts:19-38](file://src/lib/public-api/rate-limit.ts#L19-L38)

### 能力发现流程

```mermaid
flowchart TD
    Start["客户端访问 /.well-known/api-catalog"] --> ResolveOrigin["获取应用来源地址"]
    ResolveOrigin --> Build["buildApiCatalog 生成 linkset"]
    Build --> Response["application/linkset+json"]
    Response --> MetaLink["meta 包含 service-desc 与 describedby"]
    MetaLink --> OpenApiLink["OpenAPI 3.1 文档"]
    OpenApiLink --> Guide["llms.txt 开发说明"]
```

**图表来源**

- [src/app/.well-known/api-catalog/route.ts:15-30](file://src/app/.well-known/api-catalog/route.ts#L15-L30)
- [src/lib/public-api/discovery.ts:1-60](file://src/lib/public-api/discovery.ts#L1-L60)

## 关键组件详细分析

### `.well-known/api-catalog` 能力发现机制

`/.well-known/api-catalog` 返回 JSON Link Set，内容为 `application/linkset+json`，并使用 RFC 9727 profile 媒体类型。它的两个锚点是服务目录和元信息：

- 根锚点列出 `/api/public/v1/meta`。
- `/api/public/v1/meta` 锚点列出 OpenAPI 描述和 `/llms.txt` 用户指南。

路由使用 `requireApplicationOrigin` 确定基础来源地址，并通过 `publicGet` 进入统一的限流、跨域和错误处理链路。返回头包括 `Cache-Control: public, max-age=300`，因此缓存层可以快速复用最近发现的目录描述。

`buildApiCatalog` 还会生成与服务目录关联的服务描述链接。这意味着消费者可以先拉取 discovery，再依次解析 meta、OpenAPI 和用户指南，无需硬编码全部 API URL。

**章节来源**

- [src/app/.well-known/api-catalog/route.ts:1-31](file://src/app/.well-known/api-catalog/route.ts#L1-L31)
- [src/lib/public-api/discovery.ts:1-60](file://src/lib/public-api/discovery.ts#L1-L60)

### OpenAPI 描述与 Schema 体系

`openapi.ts` 中的路由表声明了每个公开的 GET 路径、operationId、Zod Schema 名称、缓存策略、操作 tag、摘要、描述以及可选的请求头与查询字段。OpenAPI 文档由这些声明和 `schemas.ts` 中的 Zod Schema 共同生成：

- 路径变量如 `{slug}` 会被识别为 path parameter。
- 可选 query 字段从 `z.toJSONSchema(schema, { io: "input" })` 提取输入 Schema。
- 数据集、二进制归档和其他条件响应会添加 `If-None-Match` header、`ETag`、`Content-Length` 与 `Content-Disposition`。
- 所有问题响应都使用 `application/problem+json`，并引用 `Problem` schema。
- `contract` tier 的路径不走常规 IP 限流门。

`schemas.ts` 定义了整个公开接口的类型契约，包括：

- `ApiRoot`：服务根，列出 meta、seasons、openapi、guide 和 catalog 链接。
- `Meta`：组织名、RivalHub 版本、API 版本和 capabilities。
- `Season`、`Teams`、`Matches`、`Match`。
- `PlayerStats`、`TeamStats`，含 scoreboard、demo slice、coverage。
- `MapData`，包含 match 上下文、覆盖范围、map evidence、capabilities 与 archive。
- `Dataset`，包含 manifest、season、teams、matches、playerStats、teamStats 和 coverage。
- `Problem`，统一错误模型。
- `sharedSchemas`，便于在 OpenAPI components 中复用片段。

**章节来源**

- [src/lib/public-api/openapi.ts:1-326](file://src/lib/public-api/openapi.ts#L1-L326)
- [src/lib/public-api/schemas.ts:1-529](file://src/lib/public-api/schemas.ts#L1-L529)

### 已发布能力分组

当前 `Meta.capabilities` 固定输出四个能力项：

| 能力键 | 含义 | 对应公开端点 |
|---|---|---|
| `directory` | 公开赛季列表、赛季元信息、队伍名单与赛程分页 | `/api/public/v1/{meta, seasons, seasons/{slug}, seasons/{slug}/teams, seasons/{slug}/matches` |
| `stats` | 选手与战队聚合统计，支持 stage、format、map、entryId 过滤 | `/api/public/v1/seasons/{slug}/stats/players`, `/api/public/v1/seasons/{slug}/stats/teams` |
| `mapEvidence` | 单场比赛单张地图的 Demo 事实、OCR scoreboard 引用、覆盖信息和 map capability | `/api/public/v1/maps/{mapId}/data` |
| `mapArchive` | Raw Research ZIP 下载与 Head 元信息查询 | `/api/public/v1/maps/{mapId}/data/package` |

除上述四个能力外，OpenAPI 路由还明确列出赛季数据集导出能力。它由 `Dataset` schema 描述，但 `Meta.capabilities` 未将其加入稳定三元数组，因此消费方应把 `dataset` 解读为“由公开路径本身证明存在”，而不要把 `Meta.capabilities` 当作完整能力白名单。

`matches`、`statistics`、`dataset`、`evidence`、`instance` 五组能力的实现分别对应 `src/lib/public-api/matches.ts`、`statistics.ts`、`dataset.ts`、`evidence.ts` 和 `instance.ts`，并由各自路由调用。

**章节来源**

- [src/app/api/public/v1/meta/route.ts:1-23](file://src/app/api/public/v1/meta/route.ts#L1-L23)
- [src/lib/public-api/matches.ts:1-200](file://src/lib/public-api/matches.ts#L1-L200)
- [src/lib/public-api/statistics.ts:1-200](file://src/lib/public-api/statistics.ts#L1-L200)
- [src/lib/public-api/dataset.ts:1-138](file://src/lib/public-api/dataset.ts#L1-L138)
- [src/lib/public-api/evidence.ts:1-93](file://src/lib/public-api/evidence.ts#L1-L93)
- [src/lib/public-api/instance.ts:1-13](file://src/lib/public-api/instance.ts#L1-L13)

### 鉴权方式

本公开 API **不采用客户端 Token 注入**。鉴权的关键决策在 `publicApiInstance()`：

- 当环境变量 `RIVALHUB_PUBLIC_API_ENABLED` 等于字符串 `"0"` 时，实例被视作禁用。
- 其他情况下启用公开接口。
- `organizationName`、`organizationShortName` 优先来自环境变量，回退到品牌默认值。
- `rivalHubVersion` 来自 `package.json`。

`publicGet` 的第一个检查是 `!publicApiInstance().enabled`，此时返回 404；未启用的 `OPTIONS` 和 `methodNotAllowed` 同样返回 404。

对于普通公开请求，除 `contract` tier 之外的请求都会经过 IP 限流门，这是当前唯一的访问控制面。

**章节来源**

- [src/lib/public-api/instance.ts:1-13](file://src/lib/public-api/instance.ts#L1-L13)
- [src/lib/public-api/http.ts:100-155](file://src/lib/public-api/http.ts#L100-L155)

### 限流规则

限流基于 `admitPublicRequest(ip, heavy)`：

| 维度 | 规则 |
|---|---|
| 时间窗口 | 自然分钟窗口，按 `Date.now() / 60_000` 重置 |
| 普通请求上限 | 每分钟 60 次（已知 IP）或 30 次（未知 IP） |
| 重型请求上限 | 普通频率上限 + 每分钟内 15 次 `heavy` 计数上限 |
| 超频响应 | `429` + `Retry-After` 秒数 |
| Bucket 数量上限 | 超过 4096 个 IP bucket 时返回 `503` |
| `contract` tier | 不进入 IP 限流 |
| Heavy 路由 | `Dataset`、`MapData`、`downloadMapArchive` |

Bucket 数量达到上限时使用 503，目的是让外部观察者区分“配额耗尽”与“系统过载”。

`rate-limit.ts` 还提供 `datasetFlight(seasonId, load)`：同一赛季的数据集并行导出请求最多保持 2 个进行中任务，超出部分不再并发，避免对后端产生雪崩式重建负载。

**章节来源**

- [src/lib/public-api/rate-limit.ts:1-52](file://src/lib/public-api/rate-limit.ts#L1-L52)
- [src/lib/public-api/dataset.ts:100-138](file://src/lib/public-api/dataset.ts#L100-L138)

### 客户端请求封装与错误映射

`http.ts` 是公开接口的统一网络侧护栏：

- `publicMethods` 限定为 `GET, HEAD, OPTIONS`。
- `methodNotAllowed` 返回 `405 Allow: GET, HEAD, OPTIONS`。
- `options` 返回 `204`，并附带跨域与方法头部。
- `problem` 构造 `application/problem+json` 错误体、`Cache-Control: no-store` 和标准跨域头。
- `notFound` 抛出 `PublicApiError(404, ...)`。
- `invalidParameters` 将 `ZodError` 转为 `400`，未知查询参数会列出缺失参数键。
- `publicResource` 在资源为空时抛 404。
- `matchesIfNoneMatch` 支持强/弱 ETag 比较。
- `datasetResponse` 与 `archiveResponse` 负责 `304` 条件响应与 ZIP 传输。
- `publicGet` 先检查实例启用，再根据 tier 进行限流，随后执行业务读取，捕获异常后写入观测日志。

`cacheControl` 有三个层次：

- `contract`：目录、API 根、OpenAPI 文档等低负载发现路径。
- `regular`：赛季列表、队伍、赛程、玩家与战队统计等常规读取。
- `heavy`：地图证据、数据集导出与 map archive。

**章节来源**

- [src/lib/public-api/http.ts:1-155](file://src/lib/public-api/http.ts#L1-L155)
- [src/lib/public-api/openapi.ts:130-210](file://src/lib/public-api/openapi.ts#L130-L210)

### Server Actions 的定位与二次开发者用法

Server Actions 不是公开 API 路由。它们通过 `lib/action-utils.ts` 提供统一错误封装：

- `failValidation` 产出验证失败的 action 结果。
- `actionError` 包装 `AppError` 与未预期异常，记录观测信息，并返回内部错误提示。
- `getSeasonOrThrow`、`getMatchOrThrow` 提供受竞争约束的领域实体获取。

#### 在 `src/actions/` 新增入口的推荐方式

1. 创建 `src/actions/<domain>/<action>.ts`，暴露一个可被页面调用的服务端函数。
2. 用 `action-utils` 的 `failValidation`、`actionError`、`getSeasonOrThrow`、`getMatchOrThrow` 做输入校验、事务外错误封装和领域对象获取。
3. 如需派发给已有业务能力，调用 `src/lib/<domain>/` 下的读函数或写函数；不要直接把数据库表暴露给调用方。
4. 如果 Action 需要管理员身份、Session 或表单来源校验，应在调用方或服务端入口处完成；不要模仿公开 API。
5. 如果新的 Command 需要被内部系统集成，优先扩展受保护的 Admin 功能或专用 Service，而不是把新行为放入 `api/public` 分支。

```mermaid
flowchart TD
    Form["前端表单"] --> Action["src/actions 中的 Server Action"]
    Action --> Validate["action-utils 校验与错误封装"]
    Validate --> Owner["lib 层 owner 与权限检查"]
    Owner --> Domain["领域 Service"]
    Domain --> DataStore["数据库或外部系统"]
    DataStore --> Result["ActionResult"]
```

**图表来源**

- [src/lib/action-utils.ts:1-69](file://src/lib/action-utils.ts#L1-L69)

#### 安全约束

- 公开 API 只能读。任何写操作必须走表单驱动的 Action 或管理界面。
- `readSlug`、`readId` 会把非法路径参数转换成 404，避免泄露是否存在该资源。
- 公开路线不携带 Session Cookie 校验逻辑，也不读取请求中的自定义 Token。
- 内部 Action 可能接收用户可见的 `requestId` 或调试文本，因此在公开 API 中应避免复用内部错误提示模板。

**章节来源**

- [src/lib/action-utils.ts:1-69](file://src/lib/action-utils.ts#L1-L69)
- [src/lib/public-api/parameters.ts:1-14](file://src/lib/public-api/parameters.ts#L1-L14)

### api/ 路由与 actions 的边界

| 对比项 | `/api/public/v1/*` | `src/actions/*` |
|---|---|---|
| 协议边界 | REST 风格 GET/HEAD/OPTIONS | 前端表单/函数式 Server Action 调用 |
| 身份模型 | 无 Token 注入，以实例启用为准 | Session、管理员权限或其他前端授权机制 |
| 输入约束 | Zod Schema + `parseQuery` | Zod Schema + `action-utils` |
| 错误格式 | `application/problem+json` | 标准化 `ActionResult` |
| 限流 | IP 每分钟配额 | 不纳入公开限流 |
| 典型用途 | 数据抓取、统计看板、离线数据集 | 注册、预测、报名、队长操作、账号变更、管理任务 |
| 公开文档 | OpenAPI、LLMs.txt、linkset | 通常不纳入公共 API contract |

对外部使用者的建议是：**只订阅 `api/public` 文档，不要在产品中对内部 Action 形成兼容性承诺**。

**章节来源**

- [src/app/api/public/v1/route.ts:1-34](file://src/app/api/public/v1/route.ts#L1-L34)
- [src/lib/public-api/http.ts:1-155](file://src/lib/public-api/http.ts#L1-L155)
- [src/lib/action-utils.ts:1-69](file://src/lib/action-utils.ts#L1-L69)

## 依赖关系分析

```mermaid
graph LR
    SubRoute["各 season/match/stats 路由"] --> Http["http"]
    SubRoute --> Directory["directory"]
    SubRoute --> Parameters["parameters"]
    SubRoute --> Matches["matches"]
    SubRoute --> Statistics["statistics"]
    SubRoute --> Dataset["dataset"]
    SubRoute --> Evidence["evidence"]
    Http --> Instance["instance"]
    Http --> RateLimit["rate-limit"]
    Directory --> Schemas["schemas"]
    Matches --> Schemas
    Statistics --> Schemas
    Dataset --> Schemas
    Evidence --> Schemas
    OpenApi["openapi"] --> Schemas
    OpenApi --> Http
    Catalog["well-known catalog"] --> Discovery["discovery"]
    Catalog --> Http
```

**图表来源**

- [src/app/api/public/v1/route.ts:1-34](file://src/app/api/public/v1/route.ts#L1-L34)
- [src/app/api/public/v1/seasons/[slug]/route.ts:1-18](file://src/app/api/public/v1/seasons/[slug]/route.ts#L1-L18)
- [src/app/api/public/v1/seasons/[slug]/matches/route.ts:1-27](file://src/app/api/public/v1/seasons/[slug]/matches/route.ts#L1-L27)
- [src/app/api/public/v1/matches/[matchId]/route.ts:1-19](file://src/app/api/public/v1/matches/[matchId]/route.ts#L1-L19)
- [src/app/api/public/v1/seasons/[slug]/stats/players/route.ts:1-23](file://src/app/api/public/v1/seasons/[slug]/stats/players/route.ts#L1-L23)
- [src/app/api/public/v1/seasons/[slug]/stats/teams/route.ts:1-23](file://src/app/api/public/v1/seasons/[slug]/stats/teams/route.ts#L1-L23)
- [src/app/api/public/v1/openapi.json/route.ts:1-16](file://src/app/api/public/v1/openapi.json/route.ts#L1-L16)
- [src/app/.well-known/api-catalog/route.ts:1-31](file://src/app/.well-known/api-catalog/route.ts#L1-L31)

## 请求与响应示例

### GET /catalog

**请求**

```text
GET https://{origin}/.well-known/api-catalog
Accept: application/linkset+json
```

**响应**

```json
{
  "linkset": [
    {
      "anchor": "https://{origin}/.well-known/api-catalog",
      "item": [
        {"href": "https://{origin}/api/public/v1/meta"}
      ]
    },
    {
      "anchor": "https://{origin}/api/public/v1/meta",
      "service-desc": [
        {"href": "https://{origin}/api/public/v1/openapi.json", "type": "application/json"}
      ],
      "describedby": [{"href": "https://{origin}/llms.txt", "type": "text/plain"}]
    }
  ]
}
```

**关键响应头**

- `Content-Type: application/linkset+json; profile="https://www.rfc-editor.org/info/rfc9727"`
- `Cache-Control: public, max-age=300`
- `Access-Control-Allow-Origin: *`
- `Access-Control-Expose-Headers: ETag, Retry-After, Content-Disposition`
- `Link: <{origin}/.well-known/api-catalog>; rel="api-catalog"`

**章节来源**

- [src/app/.well-known/api-catalog/route.ts:15-30](file://src/app/.well-known/api-catalog/route.ts#L15-L30)
- [src/lib/public-api/discovery.ts:1-60](file://src/lib/public-api/discovery.ts#L1-L60)

### 调用 matches

#### 步骤一：查找赛季 slug

```text
GET https://{origin}/api/public/v1/seasons
```

成功响应为 `Seasons` 数组包装对象，包含 `items`。后续查询使用 `seasonSlug`。

#### 步骤二：列出比赛

```text
GET https://{origin}/api/public/v1/seasons/{seasonSlug}/matches?limit=50&offset=0&status=recorded
```

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 含义 |
|---|---|---|---:|---|
| `limit` | integer | 否 | `50` | 页大小，取值 1 至 100 |
| `offset` | integer | 否 | `0` | 跳过的条目数 |
| `stage` | string | 否 | — | 赛季官方阶段 key |
| `status` | enum | 否 | — | 公开赛事状态枚举值 |
| `entryId` | uuid | 否 | — | 单个参赛条目 UUID |
| `include` | literal | 否 | — | 值为 `maps` 时附加轻量图序摘要 |

**成功响应结构**

```json
{
  "items": [
    {
      "matchId": "uuid-字符串",
      "seasonId": "uuid-字符串",
      "seasonSlug": "{slug}",
      "entryAId": "uuid-字符串",
      "entryBId": "uuid-字符串",
      "entryAName": "队伍 A 名称",
      "entryBName": "队伍 B 名称",
      "stage": "{stageKey}",
      "round": 整数,
      "format": "bo1|bo3|bo5",
      "status": "pending|recorded|omitted",
      "scoreA": 整数,
      "scoreB": 整数,
      "scheduledAt": "ISO-8601 时间|null",
      "completedAt": "ISO-8601 时间|null",
      "resultDisposition": "pending|recorded|omitted|null",
      "isForfeit": false,
      "maps": [
        {
          "mapId": "uuid-字符串",
          "mapName": "de_mirage",
          "mapOrder": 1,
          "scoreA": 整数,
          "scoreB": 整数,
          "completedAt": "ISO-8601 时间|null",
          "hasArchive": false
        }
      ]
    }
  ],
  "pagination": {
    "limit": 50,
    "offset": 0,
    "total": 整数,
    "hasMore": false
  }
}
```

**失败响应**

```json
{
  "type": "about:blank",
  "title": "Not Found",
  "status": 404,
  "detail": "The requested public resource was not found."
}
```

**章节来源**

- [src/app/api/public/v1/seasons/[slug]/route.ts:1-18](file://src/app/api/public/v1/seasons/[slug]/route.ts#L1-L18)
- [src/app/api/public/v1/seasons/[slug]/matches/route.ts:1-27](file://src/app/api/public/v1/seasons/[slug]/matches/route.ts#L1-L27)
- [src/lib/public-api/schemas.ts:120-170](file://src/lib/public-api/schemas.ts#L120-L170)
- [src/lib/public-api/directory.ts:1-120](file://src/lib/public-api/directory.ts#L1-L120)

### 调用 statistics

#### 选手统计

```text
GET https://{origin}/api/public/v1/seasons/{seasonSlug}/stats/players?limit=100&offset=0&stage={stageKey}&format=bo3&map=de_mirage&entryId={entryUuid}
```

成功响应的顶层包含 `items` 和 `coverage`。每条 `playerStat` 包含：

- `playerId`、`displayName`、`steamId64`、`entryIds`。
- `scoreboard`：K/D/A、ADR、击杀率、Pro Rating、RWS、WE、样本计数。
- `demo`：`overall`、`t`、`ct` 三套 demo slice。
- `coverage`：`completedMaps`、`detailedMaps`。

Demo slice 中的 `opening`、`trade`、`clutch`、`utility` 均使用比率对象，字段包括：

| 比率字段 | numerator | denominator | value |
|---|---:|---:|---|
| `successRate` | 成功次数 | 尝试次数 | 成功率 |
| `winRateAfterWinningOpeningDuel` | 翻盘获胜次数 | 开局击杀获胜次数 | 胜率 |
| `comebackRateAfterLosingOpeningDuel` | 翻盘成功次数 | 开局被击杀次数 | 翻盘率 |
| `tradeKillsPerRound` | 交换击杀 | 回合数 | 每回合交换击杀 |
| `tradedDeathsPerDeath` | 交换死亡 | 死亡次数 | 每死亡交换死亡 |
| `enemyBlindSecondsPerFlash` | 致盲秒数 | 闪光数 | 每闪致盲秒 |
| `utilityDamagePerRound` | 道具伤害 | 回合数 | 每回合道具伤害 |

#### 战队统计

```text
GET https://{origin}/api/public/v1/seasons/{seasonSlug}/stats/teams
```

`teamStat` 增加 `record.matches`、`record.matchWins`、`record.matchLosses`、`record.maps`、`record.mapWins`、`record.mapLosses`，其含义是已完成场次与图胜/负。若指定 `map` 过滤，map 数覆盖该地图，series 数覆盖包含该图的系列赛。

**章节来源**

- [src/lib/public-api/statistics.ts:1-200](file://src/lib/public-api/statistics.ts#L1-L200)
- [src/lib/public-api/schemas.ts:230-370](file://src/lib/public-api/schemas.ts#L230-L370)
- [src/app/api/public/v1/seasons/[slug]/stats/players/route.ts:1-23](file://src/app/api/public/v1/seasons/[slug]/stats/players/route.ts#L1-L23)
- [src/app/api/public/v1/seasons/[slug]/stats/teams/route.ts:1-23](file://src/app/api/public/v1/seasons/[slug]/stats/teams/route.ts#L1-L23)

### 鉴权头与限流响应格式

公开 API 不使用 `Authorization` 或自定义 Token。唯一可能被外部设置的条件头是：

| 场景 | 请求头 | 作用 |
|---|---|---|
| 数据或归档重验证 | `If-None-Match` | 与 ETag 比较，命中时返回 304 |
| 客户端识别 | IP 来源 | 用于进程内每分钟配额 |

#### 429 限流响应

```json
{
  "type": "about:blank",
  "title": "Too Many Requests",
  "status": 429,
  "detail": "Retry after the current rate limit window."
}
```

**关键响应头**

- `Cache-Control: no-store`
- `Content-Type: application/problem+json`
- `Retry-After`: 剩余秒数
- `Access-Control-Allow-Origin: *`
- `Access-Control-Expose-Headers: ETag, Retry-After, Content-Disposition`

#### 503 容量超限响应

当进程内存中 IP bucket 数量达到 4096 时，限流返回 `503`，`Retry-After` 仍按分钟末估算。

#### 304 数据不变响应

数据集、ZIP 归档或条件性响应命中 `If-None-Match` 时返回 304，不带响应体，并携带对应 ETag。

**章节来源**

- [src/lib/public-api/http.ts:20-100](file://src/lib/public-api/http.ts#L20-L100)
- [src/lib/public-api/rate-limit.ts:19-38](file://src/lib/public-api/rate-limit.ts#L19-L38)
- [src/lib/public-api/openapi.ts:200-290](file://src/lib/public-api/openapi.ts#L200-L290)

### 调用 matches/detail 与 dataset 的注意事项

- `matches/{matchId}` 要求 matchId 为有效 GUID。非法值立即转为 404。
- 返回值中的 `maps[].scoreboard` 仅包含确认玩家，`veto`、`scoreboard`、`demo` 顺序由数据读取管线决定。
- Demo 玩家 `steamId64` 仅在样本一致或纯 OCR 图满足冻结语义时出现。
- `Dataset` 返回 `manifest.schemaVersion`、`seasonSlug`、`generatedAt`、`dataUpdatedAt`、`source`、`scope`，并排序 `playerStats` 与 `teamStats`。
- `E Tag` 由序列化内容计算的 weak validator 生成；`generatedAt` 不参与 hash，因此刷新时间变化不会让旧缓存立刻失效，需依赖 `If-None-Match` 重验证。

**章节来源**

- [src/app/api/public/v1/matches/[matchId]/route.ts:1-19](file://src/app/api/public/v1/matches/[matchId]/route.ts#L1-L19)
- [src/lib/public-api/matches.ts:1-200](file://src/lib/public-api/matches.ts#L1-L200)
- [src/lib/public-api/dataset.ts:1-138](file://src/lib/public-api/dataset.ts#L1-L138)
- [src/lib/public-api/schemas.ts:370-529](file://src/lib/public-api/schemas.ts#L370-L529)

## 版本兼容与向后兼容策略

当前 API 的版本标识有两处：

1. `ApiRoot.apiVersion` 固定为 `"v1"`。
2. `Meta.apiVersion` 固定为 `"v1"`，并且 `Meta.capabilities` 是固定四元素 tuple。

OpenAPI 文档也声明 `openapi: "3.1.0"` 和 `info.version: "v1"`。

向后兼容策略包括：

| 规则 | 行为 |
|---|---|
| 字段删除 | 风险较高，应避免对已发布的 `PlayerStats`、`TeamStats`、`Match`、`MapData`、`Dataset` 字段做破坏性删除。 |
| 新增字段 | 在列表、对象顶层、`demo.slice.*`、`coverage`、`scoreboard` 中新增字段可接受，但应更新对应 Zod Schema 与 OpenAPI route 描述。 |
| 新增查询参数 | 可在 `matchQuery`、`teamStatsQuery`、`playerStatsQuery` 中添加非必填参数，但不应引入破坏性默认值。 |
| 新增枚举 | 向开放枚举新增值是向前兼容方向，但若客户端依赖精确枚举值集合，应先评估影响面。 |
| 新增路径 | 属于 v1 路径下的新资源时应保持稳定；真正的主版本升级需要通过新路径前缀而非覆盖现有路径。 |
| 隐藏草稿 | `Season.status` 过滤掉 draft，`publicCompetitionEntryIdentityCondition` 和 official match scope 共同保证内部暂存数据不泄漏。 |
| ETag 语义 | `Dataset` 使用弱 ETag，ZIP 归档使用强 ETag。消费方必须使用 `If-None-Match`，不应直接缓存字节而不校验 ETag。 |

如果未来需要破坏性变更，正确做法是推出 v2 主路径，保留 v1 直到外部消费者迁移，而不是替换现有 v1 契约。

**章节来源**

- [src/lib/public-api/openapi.ts:1-120](file://src/lib/public-api/openapi.ts#L1-L120)
- [src/lib/public-api/schemas.ts:60-100](file://src/lib/public-api/schemas.ts#L60-L100)
- [src/lib/public-api/directory.ts:1-120](file://src/lib/public-api/directory.ts#L1-L120)

## 限流与错误排查

常见问题定位方法如下：

| 现象 | 可能原因 | 处理方法 |
|---|---|---|
| 405 | 使用了 POST、PUT、PATCH 或 DELETE | 改用 GET 或 HEAD |
| 404 | 资源不存在、路径 slug 无效、ID 非法、实例禁用 | 检查 `/{seasonSlug}`、`/{matchId}`、`/{mapId}`，并确认 `RIVALHUB_PUBLIC_API_ENABLED` |
| 400 | 传入未知查询参数、枚举非法、limit 不在 1–100 | 查看 `detail` 中的参数名或未知键列表，按 OpenAPI 修正 |
| 429 | IP 每分钟请求过多 | 降低调用频率，或使用 `Retry-After` 后退 |
| 503 | IP bucket 超过 4096，或系统处于高负载 | 降低并发客户端数量；对大负载导出使用幂等重试 |
| 304 | `If-None-Match` 命中旧 ETag | 重新发起请求或直接复用已缓存的内容 |
| 500 | 业务读取异常 | 外部使用者看到通用消息；内部观测使用 `captureException("public_api.read.failed")` |

优化建议：

- 批量统计场景优先减少并发 `heavy` 请求，使 `heavy` 计数器低于 15。
- 数据集导出建议使用幂等客户端 ID，并在 429 时等待 `Retry-After`，不要无限快速重试。
- 使用 `If-None-Match` 减少大数据集的重复传输。
- 首次接入时拉取 `openapi.json`，再用 SDK 或代码生成器约束参数，避免手写未知查询键。
- 观察 `access-control-expose-headers` 包含的响应头，确保错误处理和缓存逻辑都能读取 `ETag`、`Retry-After`、`Content-Disposition`。

**章节来源**

- [src/lib/public-api/http.ts:20-155](file://src/lib/public-api/http.ts#L20-L155)
- [src/lib/public-api/rate-limit.ts:1-52](file://src/lib/public-api/rate-limit.ts#L1-L52)
- [src/lib/public-api/openapi.ts:200-326](file://src/lib/public-api/openapi.ts#L200-L326)

## 结论

RivalHub 的公开 API 以 `/.well-known/api-catalog` 和 `/api/public/v1` 为中心，采用 ZOD Schema 驱动的类型契约、OpenAPI 动态生成、IP 级别限流和严格的方法限制来建立清晰边界。它面向只读数据消费，不暴露服务端写入口。

对外部集成者的建议是：

1. 先拉取 `/.well-known/api-catalog` 或 `openapi.json`。
2. 以 `Meta.capabilities` 和能力文档为依据规划调用，不要假设所有路径长期稳定存在。
3. 使用 `limit`、`offset`、`stage`、`format`、`map`、`entryId` 过滤，降低 `heavy` tier 流量。
4. 使用 `If-None-Match` 配合 `ETag` 处理大数据集与 zip 归档。
5. 遇到 `429`、`503` 时遵循 `Retry-After`。
6. 新增写能力时放在 Server Actions 或管理域，不要扩展到 `/api/public`。
7. 任何可能影响消费者的字段调整，都应视为 v1 兼容变更，并预留 v2 路径演进。