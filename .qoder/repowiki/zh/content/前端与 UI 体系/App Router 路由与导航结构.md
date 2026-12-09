# App Router 路由与导航结构

<cite>
**本文档引用的文件**
- [layout.tsx](file://src/app/layout.tsx)
- [page.tsx（首页）](file://src/app/page.tsx)
- [layout.tsx（赛季域根布局）](file://src/app/[seasonSlug]/layout.tsx)
- [page.tsx（赛季域主页）](file://src/app/[seasonSlug]/page.tsx)
- [layout.tsx（后台）](file://src/app/admin/layout.tsx)
- [page.tsx（后台首页）](file://src/app/admin/page.tsx)
- [layout.tsx（后台赛季子目录）](file://src/app/admin/[seasonSlug]/layout.tsx)
- [layout.tsx（我的面板）](file://src/app/my/layout.tsx)
- [page.tsx（我的面板首页）](file://src/app/my/page.tsx)
- [layout.tsx（设置）](file://src/app/settings/layout.tsx)
- [page.tsx（设置）](file://src/app/settings/page.tsx)
- [page.tsx（赛事列表）](file://src/app/seasons/page.tsx)
- [page.tsx（统计）](file://src/app/stats/page.tsx)
- [sitemap.ts](file://src/app/sitemap.ts)
- [robots.ts](file://src/app/robots.ts)
- [external-url.ts](file://src/lib/external-url.ts)
</cite>

## 目录
1. [简介](#简介)
2. [项目结构与路由约定](#项目结构与路由约定)
3. [核心组件](#核心组件)
4. [架构总览](#架构总览)
5. [详细组件分析](#详细组件分析)
6. [依赖关系分析](#依赖关系分析)
7. [性能考量](#性能考量)
8. [故障排查指南](#故障排查指南)
9. [结论](#结论)
10. [附录](#附录)

## 简介
本文聚焦于 RivalHub 项目的 Next.js App Router 路由与导航结构，目标是将 `src/app` 目录下的路由约定、布局嵌套、动态段、并行与拦截式路由行为、以及数据加载链路系统化地整理成一份可快速查阅的文档。文档覆盖以下要点：

- 静态页面（`page.tsx`）、布局嵌套（`layout.tsx` 父子层）、动态段（`[seasonSlug]`、`[matchId]`、`[entryId]`）的落地方式。
- 首页 `src/app/page.tsx` 的数据加载链路及 Suspense + `io()` 缓存配合。
- 赛季域路由 `[seasonSlug]/**` 的 `layout.tsx` 如何注入 Season Context、权限判断与 `generateMetadata` 元信息生成。
- 后台 `src/app/admin/**`、我的面板 `src/app/my/**`、设置、赛季列表 `seasons`、统计 `stats`、公共 API routes 的职责边界与导航入口。
- 组件内 `Link` 导航与外部重定向（`external-url`）的使用约定，并给出路由到组件映射表、URL 模式示例和常见问题。

## 项目结构与路由约定
Next.js App Router 通过文件系统即路由的方式工作：每个目录可以包含 `layout.tsx`（布局）与 `page.tsx`（页面），带方括号的目录名表示路径参数（如 `[seasonSlug]`）。RivalHub 在 `src/app` 下采用「按领域组织」的组织方式：前台公开页、赛季域资源、后台管理区、我的面板、设置、统计、公共 API 各自独立。

```mermaid
graph TB
    Root["src/app<br/>根布局 layout.tsx"]
    Home["首页 page.tsx"]
    Seasons["seasons/<br/>赛事列表"]
    Stats["stats/<br/>数据中心"]
    Admin["admin/<br/>后台"]
    My["my/<br/>我的面板"]
    Settings["settings/<br/>设置"]
    PublicApi["api/public/v1/<br/>公共 API"]
    DynamicSeason["[seasonSlug]/<br/>赛季域"]

    Root --> Home
    Root --> Seasons
    Root --> Stats
    Root --> Admin
    Root --> My
    Root --> Settings
    Root --> PublicApi
    Root --> DynamicSeason
```

**图表来源**
- [layout.tsx:1-101](file://src/app/layout.tsx#L1-L101)
- [page.tsx（首页）:1-156](file://src/app/page.tsx#L1-L156)

根布局 `layout.tsx` 负责整个站点的通用外壳：HTML/Body 标签、主题（`ThemeProvider`）、操作上下文（`OperationsProvider`）、全局头部与底部、部署更新通知、公共 API 发现链接注入等。其中 `generateMetadata` 通过 `connection()` 确保数据库连接就绪后再计算站点基础元信息。

**章节来源**
- [layout.tsx:1-101](file://src/app/layout.tsx#L1-L101)

## 核心组件
- **`PageLayout` / `Panel` / `EmptyState` / `Spinner` / `StatusPill` / `PhaseStep` / `ScrollHint`**：由 `@/components/rivalhub` 提供的统一页面容器与状态展示组件，被多个路由页面复用。
- **`HomeHero` / `HomeNavigation` / `HomeSeasonPanel` / `SeasonCardGrid`**：首页内容块，用于呈现重点赛事、导航分级、赛季面板与卡片网格。
- **`AdminSidebar` / `AdminAccessDenied`**：后台侧边栏与权限拒绝态。
- **`MyWorkspaceNav` / `MyReadinessDashboard`**：我的面板工作区导航与就绪度看板。
- **`SettingsNav` / `ProfileForm`**：设置的左侧导航与资料表单。
- **`TournamentStatsView` / `StatsEventSelector`**：统计数据视图与赛事选择器。
- **`ContentReady`**：各页面埋点上报当前模块与阶段，便于遥测。

这些组件主要作为「渲染单元」被路由页面引用，具体实现位于 `src/components` 下对应目录，本文档以「职责与使用位置」为主进行说明。

**章节来源**
- [page.tsx（首页）:1-156](file://src/app/page.tsx#L1-L156)
- [page.tsx（赛事列表）:1-200](file://src/app/seasons/page.tsx#L1-L200)
- [page.tsx（统计）:1-67](file://src/app/stats/page.tsx#L1-L67)
- [page.tsx（我的面板首页）:1-20](file://src/app/my/page.tsx#L1-L20)
- [page.tsx（设置）:1-177](file://src/app/settings/page.tsx#L1-L177)
- [page.tsx（后台首页）:1-124](file://src/app/admin/page.tsx#L1-L124)

## 架构总览
App Router 的渲染链是「根布局 → 业务布局 → 页面」。RivalHub 中最重要的两层布局是根布局（全站外壳）与赛季域布局（单赛季上下文）。

```mermaid
graph TB
    subgraph "根层"
        RootLayout["Root Layout<br/>src/app/layout.tsx"]
        SiteMeta["generateMetadata<br/>站点元信息"]
    end

    subgraph "赛季域层"
        SeasonLayout["Season Layout<br/>src/app/[seasonSlug]/layout.tsx"]
        SeasonPage["Season Page<br/>src/app/[seasonSlug]/page.tsx"]
    end

    subgraph "后台层"
        AdminLayout["Admin Layout<br/>src/app/admin/layout.tsx"]
        AdminSeasonLayout["Admin Season Layout<br/>src/app/admin/[seasonSlug]/layout.tsx"]
        AdminDashboard["Admin Dashboard<br/>src/app/admin/page.tsx"]
    end

    subgraph "我的面板层"
        MyLayout["My Layout<br/>src/app/my/layout.tsx"]
        MyPage["My Page<br/>src/app/my/page.tsx"]
    end

    subgraph "设置层"
        SettingsLayout["Settings Layout<br/>src/app/settings/layout.tsx"]
        SettingsPage["Settings Page<br/>src/app/settings/page.tsx"]
    end

    RootLayout --> SeasonLayout
    RootLayout --> AdminLayout
    RootLayout --> MyLayout
    RootLayout --> SettingsLayout
    SeasonLayout --> SeasonPage
    AdminLayout --> AdminSeasonLayout
    AdminSeasonLayout --> AdminDashboard
    MyLayout --> MyPage
    SettingsLayout --> SettingsPage
```

**图表来源**
- [layout.tsx（根布局）:1-101](file://src/app/layout.tsx#L1-L101)
- [layout.tsx（赛季域）:1-118](file://src/app/[seasonSlug]/layout.tsx#L1-L118)
- [layout.tsx（后台）:1-28](file://src/app/admin/layout.tsx#L1-L28)
- [layout.tsx（后台赛季子目录）:1-60](file://src/app/admin/[seasonSlug]/layout.tsx#L1-L60)
- [layout.tsx（我的面板）:1-16](file://src/app/my/layout.tsx#L1-L16)
- [layout.tsx（设置）:1-25](file://src/app/settings/layout.tsx#L1-L25)

## 详细组件分析

### 首页数据加载链路（Suspense + io() 缓存）
首页 `src/app/page.tsx` 是整个站点的流量入口，其数据加载链路如下：

1. 顶层组件 `HomePage` 用 `Suspense fallback={<HomeFallback />}` 包裹真实内容；
2. 实际渲染函数 `HomeContent` 首先调用 `await io();`，将本次读取纳入 Next.js 数据缓存；
3. 读取全部赛季目录 `getPublicSeasonCatalog()`，并用 `selectFeaturedSeason` 挑选「重点赛事」；
4. 若无重点赛事，返回空态 `EmptyState`；
5. 否则并行发起：
   - `getPublicSeasonStagePresentation(featured)` 获取赛程阶段呈现；
   - `getPublicDraftSummary(featured.id)`（当处于 `drafting` 且 `hasDraft` 时）；
   - `getPublicHomeProjection(allSeasons)` 获取主页读模型投影；
6. 基于 `buildHomeNavEntries`、`buildSeasonPrimaryAction`、`selectHomeNavTiers` 组装三级导航条目；
7. 根据 `projection.results` 决定显示 `SeasonResults` 或 `HomeSeasonPanel`；
8. 通过 `Suspense` 懒加载 `SeasonPersonalNextStep` 个人下一步指引；
9. 最后输出 `HomeNavigation`、`SeasonCardGrid`（其他赛事 / 历届赛事）。

```mermaid
flowchart TD
    Start(["首页请求"]) --> IoCall["await io()<br/>接入数据缓存"]
    IoCall --> GetCatalog["getPublicSeasonCatalog()"]
    GetCatalog --> FeaturedCheck{"存在重点赛事？"}
    FeaturedCheck -->|否| EmptyState["EmptyState<br/>赛事即将到来"]
    FeaturedCheck -->|是| ParallelFetch["Promise.all<br/>阶段呈现 / 选秀摘要 / 主页投影"]
    ParallelFetch --> NavBuild["构建导航条目与主动作"]
    NavBuild --> ActivityCheck{"有比赛活动？"}
    ActivityCheck -->|是| ShowResults["SeasonResults / HomeSeasonPanel"]
    ActivityCheck -->|否| Recruitment["组队招募区块 + Link 跳转"]
    ShowResults --> PersonalStep["Suspense + getSeasonPersonalNextStep"]
    Recruitment --> PersonalStep
    PersonalStep --> RenderFinal["输出 HomeNavigation<br/>SeasonCardGrid 与其他/历届"]
    EmptyState --> End(["渲染结束"])
    RenderFinal --> End
```

**图表来源**
- [page.tsx（首页）:1-156](file://src/app/page.tsx#L1-L156)

**章节来源**
- [page.tsx（首页）:1-156](file://src/app/page.tsx#L1-L156)

### 赛季域路由 `[seasonSlug]/**` 的布局与上下文注入
`[seasonSlug]` 是一个动态段，`layout.tsx` 是所有该域名下页面的父级布局。它承担了三项关键职责：

- **`generateMetadata({ params })`**：解析 `params.seasonSlug`，通过 `cache(getPublicOrAuthorizedDraftSeason)` 读取赛季并返回 `{ title, robots }`。若不存在则调用 `notFound()`；当赛季状态为 `draft` 时主动设置 `index: false, follow: false`。
- **`SeasonLayoutContent`**：再次读取 `getSeasonForRequest(seasonSlug)`，若为空调用 `notFound()`；随后读取 `getPublicSeasonStagePresentation`，并根据 `themeColor` 计算 CSS 变量风格。
- **渲染外壳**：包裹 `PortalThemeProvider`、`SeasonNav`（提供赛季导航项 `hasCaptainVoting`、`hasDraft`、`hasCommunityAwards`、`hasMatches`、`hasStats`、`hasPredictions`）、`TelemetryScene`、以及可选的 `SeasonInformationFeedbackLauncher`。

注意：`SeasonLayout` 与内部 `SeasonParticipationEntry` 都调用了 `await io();` 以参与缓存。`SeasonParticipationEntry` 负责渲染「报名 / 参赛事务」按钮：优先取 `task?.href`，其次当注册窗口开放或符合队伍报名条件时为 `/{slug}/register`，否则返回 `null` 不显示。

```mermaid
sequenceDiagram
    participant Client as "浏览器"
    participant Layout as "SeasonLayout"
    participant Meta as "generateMetadata"
    participant Data as "getPublicOrAuthorizedDraftSeason"
    participant Stage as "getPublicSeasonStagePresentation"
    participant Nav as "SeasonNav"

    Client->>Meta: 请求 /[seasonSlug]
    Meta->>Data: 读取赛季（已缓存）
    Data-->>Meta: season
    Meta-->>Client: { title, robots }
    Client->>Layout: 渲染布局
    Layout->>Data: 读取赛季（已缓存）
    Data-->>Layout: season
    Layout->>Stage: 获取阶段呈现
    Stage-->>Layout: presentation
    Layout->>Nav: 传入 hasXxx 开关
    Nav-->>Layout: 导航项
    Layout-->>Client: 渲染完成
```

**图表来源**
- [layout.tsx（赛季域）:1-118](file://src/app/[seasonSlug]/layout.tsx#L1-L118)

**章节来源**
- [layout.tsx（赛季域）:1-118](file://src/app/[seasonSlug]/layout.tsx#L1-L118)
- [page.tsx（赛季域主页）:1-734](file://src/app/[seasonSlug]/page.tsx#L1-L734)

### 后台 admin/** 的职责边界与导航入口
后台是一个强认证区域，路由分为两层：

- **根后台** `src/app/admin/layout.tsx`：声明 `export const instant = false;`（阻止瞬时导航），校验会话并通过 `resolveAdminPageAccess(requireAdmin)` 确认管理员权限；无权限时渲染 `AdminAccessDenied`；同时加载 `listAdminSeasonDirectory()` 供侧边栏使用。
- **赛季级后台** `src/app/admin/[seasonSlug]/layout.tsx`：同样声明 `instant = false`，在 `Suspense fallback` 下等待 `findAdminSeasonOverviewBySlug(seasonSlug)` 与 `resolveAdminPageAccess(() => requireSeasonAdmin(season.id))`，失败返回 `AdminAccessDenied`，成功则渲染带有返回链接 `/{seasonSlug}`（查看公开赛事）与 `TelemetryScene` 的工作台布局。
- **后台首页** `src/app/admin/page.tsx`：列出自管周期分组 `SEASON_LIFECYLE_GROUPS`，为空态时提示「暂无可管理的赛事」；超级管理员展示「新建赛事」入口 `/admin/seasons/new`；点击单个赛季进入 `/admin/{slug}`。

```mermaid
flowchart TD
    Request(["/admin/* 请求"]) --> InstantCheck["instant = false"]
    InstantCheck --> ResolveAdmin["resolveAdminPageAccess(requireAdmin)"]
    ResolveAdmin --> HasSession{"拥有会话？"}
    HasSession -->|否| Denied["AdminAccessDenied"]
    HasSession -->|是| LoadSeasons["listAdminSeasonDirectory()"]
    LoadSeasons --> RenderDash["渲染后台仪表板"]
    RenderDash --> ClickSeason{"点击某赛事？"}
    ClickSeason -->|是| IntoSeason["/admin/{seasonSlug}"]
    IntoSeason --> CheckSeason["findAdminSeasonOverviewBySlug + requireSeasonAdmin"]
    CheckSeason -->|通过| Workbench["工作台布局"]
    CheckSeason -->|失败| Denied
```

**图表来源**
- [layout.tsx（后台）:1-28](file://src/app/admin/layout.tsx#L1-L28)
- [layout.tsx（后台赛季子目录）:1-60](file://src/app/admin/[seasonSlug]/layout.tsx#L1-L60)
- [page.tsx（后台首页）:1-124](file://src/app/admin/page.tsx#L1-L124)

**章节来源**
- [layout.tsx（后台）:1-28](file://src/app/admin/layout.tsx#L1-L28)
- [layout.tsx（后台赛季子目录）:1-60](file://src/app/admin/[seasonSlug]/layout.tsx#L1-L60)
- [page.tsx（后台首页）:1-124](file://src/app/admin/page.tsx#L1-L124)

### 我的面板 my/** 的职责边界
`src/app/my/layout.tsx` 使用 `PageLayout variant="wide"` 包裹 `MyWorkspaceNav`，并声明 `instant = false` 以限制瞬时导航。`src/app/my/page.tsx` 读取用户会话：未登录时 `redirect("/login?next=/my")`；登录后使用 `loadMyWorkspace(session.userId)` 渲染 `MyReadinessDashboard`，并通过 `ContentReady module="account"` 上报埋点。

```mermaid
flowchart TD
    MyReq["/my 请求"] --> Session["getUserSession()"]
    Session --> IsLogged{"已登录？"}
    IsLogged -->|否| Redirect["redirect('/login?next=/my')"]
    IsLogged -->|是| LoadWorkspace["loadMyWorkspace(userId)"]
    LoadWorkspace --> Dashboard["MyReadinessDashboard"]
```

**图表来源**
- [page.tsx（我的面板首页）:1-20](file://src/app/my/page.tsx#L1-L20)

**章节来源**
- [page.tsx（我的面板首页）:1-20](file://src/app/my/page.tsx#L1-L20)

### 设置 settings/** 的职责边界
设置布局 `src/app/settings/layout.tsx` 使用 `instant = false`，并在小屏显示折叠导航、大屏显示固定侧边栏 `SettingsNav`。设置页 `src/app/settings/page.tsx` 会处理 `searchParams.returnTo`，未登录时引导至登录并携带归途地址；登录后查询用户与 Steam 资料并渲染 `ProfileForm`，同时通过 `loadSettingsProfileReadiness` 展示需要补齐的资料清单。

**章节来源**
- [layout.tsx（设置）:1-25](file://src/app/settings/layout.tsx#L1-L25)
- [page.tsx（设置）:1-177](file://src/app/settings/page.tsx#L1-L177)

### 赛季列表 seasons 与统计 stats
- **赛事列表** `src/app/seasons/page.tsx`：通过 `getPublicSeasonCatalog()` 与 `selectSeasonDirectoryPage` 做分页分组渲染；为空返回「暂无赛事记录」，否则按生命周期分组并以 `Panel` + `Link` 链接至 `/{slug}`；活跃赛季通过 `db.selectDistinctOn` 拉取最近一场比赛，再结合 `getPublicSeasonStagePresentation` 给出下一步提示信息。
- **统计** `src/app/stats/page.tsx`：读取 `searchParams` 后调用 `getPlatformStatsPage`，捕获 `NOT_FOUND` 错误后转 `notFound()`，其余错误向上抛出；最终渲染 `TournamentStatsView` 并提供「返回本届赛事 / 查看赛程」的 `Link` 导航。

**章节来源**
- [page.tsx（赛事列表）:1-200](file://src/app/seasons/page.tsx#L1-L200)
- [page.tsx（统计）:1-67](file://src/app/stats/page.tsx#L1-L67)

### 公共 API routes
`src/app/api/public/v1` 暴露公开读模型 API，包括：
- `openapi.json` / `meta` / `route.ts`（通用入口与文档）
- `seasons/[slug]/route.ts` 及子路由 `matches/`、`teams/`、`stats/players`、`stats/teams`、`dataset/`
- `maps/[mapId]/data/`（含 `package/`）
- `matches/[matchId]/route.ts`
- 通配符 `[...path]/route.ts` 适配扩展路径

该目录与站点元信息相关：`sitemap.ts` 将 `getPublicSeasonCatalog()` 的所有赛季 slug 加入站点地图；`robots.ts` 根据 `publicApiInstance().enabled` 决定是否允许抓取 `/api/public/v1$`。

```mermaid
graph LR
    Sitemap["sitemap.ts<br/>/sitemap.xml"] --> Catalog["getPublicSeasonCatalog()"]
    Robots["robots.ts<br/>/robots.txt"] --> ApiEnabled["publicApiInstance().enabled"]
    Catalog --> Routes["/api/public/v1/seasons/*"]
    ApiEnabled --> Rules["allow rules"]
```

**图表来源**
- [sitemap.ts:1-13](file://src/app/sitemap.ts#L1-L13)
- [robots.ts:1-32](file://src/app/robots.ts#L1-L32)

**章节来源**
- [sitemap.ts:1-13](file://src/app/sitemap.ts#L1-L13)
- [robots.ts:1-32](file://src/app/robots.ts#L1-L32)

### Link 导航与外部重定向约定
- 站内导航统一使用 `next/link` 的 `<Link href="..." />`，例如首页中的「组队与招募 →」跳转到 `/teams/recruitment`，赛季列表中的赛事标题链接到 `/{slug}`，统计页返回本届赛事与赛程。
- 对外部链接（如 Steam Profile URL）不使用直接 href，而是走 `src/lib/external-url.ts`：`isHttpUrl` 判断是否为 http/https 协议，`normalizeSteamProfileUrl` 对非受信任的 Steam 链接做白名单校验（限定协议、主机、路径形态、编码、空白字符、后缀等）并规范化为 canonical URL，`isSteamProfileUrl` 用作布尔判断。

**章节来源**
- [external-url.ts:1-82](file://src/lib/external-url.ts#L1-L82)
- [page.tsx（首页）:1-156](file://src/app/page.tsx#L1-L156)
- [page.tsx（统计）:1-67](file://src/app/stats/page.tsx#L1-L67)

## 依赖关系分析

```mermaid
graph TB
    subgraph "路由层 src/app"
        RootLayout["root layout.tsx"]
        HomePage["home page.tsx"]
        SeasonLayout["[seasonSlug]/layout.tsx"]
        SeasonPage["[seasonSlug]/page.tsx"]
        AdminLayoutNode["admin/layout.tsx"]
        AdminSeasonLayoutNode["admin/[seasonSlug]/layout.tsx"]
        MyLayoutNode["my/layout.tsx"]
        SettingsLayoutNode["settings/layout.tsx"]
        SeasonsPage["seasons/page.tsx"]
        StatsPage["stats/page.tsx"]
        SitemapFile["sitemap.ts"]
        RobotsFile["robots.ts"]
    end

    subgraph "数据层 src/lib"
        HomeLib["home/navigation + read-model"]
        SeasonLib["seasons public-stage + entries + results"]
        AdminLib["admin/season-context + auth/session + admin-access"]
        MyLib["my/workspace + auth/session"]
        SettingsLib["registrations/return-path + qualification/service"]
    end

    RootLayout --> HomePage
    RootLayout --> SeasonsPage
    RootLayout --> StatsPage
    RootLayout --> AdminLayoutNode
    RootLayout --> MyLayoutNode
    RootLayout --> SettingsLayoutNode
    RootLayout -.-> SitemapFile
    RootLayout -.-> RobotsFile

    SeasonLayout --> SeasonPage
    AdminLayoutNode --> AdminSeasonLayoutNode

    HomePage --> HomeLib
    SeasonPage --> SeasonLib
    AdminLayoutNode --> AdminLib
    AdminSeasonLayoutNode --> AdminLib
    MyLayoutNode --> MyLib
    SettingsLayoutNode --> SettingsLib
```

**图表来源**
- [layout.tsx（根布局）:1-101](file://src/app/layout.tsx#L1-L101)
- [layout.tsx（赛季域）:1-118](file://src/app/[seasonSlug]/layout.tsx#L1-L118)
- [layout.tsx（后台）:1-28](file://src/app/admin/layout.tsx#L1-L28)
- [layout.tsx（我的面板）:1-16](file://src/app/my/layout.tsx#L1-L16)
- [layout.tsx（设置）:1-25](file://src/app/settings/layout.tsx#L1-L25)
- [page.tsx（首页）:1-156](file://src/app/page.tsx#L1-L156)
- [page.tsx（统计）:1-67](file://src/app/stats/page.tsx#L1-L67)
- [sitemap.ts:1-13](file://src/app/sitemap.ts#L1-L13)
- [robots.ts:1-32](file://src/app/robots.ts#L1-L32)

**章节来源**
- [layout.tsx（根布局）:1-101](file://src/app/layout.tsx#L1-L101)
- [layout.tsx（赛季域）:1-118](file://src/app/[seasonSlug]/layout.tsx#L1-L118)
- [layout.tsx（后台）:1-28](file://src/app/admin/layout.tsx#L1-L28)

## 性能考量
- **`await io()`**：在首页、赛季域布局、赛季页等关键节点调用 `io()`，使数据读取进入 Next.js 缓存层，避免重复网络请求。
- **`Suspense` + fallback**：首页、赛季域、赛季列表、统计等页面都用 `Suspense` 包裹可悬起的子树，提供友好的加载中占位；根布局也对公共 API 发现链接与部署更新通知做了 `Suspense` 隔离。
- **`instant = false`**：后台、我的面板、设置均显式关闭瞬时导航能力，保证鉴权流程不会被绕过，减少无效预取开销。
- **`cache()`**：赛季域布局对 `getPublicOrAuthorizedDraftSeason` 使用了 `cache(...)` 包装，避免同一次渲染中对同一 slug 的多次读取。

[本节提供一般性指导，无需代码引用]

## 故障排查指南
- **动态参数缺失导致空状态**：
  - 赛季域布局在找不到赛季时调用 `notFound()`；首页在无重点赛事时返回 `EmptyState`；赛季列表在无任何赛事时返回「暂无赛事记录」。这是预期行为而非异常。
- **权限不足**：后台与赛季级后台在未通过 `resolveAdminPageAccess` / `requireSeasonAdmin` 时会渲染 `AdminAccessDenied`。
- **未登录重定向**：我的面板与设置会 `redirect("/login?next=...")`；注意检查归途参数 `safeRegistrationReturnPath` 是否正确拼接到登录 URL。
- **统计数据未找到**：`getPlatformStatsPage` 抛出 `ErrorCode.NOT_FOUND` 会被转换为 `notFound()`；其他错误需继续抛出让上层处理。

**章节来源**
- [layout.tsx（赛季域）:1-118](file://src/app/[seasonSlug]/layout.tsx#L1-L118)
- [page.tsx（首页）:1-156](file://src/app/page.tsx#L1-L156)
- [page.tsx（赛事列表）:1-200](file://src/app/seasons/page.tsx#L1-L200)
- [page.tsx（我的面板首页）:1-20](file://src/app/my/page.tsx#L1-L20)
- [page.tsx（设置）:1-177](file://src/app/settings/page.tsx#L1-L177)
- [page.tsx（统计）:1-67](file://src/app/stats/page.tsx#L1-L67)

## 结论
RivalHub 的 App Router 路由结构遵循 Next.js 标准约定，通过根布局统一站点外壳、赛季域布局提供单赛季上下文、后台/我的面板/设置分别承担强认证领域职责，并通过 `Suspense`、`io()`、`cache()` 与 `instant = false` 的组合达成安全的缓存策略与受限的即时导航。对外部链接严格校验，对站内导航统一使用 `Link`。本文档给出的路由到组件映射表可作为后续维护和新增页面时的参考基线。

[本节总结性内容，无需代码引用]

## 附录

### 路由到组件映射表

| URL 模式 | 页面组件 | 主要职责 |
| --- | --- | --- |
| `/` | `src/app/page.tsx` | 首页：重点赛事、导航分区、其他/历届赛事卡片 |
| `/seasons` | `src/app/seasons/page.tsx` | 赛事中心列表与分页 |
| `/stats` | `src/app/stats/page.tsx` | 数据中心与赛事选择 |
| `/[seasonSlug]` | `src/app/[seasonSlug]/page.tsx` | 赛季主页（阶段、结果、统计等） |
| `/_seasonSlug_ matches/_matchId_` | `src/app/[seasonSlug]/matches/[matchId]/page.tsx` | 单场比赛详情 |
| `_seasonSlug_/teams/_entryId_` | `src/app/[seasonSlug]/teams/[entryId]/page.tsx` | 战队详情页 |
| `/admin` | `src/app/admin/page.tsx` | 后台仪表板 |
| `/admin/[seasonSlug]` | `src/app/admin/[seasonSlug]/page.tsx` | 单赛季后台工作区 |
| `/admin/seasons/new` | `src/app/admin/seasons/new/page.tsx` | 新建赛事 |
| `/my` | `src/app/my/page.tsx` | 我的面板首页（登录保护） |
| `/settings` | `src/app/settings/page.tsx` | 设置与参赛资料 |
| `/login` | `src/app/login/page.tsx` | 登录 |
| `/forgot-password` | `src/app/forgot-password/page.tsx` | 忘记密码 |
| `/reset-password` | `src/app/reset-password/page.tsx` | 重置密码 |
| `/privacy` | `src/app/privacy/page.tsx` | 隐私条款 |
| `/rules` | `src/app/rules/page.tsx` | 规则 |
| `/api/public/v1/...` | `src/app/api/public/v1/**/*.ts` | 公开 API |

### URL 模式示例
- 静态链接：`/`, `/seasons`, `/stats`, `/rules`, `/privacy`
- 动态链接：`/summer-splitters`, `/summer-splitters/matches/12`, `/summer-splitters/teams/3`
- 后台链接：`/admin`, `/admin/summer-splitters`, `/admin/seasons/new`
- 个人中心：`/my`, `/settings?returnTo=/summer-splitters/register`
- 统计：`/stats?event=summer-splitters&tab=mvp-leaderboard`
- 公开 API：`/api/public/v1/seasons/{slug}`, `/api/public/v1/seasons/{slug}/matches`, `/api/public/v1/seasons/{slug}/teams`

### 常见问题速查
- **为什么动态参数为空？** 检查是否传入了合法的 `seasonSlug`；若不存在，布局会 `notFound()`，首页会返回空态。
- **为什么后台看不到侧边栏？** 后端需要先通过 `resolveAdminPageAccess(requireAdmin)`，失败则渲染 `AdminAccessDenied`。
- **登录后为何仍然跳回登录？** 检查 `safeRegistrationReturnPath` 生成的归途地址是否合法。
- **外链为什么显示异常？** 必须经过 `isHttpUrl` / `normalizeSteamProfileUrl` 校验与规范化，否则会丢弃。
- **页面缓存为何不生效？** 确保在数据读取前调用 `await io();` 或在布局/页面顶部使用 `Suspense`。

**章节来源**
- [page.tsx（首页）:1-156](file://src/app/page.tsx#L1-L156)
- [layout.tsx（赛季域）:1-118](file://src/app/[seasonSlug]/layout.tsx#L1-L118)
- [layout.tsx（后台）:1-28](file://src/app/admin/layout.tsx#L1-L28)
- [page.tsx（设置）:1-177](file://src/app/settings/page.tsx#L1-L177)
- [page.tsx（我的面板首页）:1-20](file://src/app/my/page.tsx#L1-L20)