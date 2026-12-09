# 前端与 UI 体系

<cite>
**本文档引用的文件**
- [src/app/layout.tsx](file://src/app/layout.tsx)
- [src/app/page.tsx](file://src/app/page.tsx)
- [src/app/[seasonSlug]/page.tsx](file://src/app/[seasonSlug]/page.tsx)
- [src/app/[seasonSlug]/layout.tsx](file://src/app/[seasonSlug]/layout.tsx)
- [src/app/globals.css](file://src/app/globals.css)
- [tailwind.config.ts](file://tailwind.config.ts)
- [components.json](file://components.json)
- [next.config.ts](file://next.config.ts)
- [package.json](file://package.json)
- [src/lib/runtime/public-config.ts](file://src/lib/runtime/public-config.ts)
- [src/components/layout/PublicRuntimeConfig.tsx](file://src/components/layout/PublicRuntimeConfig.tsx)
- [src/components/ui/portal-theme.tsx](file://src/components/ui/portal-theme.tsx)
- [src/components/ui/badge.tsx](file://src/components/ui/badge.tsx)
- [src/components/rivalhub/index.ts](file://src/components/rivalhub/index.ts)
- [src/components/rivalhub/StatusPill.tsx](file://src/components/rivalhub/StatusPill.tsx)
- [src/app/my/page.tsx](file://src/app/my/page.tsx)
</cite>

## 目录
1. [简介](#简介)
2. [项目结构](#项目结构)
3. [核心组件](#核心组件)
4. [架构总览](#架构总览)
5. [详细组件分析](#详细组件分析)
6. [依赖分析](#依赖分析)
7. [性能考量](#性能考量)
8. [故障排查指南](#故障排查指南)
9. [结论](#结论)

## 简介
本文件面向 RivalHub 的前端与 UI 体系，聚焦 Next.js App Router 路由、Tailwind CSS 4 + shadcn/ui 设计令牌与原子组件注册、组件分层组织、运行时公共配置注入以及无障碍约定。目标是通过实际代码证据（路径引用）帮助开发者快速理解如何扩展页面、新增组件与统一视觉规范。

## 项目结构
RivalHub 基于 Next.js 16 的 App Router：顶层 `src/app` 通过目录约定自动生成交互式路由，各子目录下的 `page.tsx` / `layout.tsx` 分别承担页面渲染与布局装配。

```mermaid
graph TB
    A["src/app/layout.tsx<br/>站点根布局"] --> B["src/app/page.tsx<br/>首页 Page"]
    A --> C["src/app/[seasonSlug]/layout.tsx<br/>赛季层 Layout"]
    C --> D["src/app/[seasonSlug]/page.tsx<br/>赛季概览"]
    C --> E["src/app/[seasonSlug]/matches/..."]
    C --> F["src/app/[seasonSlug]/draft/..."]
    C --> G["src/app/[seasonSlug]/teams/..."]
    A --> H["src/app/admin/**<br/>后台路由"]
    A --> I["src/app/my/**<br/>面板路由"]
```

**图示来源**
- [src/app/layout.tsx:1-101](file://src/app/layout.tsx#L1-L101)
- [src/app/[seasonSlug]/layout.tsx:1-118](file://src/app/[seasonSlug]/layout.tsx#L1-L118)

### 路由与导航约定
- 首页：`src/app/page.tsx` 作为站点入口，加载赛事选择、当前赛事活动与引导导航。
- 赛季页：`src/app/[seasonSlug]/**` 为动态路由，`[seasonSlug]` 在 layout 中读取并注入数据上下文；该目录内再按功能切分子目录，如 `matches/`、`draft/`、`teams/`、`stats/`、`predictions/`、`bet/` 等。
- 后台：`src/app/admin/**` 承载运营管理功能，其中包含 `[seasonSlug]` 子级以按赛季隔离后台视图。
- 用户面板：`src/app/my/**` 提供个人相关页面。

以上约定由 Next.js App Router 自动生效，无需额外路由表维护。

**本节来源**
- [src/app/page.tsx:1-156](file://src/app/page.tsx#L1-L156)
- [src/app/[seasonSlug]/page.tsx:1-200](file://src/app/[seasonSlug]/page.tsx#L1-L200)
- [src/app/[seasonSlug]/layout.tsx:1-118](file://src/app/[seasonSlug]/layout.tsx#L1-L118)

## 核心组件
UI 层遵循“原子 → 业务 → 场景”的分层，并按领域对 `src/components` 下文件夹进行划分：

- `components/ui`：shadcn/ui 生成的原子组件与桥接组件，如按钮、表格、对话框、标签等，统一从 `@/components/ui/*` 引用。
- `components/rivalhub`：业务语义化聚合组件（如 `PageLayout`、`Panel`、`StatusPill`），对外导出聚合索引 `index.ts`，便于按需引用。
- `components/layout`：全站布局壳层（Header/Footer/SeasonNav/Root providers）。
- `components/matches`、`components/draft`、`components/teams`、`components/stats` 等：按功能域划分的组件集。
- `components/auth`、`components/home`、`components/season` 等：面向具体页面的领域组件。

这种组织方式使跨页面复用更清晰，也降低了耦合——业务逻辑通过 `lib` 目录暴露 API，UI 只关注展示与交互。

**本节来源**
- [src/components/rivalhub/index.ts:1-29](file://src/components/rivalhub/index.ts#L1-L29)
- [package.json:52-110](file://package.json#L52-L110)

## 架构总览
下图展示从根布局到页面内容的数据流，包括主题、运行态配置与遥测场景的装配顺序。

```mermaid
sequenceDiagram
    participant Browser as "浏览器"
    participant Root as "RootLayout"
    participant Theme as "ThemeProvider(next-themes)"
    participant Ops as "OperationsProvider"
    participant PubRC as "PublicRuntimeConfigProvider"
    participant Season as "SeasonLayout"
    participant Page as "SeasonPage/首页"

    Browser->>Root: 请求任意页面
    Root->>Theme: attribute="class", forcedTheme="dark"
    Root->>Ops: 注入 OperationsContext
    Root->>PubRC: 传入 readPublicRuntimeConfig(process.env)
    Root->>Season: 渲染 children（路由匹配到的页面）
    Season->>Season: getPublicOrAuthorizedDraftSeason(seasonSlug)
    Season-->>Page: season/stagePresentation/theme 样式
    Page-->>Browser: 页面内容 + Tailwind 样式
```

**图示来源**
- [src/app/layout.tsx:1-101](file://src/app/layout.tsx#L1-L101)
- [src/app/[seasonSlug]/layout.tsx:1-118](file://src/app/[seasonSlug]/layout.tsx#L1-L118)

## 详细组件分析

### 运行时公共配置与主题
- **公共运行时配置**：`readPublicRuntimeConfig` 仅从显式白名单的环境变量中抽取值，绝不序列化整个环境变量对象。其产物通过 `PublicRuntimeConfigProvider` 在根布局注入 React Context，供客户端组件消费。当未提供上下文时会抛出明确错误。
- **主题切换**：根布局使用 `next-themes` 的 `ThemeProvider`，以 `attribute="class"` 配合强制主题 `siteTheme = "dark"`；同时禁用系统主题跟随，避免意外跳色。
- **断点映射**：响应式断点由 Tailwind 默认断点驱动，自定义值以 CSS 变量的形式集中在 `globals.css` 中（颜色、字族、字号、半径、动效等），再由 `tailwind.config.ts` 将圆角令牌桥接到 Tailwind 内置 token。

关键要点：
- 仅公开字段被读取：`appOrigin`、`turnstileSiteKey`、`authEmailResendCooldownSeconds`。
- `runtimePublicValue` 支持运行时按需取 `NEXT_PUBLIC_*` 值，避免因编译期固化带来的部署漂移风险。
- origin 校验：`requireHttpOrigin` 要求 HTTPS origin，仅允许本地回环走 HTTP，且禁止用户名/密码/路径/查询/哈希片段。

**本节来源**
- [src/lib/runtime/public-config.ts:1-45](file://src/lib/runtime/public-config.ts#L1-L45)
- [src/components/layout/PublicRuntimeConfig.tsx:1-20](file://src/components/layout/PublicRuntimeConfig.tsx#L1-L20)
- [src/app/layout.tsx:1-101](file://src/app/layout.tsx#L1-L101)
- [tailwind.config.ts:1-26](file://tailwind.config.ts#L1-L26)

### 设计令牌与 Tailwind CSS 4
`globals.css` 定义完整的暗色设计令牌：表面（background/panel）、边框、文字、强调色（含 team A/B 与状态 ok/warn/danger/info）、字体、间距、层级、半径与骨架屏动画。通过 `@theme` 块注入 Tailwind 4，同时 `@theme inline` 把语义色桥接到 `color-*` 前缀，以便与 shadcn/ui 的 `bg-primary`、`text-muted-foreground` 等类名无缝协作。`borderRadius` 通过 `var(--radius-*)` 接入 Token，确保半径变更全局一致。

Tailwind 扫描范围在 `tailwind.config.ts` 声明，涵盖 `pages`/`components`/`app` 三处，确保模板字符串中的 class 不丢失。

**本节来源**
- [src/app/globals.css:1-210](file://src/app/globals.css#L1-L210)
- [tailwind.config.ts:1-26](file://tailwind.config.ts#L1-L26)

### shadcn/ui 组件注册
根级的 `components.json` 声明了 shadcn 的行为：默认风格、启用 RSC/TSX、Tailwind 配置与 CSS 入口、基础色板 `slate`、CSS Variables 模式、别名（`@/components`、`@/components/ui`、`@/lib/utils/cn` 等）及图标库 `lucide`。新原子组件通过 CLI 生成到 `@/components/ui` 即可被全局引用。

**本节来源**
- [components.json:1-21](file://components.json#L1-L21)

### 原子组件与语义组件示例
- 原子组件采用 `class-variance-authority` 管理变体，并通过 `clsx` + `@/lib/utils/cn` 合并 className。以 Badge 为例：通过 `cva` 声明多个 variant（default/secondary/destructive/outline/mono），并在组件 props 上透传 `React.HTMLAttributes<HTMLDivElement>`。
- 语义组件如 `StatusPill` 把语义色表（neutral/info/success/warn/danger/accent）映射到设计令牌变量，保证品牌与状态的一致性。

**本节来源**
- [src/components/ui/badge.tsx:1-33](file://src/components/ui/badge.tsx#L1-L33)
- [src/components/rivalhub/StatusPill.tsx:1-35](file://src/components/rivalhub/StatusPill.tsx#L1-L35)

### 弹窗/容器主题隔离（PortalTheme）
`PortalTheme` 通过一个轻量 Context 把最近的可见作用域样式传递至 body 挂载的门控节点（popovers/dialogs）。`usePortalTheme` 会合并就近样式与传入样式，用于弹层继承页面主题的 accent/background/前景色。

```mermaid
flowchart TD
    Start(["组件调用 usePortalTheme(style?)"]) --> GetCtx["从 PortalThemeContext 取得 scoped"]
    GetCtx --> HasBoth{"scoped 与 style 都存在?"}
    HasBoth -->|是| Merge["合并 { ...scoped, ...style }"]
    HasBoth -->|否| UseOne["返回 scoped ?? style"]
    Merge --> End(["返回最终样式"])
    UseOne --> End
```

**图示来源**
- [src/components/ui/portal-theme.tsx:1-12](file://src/components/ui/portal-theme.tsx#L1-L12)

### 页面路由与数据流

#### 首页（`src/app/page.tsx`）
首页负责展示当前焦点赛事、个人下一步任务、赛事导航卡片等。它用 `Suspense` 包裹异步内容，调用 `getPublicSeasonCatalog`、`selectFeaturedSeason`、`getPublicHomeProjection` 等读模型，并根据阶段决定显示“赛程结果”还是“赛季面板”。

```mermaid
sequenceDiagram
    participant User as "用户"
    participant Home as "HomePage"
    participant Data as "lib/home 读模型"
    participant Render as "HomeHero/HomeNavigation/SeasonCardGrid"

    User->>Home: 访问 "/"
    Home->>Data: getPublicSeasonCatalog()
    Data-->>Home: allSeasons
    Home->>Data: selectFeaturedSeason / getPublicHomeProjection
    Home->>Render: 组装头部、活动区、导航、卡片网格
    Render-->>User: 首页 UI
```

**图示来源**
- [src/app/page.tsx:1-156](file://src/app/page.tsx#L1-L156)

#### 赛季页（`src/app/[seasonSlug]/**`）
赛季页采用“布局 + 页面”双文件结构：

- `layout.tsx` 通过 `getSeasonForRequest`（带缓存）解析赛季，若不存在则调用 `notFound()`；根据 `themeColor` 计算主题样式并通过 `data-season` 与 `PortalThemeProvider` 注入；同时挂载 `SeasonInformationFeedbackLauncher` 与遥测场景。
- `page.tsx` 负责阶段进度、报名倒计时、比赛预览等展示，并按 `season.status` 与 `stagePlan` 推演已完成/初始化阶段。

```mermaid
flowchart TD
    Req(["收到 /[seasonSlug]/xx 请求"]) --> GetSeason["getPublicOrAuthorizedDraftSeason(slug)"]
    GetSeason --> Found{"找到赛季?"}
    Found -->|否| NotFound["notFound()"]
    Found -->|是| BuildTheme["根据 themeColor 计算主题样式"]
    BuildTheme --> Inject["PortalThemeProvider + data-season 注入"]
    Inject --> RenderChildren["渲染对应 page.tsx"]
```

**图示来源**
- [src/app/[seasonSlug]/layout.tsx:1-118](file://src/app/[seasonSlug]/layout.tsx#L1-L118)
- [src/app/[seasonSlug]/page.tsx:1-200](file://src/app/[seasonSlug]/page.tsx#L1-L200)

#### 后台与我的面板
后台 `src/app/admin/**` 与“我的” `src/app/my/**` 同样遵循 App Router 约定：目录即路径。后台包含按赛季隔离的子路由（`admin/[seasonSlug]/...**`）；“我的”面板提供竞争与队伍管理等入口。两者共享根布局提供的 Header/Footer/操作者上下文与 Toast 提示。

**本节来源**
- [src/app/layout.tsx:1-101](file://src/app/layout.tsx#L1-L101)

## 依赖分析

```mermaid
graph LR
    Tailwind["tailwindcss v4"] --> Config["tailwind.config.ts"]
    Shadcn["shadcn/ui (CLI)"] --> JSON["components.json"]
    Radix["@radix-ui/*"] --> UI["@/components/ui/*"]
    CVA["class-variance-authority"] --> UI
    cn["clsx + lib/utils/cn"] --> UI
    NextThemes["next-themes"] --> Root["app/layout.tsx"]
    PublicCfg["lib/runtime/public-config.ts"] --> RCProvider["components/layout/PublicRuntimeConfig.tsx"]
```

**图示来源**
- [package.json:52-110](file://package.json#L52-L110)
- [components.json:1-21](file://components.json#L1-L21)
- [tailwind.config.ts:1-26](file://tailwind.config.ts#L1-L26)

### 关键依赖关系说明
- **Tailwind CSS 4 + @tailwindcss/postcss**：扫描 `components` 与 `app`，构建输出 CSS。`darkMode` 设置为 `class` 以配合 `next-themes`。
- **@radix-ui**：提供可复用的原生行为（alert dialog、dialog、dropdown menu、popover、select、separator、tabs 等）。
- **class-variance-authority + clsx + tailwind-merge**：组合实现高内聚、低耦合的变体型组件。
- **next-themes**：负责主题 class 切换与持久化（在站点级关闭系统主题）。
- **sonner**：通过 `Toaster` 置于根布局，提供统一的 toast 通知。

**本节来源**
- [package.json:52-130](file://package.json#L52-L130)
- [next.config.ts:1-65](file://next.config.ts#L1-L65)

## 性能考量
- `partialPrefetching` 与 `cacheComponents` 已在 `next.config.ts` 开启，有助于减少重复渲染成本。
- 赛季页使用 `cache(getPublicOrAuthorizedDraftSeason)` 做服务端缓存，避免同请求多次读取同一赛季数据。
- 根布局与赛季布局均大量使用 `Suspense`，实现细粒度占位与流式渲染，降低首屏等待时间。
- 字体采用 Noto Sans SC Variable + 系统字体降级，并通过 fallback font-face 保持与 next/font 指标一致，避免布局抖动。
- 远程图片仅放行 Steam CDN 源，防止非预期资源加载。

## 故障排查指南
- **无法获取公共运行时配置**：如果组件在 Provider 之外调用 `usePublicRuntimeConfig`，将抛出“Public runtime config is unavailable.”异常。请确认页面处于 `PublicRuntimeConfigProvider` 之下（根布局已提供）。
- **origin 校验失败**：当 `NEXT_PUBLIC_APP_URL` 非 HTTPS（除本地回环）或包含 username/password/pathname/search/hash 时，`requireHttpOrigin` 会抛错。请在部署环境修正环境变量。
- **类型检查失败**：Next 构建使用 `tsconfig.app.json`，忽略构建时的 TypeScript 报错（`ignoreBuildErrors`），因此仍建议通过 `type-check:app` 脚本提前发现类型问题。
- **样式缺失**：确保新增 TSX 位于 `tailwind.config.ts` 的 content 扫描范围内；同时注意 Tailwind 4 的 `@theme` 必须放在 `globals.css` 的顶层或正确位置才能生效。

**本节来源**
- [src/components/layout/PublicRuntimeConfig.tsx:1-20](file://src/components/layout/PublicRuntimeConfig.tsx#L1-L20)
- [src/lib/runtime/public-config.ts:1-45](file://src/lib/runtime/public-config.ts#L1-L45)
- [next.config.ts:1-65](file://next.config.ts#L1-L65)
- [tailwind.config.ts:1-26](file://tailwind.config.ts#L1-L26)

## 结论
RivalHub 的前端与 UI 体系围绕三条主线展开：一是 Next.js App Router 的目录式路由与 Server Component 数据流；二是 Tailwind CSS 4 与 shadcn/ui 的设计令牌—原子组件—业务组件三层架构；三是通过 Provider 链注入的运行态配置与主题。按本文约定的方式新增页面与组件，可以最小成本保持整体一致性、可维护性与无障碍体验。