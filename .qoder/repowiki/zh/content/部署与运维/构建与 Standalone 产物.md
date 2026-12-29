# 构建与 Standalone 产物

<cite>
**本文档引用的文件**
- [Dockerfile](file://Dockerfile)
- [package.json](file://package.json)
- [next.config.ts](file://next.config.ts)
- [.dockerignore](file://.dockerignore)
- [scripts/db/self-hosted-migrate.ts](file://scripts/db/self-hosted-migrate.ts)
- [scripts/report-build-footprint.mjs](file://scripts/report-build-footprint.mjs)
- [scripts/prepare-radar-assets.mjs](file://scripts/prepare-radar-assets.mjs)
- [scripts/prepare-brackets-assets.mjs](file://scripts/prepare-brackets-assets.mjs)
- [scripts/db/canonical-migrate.ts](file://scripts/db/canonical-migrate.ts)
</cite>

## 目录

1. [简介](#简介)
2. [构建流水线总览](#构建流水线总览)
3. [构建脚本详解](#构建脚本详解)
4. [镜像裁剪策略](#镜像裁剪策略)
5. [发布期环境参数注入](#发布期环境参数注入)
6. [预安装钩子与素材资源](#预安装钩子与素材资源)
7. [构建产物体积报告](#构建产物体积报告)
8. [从零构建最小运行镜像的命令序列](#从零构建最小运行镜像的命令序列)
9. [常见问题排查](#常见问题排查)
10. [总结](#总结)

## 简介

RivalHub 是一个基于 Next.js 的自托管赛事平台。它的生产镜像由一次严格的构建阶段产生，运行时只包含被实际需要的服务器代码、静态资源与数据库迁移文件。理解构建过程对于部署、调试和体积优化都至关重要。

本说明围绕以下核心点展开：`pnpm build` 产生的 Next.js standalone 产物、`pnpm build:migrate` 通过 esbuild 生成可执行的 `migrate.cjs`、`Dockerfile` 中构建到运行的裁剪逻辑、发布期 `RIVALHUB_RELEASE_TAG` 与 `RIVALHUB_RELEASE_COMMIT` 的注入方式、`postinstall` 预取 CS2 雷达素材的动作，以及如何快速搭建最小运行镜像。

## 构建流水线总览

整体构建流程可分为三个阶段：

1. **依赖解析**：构建阶段仅复制包清单与工作区配置，执行 `pnpm install --frozen-lockfile` 得到确定性依赖树。
2. **应用打包**：依次执行 `pnpm build`（Next.js standalone）与 `pnpm build:migrate`（esbuild 独立迁移入口）。
3. **镜像裁剪**：运行时容器仅拷贝 `.next/standalone`、`.next/static`、`public` 与 `drizzle/migrations`，不携带源码、类型定义或构建缓存。

```mermaid
flowchart TD
    Start(["Docker 触发构建"]) --> SetNode["设置 Node 版本 ARG<br/>并校验 .nvmrc"]
    SetNode --> CopyManifest["仅复制包清单与锁文件"]
    CopyManifest --> Install["pnpm install --frozen-lockfile"]
    Install --> CopySource["COPY . . 复制剩余源码"]
    CopySource --> BuildNext["pnpm build"]
    BuildNext --> BuildMigrate["pnpm build:migrate"]
    BuildMigrate --> CopyStage{"裁剪到运行时镜像"}
    CopyStage --> CopyStandalone["拷贝 .next/standalone"]
    CopyStage --> CopyStatic["拷贝 .next/static"]
    CopyStage --> CopyPublic["拷贝 public"]
    CopyStage --> CopyMigrations["拷贝 drizzle/migrations"]
    CopyStandalone --> RuntimeStart(["node server.js"])
    CopyStatic --> RuntimeStart
    CopyPublic --> RuntimeStart
    CopyMigrations --> MigrateScript["node /app/migrate.cjs"]
```

**图表来源**
- [Dockerfile:1-31](file://Dockerfile#L1-L31)
- [package.json:10-60](file://package.json#L10-L60)

## 构建脚本详解

### `pnpm build`：Next.js standalone 输出

`build` 脚本先调用 Next.js 官方构建，再立即执行体积汇报脚本。关键在于 Next.js 构建时启用了 `output: "standalone"`。

该开关由环境变量 `RIVALHUB_STANDALONE=1` 驱动，它在 Docker 构建阶段的 `ENV` 中被置为 `1`，同时在开发环境下关闭以避免影响本地调试。启用后，Next.js 会把服务端渲染产物与必要依赖整理到 `.next/standalone` 目录下，生成可直接被 `node server.js` 启动的运行包。

| 环节 | 行为 | 关键实现位置 |
|---|---|---|
| 构建命令 | `next build` | [package.json:10](file://package.json#L10) |
| 体积报告 | `node scripts/report-build-footprint.mjs` | [package.json:10](file://package.json#L10) |
| 输出模式 | `output: "standalone"` | [next.config.ts:12](file://next.config.ts#L12) |
| 外部化模块 | `pg` 不被打入产物 | [next.config.ts:14](file://next.config.ts#L14) |

**节来源**
- [package.json:10](file://package.json#L10)
- [next.config.ts:12-14](file://next.config.ts#L12-L14)
- [Dockerfile:5-6](file://Dockerfile#L5-L6)

### `pnpm build:migrate`：esbuild 生成 `migrate.cjs`

迁移脚本不是一个 Next.js 路由，而是一次性 CLI。它通过 `esbuild` 把 `scripts/db/self-hosted-migrate.ts` 打包成 CommonJS 单文件，并放在 Next.js standalone 输出的根目录中。

关键打包选项包括：

| 选项 | 取值 | 作用 |
|---|---|---|
| 源文件 | `scripts/db/self-hosted-migrate.ts` | 迁移入口 |
| 目标 | `.next/standalone/migrate.cjs` | 位于 standalone 产物顶层 |
| 格式 | `cjs` | 以 `require` 风格导出，供普通 Node 直接运行 |
| 外部化 | `--external:pg` | 不在包内包含 `pg`，由宿主机提供 |
| 平台 | `node` | 按 Node 运行时语义编译 |

`self-hosted-migrate.ts` 的逻辑非常克制：检查 `DATABASE_URL` 环境变量，随后调用 `canonical-migrate` 提供的 `migratePostgres`，并把镜像内 `drizzle/migrations` 目录作为迁移路径。错误会写入标准错误输出并将退出码设为 `1`，便于编排工具判断是否成功。

```mermaid
sequenceDiagram
    participant Entrypoint as "migrate.cjs"
    participant Env as "process.env"
    participant Loader as "canonical-migrate"
    participant Ledger as "迁移账本元数据"
    participant PG as "PostgreSQL"

    Entrypoint->>Env: 读取 DATABASE_URL
    Env-->>Entrypoint: 连接字符串
    Entrypoint->>Loader: migratePostgres(url, migrationsDir)
    Loader->>Ledger: 读取 meta/_journal.json
    Loader->>PG: 选择现有账本状态
    PG-->>Loader: 已应用哈希与时间戳
    alt 账本不一致
        Loader-->>Entrypoint: 抛出“账本不是活动链前缀”的错误
    else 一致
        Loader->>PG: 按顺序执行分段迁移
        PG-->>Loader: 提交完成
        Loader-->>Entrypoint: 打印“PostgreSQL migrations are up to date.”
    end
```

**图表来源**
- [scripts/db/self-hosted-migrate.ts:1-14](file://scripts/db/self-hosted-migrate.ts#L1-L14)
- [scripts/db/canonical-migrate.ts:60-127](file://scripts/db/canonical-migrate.ts#L60-L127)

**节来源**
- [package.json:48](file://package.json#L48)
- [scripts/db/self-hosted-migrate.ts:1-14](file://scripts/db/self-hosted-migrate.ts#L1-L14)
- [scripts/db/canonical-migrate.ts:1-127](file://scripts/db/canonical-migrate.ts#L1-L127)

## 镜像裁剪策略

Docker 使用两个阶段镜像。构建阶段负责编译，运行时阶段只保留运行所需的最小集合。这种设计显著降低了最终镜像体积，也减少了攻击面。

### 构建阶段内容

构建阶段使用固定的 Node LTS 映像，并在 `npm install` 之前用一行测试保证当前 Node 版本与 `.nvmrc` 严格一致。这一步是避免“锁文件与运行时 Node 版本错配”的第一道防线。

构建阶段保留的内容由 `.dockerignore` 显式白名单控制。仓库默认忽略全部文件，再逐个放开构建需要的目录：

| 白名单项 | 用途 |
|---|---|
| `.nvmrc` | 声明期望 Node 版本 |
| `package.json`、`pnpm-lock.yaml`、`pnpm-workspace.yaml` | 依赖解析 |
| `patches/` | pnpm 补丁 |
| `src/` | 应用源代码 |
| `public/` | 静态资源 |
| `scripts/` | 构建脚本与迁移代码 |
| `data/` | 机构枚举等构建期数据 |
| `drizzle/` | Drizzle ORM 配置与迁移 SQL |
| `docs/rules/published/` | 规则文档产物 |
| 各类配置文件 | `next.config.ts`、`drizzle.config.ts`、PostCSS/Tailwind/TS 配置 |

特别注意 `public/vendor/cs2-assets/` 与所有 `**/.env*` 都被加入黑名单，这是为了让 CI 不会意外上传敏感配置，也避免了过大的私有素材进入构建上下文。

### 运行时阶段拷贝策略

运行阶段从构建阶段拷出四个目录，并按真实用户运行：

| 来源 | 目标 | 必要性 |
|---|---|---|
| `/app/.next/standalone` | `/app/.next/standalone` | Next.js standalone 服务端入口与打包后的应用 |
| `/app/.next/static` | `/.next/static` | 客户端 JS/CSS 与中间件产物 |
| `/app/public` | `/public` | 图片、字体与公开素材 |
| `/app/drizzle/migrations` | `/drizzle/migrations` | 数据库迁移 SQL 与账本元数据 |

运行时容器暴露端口 `3000`，健康检查通过 HTTP 访问 `/api/health`，并以非 root 用户 `node` 启动。进程入口是 `node server.js`，它是 Next.js standalone 生成的运行时引导程序。

```mermaid
graph TB
    subgraph Build["构建阶段 node 26.14.0-bookworm-slim"]
        Manifest["包清单与锁文件"]
        Src["src / scripts / drizzle / public / data"]
        Install["pnpm install --frozen-lockfile"]
        NextBuild["pnpm build → .next/standalone"]
        Esbuild["pnpm build:migrate → migrate.cjs"]
    end

    subgraph Runtime["运行时 node 26.14.0-bookworm-slim"]
        Standalone[".next/standalone"]
        Static[".next/static"]
        PublicDir["public"]
        Migrations["drizzle/migrations"]
        Health["/api/health 探针"]
        Server["server.js"]
    end

    Manifest --> Install
    Src --> Install
    Install --> NextBuild
    NextBuild --> Standalone
    NextBuild --> Static
    Esbuild --> Standalone
    PublicDir --> PublicDir
    Migrations --> Migrations
    Standalone --> Server
    Static --> Server
    PublicDir --> Server
    Migrations --> Migrations
    Server --> Health
```

**图表来源**
- [Dockerfile:1-31](file://Dockerfile#L1-L31)
- [.dockerignore:1-31](file://.dockerignore#L1-L31)

**节来源**
- [Dockerfile:7-31](file://Dockerfile#L7-L31)
- [.dockerignore:1-31](file://.dockerignore#L1-L31)

## 发布期环境参数注入

RivalHub 有两个用于发布追溯的环境变量：`RIVALHUB_RELEASE_TAG` 与 `RIVALHUB_RELEASE_COMMIT`。它们的设计意图是“构建期决定、运行期只读”，而不是让服务在每次请求时从文件系统读取。

这两个变量从 Docker `ARG` 流入构建阶段，再在 `next.config.ts` 的 `env` 字段中暴露给 Next.js 应用。由于 Next.js 构建时会把这些环境变量编码进浏览器可访问的配置对象中，因此版本号与提交哈希会被真正打进镜像。如果缺失，则回退为空字符串，接口仍会返回空值而不是报错，从而保持向后兼容。

| 变量 | 声明位置 | 构建期传入 | 运行时来源 | 缺失行为 |
|---|---|---|---|---|
| `RIVALHUB_RELEASE_TAG` | `next.config.ts` 的 `env` | `Dockerfile` 的 `ARG` | 由 Docker 注入 | 空字符串 |
| `RIVALHUB_RELEASE_COMMIT` | `next.config.ts` 的 `env` | `Dockerfile` 的 `ARG` | 由 Docker 注入 | 空字符串 |

这些值的典型流向如下：CI 流水线在打标签镜像时传入正式发布标记；构建失败场景下仍能产出无发布标记但可运行的镜像，便于临时修复。应用侧可通过系统发布接口查看这两个值，配合构建足迹报告中的 `commit` 字段完成端到端溯源。

```mermaid
flowchart LR
    ReleaseTag["RIVALHUB_RELEASE_TAG"] --> BuildArg["Dockerfile ARG"]
    ReleaseCommit["RIVALHUB_RELEASE_COMMIT"] --> BuildArg
    BuildArg --> NextConfig["next.config.ts env"]
    NextConfig --> BuildOutput["Next.js 构建产物"]
    BuildOutput --> Bundle["运行时可读取的应用配置"]
```

**图表来源**
- [Dockerfile:15-17](file://Dockerfile#L15-L17)
- [next.config.ts:38-41](file://next.config.ts#L38-L41)

**节来源**
- [Dockerfile:15-17](file://Dockerfile#L15-L17)
- [next.config.ts:38-41](file://next.config.ts#L38-L41)

## 预安装钩子与素材资源

`package.json` 定义了 `postinstall` 钩子，在 `pnpm install` 完成后自动执行。这个钩子的职责是在首次安装时拉取运行所需的离线素材，使构建产物尽可能自包含。

| 脚本 | 调用模块 | 输出位置 | 用途 |
|---|---|---|---|
| `prepare-radar-assets.mjs` | `@cs2-toolkit/assets` 内置 CLI | `public/vendor/cs2-assets` | CS2 雷达图地图与界面素材 |
| `prepare-brackets-assets.mjs` | `brackets-viewer` 包 | `public/vendor/brackets-viewer` | 对阵图表最小化脚本与样式 |

`prepare-radar-assets.mjs` 使用 `import.meta.resolve` 定位 `@cs2-toolkit/assets` 的安装目录，找到其 `bin/cs2-assets.mjs` 命令行入口，然后执行 `sync --profile radar --clean --target`。`--clean` 表示先清空目标目录，再同步官方资料片素材，这样可以避免上一次构建遗留的陈旧文件继续生效。

`prepare-brackets-assets.mjs` 的行为更简单：定位 `brackets-viewer/dist`，把 `brackets-viewer.min.js` 与 `brackets-viewer.min.css` 复制到 `public/vendor/brackets-viewer`。这样对战表格子页面就不需要在运行时再下载第三方包。

需要注意的是，这两个脚本只在 `pnpm install` 之后触发。如果手动删除 `node_modules` 而不重新安装，素材目录会消失。因此推荐使用 `pnpm build` 这一完整命令进入构建阶段。

```mermaid
flowchart TD
    PnpmInstall["pnpm install"] --> Postinstall["package.json postinstall"]
    Postinstall --> Radar["prepare-radar-assets.mjs"]
    Postinstall --> Brackets["prepare-brackets-assets.mjs"]
    Radar --> RadarCli["@cs2-toolkit/assets/bin/cs2-assets.mjs"]
    RadarCli --> RadarAssets["public/vendor/cs2-assets"]
    Brackets --> BracketsPkg["brackets-viewer/dist"]
    BracketsPkg --> BracketsAssets["public/vendor/brackets-viewer"]
```

**图表来源**
- [scripts/prepare-radar-assets.mjs:1-13](file://scripts/prepare-radar-assets.mjs#L1-L13)
- [scripts/prepare-brackets-assets.mjs:1-12](file://scripts/prepare-brackets-assets.mjs#L1-L12)
- [package.json:41](file://package.json#L41)

**节来源**
- [package.json:41](file://package.json#L41)
- [scripts/prepare-radar-assets.mjs:1-13](file://scripts/prepare-radar-assets.mjs#L1-L13)
- [scripts/prepare-brackets-assets.mjs:1-12](file://scripts/prepare-brackets-assets.mjs#L1-L12)

## 构建产物体积报告

`scripts/report-build-footprint.mjs` 在每次 `pnpm build` 后自动执行，输出结构化 JSON 证据块，并通过固定分隔标志 `BUILD_FOOTPRINT_EVIDENCE` 包裹。你可以单独运行 `pnpm report:build-footprint` 复现该分析。

它收集的信息包括：

| 指标类别 | 含义 |
|---|---|
| 构建标识 | Git 提交哈希、Next.js `BUILD_ID` |
| 总输出体积 | `.next` 全目录字节数与文件数 |
| 移除缓存后体积 | 减去 `.next/cache` 后的增量大小 |
| standalone 产物 | 运行镜像中的服务端代码体积 |
| `next/server` 输出 | Next.js 框架与服务端运行时体积 |
| 静态资源体积 | `.next/static` 与 `public` |
| 最大路由产物 | `next/server/app` 下最大的 12 个文件 |
| 依赖热点 | 按被追踪文件大小汇总的前 12 个 npm 包 |

依赖热点统计会扫描 `next/server` 下的 `.nft.json` 跟踪清单，提取 `node_modules` 中的包名并累加字节数。这个视角对发现意外打入的大依赖特别有效，例如误把某个重型库当成构建期依赖引入前端。

报告输出以 JSON 形式打印到标准输出，适合被 CI 缓存、归档或推送到制品仓库做回归对比。

```mermaid
flowchart TD
    Entry["report-build-footprint.mjs"] --> ScanDirs["递归扫描 .next、cache、server、standalone、static、public"]
    ScanDirs --> MeasureSizes["累计字节数与文件数"]
    ScanDirs --> ReadBuildId["读取 .next/BUILD_ID"]
    ScanDirs --> WalkNft["遍历 next/server/*.nft.json"]
    WalkNft --> AggregateDeps["按包名聚合依赖大小"]
    MeasureSizes --> LargestRoute["排序并选取最大的 next/server/app 文件"]
    AggregateDeps --> Report["合并为 report 对象"]
    ReadBuildId --> Report
    LargestRoute --> Report
    Report --> Print["输出 BUILD_FOOTPRINT_EVIDENCE 分隔块与 JSON"]
```

**图表来源**
- [scripts/report-build-footprint.mjs:1-183](file://scripts/report-build-footprint.mjs#L1-L183)
- [package.json:11](file://package.json#L11)

**节来源**
- [package.json:10-12](file://package.json#L10-L12)
- [scripts/report-build-footprint.mjs:1-183](file://scripts/report-build-footprint.mjs#L1-L183)

## 从零构建最小运行镜像的命令序列

以下命令假设你在仓库根目录工作，并已安装 pnpm 和 Docker。

### 前置条件

- 构建入口从当前完整源码目录的 `.nvmrc` 读取 Node 版本，并校验镜像内的运行时版本。
- 若需下载 CS2 雷达素材，构建机必须可以访问 `@cs2-toolkit/assets` 对应的远程资源。
- 网络不可用时仍可构建应用主体，但 `public/vendor/cs2-assets` 可能为空，相关功能将无法显示正确图标。

### 步骤一：安装依赖

```shell
pnpm install
```

`postinstall` 钩子会在安装结束后自动准备雷达素材与对阵图表资源。如果你不希望它执行，可在安装时使用禁用选项。

### 步骤二：执行构建

```shell
pnpm build
```

这条命令等价于：

1. `next build`，生成 `.next/standalone`、`next.config.ts` 中定义的运行时环境以及体积报告。
2. 运行 `scripts/report-build-footprint.mjs` 输出构建足迹。

如果 `pnpm build` 正常结束，接下来需要确认迁移入口也已经生成。

### 步骤三：生成独立迁移器

```shell
pnpm build:migrate
```

成功后应出现 `.next/standalone/migrate.cjs`。你可以通过 `ls -l .next/standalone` 验证它是否存在。这个文件可以在没有源码的环境下直接运行，前提是提供 `DATABASE_URL` 并且镜像已拷贝 `drizzle/migrations`。

### 步骤四：构建镜像

```shell
bash scripts/ci/build-oci-image.sh \
  --build-arg RIVALHUB_RELEASE_TAG="" \
  --build-arg RIVALHUB_RELEASE_COMMIT="" \
  -t rivalhub:local
```

`--build-arg` 会传进 `Dockerfile` 的对应 `ARG`，再由 Next.js 构建编码进运行期配置。即使留空也能正常构建，发布接口将返回空值。

### 步骤五：执行首次迁移

新建一个空的 PostgreSQL 实例，记录其连接串，然后：

```shell
docker compose run --rm \
  --no-deps \
  --pull never \
  rivalhub \
  node /app/migrate.cjs
```

迁移成功会输出 “PostgreSQL migrations are up to date.” 且返回码为 `0`；失败则会向标准错误输出具体原因，退出码为 `1`。

### 步骤六：启动服务

```shell
docker compose up -d rivalhub
```

容器的健康检查每 30 秒探测一次 `/api/health`，首次启动最多等待 30 秒 `start-period`。可用以下命令查看镜像详情与健康状态：

```shell
docker image inspect rivalhub:local
docker compose ps
```

如需查看应用日志：

```shell
docker compose logs -f rivalhub
```

### 可选：仅构建不联网的版本

如果无法访问 npm 与 CS2 素材源，可以先在有网机器上完成一次 `pnpm install && pnpm build`，再把 `.next` 结果连同仓库一起带到离线环境构建。不过这种方式不能复用层缓存，建议仅在受限网络中使用。

**节来源**
- [package.json:41](file://package.json#L41)
- [Dockerfile:1-31](file://Dockerfile#L1-L31)
- [scripts/db/self-hosted-migrate.ts:1-14](file://scripts/db/self-hosted-migrate.ts#L1-L14)

## 常见问题排查

### 镜像层缓存失效导致重复下载

如果 Docker 检测到任何变更都会重建后续层，那么 `pnpm build` 内部的耗时步骤也会反复执行。常见的破坏点包括：

| 现象 | 可能原因 | 处理方向 |
|---|---|---|
| 每次构建都重新拉取全部依赖 | `package.json`、锁文件或工作区配置发生变化 | 保持包清单稳定后再修改源码 |
| 始终重复 `pnpm install` | `.dockerignore` 未排除无关文件，导致构建上下文过大 | 使用 `.dockerignore` 缩小上下文 |
| 素材目录在每次构建中都重新同步 | `scripts/prepare-radar-assets.mjs` 使用 `--clean` 清空目标目录 | 属于预期行为，无法跳过；必要时考虑在宿主环境中预先准备 |
| 独立迁移器始终重新打包 | `pnpm build:migrate` 每次都会被执行 | 可使用 Docker BuildKit 构建缓存，但不要伪造 `--no-cache` |

Dockerfile 中把 `package.json`、`pnpm-lock.yaml`、`pnpm-workspace.yaml` 与 `.nvmrc` 放在更早的 `COPY` 层，正是为了利用 Node 包管理器锁文件的稳定特性来命中层缓存。

### `migrate.cjs` 未生成

常见原因有三条：

1. 只执行了 `pnpm build`，遗漏了 `pnpm build:migrate`。
2. `package.json` 的 `build:migrate` 命令中 `--outfile` 指向的路径权限不足，esbuild 无法写入。
3. `scripts/db/self-hosted-migrate.ts` 或其调用的 `canonical-migrate` 存在导入错误，导致 esbuild 提前失败。

排查顺序建议为：先确认 `pnpm build:migrate` 本身是否报红色错误，再看 `.next/standalone` 是否为构建阶段输出目录，最后检查该目录下是否存在 `migrate.cjs`。如果只是缺少 `drizzle/migrations`，运行时会报找不到账本元数据，这与“文件未生成”是不同的错误。

### Node 版本与 `.nvmrc` 不符导致安装失败

构建阶段一开始就执行版本校验命令，若当前 Node 与 `.nvmrc` 不一致会中断构建。这类失败的提示通常长于其他错误，因为它是构建阶段最先触发的守卫检查。

解决办法包括：

| 方法 | 适用场景 |
|---|---|
| 切换项目 Node 版本至 `.nvmrc` 指定版本 | 推荐做法 |
| 通过 Docker `ARG NODE_VERSION` 覆盖基础镜像 | 需要在 CI 使用更高或更低版本的 Node |
| 暂时更新 `.nvmrc` | 发布基线版本时需要升级 Node |

需要注意 `devEngines.runtime.onFail` 已被设置为 `download`，这意味着某些包管理器会尝试自动下载兼容版本；但在 Docker 环境里，更可靠的做法仍是显式传入 `NODE_VERSION` 或更换宿主机 Node。

### 独立迁移失败但应用仍可启动

`migrate.cjs` 只是辅助运维脚本，服务主入口始终是 `node server.js`。因此迁移脚本的非零退出码不会阻止容器启动。如果发现数据库处于旧版结构，应从构建阶段重新拉取最新的 `drizzle/migrations`，再重新执行迁移。

### 构建足迹报告中依赖大小不符合预期

`.nft.json` 依赖清单只会记录被 Next.js 服务端跟踪到的模块，不包含纯开发依赖或未被引入的文件。如果某个包仍然很大，可以考虑把它移到 devDependencies、改用运行时动态导入，或者使用 `serverExternalPackages` 排除。仓库当前已将 `pg` 列为外部依赖，因为它由底层运行时提供。

**节来源**
- [Dockerfile:5-9](file://Dockerfile#L5-L9)
- [package.json:48-49](file://package.json#L48-L49)
- [scripts/prepare-radar-assets.mjs:1-13](file://scripts/prepare-radar-assets.mjs#L1-L13)
- [scripts/report-build-footprint.mjs:58-114](file://scripts/report-build-footprint.mjs#L58-L114)
- [next.config.ts:13-14](file://next.config.ts#L13-L14)

## 总结

RivalHub 的构建模型以“构建期确定性 + 运行时极简态”为核心：

- `pnpm build` 生成 Next.js standalone 产物并输出构建足迹报告。
- `pnpm build:migrate` 用 esbuild 独立打包迁移入口，输出 `.next/standalone/migrate.cjs`。
- `Dockerfile` 将两者放入运行时，同时只保留静态资源、公开素材与数据库迁移。
- 发布标记由 `Dockerfile` 的 `ARG` 流转到 `next.config.ts` 的 `env`，最终嵌入构建产物。
- `postinstall` 在 `pnpm install` 后预取 CS2 雷达素材与对阵图表，减少运行时代开销。
- 依赖 `pnpm install` 的 Node 版本、锁文件稳定性、独立迁移器生成路径，是部署中最常遇到的三个风险点。

掌握上述内容后，你可以在本地从零构建出最小可用的生产镜像，并通过健康检查、日志和构建足迹报告完成基本的交付验证。