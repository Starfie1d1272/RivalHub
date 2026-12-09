## 总体方案

RivalHub 前端基于 **Next.js App Router + React**，视觉样式通过 Tailwind CSS v4（postcss-import 风格）+ **shadcn/ui（default style、CSS Variables 模式）** 搭建。所有可观测的数值 token 集中在 `src/app/globals.css`，Tailwind/shadcn 名称仅做 bridge，组件通过 `class-variance-authority`（cva）组合 Tailwind 工具类。品牌为强制深色主题 + 橙色主色，无亮色开关。

## 关键文件与包

- `tailwind.config.ts` — Tailwind 扫描范围覆盖 `pages`/`components`/`app`；`darkMode: "class"`；字体 family 扩展指向 CSS `--font-geist`；圆角桥接至 `var(--radius-lg|md|sm)`。
- `src/app/globals.css` — `@import "tailwindcss"`；`@theme inline` 把 shadcn 语义别名映射到内部语义变量（`--color-bg/--color-panel/--color-accent/...`）；`@theme` 块定义全部 design token（颜色、字重、间距、动画时长、半径、z-index 等）；`@layer base` 设置 `html.dark`、body 背景色/字体、`focus-visible` 可见焦点环与无障碍减少动效回退。
- `src/components/ui/*.tsx` — 16 个 shadcn 原子组件（button/card/input/select/tabs/dropdown-menu/dialog/checkbox/table/badge/alert-dialog/label/textarea/portal-theme/sonner）。`button.tsx` 是 cva + `@radix-ui/react-slot` 的标准实现。
- `components.json` — shadcn CLI schema：style=`default`、rsc=`true`、`baseColor="slate"`、`cssVariables=true`、aliases 中 `ui -> @/components/ui`、`utils -> @/lib/utils/cn`、iconLibrary=`lucide`。
- `postcss.config.mjs` — 仅启用 `@tailwindcss/postcss`，无额外插件链。
- `next.config.ts` — `images.remotePatterns` 允许 `avatars.steamstatic.com`；`headers()` 下发安全响应头（见下文约束）。
- `src/app/layout.tsx` — 以 `siteTheme = "dark"` 硬编码强制深色，`ThemeProvider attribute="class" forcedTheme={siteTheme} enableSystem={false}` 禁用系统主题切换；同时注入 `@fontsource-variable/noto-sans-sc/wght.css` 与本地字体（Geist/OFL/JetBrainsMono/NotoSansSC-OFL 见 `public/notices/`）。
- `src/lib/branding.ts` — 全局站点名、titleTemplate、description、footerLabel。

## 架构与约定

1. **Token 唯一来源**：所有颜色/字体/字号/圆角/过渡时长/z-index 都定义在 `globals.css` 的 `@theme` 块内。Tailwind 仅在 `tailwind.config.ts` 做少量桥接（fontFamily、borderRadius），不在此处新增颜色 mapping。注释明确写明 “Design tokens are defined in globals.css via @theme block — no additional color mappings needed.”
2. **shadcn alias 语义**：`@theme inline` 把 `primary` → `--color-accent`、`secondary` → `--color-panel-hi`、`card` → `--color-panel`、`destructive` → `--color-danger` 等映射过去，使 shadcn 组件天然走 RivalHub 语义变量。
3. **设计主题**：
   - 背景面：`--color-bg=#0a0c10` / `--color-panel=#10131a` / `--color-panel-hi=#161a24` / `--color-panel-low=#0d1016` / `--color-scrim=rgba(3,6,10,0.84)`。
   - 边框：`--color-border=#1f2530` / `--color-border-hi=#2c3340` / `--color-border-control=#64738a` / `--color-border-focus` 使用 accent 色。
   - 文字层级：`--color-fg/#e7ecf3`、`--color-fg-mid`、`--color-fg-dim`、`--color-fg-secondary`、`--color-fg-essential`、`--color-fg-disabled`。
   - 双色体系：A 队 `--color-accent=#ff6b1a`，B 队 `--color-accent-b=#3aa1ff`；均配套 `soft` 与 `edge` 透明度变体。
   - 状态色：ok/warn/danger/info + data-positive/negative/neutral/missing。
   - 字体：西文 `Geist` + 中文 `Noto Sans SC Variable`（`@fontsource-variable/noto-sans-sc` 可变字体分片，非 Google Fonts）+ 等宽 `JetBrains Mono`。
   - 动画：`--duration-fast=120ms`、`--duration-normal=180ms`、`--duration-deliberate=260ms`、`--ease-tactical=cubic-bezier(0.22,1,0.36,1)`。
4. **PageLayout 四态宽度**：narrow（阅读/单列表 form）、standard（entity/detail）、wide（max-w 1440px，首页/赛事总览/grid）、workbench（max-w 1760px，选秀墙/队长工作区/season-admin）。布局宽度、横向 gutter、基础垂直 padding 的唯一 owner 是 `PageLayout`，路由层禁止再次组合 `container`/`mx-auto`/`max-w-*`/`px-*`/`py-*`。
5. **文案边界**：`docs/ui-system.md` 规定域值必须经 typed presentation owner 转换为人类可读文本后再渲染，UI 不得直接输出 `status`/`kind`/`type`/`mode`/`state`/`domain`，也不可用 `LABEL[value] ?? value` 绕过展示边界。
6. **浮层契约**：select/dialog/content/panel 由对应 ui 组件统一管理 viewport/滚动/focus/尺寸 contract；弹出层不受 `PageLayout` 的 `max-w-*` 限制。
7. **构建期产物**：`public/notices/` 下的 Geist/OFL/JetBrainsMono/OFL/NotoSansSC-OFL 及 `public/images/maps/`、`public/images/pickem/` 提供资源与许可证声明。

## 约定与约束

- **强制规则（来自源码/配置文件）**：
  1. 新增 color/family/radius 等 token 应写入 `src/app/globals.css` 的 `@theme` 块；Tailwind config 中只做 bridge（`tailwind.config.ts` 当前仅有 fontFamily 与 borderRadius 两处桥接）。[依据：`tailwind.config.ts` 内注释“Design tokens are defined in globals.css via @theme block”]
  2. 深/浅主题切换以 class 开启；根级 `<html>` 通过 `className={siteTheme}` 注入固定 `dark` 类名，`globals.css` `@layer base` 下 `:root` 上的 `--font-noto-sans-sc` 与 `html.dark` 共同生效（`src/app/layout.tsx` 与 `globals.css`）。
  3. 主题模式被硬编码为深色：`src/app/layout.tsx` 中 `const siteTheme = "dark"` 配合 `<ThemeProvider attribute="class" forcedTheme={siteTheme} enableSystem={false}>`，禁止运行时切换到 light。
  4. 所有页面使用 `PageLayout` 管理 page width、horizontal gutter、base vertical padding；路由层不得自行组合 `container`/`mx-auto`/`max-w-*`/`px-*`/`py-*`（见 `docs/ui-system.md` 的 Page geometry ownership 段落）。
  5. 机器语义字段（`status`/`kind`/`type`/`source`/`mode`/`state`/`domain`）不得直接渲染进 UI；必须由 typed presentation owner 转换（`docs/ui-system.md` 中以 `→` 表示的完整链路）。
  6. 未知外部/历史值必须返回安全可读兜底，不允许 `|| value` / `` ?? value `` 透传原始 key（`docs/ui-system.md`）。
  7. 错误处理采用固定安全提示 + 排查编号形式；内部诊断与产品提示分离（`docs/ui-system.md`）。
  8. 所有交互元素必须保留 `focus-visible` 可见焦点环（`globals.css` `base` 层统一设置 `outline: 2px solid var(--color-border-focus); outline-offset: 2px`）。
  9. 满足 `prefers-reduced-motion` 时，全站动画/过渡置为 1ms、scroll-behavior 强制 auto（`globals.css` 末尾 media query）。
  10. shadcn 新原子组件应加入 `src/components/ui` 并通过 aliases `@/components/ui` 引用（`components.json` schema）。
  11. `next.config.ts` 对 `/:path*` 固定注入 `X-Content-Type-Options: nosniff`、`Referrer-Policy: strict-origin-when-cross-origin`；目标主机 `match.starfie1d.top` 附加 HSTS；`/` `/login` `/my/:path*` `/settings/:path*` `/admin/:path*` 固定 `X-Frame-Options: DENY`。
- **观察到的惯例（描述性）**：`src/components/rivalhub/*` 集中放置跨业务共享基座组件并通过 `index.ts` 统一再导出；业务组件按领域子目录组织（如 `matches/`、`bet/`、`team/`）后消费 ui 原子层与 rivalhub 基座；按钮/卡片等组件普遍用 `cva` + `cn` 合并 className，避免内联样式。