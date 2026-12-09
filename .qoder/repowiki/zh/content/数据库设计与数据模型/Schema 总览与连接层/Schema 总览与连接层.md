# Schema 总览与连接层

<cite>
**本文档引用的文件**   
- [src/db/schema/index.ts](file://src/db/schema/index.ts)
- [src/db/client-runtime.ts](file://src/db/client-runtime.ts)
- [src/db/pool.ts](file://src/db/pool.ts)
- [src/db/postgres-connection.ts](file://src/db/postgres-connection.ts)
- [src/db/errors.ts](file://src/db/errors.ts)
- [src/db/client.ts](file://src/db/client.ts)
- [scripts/db/local-environment.ts](file://scripts/db/local-environment.ts)
- [drizzle.config.ts](file://drizzle.config.ts)
- [drizzle.local.config.ts](file://drizzle.local.config.ts)
</cite>

## 目录

1. [概述](#概述)
2. [项目结构](#项目结构)
3. [Schema 导出索引](#schema-导出索引)
4. [Drizzle Client 初始化流程](#drizzle-client-初始化流程)
5. [连接池配置与异步上下文快照](#连接池配置与异步上下文快照)
6. [TLS 安全策略](#tls-安全策略)
7. [错误分类与约束白名单](#错误分类与约束白名单)
8. [数据库驱动配置差异](#数据库驱动配置差异)
9. [典型使用示例](#典型使用示例)
10. [池指标上报与观察性](#池指标上报与观察性)
11. [迁移失败定位指南](#迁移失败定位指南)
12. [总结](#总结)

## 概述

RivalHub 的数据库访问层采用 Drizzle ORM 搭配 Node.js `pg` 连接池，并通过一个显式模块边界把“表 schema 定义”“连接初始化”“连接池观测”“TLS 校验”和“错误元数据提取”分离到不同文件。这种组织方式的关键目标是：

- 所有表定义通过统一入口重新导出，业务代码无需感知具体 schema 目录布局。
- 数据库连接池以进程级单例形式存在，避免每个请求或函数重复建立底层 TCP 连接。
- 开发环境与生产环境的 SSL、最小连接数和空闲超时按环境变量和运行时类型自动切换。
- PostgreSQL URL 不允许覆盖 TLS 与安全参数，防止运行态注入弱加密策略。
- 数据库异常只提取 SQLSTATE 和命名元数据，禁止在日志中传播查询正文或参数。

## 项目结构

`src/db` 目录是数据库相关实现的根路径。其中 `schema` 子目录存放 Drizzle 表定义，`index.ts` 作为公共导出总线；其余文件负责客户端代理、连接池、TLS 校验和错误处理。

```mermaid
graph TB
  subgraph "Schema 层"
    schema_index["src/db/schema/index.ts<br/>统一 re-export"]
    tables["src/db/schema/*.ts<br/>表定义"]
  end

  subgraph "客户端与连接"
    client_runtime["src/db/client-runtime.ts<br/>db 代理与单例池"]
    pool_module["src/db/pool.ts<br/>DatabasePool"]
    tls_module["src/db/postgres-connection.ts<br/>PostgreSQL URL 与 TLS"]
  end

  subgraph "错误处理"
    errors_module["src/db/errors.ts<br/>extractPgError 与 isPgUniqueViolation"]
  export_bridge["src/db/client.ts<br/>对外导出桥接"]
  end

  subgraph "配置"
    drizzle_config["drizzle.config.ts<br/>生产构建配置"]
    local_config["drizzle.local.config.ts<br/>本地驱动配置"]
    local_env["scripts/db/local-environment.ts<br/>本地 URL 强制校验"]
  end

  tables --> schema_index
  schema_index --> client_runtime
  tls_module --> client_runtime
  client_runtime --> pool_module
  client_runtime --> export_bridge
  errors_module --> export_bridge
  drizzle_config --> tables
  local_config --> tables
  local_config --> local_env
```

**图示来源**   
- [src/db/schema/index.ts:1-59](file://src/db/schema/index.ts#L1-L59)
- [src/db/client-runtime.ts:1-82](file://src/db/client-runtime.ts#L1-L82)
- [src/db/pool.ts:1-150](file://src/db/pool.ts#L1-L150)
- [src/db/postgres-connection.ts:1-61](file://src/db/postgres-connection.ts#L1-L61)
- [src/db/errors.ts:1-69](file://src/db/errors.ts#L1-L69)
- [drizzle.config.ts:1-7](file://drizzle.config.ts#L1-L7)
- [drizzle.local.config.ts:1-17](file://drizzle.local.config.ts#L1-L17)
- [scripts/db/local-environment.ts:1-92](file://scripts/db/local-environment.ts#L1-L92)

## Schema 导出索引

### 统一 re-export 的组织方式

`src/db/schema/index.ts` 不做业务逻辑，也不执行 SQL；它只声明 `export * from "./xxx"`。Drizzle 在构建时会读取该目录生成类型映射与迁移所需元信息，因此新增表应直接放在 `src/db/schema/` 下并在此文件中加入对应导入。当前索引覆盖了用户、Steam 资料、身份、教育背景、竞赛档案、赛季、队伍、招募、匹配、草稿、审计邀请、玩家统计、直播集成、MVP 投票、比赛操作、遥测表和投注等场景。

### 新增表时应遵循的规范

| 要求 | 说明 |
|---|---|
| 文件位置 | `src/db/schema/<主题>.ts` |
| 导出内容 | 至少包含 Drizzle table 实例及必要的枚举、列类型 |
| 索引同步 | 必须在 `src/db/schema/index.ts` 添加新的 `export * from "./<主题>"` 行 |
| 命名风格 | 文件名使用小写连字符，例如 `match-rosters`、`match-maps` |
| 列类型复用 | 共享列优先放入同目录下的公共类型文件 |
| 类型消费 | 外部应通过 `DB` 的类型推导获得表元数据，而不是手工维护关系类型 |

由于 `src/db/client-runtime.ts` 把整个 schema 命名空间传给 `drizzle(pool, { schema })`，只要新表被索引文件导出，Drizzle 客户端就能获得其列与类型信息。

**本节来源**   
- [src/db/schema/index.ts:1-59](file://src/db/schema/index.ts#L1-L59)

## Drizzle Client 初始化流程

### DB 与 TxDb 类型

`client-runtime.ts` 定义了 `DB` 和 `TxDb` 两个关键类型：

- `DB = NodePgDatabase<typeof schema>`：把 Drizzle 客户端的完整调用类型绑定到实际导出的 schema。
- `TxDb` 从 `DB["transaction"]` 的参数推导出来，用于事务回调中的类型安全数据库句柄。

这个设计使事务回调中的 `tx` 能够直接引用 schema 定义出来的表类型，而不需要手写泛型。

### 全局单例池与 Symbol 键

模块顶层用一个 `Symbol.for("rivalhub.database-pool")` 作为共享键，依次写入 `globalThis` 与 `process`：

1. 如果 `nodeProcess[key]` 已有值，就使用该槽位。
2. 否则写入 `nodeProcess[key]`。
3. 再回写一份到 `globals[key]`，兼容 Next 可能拆分 realm 的情况。

槽位类型为 `{ pool?: DatabasePool; closing?: Promise<void> }`，因此池创建与关闭状态都能在整个 Node 进程内跨请求、跨模块复用。

### db Proxy 的懒加载语义

`db` 不是普通对象，而是 `new Proxy({} as DB, {...})`。每次属性访问都会：

1. 调用 `getPool()`。
2. 若全局 slot 已被标记为关闭，抛出 `[db] Database pool is closing.`。
3. 返回已创建的 `DatabasePool`。
4. 若当前 `local.pool` 与全局池不一致，则重建 Drizzle 客户端。
5. 用 `Reflect.get(local.db, prop)` 完成最终访问。

这意味着首次访问表之前不会立即建立连接，但会在第一次真正使用表时触发连接池创建。同时，由于比较的是 `local?.pool !== pool`，只要全局池被替换，下一次访问就会重建 Drizzle 客户端包装。

### 对外导出桥接

`src/db/client.ts` 只重新导出 `db` 和 `getDatabasePoolSnapshot`。上层包通过 `@/db/client` 引用，有利于保持 `src/db` 内部实现可以调整而外部 API 稳定。

```mermaid
flowchart TD
  start["模块装载"] --> key["注册 Symbol 槽位"]
  key --> proxy["暴露 db Proxy 对象"]
  proxy --> firstAccess["首次访问 db 属性"]
  firstAccess --> checkClosing{"closing 是否为真?"}
  checkClosing -->|"是"| throwClose["抛出关闭错误"]
  checkClosing -->|"否"| getPoolStep["解析 DATABASE_URL"]
  getPoolStep --> urlValid{"DATABASE_URL 是否存在?"}
  urlValid -->|"否"| throwUrl["抛出未设置错误"]
  urlValid -->|"是"| createConnection["postgresConnection(url)"]
  createConnection --> persistent{"NEXT_RUNTIME 为 nodejs?"}
  persistent -->|"是"| prodConfig["min 由 NODE_ENV 决定是否保活 2"]
  persistent -->|"否"| devConfig["min 为 0，idleTimeoutMillis 更短"]
  prodConfig --> newPool["new DatabasePool(options)"]
  devConfig --> newPool
  newPool --> subscribeError["订阅 pool.error → captureException"]
  newPool --> logCreated["记录 db.pool.created"]
  newPool --> saveSlot["写入 globalThis / process 槽位"]
  saveSlot --> buildDrizzle{"local.pool === pool?"}
  buildDrizzle -->|"否"| rebuildClient["drizzle(pool, { schema })"]
  buildDrizzle -->|"是"| returnProp["反射读取对应表或方法"]
  rebuildClient --> returnProp
```

**图示来源**   
- [src/db/client-runtime.ts:1-82](file://src/db/client-runtime.ts#L1-L82)
- [src/db/postgres-connection.ts:1-61](file://src/db/postgres-connection.ts#L1-L61)

**本节来源**   
- [src/db/client-runtime.ts:1-82](file://src/db/client-runtime.ts#L1-L82)
- [src/db/client.ts:1-3](file://src/db/client.ts#L1-L3)

## 连接池配置与异步上下文快照

### max、min、空闲与连接超时取值来源

`getPool()` 传入的对象结构如下：

| 配置项 | 取值来源 | 行为 |
|---|---|---|
| `max` | 固定为 `10` | 限制进程内最大连接数 |
| `min` | `persistent && process.env.NODE_ENV === "production"` 时为 `2`，否则为 `0` | 仅当 Next 使用 `nodejs` 运行时且为生产环境时才保留 2 个长连接 |
| `idleTimeoutMillis` | `persistent ? 30_000 : 5_000` | 非持久运行时连接更快地释放 |
| `connectionTimeoutMillis` | 固定为 `10_000` | 获取连接的等待超时 |

这里的 `persistent` 由 `process.env.NEXT_RUNTIME === "nodejs"` 决定。Next Server Actions、Server Components、API Routes 和 CLI 脚本都可能经过这条路径，因此最小连接只在常驻进程且有多个请求的场景启用。

### 异步上下文快照的作用

`DatabasePool.connect` 在开始时调用 `AsyncLocalStorage.snapshot()`，并把回调包裹进 `runInContext(() => {...})`。这样做的原因是：

- `super.connect` 的回调可能在异步恢复点之外执行。
- 观察性与测量逻辑依赖 `AsyncLocalStorage` 中的当前链路上下文。
- 通过快照还原上下文，可以让一次连接获取关联正确的链路标识、作用域与遥测元数据。
- 连接获取慢或失败后仍会报告事件，不会因为测量失败吞掉真正的 checkout 语义。

### 指标采集含义

`getAcquireSnapshot()` 返回累计的连接获取统计：

| 字段 | 含义 |
|---|---|
| `count` | 累计尝试次数 |
| `failures` | 失败次数 |
| `totalMs` | 累计耗时 |
| `maxMs` | 历史峰值耗时 |
| `waitingPeak` | 历史上最大排队数 |
| `waitingTotal` | 累积等待计数 |
| `waitingSamples` | 等待采样样本数 |
| `states.reuse/connect/queued` | 按是否复用空闲连接、新建连接、达到上限后入队分类 |
| `buckets` | 连接耗时直方：≤1ms、≤10ms、≤100ms、≤1000ms、>1000ms |
| `waitingBuckets` | 等待队列长度直方：0、1、2~4、5~10、>10 |
| `holdBuckets` | 来自客户端测量的持有时间分布 |

`getClientSnapshot()` 则复制当前客户端级测量对象及其持有时间桶，供诊断查看连接持有情况。这些快照被健康检查、后台心跳和管理页面使用，从而能在不改变连接行为的前提下采集长期趋势。

```mermaid
flowchart TD
  connectEntry["connect() 进入"] --> snapshot["AsyncLocalStorage.snapshot()"]
  snapshot --> recordState["记录 total/idle/waiting/max"]
  recordState --> decide["判断 reuse / queued / connect"]
  decide --> updateWaiting["更新等待峰值、总数与 buckets"]
  updateWaiting --> callBase["调用 super.connect"]
  callBase --> baseReturn["base 回调执行"]
  baseReturn --> runContext["恢复到 captured 异步上下文"]
  runContext --> report["累计 count/failures/totalMs/maxMs"]
  report --> classifyState["递增 states 与 buckets"]
  classifyState --> slowCheck{"耗时 ≥ 1000ms 或失败?"}
  slowCheck -->|"是"| warnEvent["logEvent 告警"]
  slowCheck -->|"否"| endFast["快速结束"]
  warnEvent --> wrapRelease["wrap release 以便测量持有时间"]
  wrapRelease --> resolve["解析 Promise 或回调"]
  resolve --> endExit["完成"]
  endFast --> endExit
```

**图示来源**   
- [src/db/pool.ts:1-150](file://src/db/pool.ts#L1-L150)

**本节来源**   
- [src/db/pool.ts:1-150](file://src/db/pool.ts#L1-L150)
- [src/db/client-runtime.ts:20-58](file://src/db/client-runtime.ts#L20-L58)

## TLS 安全策略

### PostgreSQL URL 严格校验

`postgresConnection` 对输入做逐步校验：

1. 先通过 `new URL(databaseUrl)` 解析，失败则抛出 `Invalid PostgreSQL URL.`。
2. 去掉 IPv6 方括号后再转为小写主机名。
3. 协议必须是 `postgres:` 或 `postgresql:`。
4. 主机不能为空。
5. 主机不能含 `%`，因为这是 URI 转义占位符，不应直接交给连接层。
6. 不允许带 fragment，即不能出现 `#`。

任何一步失败都会拒绝连接，而不是静默降级。

### loopback 明文白名单

内置循环白名单包括 `localhost`、`127.0.0.1`、`::1`，本地开发工具还额外接受 `[::1]`。明文连接仅在以下情况允许：

- `sslmode=disable`，并且主机属于 loopback 集合，或者主机恰好是 `postgres`；
- 未指定 `sslmode`，并且主机属于 loopback 集合。

除此之外一律要求加密连接。这样既支持 Docker Compose 或本地测试容器，也阻止远程服务使用明文。

### sslmode 受控列表

URL 中最多只能出现一个 `sslmode`。合法值只有：

| sslmode | 行为 |
|---|---|
| `require` | 使用加密，但不强制证书校验目标名称 |
| `verify-full` | 启用强证书校验 |
| 不存在 | 在非 loopback 主机上使用默认的严格 TLS |

其他值会抛出 `PostgreSQL SSL mode conflicts with the canonical TLS contract.`。对于本地环境，`scripts/db/local-environment.ts` 中的 `assertLocalDatabaseUrl` 还会把 URL 限定为 loopback 地址并拒绝非预期协议。

### 禁止 URL 覆盖 TLS 配置

URL 中如果包含以下参数之一，会被认为试图绕过本模块的 TLS 策略：

- host
- ssl
- sslcert
- sslkey
- sslrootcert
- sslpassword
- uselibpqcompat
- sslnegotiation

这些键的存在会抛出 `PostgreSQL URL cannot override the host or TLS configuration.`。这一设计保证应用的安全策略不因连接字符串注入而被篡改。

### 默认强制策略

当需要加密连接时，返回值中的 SSL 配置为：

| 字段 | 值 | 目的 |
|---|---|---|
| `rejectUnauthorized` | `true` | 拒绝无法验证服务器证书的链接 |
| `ca` | `getCACertificates("default")` | 使用系统可信根证书 |
| `servername` | IP 地址时省略，域名时使用主机名 | 控制 SNI |
| `checkServerIdentity` | 使用 `checkServerIdentity(host, certificate)` | 确保证书主体匹配实际连接主机 |
| `minVersion` | `TLSv1.2` | 禁用低于 1.2 的旧协议版本 |

URL 中的 `sslmode` 在被读取之后会从 `connectionString` 中移除，因此下游 `pg` 库不再自行解释冲突的 SSL 参数。

```mermaid
flowchart TD
  input["传入 DATABASE_URL"] --> parse["new URL 解析"]
  parse --> protocol{"协议是否为 postgres 或 postgresql?"}
  protocol -->|"否"| invalidProtocol["抛出 Invalid PostgreSQL URL."]
  protocol -->|"是"| hostname["处理主机名"]
  hostname --> forbiddenHost{"主机为空或含 % 或带 #?"}
  forbiddenHost -->|"是"| rejectUrl["抛出 Invalid PostgreSQL URL."]
  forbiddenHost -->|"否"| overrideCheck["检测 SSL 覆盖参数"]
  overrideCheck --> hasOverride{"存在受保护参数或多次 sslmode?"}
  hasOverride -->|"是"| rejectOverride["抛出不允许覆盖主机或 TLS"]
  hasOverride -->|"否"| sslCheck["检验 sslmode"]
  sslCheck --> allowedMode{"等于 require、verify-full 或未指定?"}
  allowedMode -->|"否"| rejectMode["抛出 SSL 模式冲突"]
  allowedMode --> plaintext{"loopback 且可明文?"}
  plaintext -->|"是"| plainReturn["返回 connectionString 与 ssl:false"]
  plaintext -->|"否"| strictTls["返回 CA、SNI、rejectUnauthorized、TLSv1.2"]
```

**图示来源**   
- [src/db/postgres-connection.ts:1-61](file://src/db/postgres-connection.ts#L1-L61)
- [scripts/db/local-environment.ts:1-92](file://scripts/db/local-environment.ts#L1-L92)

**本节来源**   
- [src/db/postgres-connection.ts:1-61](file://src/db/postgres-connection.ts#L1-L61)
- [scripts/db/local-environment.ts:1-92](file://scripts/db/local-environment.ts#L1-L92)

## 错误分类与约束白名单

### PgErrorInfo

错误分析的核心结构是 `PgErrorInfo`，包含：

| 字段 | 类型 | 含义 |
|---|---|---|
| `code` | `string` | 五位数 SQLSTATE 码 |
| `constraint` | `string?` | 触发异常的约束名 |
| `schema` | `string?` | 所属 schema |
| `table` | `string?` | 涉及表名 |
| `column` | `string?` | 涉及列名 |

这个结构的字段全部来自显式命名的元数据，没有包含 `message`、`detail`、`query`、`parameters` 或原始错误体。

### extractPgError 的遍历规则

`extractPgError` 的最大原因链深度为 8。它在每一层：

1. 跳过已经见过的对象，防止循环 cause 链导致死循环。
2. 读取 `code`，并用正则 `/^[0-9A-Z]{5}$/` 确认它是标准 SQLSTATE。
3. 一旦命中，再分别安全读取 `constraint`、`schema`、`table`、`column`。
4. 如果都不是字符串则忽略。
5. 最后通过 `cause` 继续向上遍历，直到达到深度上限或遇到非对象。

任意一层取属性失败都会被捕获并视为 `undefined`，这样即使上游包装了异常也不会中断排查。

### isPgUniqueViolation 的精确匹配

唯一约束冲突的代码是 `23505`。`isPgUniqueViolation(error, constraints)` 的行为是：

1. 先用 `extractPgError` 取得 `PgErrorInfo`。
2. 如果信息缺失，或 `code` 不是 `23505`，或没有 `constraint`，直接返回 `false`。
3. 将单个字符串或字符串数组归一化为候选列表。
4. 仅当实际约束名在受允许列表中才判为唯一冲突。

这样能区分“同一条业务规则的两次提交”和“未知约束导致的插入失败”，减少误报。生产侧通常使用固定的约束常量作为白名单，例如针对待办直推邀请、队长投票、MVP 投票等业务唯一规则。

```mermaid
flowchart TD
  errorInput["接收 unknown error"] --> initSeen["初始化 seen 集合"]
  initSeen --> depthLoop{"深度 < 8 且当前仍是对象?"}
  depthLoop -->|"否"| noInfo["返回 null"]
  depthLoop -->|"是"| cycleCheck{"已见该对象?"}
  cycleCheck -->|"是"| noInfo
  cycleCheck -->|"否"| addSeen["加入 seen"]
  addSeen --> readCode["读取 code 并校验 SQLSTATE 正则"]
  readCode --> isState{"是 5 位字母数字?"}
  isState -->|"否"| nextCause["沿 cause 继续"]
  nextCause --> depthLoop
  isState -->|"是"| collectMeta["读取 constraint/schema/table/column"]
  collectMeta --> returnInfo["返回 PgErrorInfo"]
  returnInfo --> uniqueCheck{"code 为 23505 且有 constraint?"}
  uniqueCheck -->|"是"| matchWhite{"constraint 在白名单中?"}
  uniqueCheck -->|"否"| notUnique["不是精确唯一冲突"]
  matchWhite -->|"是"| isMatch["返回 true"]
  matchWhite -->|"否"| notUnique
  notUnique --> falseResult["返回 false"]
```

**图示来源**   
- [src/db/errors.ts:1-69](file://src/db/errors.ts#L1-L69)

**本节来源**   
- [src/db/errors.ts:1-69](file://src/db/errors.ts#L1-L69)

## 数据库驱动配置差异

### 生产构建配置

`drizzle.config.ts` 是一个极简的生产配置：

| 配置项 | 值 |
|---|---|
| `schema` | `./src/db/schema` |
| `out` | `./drizzle/migrations` |
| `dialect` | `postgresql` |

构建期不传入数据库连接，因此它只基于 TypeScript schema 生成迁移文件。

### 本地开发配置

`drizzle.local.config.ts` 在相同 schema 输出目录下工作，但明确接入本地数据库：

| 配置项 | 值 |
|---|---|
| `schema` | `./src/db/schema` |
| `out` | `./drizzle/migrations` |
| `dialect` | `postgresql` |
| `dbCredentials.url` | 由 `RIVALHUB_LOCAL_DATABASE_URL` 解析而来 |
| `dbCredentials.ssl` | 固定为 `false` |

本地 URL 会通过 `scripts/db/local-environment.ts` 中的 `assertLocalDatabaseUrl` 校验，保证：

- 必须提供 `RIVALHUB_LOCAL_DATABASE_URL`。
- URL 格式有效。
- 协议属于本地数据库预期范围。
- 主机必须是 `localhost`、`127.0.0.1` 或 `::1`。

两者都指向同一个 `drizzle/migrations` 输出目录，因此迁移编号在同一项目中保持一致，只是驱动阶段使用的认证与环境不同。

**本节来源**   
- [drizzle.config.ts:1-7](file://drizzle.config.ts#L1-L7)
- [drizzle.local.config.ts:1-17](file://drizzle.local.config.ts#L1-L17)
- [scripts/db/local-environment.ts:1-92](file://scripts/db/local-environment.ts#L1-L92)

## 典型使用示例

### 在普通数据库查询中使用 DB

典型模式是在模块或函数入口处获取 `db`，然后调用 Drizzle 生成的表方法：

1. 从 `@/db/client` 导入 `db`。
2. 使用 `db.select().from(table).where(...)` 或 `db.insert()`、`db.update()`、`db.delete()`。
3. 不需要手动创建连接；代理会在首次访问时创建池并构造 Drizzle 客户端。
4. 异常可直接传给上层错误处理，再通过 `extractPgError` 提取元数据。

### 在事务中使用 TxDb

事务的典型形态是：

1. 从 `@/db/client` 导入 `db`。
2. 调用 `await db.transaction(async (tx) => {...})`。
3. 在回调中使用 `tx` 替代 `db` 执行语句。
4. 回调中的 `tx` 类型来源于 `TxDb`，因此仍能拿到完整的 schema 表类型。

### 在 Pool 观察中使用快照

健康检查或后台心跳通常会：

1. 导入 `getDatabasePoolSnapshot()`。
2. 读取 `total`、`idle`、`waiting`、`max`。
3. 通过 `acquire` 看长时间获取的占比与峰值。
4. 通过 `client` 查看客户端持有时间桶。

### 在 Action 中判断唯一冲突

典型用法是：

1. 捕获 catch 分支中的错误。
2. 调用 `isPgUniqueViolation(error, 约束名或约束名数组)`。
3. 返回 `true` 时给出明确的二次提交提示。
4. 返回 `false` 时走通用失败路径，由 `extractPgError` 辅助上报非敏感元数据。

这些示例都是行为描述；具体函数路径可在本仓库中通过 `src/actions`、`src/lib/observability` 与 `src/db/errors.ts` 进一步查找。

## 池指标上报与观察性

### pool.error 事件的上报路径

`getPool()` 在创建 `DatabasePool` 后立即订阅 `error` 事件：

- 事件名由 `db.pool.error` 标识。
- 错误对象原样传入 `captureException`。
- 元数据包含 `scope: "database"`、`operation: "pool.error"` 和 `errorClass: "database"`。

这意味着底层 `pg` 抛出的连接级错误会进入统一的异常收集通道，而不是仅打印到控制台。

### acquire 慢调度的告警

`DatabasePool.connect` 中的 `report` 回调对两种情况上报事件：

1. 获取失败；
2. 成功但耗时 ≥ 1000ms。

事件名为 `db.pool.acquire`，携带 `durationMs`、当前连接状态、是否失败以及池容量快照。为了安全，整个 `logEvent` 调用本身也被 try/catch 包裹，保证测量失败不会影响实际的连接获取与释放。

### Snapshot 的观察性用途

`getDatabasePoolSnapshot()` 聚合以下信息：

| 输出字段 | 数据来源 | 用途 |
|---|---|---|
| `total` | `pool.totalCount` | 当前总连接数 |
| `idle` | `pool.idleCount` | 当前空闲连接数 |
| `waiting` | `pool.waitingCount` | 当前排队申请连接的数量 |
| `max` | `pool.options.max` | 池上限 |
| `client` | `pool.getClientSnapshot()` | 客户端级测量与持有桶 |
| `acquire` | `pool.getAcquireSnapshot()` | 连接获取累计、直方、状态与等待桶 |

这些值被运维健康检查、心跳任务和管理页面使用。由于快照方法没有副作用，读取频率可以高于真实监控采样周期。

```mermaid
sequenceDiagram
  participant Health as "健康检查或心跳"
  participant Client as "db 客户端代理"
  participant Pool as "DatabasePool"
  participant Pg as "底层 pg.Pool"
  participant Observability as "Observability 上报"

  Health->>Client: 读取 db 表
  Client->>Pool: getPool()
  Pool->>Pg: connect()
  Pg-->>Pool: 回调返回连接或错误
  Pool->>Observability: 超时常量告警
  Health->>Client: getDatabasePoolSnapshot()
  Client->>Pool: getClientSnapshot()
  Pool-->>Health: 持有时间桶
  Client->>Pool: getAcquireSnapshot()
  Pool-->>Health: 累计、峰值与等待直方
  Note over Pool,Pg: 若 pg 产生错误则发出 pool.error 事件
```

**图示来源**   
- [src/db/client-runtime.ts:30-70](file://src/db/client-runtime.ts#L30-L70)
- [src/db/pool.ts:40-150](file://src/db/pool.ts#L40-L150)

**本节来源**   
- [src/db/client-runtime.ts:30-70](file://src/db/client-runtime.ts#L30-L70)
- [src/db/pool.ts:1-150](file://src/db/pool.ts#L1-L150)

## 迁移失败定位指南

### 从迁移异常中提取 PgErrorInfo

迁移阶段通常会抛出 PostgreSQL 驱动异常或 Drizzle 封装异常。推荐使用 `extractPgError(error)`：

1. 传入迁移捕获到的异常。
2. 如果返回 `null`，说明未发现标准 SQLSTATE 元数据。
3. 如果返回 `PgErrorInfo`，优先根据 `code` 与命名元数据缩小范围。
4. 不要把原始 `error.message`、SQL 或参数加入公开日志。

### 使用 SQLSTATE 快速归类

| SQLSTATE | 常见含义 | 下一步动作 |
|---|---|---|
| `23505` | 唯一约束冲突 | 使用 `isPgUniqueViolation(error, [约束名])` 做精确判定 |
| `23503` | 外键约束违反 | 检查关联表是否缺少必要记录 |
| `23502` | 非空或必填约束 | 确认迁移插入或 DDL 是否符合 schema 定义 |
| `42P01` | 表或视图不存在 | 检查迁移顺序与 schema 前缀 |
| `42701` | 重复列名 | 核对新增列与旧定义 |

### 用 constraint、schema、table、column 定位问题

当 `PgErrorInfo` 中包含 `constraint`、`table`、`schema`、`column` 时，可以快速：

1. 在 `drizzle/migrations` 中找到最近执行的迁移文件。
2. 对照 `src/db/schema/` 中对应表的 Drizzle 定义。
3. 确认约束名是否确实存在于生产 schema。
4. 如果是 `23505` 之外的错误，则说明并非已知唯一约束冲突，应继续向 `cause` 链顶部寻找真正的连接或权限错误。

### 迁移失败时的排查建议

| 现象 | 建议检查 |
|---|---|
| 找不到 SQLSTATE | 上游可能吞掉了原始错误，需先恢复 `cause` 链 |
| 有 `23505` 但约束不在白名单 | 不要直接当作“正常冲突”，应确认是否需要新增受信任约束 |
| 连接反复失败 | 检查 `db.pool.acquire` 告警中的 `durationMs`、`waitingPeak` 与 `states.connect/queued` |
| 非 loopback 环境报错 | 检查 `sslmode` 是否受限，或是否被 URL 中的受保护参数拒绝 |
| 本地工具无法连接 | 检查 `RIVALHUB_LOCAL_DATABASE_URL` 是否落在 loopback 白名单 |

**本节来源**   
- [src/db/errors.ts:1-69](file://src/db/errors.ts#L1-L69)
- [src/db/pool.ts:90-150](file://src/db/pool.ts#L90-L150)
- [src/db/postgres-connection.ts:1-61](file://src/db/postgres-connection.ts#L1-L61)

## 总结

RivalHub 的数据库层把“表定义”“驱动初始化”“连接池”“TLS 安全”和“错误分类”做成清晰的职责边界：

- `src/db/schema/index.ts` 是唯一合法的 schema 导出门户，新增表必须在此同步 re-export。
- `client-runtime.ts` 用 `db Proxy` 延迟创建 Drizzle 客户端，并用 `Symbol.for("rivalhub.database-pool")` 在 Node 进程内共享连接池。
- `DatabasePool` 继承 `pg.Pool`，在 `connect` 中保存并恢复 `AsyncLocalStorage` 快照，同时收集获取耗时、等待峰值和连接状态。
- `postgres-connection.ts` 不接受不受保护的 SSL 参数，只对 loopback 或特定主机放行明文，并在公网环境下强制 TLSv1.2、CA 验证与主机名校验。
- `errors.ts` 只提供 SQLSTATE 和命名元数据，用白名单精确识别唯一冲突，避免泄露查询文本与参数。
- `drizzle.config.ts` 负责构建期 schema 到迁移输出的转换，而 `drizzle.local.config.ts` 负责本地驱动直连与 SSL 关闭。

日常工作中，应始终通过 `@/db/client` 获取 `db` 与池快照，通过 `extractPgError` 和 `isPgUniqueViolation` 进行非敏感错误分类，并通过 `db.pool.created`、`db.pool.acquire`、`db.pool.error` 三个事件名观察连接健康情况。