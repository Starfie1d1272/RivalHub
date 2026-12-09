# UI 设计体系与设计令牌

<cite>
**本文引用的文件**
- [tailwind.config.ts](file://tailwind.config.ts)
- [components.json](file://components.json)
- [.impeccable/design.json](file://.impeccable/design.json)
- [src/app/globals.css](file://src/app/globals.css)
- [postcss.config.mjs](file://postcss.config.mjs)
- [docs/ui-system.md](file://docs/ui-system.md)
</cite>

## 目录

1. [引言](#引言)
2. [项目结构](#项目结构)
3. [核心设计文件](#核心设计文件)
4. [架构总览](#架构总览)
5. [组件与令牌引用链](#组件与令牌引用链)
6. [新增或变更设计令牌的完整流程](#新增或变更设计令牌的完整流程)
7. [常见误用与维护建议](#常见误用与维护建议)
8. [依赖关系](#依赖关系)
9. [性能注意事项](#性能注意事项)
10. [故障排查](#故障排查)
11. [结论](#结论)

## 引言

RivalHub 的设计令牌采用“单一事实来源 + 构建期桥接”的模式。语义颜色、字族、间距、圆角、阴影和动画变量集中在 `src/app/globals.css`；Tailwind 与 shadcn/ui 只负责把业务组件中可读的类名映射到这些 CSS 变量。`.impeccable/design.json` 则作为本轮可审计的外部设计事实冻结副本，供工具和设计审查引用。

这套安排的核心约束是：`tailwind.config.ts` 中的注释明确要求设计令牌在 `globals.css` 的 `@theme` 区块中定义，不得把颜色和视觉数值重复写入 Tailwind 配置。

## 项目结构

UI 相关配置分布在五个关键位置：

| 文件或目录 | 职责 |
| --- | --- |
| `.impeccable/design.json` | 外部设计事实的冻结快照，包含颜色角色、名称、色调阶等元数据，并带有版本号和生成时间 |
| `tailwind.config.ts` | 定义扫描范围、暗色模式开关、字体扩展和圆角别名 |
| `src/app/globals.css` | 运行时 CSS 变量的真实来源，包含颜色、字体、圆角、动效、层级与主题基础样式 |
| `components.json` | shadcn/ui 的注册配置，控制组件生成风格、路径别名和图标库 |
| `postcss.config.mjs` | 启用 Tailwind 4 PostCSS 插件以处理 `@import "tailwindcss"` 及 `@theme` |
| `docs/ui-system.md` | 跨页面展示契约，声明令牌值必须以 `globals.css` 为准 |

```mermaid
flowchart LR
    DesignSnapshot["design.json<br/>外部设计事实"] --> AuditTool["设计审查与校验工具"]
    Globals["globals.css<br/>CSS 变量唯一来源"] --> ThemeBlock["@theme 块"]
    ThemeBlock --> TailwindConfig["tailwind.config.ts<br/>内容、主题别名"]
    ComponentsJson["components.json<br/>shadcn 注册"] --> GeneratedUi["@/components/ui"]
    BusinessComponents["业务组件"] --> TailwindConfig
    BusinessComponents --> GeneratedUi
    TailwindConfig --> Postcss["postcss.config.mjs"]
    Postcss --> Browser["浏览器计算样式"]
    Globals --> Browser
```

该图为概念结构示意，仅用于说明模块边界，不直接映射单一函数调用。

## 核心设计文件

### tailwind.config.ts

配置文件承担三项职责：

1. **content glob 扫描范围**：扫描 `src/pages`、`src/components` 和 `src/app`，确保 `src/components/**/*.{js,ts,jsx,tsx,mdx}` 下的原子组件和业务组件都能被正确提取 class。
2. **暗色模式**：`darkMode: "class"` 表示暗色由 HTML 或祖先元素上的类决定，而不是按媒体查询自动切换。这与 `globals.css` 中针对 `html.dark` 的 `color-scheme: dark` 配合使用。
3. **主题扩展**：通过 `theme.extend` 扩展字体族和圆角，并把 `radius-lg`、`radius-md`、`radius-sm` 绑定到 CSS 变量 `--radius-lg`、`--radius-md`、`--radius-sm`。

配置文件中的注释明确禁止在此处新增颜色映射，理由是颜色已在 `globals.css` 的 `@theme` 块中定义。这意味着 Tailwind 不应成为颜色数值的第二份维护者。

**本节来源**
- [tailwind.config.ts:1-26](file://tailwind.config.ts#L1-L26)

### globals.css

该文件是整个前端视觉系统的运行时真相。它的作用包括：

- 通过 `@import "tailwindcss"` 引入 Tailwind。
- 定义中文 fallback 字体与 CSS 变量 `--font-noto-sans-sc`。
- 提供面向 shadcn 的浅色/品牌变体别名，例如把 `primary`、`destructive`、`muted`、`input`、`ring` 映射到业务语义变量。
- 在主 `@theme` 中集中定义表面色、边框色、文字色、强调色、状态色、字号、字母间距、过渡时长、缓动函数、z-index、图标尺寸、圆角、背景网格和骨架动画。
- 在 `@layer base` 中设置 `html.dark` 色彩方案、正文背景与文字颜色、字体族以及键盘焦点样式。
- 定义全局 skeleton、减少动画适配和首页装饰表面。

其中，圆角并非直接写像素值到 Tailwind，而是通过 `tailwind.config.ts` 的 `borderRadius` 扩展引用 `--radius-lg`、`--radius-md`、`--radius-sm`。这种双向衔接保证了类名稳定，而数值可在一个文件中集中调整。

**本节来源**
- [src/app/globals.css:1-210](file://src/app/globals.css#L1-L210)

### components.json

shadcn/ui 使用本文件决定是否生成组件以及如何解析导入路径。

| 配置键 | 含义 |
| --- | --- |
| `style: "default"` | 使用 shadcn 默认样式命名约定 |
| `rsc: true` | 假定 Next.js RSC 环境，影响服务端与客户端组件策略 |
| `tsx: true` | 生成 `.tsx` 文件 |
| `tailwind.config` | 指向项目的 Tailwind 配置 |
| `tailwind.css` | 指向包含 `@theme` 的全局样式 |
| `baseColor: "slate"` | 基础调色板起点，但实际品牌语义仍由 `globals.css` 覆盖 |
| `cssVariables: true` | 生成基于 CSS 变量的组件，使品牌色可通过变量统一接管 |
| `aliases.components` | 业务自定义组件基目录 `@/components` |
| `aliases.utils` | 实用工具 `@/lib/utils/cn` |
| `aliases.ui` | shadcn ui 原子组件目录 `@/components/ui` |
| `aliases.lib` | 通用库 `@/lib` |
| `aliases.hooks` | Hook 目录 `@/hooks` |
| `iconLibrary: "lucide"` | 新组件图标统一来自 lucide |

因此，新增原子组件时，组件应放入 `@/components/ui` 或其子目录，并通过 `aliases.ui` 被其他模块引用；业务级容器组件保留在 `@/components` 下各自领域目录中。

**本节来源**
- [components.json:1-21](file://components.json#L1-L21)

### .impeccable/design.json

该文件属于“外部设计事实”冻结层，包含以下关键信息：

- `schemaVersion`：设计文档 schema 版本。
- `generatedAt`：生成时间戳，例如 `2026-11-09T08:08:51.393Z`。
- `title`：系统标题。
- `extensions.colorMeta`：每个颜色的角色、显示名称和 tone ramp，例如主色、主色前景、淡主色底、对阵色、背景色、面板色、面板高亮、遮罩、边框、正文色与次要文字色。

冻结的意义在于：当开发团队改变运行时 token 时，可以通过比对生成时间与 diff 快速判断这是预期变更，还是实现偏离了既定设计事实。它不能替代 `globals.css` 的实际运行时值，但可以充当测试、基线记录和代码审查的依据。

**本节来源**
- [.impeccable/design.json:1-506](file://.impeccable/design.json#L1-L506)

### docs/ui-system.md

文档第 3 行和第 31 行是这条设计体系的核心规则：**具体 token 数值以 `src/app/globals.css` 为准，Tailwind/shadcn 的名称只是桥接**。该文档还规定分隔线和控件边界应分别使用 `border-static` 与 `border-control`，次级阅读信息使用 `fg-secondary` 或 `fg-essential`，且所有 presentation 值必须经由类型化展示负责人进入界面。

**本节来源**
- [docs/ui-system.md:1-31](file://docs/ui-system.md#L1-L31)

### postcss.config.mjs

PostCSS 仅注册 `@tailwindcss/postcss`。Tailwind 4 把主题和 `@theme` 的编译交给这一流程，因此 Tailwind 能够读取 `globals.css` 中定义的 theme token，再根据 `tailwind.config.ts` 的 `theme.extend` 暴露 `bg-radius-lg` 之类的 utility。

**本节来源**
- [postcss.config.mjs:1-7](file://postcss.config.mjs#L1-L7)

## 架构总览

下面的序列图展示了添加新 token 时的实际处理顺序：从 `@theme` 到 Tailwind、再到组件 className 与浏览器计算样式。

```mermaid
sequenceDiagram
    participant Designer as "设计师或开发者"
    participant Globals as "globals.css @theme"
    participant Tailwind as "tailwind.config.ts"
    participant Postcss as "PostCSS / Tailwind 4"
    participant Component as "组件 className"
    participant Browser as "浏览器渲染"

    Designer->>Globals: "添加语义 CSS 变量"
    Globals->>Tailwind: "通过 borderRadius 等映射读取变量"
    Tailwind->>Postcss: "生成可用 utility"
    Component->>Postcss: "提交含 design token 类名的 TSX"
    Postcss->>Browser: "输出已填充变量的 CSS"
    Browser->>Component: "应用运行时代码变量"
```

**图示来源**
- [src/app/globals.css:1-210](file://src/app/globals.css#L1-L210)
- [tailwind.config.ts:1-26](file://tailwind.config.ts#L1-L26)
- [postcss.config.mjs:1-7](file://postcss.config.mjs#L1-L7)

整体依赖关系如下：

```mermaid
graph TB
    A[".impeccable/design.json<br/>冻结设计事实"]
    B["src/app/globals.css<br/>唯一 token 来源"]
    C["tailwind.config.ts<br/>扫描、暗色、theme 扩展"]
    D["components.json<br/>shadcn 注册"]
    E["postcss.config.mjs"]
    F["业务与 UI 组件"]

    A --> F
    B --> C
    B --> F
    C --> E
    D --> F
    E --> F
```

**图示来源**
- [.impeccable/design.json:1-506](file://.impeccable/design.json#L1-L506)
- [src/app/globals.css:1-210](file://src/app/globals.css#L1-L210)
- [tailwind.config.ts:1-26](file://tailwind.config.ts#L1-L26)
- [components.json:1-21](file://components.json#L1-L21)
- [postcss.config.mjs:1-7](file://postcss.config.mjs#L1-L7)

## 组件与令牌引用链

```mermaid
flowchart TD
    Class["组件 className<br/>如 radius-*、bg-*"] --> Tailwind["Tailwind utility"]
    Tailwind --> CssVar["CSS 自定义属性"]
    CssVar --> Root["globals.css @theme"]
    Root --> Shadow["shadcn 别名"]
    Shadow --> Shadcn["@/components/ui 原子组件"]
    Root --> Page["PageLayout / Panel / 页面"]
    DesignSnapshot[".impeccable/design.json<br/>设计冻结副本"] --> Review["设计审查与回归记录"]
```

**图示来源**
- [tailwind.config.ts:1-26](file://tailwind.config.ts#L1-L26)
- [src/app/globals.css:1-210](file://src/app/globals.css#L1-L210)
- [components.json:1-21](file://components.json#L1-L21)

引用链的关键点是：**className → Tailwind → CSS 变量 → globals.css → 浏览器渲染结果**。设计审查对象也应沿着这条链路检查，而不是只看某个组件的 `className` 字符串。

**本节来源**
- [tailwind.config.ts:1-26](file://tailwind.config.ts#L1-L26)
- [src/app/globals.css:1-210](file://src/app/globals.css#L1-L210)

## 新增或变更设计令牌的完整流程

### 一、确认现有 token 是否足够

先检索 `globals.css` 中已有的 surface、边框、文字、强调色、状态色、圆角、字号、层级和动画变量。许多情况下只需复用 `bg`、`panel`、`panel-low`、`panel-hi`、`border`、`border-hi`、`fg-mid`、`fg-dim`、`accent` 或 `accent-b`。

### 二、在 globals.css 中定义变量

在 `@theme` 中新增语义名称，并保持与当前颜色、对比度、深浅模式和品牌一致性要求对齐。如果它是尺寸类 token，还应考虑对应的 `size-*`、`tracking-*`、`duration-*` 或 `z-*` 约定。

### 三、仅在必要时暴露为 Tailwind utility

如果只是颜色或布局变量，业务组件可直接使用 `var(--*)` 或由 shadcn/Tailwind 读取到的同名变量。若需要稳定的 `bg-*`、`text-*`、`border-*`、`rounded-*` utility，才应在 `theme.extend` 中添加映射。

特别注意圆角的已有约定：`radius-lg`、`radius-md`、`radius-sm` 已经通过 `borderRadius` 映射到 `--radius-lg`、`--radius-md`、`--radius-sm`。新增圆角时应保持一致命名。

### 四、如需接入 shadcn

把新语义加入 shadcn 变量别名后，再生成或更新 `@/components/ui` 中原子组件。此时 `components.json` 中的 `aliases.ui`、`aliases.utils` 和 `cssVariables: true` 会决定组件如何消费 `--color-*` 变量。

### 五、同步设计冻结快照

若本次变更涉及对外承诺的颜色、名称或视觉层级，更新 `.impeccable/design.json` 的生成时间与设计事实，并记录变更原因。这个文件不是运行时代码，但它是可回滚、可比较的设计证据。

### 六、验证闭环

至少完成以下验收：

- 常规与暗色主题均正常。
- 浮层、弹窗、通知等 portal 作用域仍能读到根级变量。
- 按钮、输入框、卡片、表格等既有原子组件没有退化。
- `tailwind.config.ts` 中没有出现硬编码颜色字符串。
- 无新增孤立 class。

```mermaid
flowchart TD
    Start["准备新增 token"] --> CheckExisting["检查 globals.css 现有变量"]
    CheckExisting --> NeedNew{"需要新变量吗"}
    NeedNew -->|否| UseExisting["复用语义 token"]
    NeedNew -->|是| AddVar["在 @theme 增加变量"]
    AddVar --> Expose["仅必要时暴露为 Tailwind utility"]
    Expose --> UpdateShadcn["必要时更新 shadcn 别名"]
    UpdateShadcn --> Generate["生成或修改 @/components/ui"]
    UseExisting --> Freeze["更新 .impeccable/design.json"]
    Generate --> Freeze
    Freeze --> Verify["暗色、浮层、原子组件、无障碍与构建校验"]
    Verify --> End["提交变更"]
```

该流程图说明本项目推荐流程，不代表某一条脚本命令的强制执行路径。

## 常见误用与维护建议

### 误用一：在组件 className 中硬编码颜色或圆角

典型错误写法是把 `bg-[#1a1d25]`、`rounded-[6px]` 或 `#ff6b1a` 直接放进组件 class。这会绕过 `globals.css`，造成：

- 同一数值分散在多处。
- 暗色主题无法推导。
- 赛事强调色与主题变量解耦。
- 设计审计无法定位真实来源。

正确做法是先定义 `--color-*` 或复用现有 `panel-*`、`border-*`、`fg-*`，再通过 shadcn 别名或 Tailwind utility 引用。

### 误用二：在 tailwind.config.ts 中增加颜色映射

`tailwind.config.ts` 中已有注释说明设计令牌由 `globals.css` 的 `@theme` 定义，不需要额外的颜色映射。新增颜色时应优先修改 `globals.css`；只有确实需要提供 utility 时才补充映射。

### 误用三：认为 `.impeccable/design.json` 是构建产物

该文件是“外部设计事实”的冻结副本，主要用于设计审查与回滚影响面分析。不要把它的 schema 当作严格运行时 schema；真正的样式值必须由浏览器计算的 `globals.css` 决定。

### 误用四：把 shadcn 的 `baseColor` 当成最终品牌色

`components.json` 的 `baseColor: "slate"` 只是生成起始点。RivalHub 的品牌色、表面色与状态色由 `globals.css` 覆盖，评审时应查看运行时变量，而不是只看 shadcn 基色。

### 维护建议

1. **新增 token 前先检索现有语义。** 如果业务语义接近 `fg-mid` 或 `panel-low`，不要创建冗余别名。
2. **保持命名分层清晰。** surface、边框、文字、状态、强调色各有前缀。
3. **保持圆角命名一致。** `sm`、`md`、`lg` 已有语义，不要混用未命名像素值。
4. **浮层与 portal 必须在根级作用域可读。** 不要在局部 wrapper 重新定义 `--color-*` 根部 token。
5. **每次颜色变更前重建设计快照并记录生成时间。** 这能显著降低回滚时的查找成本。
6. **组件评审要沿“类名 → utility → CSS 变量 → 渲染结果”链条进行。**

[本节不涉及额外源文件引用，以上行为规则汇总自前面各节的实现约束]

## 依赖关系

```mermaid
graph LR
    A["tailwind.config.ts<br/>content + darkMode + theme"] --> B["globals.css<br/>@theme"]
    B --> C["components.json<br/>shadcn aliases"]
    C --> D["@/components/ui"]
    B --> E["业务组件"]
    D --> E
    A --> E
    F["postcss.config.mjs"] --> A
    G["design.json<br/>外部事实"] --> H["设计审查与回滚对照"]
```

**图示来源**
- [tailwind.config.ts:1-26](file://tailwind.config.ts#L1-L26)
- [src/app/globals.css:1-210](file://src/app/globals.css#L1-L210)
- [components.json:1-21](file://components.json#L1-L21)
- [postcss.config.mjs:1-7](file://postcss.config.mjs#L1-L7)
- [.impeccable/design.json:1-506](file://.impeccable/design.json#L1-L506)

主要耦合点有三处：

1. **Tailwind 与 globals.css 的关系是单向 bridge。** Tailwind 引用变量，不持有颜色数值。
2. **shadcn 依赖 `components.json` 中的别名与变量开关。** 别名变更后，导入路径会随构建失败暴露问题。
3. **`.impeccable/design.json` 与实现分离。** 它与运行时样式互为审计证据，但不参与 CSS 求值。

## 性能注意事项

CSS 变量本身开销较小，真正需要注意的是以下几项：

- **避免在同一页面重复定义同名变量**，否则就近求值可能造成意外覆盖。
- **避免在高频更新的 DOM 上频繁读写复杂计算样式**；应复用稳定的语义变量或缓存必要结果。
- **减少不必要的 Tailwind utility 增量**，因为 content glob 会扫描 `src/components/**/*` 下的源码。
- **字体回退只在加载期间产生短暂排版波动**，应结合 `font-display`、Unicode 子集与本地 fallback 共同评估 CLS。

[本节为通用优化指导，不直接分析特定代码片段]

## 故障排查

| 现象 | 可能原因 | 排查方向 |
| --- | --- | --- |
| Tailwind class 不生效 | content glob 缺少组件目录 | 检查 `tailwind.config.ts` 的 `content` 数组 |
| 暗色模式无效 | 祖先元素缺少暗色类或 `color-scheme` 冲突 | 检查 `darkMode: "class"` 与 `html.dark` 的 `color-scheme` |
| 浮层使用根品牌色而非组件所在上下文色 | 变量不在父级上下文中注入 | 检查 shadcn 变量作用域与 `globals.css` 根变量 |
| 新增圆角类失效 | 未在 `borderRadius` 扩展中绑定 CSS 变量 | 检查 `tailwind.config.ts` 的 `radius-*` 映射 |
| 颜色与设计快照不一致 | 设计快照生成时间与实现不同步 | 对比 `.impeccable/design.json` 与 `globals.css` |
| shadcn 组件路径报错 | `aliases.ui`、`aliases.utils` 或 `components` 被改写 | 核对 `components.json` 中的别名 |

**本节来源**
- [tailwind.config.ts:1-26](file://tailwind.config.ts#L1-L26)
- [src/app/globals.css:1-210](file://src/app/globals.css#L1-L210)
- [components.json:1-21](file://components.json#L1-L21)
- [.impeccable/design.json:1-506](file://.impeccable/design.json#L1-L506)

## 结论

RivalHub 的 UI 设计体系可以概括为一句话：**`globals.css` 拥有运行时 token 的唯一数值，Tailwind 和 shadcn 只提供可读名称，`.impeccable/design.json` 提供可审计的设计事实**。

这种设计的优点是语义清晰、值源集中、品牌和暗色主题容易统一；代价是需要团队协作遵守“不在组件里硬编码 token”的规则。只要新增令牌始终经过 `globals.css`、按需暴露 utility、并通过设计快照和样式校验，回滚和影响面分析就能回到同一个可定位的起点。