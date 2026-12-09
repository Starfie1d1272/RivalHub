# Schema 导出组织与表命名约定

<cite>
**本文引用的文件**
- [src/db/schema/index.ts](file://src/db/schema/index.ts)
- [drizzle.config.ts](file://drizzle.config.ts)
- [src/db/schema/users.ts](file://src/db/schema/users.ts)
- [src/db/schema/matches.ts](file://src/db/schema/matches.ts)
- [src/db/schema/stored-assets.ts](file://src/db/schema/stored-assets.ts)
- [src/db/schema/local-auth.ts](file://src/db/schema/local-auth.ts)
- [src/db/schema/column-types.ts](file://src/db/schema/column-types.ts)
- [tsconfig.base.json](file://tsconfig.base.json)
</cite>

## 目录

1. [引言](#引言)
2. [Schema 目录结构与职责边界](#schema-目录结构与职责边界)
3. [领域分组导出的完整清单](#领域分组导出的完整清单)
4. [表级字段与约束约定](#表级字段与约束约定)
5. [lib 层如何消费 Table 与类型](#lib-层如何消费-table-与类型)
6. [索引：index.ts 如何通过 drizzle-kit 驱动迁移生成](#索引-index_ts如何通过-drizzle-kit-驱动迁移生成)
7. [新增表的标准化流程](#新增表的标准化流程)
8. [常见问题与避坑指南](#常见问题与避坑指南)
9. [结论](#结论)

## 引言

RivalHub 的数据库模型位于 `src/db/schema`，由 Drizzle ORM 与 PostgreSQL 共同维护。该目录包含两类内容：

- **表定义模块**：每个业务表对应一个 `.ts` 文件，通过 `pgTable` 声明列、约束、唯一索引和索引。
- **统一导出入口**：`src/db/schema/index.ts` 是唯一的再导出中心，把所有表符号重新暴露出去。

这样做的核心收益是：**上层逻辑只依赖稳定的顶层符号名（如 `users`、`matches`），而不会耦合到具体表文件名或 `pg.Column` 实现细节**。同时，`drizzle.config.ts` 用相对路径指向整个 schema 目录，使 `drizzle-kit generate` 能够一次性扫描所有模块并计算变更。

## Schema 目录结构与职责边界

```mermaid
graph TB
    Config["drizzle.config.ts<br/>schema: ./src/db/schema"]
    Index["src/db/schema/index.ts<br/>统一再导出"]
    Users["users.ts"]
    SteamProfiles["steam-profiles.ts"]
    Identity["identity.ts"]
    Seasons["seasons.ts"]
    Matches["matches.ts"]
    MatchMaps["match-maps.ts"]
    Audit["audit.ts"]
    StoredAssets["stored-assets.ts"]
    LocalAuth["local-auth.ts"]
    ColumnTypes["column-types.ts"]
    LibApp["应用层 actions / lib / app"]
    Migrations["drizzle/migrations/*.sql"]

    Config --> Index
    Index --> Users
    Index --> SteamProfiles
    Index --> Identity
    Index --> Seasons
    Index --> Matches
    Index --> MatchMaps
    Index --> Audit
    Index --> StoredAssets
    Index --> LocalAuth
    LocalAuth --> Users
    LocalAuth --> Identity
    StoredAssets --> ColumnTypes
    Index --> LibApp
    Index --> Migrations
```

该图的职责分层如下：

| 层级 | 位置 | 职责 |
| --- | --- | --- |
| 配置 | `drizzle.config.ts` | 指定 schema 根路径、输出目录和数据库方言 |
| 导出入口 | `src/db/schema/index.ts` | 仅负责 `export *` 再导出，不定义业务数据 |
| 表模块 | `src/db/schema/{table}.ts` | 使用 `pgTable` 定义列、枚举、检查约束与索引，并导出表对象及 TS 类型 |
| 工具列类型 | `src/db/schema/column-types.ts` | 封装 `bytea` 等自定义 `customType` |
| 消费者 | `actions`、`lib`、`app`、测试 | 从 `@/db/schema` 导入符号 |
| 产物 | `drizzle/migrations` | 由 `drizzle-kit generate` 基于 schema 生成的 SQL |

**本节来源**
- [src/db/schema/index.ts:1-59](file://src/db/schema/index.ts#L1-L59)
- [drizzle.config.ts:1-7](file://drizzle.config.ts#L1-L7)
- [src/db/schema/column-types.ts:1-3](file://src/db/schema/column-types.ts#L1-L3)

## 领域分组导出的完整清单

`src/db/schema/index.ts` 以按字母序排列的 `export * from "./xxx"` 行组织所有模块。虽然当前文件中并非严格的全局字母序，但每条导出语句都直接对应 `src/db/schema` 下的一个表模块。下表把文档目标中提到的业务表与现有导出行对应起来。

| 业务领域 | 需要导出的表模块 | 在 `index.ts` 中的实际状态 |
| --- | --- | --- |
| 用户与身份 | `users`、`steam-profiles`、`identity`、`education` | 已存在导出行 |
| 赛季与赛事 | `seasons`、`competition-bracket-states`、`major-stage`、`competition-qualification`、`major-prestart`、`season-public-info` | 已存在导出行 |
| 报名与选秀 | `registrations`、`registration-drafts`、`teams`、`recruitment`、`competition-entries`、`competition-entry-restriction-overrides`、`draft`、`votes`、`match-time-proposals` | 已存在导出行 |
| 比赛本体 | `matches`、`match-maps`、`match-rosters`、`match-veto-steps`、`match-veto-room`、`match-operations` | 已存在导出行 |
| 赛后数据 | `postevent`、`postmatch`、`scoreboard-receipts`、`demo-integration`、`gameplay-identity` | 已存在导出行 |
| 统计与投影 | `player-stats`、`stats-projections` | 已存在导出行 |
| 运维与后台 | `audit`、`admin-invites`、`admin-invite-claims`、`season-admin-grants`、`scheduler`、`announcements`、`feedback`、`discipline` | 已存在导出行 |
| 社区互动 | `community-awards`、`bet`、`free-predictions`、`mizar` | 已存在导出行 |
| 认证会话 | `user-sessions`、`application-sessions`、`local-auth` | 已存在导出行 |
| 资产 | `stored-assets` | 已存在导出行 |

除此之外，`index.ts` 还额外导出了 `competitive-profile`、`conversion-policies`、`match-veto-room`、`mvp-votes`、`predictions` 等模块；这些属于真实存在的表模块，不在文档目标的限定清单中，但仍会被 Drizzle 同步扫描。

### 领域分组结构

```mermaid
flowchart TD
    ExportIndex["index.ts 再导出入口"] --> Domain1["用户与身份<br/>users / steam-profiles / identity / education"]
    ExportIndex --> Domain2["赛季与赛事<br/>seasons / competition-* / major-*"]
    ExportIndex --> Domain3["报名与选秀<br/>registrations / teams / draft / votes"]
    ExportIndex --> Domain4["比赛本体<br/>matches / match-*"]
    ExportIndex --> Domain5["赛后数据<br/>postevent / postmatch / demo-integration"]
    ExportIndex --> Domain6["统计与投影<br/>player-stats / stats-projections"]
    ExportIndex --> Domain7["运维与后台<br/>audit / admin / scheduler / discipline"]
    ExportIndex --> Domain8["社区互动<br/>community-awards / bet / mizar"]
    ExportIndex --> Domain9["认证会话<br/>user-sessions / application-sessions / local-auth"]
    ExportIndex --> Domain10["资产<br/>stored-assets"]
```

**图表来源**
- [src/db/schema/index.ts:1-59](file://src/db/schema/index.ts#L1-L59)

### 为什么必须通过 index.ts 注册

Drizzle 不会静态分析哪些符号被 JavaScript 或 TypeScript 引用；它直接读取 `schema: "./src/db/schema"` 配置的目录，编译并导入其中的模块。因此：

1. 新建 `src/db/schema/{table}.ts` 后，若未加入 `index.ts`，Drizzle 可能仍能检测到模块，但该模块对外部消费者不可见。
2. 若不更新 `index.ts`，`import { xxx } from "@/db/schema"` 会报缺少命名错误。
3. 重复导出同一符号会导致构建失败，这是有意保留的安全网。

**本节来源**
- [src/db/schema/index.ts:1-59](file://src/db/schema/index.ts#L1-L59)

## 表级字段与约束约定

### 主键约定

项目中主键并不完全统一为单一类型。现有模块呈现两种模式：

| 模式 | 示例表 | 特征 |
| --- | --- | --- |
| UUID 主键 | `users`、`authCredentials`、`authEmailTokens`、`storedAssets` | 使用 `uuid("id").primaryKey().defaultRandom()` |
| 其他 ID 列 | `matches` 同样使用 UUID 主键 | 关联列通常也是 UUID，例如 `matchVetoRooms` 中的 `matchId` 外键 |

文档目标要求的“主键统一为 `id: serial()` 或 bigint 自增”在当前仓库中并未体现为既有约定。更贴近代码实际的约定是：**主键列名统一为 `id`，并使用 Drizzle 的 `primaryKey()` 标记；实际数据类型可选择 `uuid(...).defaultRandom()` 或数值型自增。** 若团队决定引入整数自增表，则应优先遵循：

| 约定项 | 推荐写法 |
| --- | --- |
| 列名 | `id: serial("id").primaryKey()` 或 `id: integer("id").generatedAlwaysAsIdentity().primaryKey()` |
| 类型导出 | 同时导出 `const table = pgTable(...)` 与 `type Xxx = typeof table.$inferSelect` |
| 默认时间列 | 创建时间使用 `timestamp("created_at", { withTimezone: true }).notNull().defaultNow()` |
| 更新时间列 | 修改时间使用 `timestamp("updated_at", { withTimezone: true }).notNull().defaultNow()` |

### 外键延迟到迁移脚本

`matches.ts` 和 `local-auth.ts` 展示了项目的典型处理方式。表定义中使用 Drizzle 的 `.references()` 声明关系，但复杂外键和跨复合键的关系往往通过迁移脚本显式管理，避免 `drizzle-kit generate` 与历史数据库结构产生冲突。

- `matches.ts` 定义了多个 `.references()` 与外层 `foreignKey({ ... })` 组合。
- `local-auth.ts` 中的 `userId`、`credentialId`、`linkRequestId` 均显式声明 `onDelete` 动作。
- `matches.ts` 还使用大量 `check(...)` 描述比分、比赛上下文、MVP 等强业务约束。

这种设计的意义在于：Drizzle 的 schema 定义主要承担两个职责——一是提供 TS 类型，二是作为当前期望结构的快照。真正影响生产迁移历史的约束，尤其涉及多表联合、条件性关系和历史兼容时，应在迁移 SQL 中明确写出，从而避免 `migration conflict`。

### 检查约束与索引的常见形态

| 约束类型 | 使用场景 | 示例来源 |
| --- | --- | --- |
| `check` | 比分非负、JSONB 数组校验、枚举值范围、文件大小限制 | [src/db/schema/matches.ts:114-179](file://src/db/schema/matches.ts#L114-L179) |
| `uniqueIndex` | 邮箱唯一、令牌哈希唯一、活动期内的 Steam ID 唯一 | [src/db/schema/users.ts:64-70](file://src/db/schema/users.ts#L64-L70) |
| `index` | 查询加速，如到期索引、用户 ID 索引 | [src/db/schema/local-auth.ts:23-25](file://src/db/schema/local-auth.ts#L23-L25) |
| `pgEnum` | 状态、角色、格式等固定取值 | [src/db/schema/users.ts:9-17](file://src/db/schema/users.ts#L9-L17) |
| `$type<T>()` | JSONB 字段的 TS 类型增强 | [src/db/schema/matches.ts:34-56](file://src/db/schema/matches.ts#L34-L56) |

`stored-assets.ts` 使用 `bytea("bytes")` 存储二进制内容，并通过 `sha256(bytes)` 检查保证 `content_hash` 与真实内容一致。这是项目对可审计资产的统一做法。

**本节来源**
- [src/db/schema/users.ts:1-74](file://src/db/schema/users.ts#L1-L74)
- [src/db/schema/matches.ts:1-187](file://src/db/schema/matches.ts#L1-L187)
- [src/db/schema/local-auth.ts:1-70](file://src/db/schema/local-auth.ts#L1-L70)
- [src/db/schema/stored-assets.ts:1-41](file://src/db/schema/stored-assets.ts#L1-L41)
- [src/db/schema/column-types.ts:1-3](file://src/db/schema/column-types.ts#L1-L3)

## lib 层如何消费 Table 与类型

### 推荐的导入方式

上层通过三种模式消费 schema：

```ts
// 模式一：按需导入 Table 对象
import { users, seasons, matches } from "@/db/schema";

// 模式二：导入类型别名
import type { User, NewSeason } from "@/db/schema";

// 模式三：批量 namespace 导入，用于 fixture 或测试
import * as schema from "@/db/schema";
```

项目内部还存在一种**按子模块直引**的模式：

```ts
import { matches } from "@/db/schema/matches";
import { user } from "@/db/schema/users";
```

这种方式能减少聚合层的传递成本，但对全局一致性要求更高，容易造成同一 Table 符号名称在多处重复引用。

### Table 与 TS 类型的映射关系

每个表模块都应至少导出以下两件事：

| 导出项 | 含义 | 用途 |
| --- | --- | --- |
| `table` 变量 | Drizzle Table 对象 | 驱动插入、查询、建表 SQL 生成 |
| `Xxx` 类型 | `typeof table.$inferSelect` | 表示读回结果的结构 |
| `NewXxx` 类型 | `typeof table.$inferInsert` | 表示写入时的允许字段结构 |

以 `users.ts` 为例，最后导出 `User = typeof users.$inferSelect` 与 `NewUser = typeof users.$inferInsert`；`matches.ts` 导出 `Match` 与 `NewMatch`；`local-auth.ts` 则导出三个 Table 符号及其对应类型。

```mermaid
classDiagram
    class UsersTable {
        +string id
        +string email
        +string role
        +timestamp createdAt
        +timestamp updatedAt
    }
    class UserType {
        +number : 来自 $inferSelect
    }
    class NewUserType {
        +number : 来自 $inferInsert
    }
    class MatchesTable {
        +string id
        +string seasonId
        +string status
        +integer scoreA
        +jsonb recordings
        +timestamp scheduledAt
    }
    class StoredAssetsTable {
        +string id
        +string kind
        +string contentHash
        +Buffer bytes
    }
    class LocalAuthTables {
        +authCredentials
        +authPendingSignups
        +authEmailTokens
    }

    UserType ..> UsersTable : "$inferSelect"
    NewUserType ..> UsersTable : "$inferInsert"
```

**图表来源**
- [src/db/schema/users.ts:73-74](file://src/db/schema/users.ts#L73-L74)
- [src/db/schema/matches.ts:183-187](file://src/db/schema/matches.ts#L183-L187)
- [src/db/schema/local-auth.ts:1-70](file://src/db/schema/local-auth.ts#L1-L70)

### 禁止直接引用底层 pg.Column

Drizzle 的列定义函数返回值具备完整的 TS 类型信息。若在 lib 层手写 `{ id: string }` 并与 `pgColumn` 类型拼在一起，一旦表结构调整，就容易出现“TS 通过但数据库已变”的情况。正确做法是让类型来源于 `typeof table.$inferSelect`，从而使字段名、可选性与 JSONB 嵌套结构保持自动同步。

**本节来源**
- [src/db/schema/users.ts:1-74](file://src/db/schema/users.ts#L1-L74)
- [src/db/schema/matches.ts:1-187](file://src/db/schema/matches.ts#L1-L187)
- [src/db/schema/stored-assets.ts:1-41](file://src/db/schema/stored-assets.ts#L1-L41)

## 索引：index.ts 如何通过 drizzle-kit 驱动迁移生成

### 解析链路

```mermaid
sequenceDiagram
    participant Dev as "开发者"
    participant Cli as "drizzle-kit generate"
    participant Config as "drizzle.config.ts"
    participant SchemaDir as "src/db/schema"
    participant Index as "src/db/schema/index.ts"
    participant Module as "{table}.ts 表模块"
    participant Output as "drizzle/migrations"

    Dev->>Cli: 执行迁移生成命令
    Cli->>Config: 读取 schema 相对路径
    Config-->>Cli: src/db/schema
    Cli->>SchemaDir: 扫描全部 .ts 模块
    Cli->>Module: 导入并执行 pgTable 定义
    Module->>Index: 可通过 @/db/schema 访问
    Cli->>Output: 生成增量 SQL
    Dev->>Dev: 验证并提交迁移
```

关键点在于：`schema: "./src/db/schema"` 告诉 Drizzle 不要只读取某个单一入口，而是把该目录下所有可解析模块当作 schema 的一部分。这意味着即使没有显式 import，只要模块被执行加载，其 `pgTable` 就会进入 schema 集合。

### 与 TypeScript 类型检查的配合

TypeScript 的类型保障由 `tsconfig.base.json` 中的 strict 模式提供支持。由于项目整体处于 strict 模式，以下行为会得到编译器保护：

- 向 insert 传入不存在字段会报错。
- 读写不存在的 `table.columnName` 会报错。
- 对 JSONB 字段使用 `$type<T>()` 后，嵌套属性具有精确 TS 类型。

`index.ts` 本身不承担运行时构造职责，也不引入运行时代码。它是一组纯声明式的再导出，这正是项目把它设计成“薄壳”的原因：Drizzle 通过它获得全局可用的表名，TypeScript 通过它获得统一的命名空间。

**本节来源**
- [drizzle.config.ts:1-7](file://drizzle.config.ts#L1-L7)
- [src/db/schema/index.ts:1-59](file://src/db/schema/index.ts#L1-L59)

## 新增表的标准化流程

以下是一个可直接复用的步骤清单。本次示例以新增“比赛录音”表 `match-recording` 为目标。

### 第一步：确认业务归属

新增表应首先判断其业务域：

| 问题 | 建议归属 |
| --- | --- |
| 记录单场比赛的某一场游戏录音 | 比赛本体分组 |
| 属于赛后归档或播放器元数据 | 赛后数据分组 |
| 面向公共展示且含媒体内容 | 资产分组 |

本项目中 `stored-assets.ts` 采用“内容地址 + 可见性 + 大小”的统一资产抽象；如果新表也承载图片、音频或录像，应优先考虑复用或对齐这一模式。

### 第二步：新建表定义模块

在 `src/db/schema` 下新增 `match-recording.ts`，并遵循已有约定：

| 要素 | 建议 |
| --- | --- |
| 文件命名 | 全小写连字符形式，如 `match-recording.ts` |
| 表对象 | 命名为 `matchRecording` 并 `export const` |
| 读入类型 | `export type MatchRecording = typeof matchRecording.$inferSelect;` |
| 写入类型 | `export type NewMatchRecording = typeof matchRecording.$inferInsert;` |
| 主键 | 优先使用 `id: uuid("id").primaryKey().defaultRandom()`，或项目既定整型自增策略 |
| 时间列 | `createdAt`、`updatedAt` 使用带时区的 `timestamp` 与 `defaultNow()` |
| JSONB | 使用 `jsonb("...").$type<T>()` 给出 TS 类型 |
| 约束 | 枚举用 `text("...", { enum: [...] })`，复杂逻辑用 `check(...)` |
| RLS | 敏感表末尾调用 `.enableRLS()` |
| 外键 | 简单引用可用 `.references()`，跨表历史关系放入迁移脚本 |

若字段需要二进制内容，应从 `./column-types` 导入自定义 `bytea`，而不是自行替换底层类型。

### 第三步：在 index.ts 中注册

将导出语句加入 `src/db/schema/index.ts`，并确保其所属的业务分组区域位置清晰。最佳实践是在同语义分组内插入，并保持组内按字母序排列。若未来团队强制执行全局字母序，则应将导出移动到按首字母排序的正确行，避免无意义的移动 PR。

### 第四步：同步更新 ER 图与文档

README 中包含产品功能概览与部署说明；当新增持久化模型影响到公开产品事实、统计投影或资源生命周期时，应在相应产品文档或 README 的 ER 图索引处登记该表名称与用途。这样做的好处是：文档作者不必猜测 schema 目录就能定位持久化结构。

### 第五步：生成迁移并验证

```sh
pnpm drizzle-kit generate
pnpm drizzle-kit validate
```

成功后应出现新的 `drizzle/migrations` 文件。集成测试通常会导入 `@/db/schema` 或表模块进行校验，因此新增表后最好补充对应的单元测试或 fixture。

### 完整流程图

```mermaid
flowchart TD
    Start["开始新增表"] --> Identify["确定业务归属域"]
    Identify --> CreateFile["新建 src/db/schema/match-recording.ts"]
    CreateFile --> DefineColumns["定义 id、业务列、时间列"]
    DefineColumns --> AddConstraints["添加 check、unique、index"]
    AddConstraints --> AddTypes["导出 Read 与 Insert TS 类型"]
    AddTypes --> RegisterExport["在 index.ts 中添加按分组排序的导出行"]
    RegisterExport --> GenerateMigration["执行 drizzle-kit generate"]
    GenerateMigration --> Validate["执行 drizzle-kit validate"]
    Validate --> UpdateDocs["更新 README 与相关文档索引"]
    UpdateDocs --> Test["补充单元测试或集成 fixture"]
    Test --> End(["结束"])
```

**本节来源**
- [src/db/schema/index.ts:1-59](file://src/db/schema/index.ts#L1-L59)
- [drizzle.config.ts:1-7](file://drizzle.config.ts#L1-L7)
- [src/db/schema/stored-assets.ts:1-41](file://src/db/schema/stored-assets.ts#L1-L41)
- [src/db/schema/users.ts:1-74](file://src/db/schema/users.ts#L1-L74)

## 常见问题与避坑指南

### 误区一：把 index.ts 写成运行时模块

`index.ts` 不应引入数据库连接、缓存、异步初始化或其他副作用。它的职责是“把一组稳定的表符号暴露给全局命名空间”。若在其中执行请求外部服务或写入数据库的代码，会破坏构建工具对 schema 的分析过程，也可能让 Drizzle 误判模块的运行时环境。

### 误区二：只在 index.ts 里写导出，忘记新建表文件

若新增一行 `export * from "./new-table";`，但没有 `src/db/schema/new-table.ts`，TypeScript 编译器会在开发阶段直接报错。反过来，只新建了文件却没有注册导出，会出现“Drizzle 可能发现该模块，但 `@/db/schema` 下找不到命名符号”的问题。

### 误区三：直接引用 `pg.Column` 类型

`pgTable` 返回的是 Drizzle Table 对象，其列具备比 `pg.Column` 更丰富的类型信息。直接使用底层 `pg.Column` 会使代码与 Drizzle 版本和列实现紧密绑定，增加后续升级成本。

### 误区四：用 schema 定义替代所有数据库约束

对于简单字段长度、布尔枚举、JSONB 结构形状，可以在 schema 中写 `check`。但对于跨表、延迟删除、历史兼容或可能引发迁移冲突的外键，应优先放在迁移脚本。项目中大量使用 SQL 内联 check 正是为了表达“数据库层面也生效”的业务不变量。

### 误区五：忽略 strict 类型检查带来的类型安全

该项目依赖 TypeScript strict 模式来拦截缺失字段、错误可选性和不匹配的数据结构。关闭 strict 或在个别文件中绕过类型检查，会降低 schema 带来的端到端安全保障。

### 排错速查

| 现象 | 可能原因 | 处理方向 |
| --- | --- | --- |
| `Cannot find module './xxx'` | 未在 `index.ts` 注册 | 补充 `export *` |
| `Duplicate identifier 'users'` | 同名符号在多个模块被重新导出 | 检查是否重复导出或误改别名 |
| `drizzle-kit validate` 报告差异 | schema 与迁移不一致 | 先 resolve 差异，再决定是否重新生成迁移 |
| 运行时缺少 `recordings` 字段 | 写入时未注入新字段 | 检查 insert 类型是否为新导出的 `NewXxx` |
| JSONB 字段无法推断嵌套属性 | 未使用 `$type<T>()` | 为 `jsonb` 列补充 TS 泛型 |

**本节来源**
- [src/db/schema/index.ts:1-59](file://src/db/schema/index.ts#L1-L59)
- [src/db/schema/matches.ts:1-187](file://src/db/schema/matches.ts#L1-L187)
- [src/db/schema/local-auth.ts:1-70](file://src/db/schema/local-auth.ts#L1-L70)

## 结论

`src/db/schema/index.ts` 在 RivalHub 中承担的角色可以概括为一张“全局表索引地图”：

- 它是 `@/db/schema` 命名空间的唯一出口；
- 它按业务领域汇总所有表模块；
- 它既服务于 TypeScript 消费者，也作为 Drizzle schema 目录的可观测快照；
- 它不包含运行时代码，也不应成为业务逻辑的承载区。

配套约定则围绕四个点展开：

1. 每张表一个文件，导出 `table` 对象与 `$inferSelect`、`$inferInsert` 类型；
2. 主键统一命名为 `id`，选择 UUID 或数值自增中的一种；
3. 表结构外的复杂关系放入迁移脚本，避免迁移冲突；
4. `drizzle.config.ts` 的 `schema: "./src/db/schema"` 驱动 `drizzle-kit generate`，形成“schema → 迁移 → 类型校验”的闭环。

按本文规范新增表时，只需依次完成“定位领域 → 创建表模块 → 注册导出 → 生成迁移 → 更新文档索引 → 补充测试”，即可在不破坏现有 schema 契约的前提下扩展数据模型。