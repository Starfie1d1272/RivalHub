# RivalHub UI 系统

本文件只维护跨页面 presentation contract。具体 token 值以 `src/app/globals.css` 为准；domain IA、业务规则和 query 语义仍由对应 owner 负责。

## Product language

通俗英文与常见专业标签可直接用于导航、筛选和指标，标签保持简短清晰。正常页面优先展示事实、指标和操作，不为统计结果补写免责声明式说明，也不为了“正向”机械改写客观空态：用户能继续操作时给出下一步，没有数据时可直接使用 `—`、`暂无数据` 或具体空态。解释优先放入共享 HelpTooltip / Why?，只回答“这是什么、怎么算、为什么出现”；算法门槛、内部实现与方法论边界留在代码、测试、审计或技术证据中。问号附在标签右侧，使用相对容器内的绝对定位，标签自身决定居中宽度和正常排版；数值表头与数据使用同一对齐轴和相同的问号预留空间，短比分等居中列沿用居中对齐，保证问号可点击且不被相邻列裁切。参赛者与管理员的操作指引和异常处理使用自然中文，直接表达当前目标、状态、完成条件和下一步。品牌、CS2 通用缩写、专有名词及专业赛事术语（如 Major、Stage 1、BO3）可保留英文。产品流程使用面向用户的名称；内部 enum/key、revision、snapshot、算法字段和序列化诊断留在代码、审计或明确的技术详情中。

常态文案简短、正向，优先当前事实与下一步动作。省略重复提醒、泛化告诫和实现原理；必要的参赛条件、资金限制与受阻原因结合当前事实展示。

所有 domain、persistence 或 enum 值进入 UI 时，必须经过类型化的 presentation owner：

`domain / persistence / enum value` → `typed presentation owner` → `human-readable product text` → `UI`

presentation owner 对有限集合使用穷举映射（新增状态必须同时补齐用户文案）；对外部或历史数据中的未知值使用明确、安全的人类可读兜底，不得把原始 key 作为 fallback。UI 不直接渲染 `status`、`kind`、`type`、`source`、`mode`、`state` 或 `domain` 等机器语义字段，也不通过 `LABEL[value] ?? value` 或 `|| value` 绕过展示边界。预期业务错误同样由领域 owner 维护稳定的错误 key、结构化参数和用户文案；内部诊断与产品提示分离，`INTERNAL_ERROR` 对外只返回固定安全提示与排查编号；已知故障可以附既有、可操作的核对与恢复指引，不透传原始诊断。

后台恢复与影响清单同样遵循这条边界：domain/service 只返回结构化事实，server action 只下发 presentation-safe projection；比赛托管 key、原始状态、阶段 key、确认游标和诊断字段留在服务端，不进入普通 operator UI。

中英混排按视觉层级处理：mono/uppercase tactical chrome 可以保留简短、约定俗成的英文（如 `TBD`、`BO3`、`STAGE2`）；操作指引与异常处理使用自然中文；常见专业标签保留简短英文，必要的中文解释放入共享 HelpTooltip，支持悬停、键盘与触屏。帮助按钮保留 24px 命中区，指针可进入浮层阅读，Escape 可关闭且不移动键盘焦点。同一视觉层的标签保持同一语言语义，不把生命周期结果、回顾或阵容等说明塞进 destination 名称。

账号入口稳定区分「我的参赛」（私有任务）、「个人主页」（公开资料）与「账号设置」。CS2 canonical position key 保持 `igl`、`awper`、`opener`、`closer`、`anchor`。

地图偏好与地图池编辑器用「当前地图池」「当前地图池熟练度」「当前地图池（默认候选）」描述当前轮换；选定赛事时使用「目标赛事图池熟练度」。普通参赛者和管理员文案不显示内部术语 `Active Duty`。

## 字体

拉丁文字和等宽字体沿用 Geist、JetBrains Mono；中文使用 Noto Sans SC 的本地 Fontsource variable 包，400/500/600/700 字重与既有 fallback 度量保持一致。包由 lockfile 固定，WOFF2 按 Unicode 分片、`font-display: swap` 按需加载；不预加载整套中文字库，不在中文字体编译时依赖 Google Fonts 响应。

## Tokens and primitives

视觉 token 的唯一数值来源是 `src/app/globals.css`；Tailwind/shadcn 名称只做 bridge。分隔线与控件边界各自使用 `border-static`、`border-control`，可读次级信息用 `fg-secondary` 或 `fg-essential`。危险填色使用成对的危险色和前景。根页面与通知共享当前颜色模式。

稳定 shared contract：

| Primitive                                   | Responsibility                                                                                                                                                                                                                                    |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `PageLayout`                                | 页面 gutter 与 `narrow/standard/wide/workbench` 宽度语义                                                                                                                                                                                          |
| `PageHeader` / `Section`                    | 语义标题与页面阅读层级                                                                                                                                                                                                                            |
| `Panel`                                     | 同一业务区块的 surface；内容布局与外层几何分离                                                                                                                                                                                                    |
| `SelectContent`                             | 弹层不超过当前可用视口高度；长列表由内部 Viewport 承担滚轮、触摸与键盘滚动，关闭后恢复背景页面操作                                                                                                                                                |
| `DialogContent/Body/Footer`                 | viewport、滚动、focus、操作区与尺寸 contract                                                                                                                                                                                                      |
| `StatusBanner` / `StatusPill` / `Checklist` | 状态解释、紧凑状态与 readiness                                                                                                                                                                                                                    |
| `EmptyState` / `ErrorState` / `Skeleton`    | empty/error/loading 的明确三态                                                                                                                                                                                                                    |
| `InlineConfirm`                             | 高影响操作的影响说明与二次确认。打开时聚焦取消。取消或按 Escape 后恢复触发焦点，条件替换按钮时传入触发器 ref。直接返回提交 Promise 可禁用确认和取消，响应中断时提示先核对结果。外层已统一管理忙碌状态的流程传入 `pending`。窄屏操作区换到说明下方 |

首页备案信息位于共享页脚的最下方，独立一行相对页面居中，使用 12px 常规中文字体与次要灰色文字，链接支持悬停和键盘聚焦。仅首页展示已确认适用的备案信息，其他路由不占用该行空间。

### Page geometry ownership

`PageLayout` 是 page width、horizontal gutter 和 base vertical padding 的唯一 owner。route page、loading、error、fallback 应复用同一个 route-level `PageLayout` variant；已经由父级 `PageLayout` 包裹的子页面只声明 section、grid、spacing、`min-w-0`、局部 overflow，以及真实阅读/表单所需的 inner `max-w-*`。

根布局拥有唯一主要地标。赛事 layout 的共享 shell 在异步读取前后保留一个 small viewport 的最小内容高度，并显示简短的赛事读取状态；该槽位位于 Suspense 外，fallback 不单独估算半屏高度。短内容保留同一槽位，长内容自然撑高，footer 始终保留在正常文档流并可滚动到达。该取舍让 footer 在初始内容读取期间位于首屏之外，短页因此增加一个 header 与 footer 合计高度的滚动距离；它不保证 footer 的文档坐标不变，也不代表全页布局位移已消除。不隐藏 footer，不继续加大预留高度；验收同时检查总 CLS、真实主内容 ready 和长短页 footer 可达性。页面内部仍由各自 `PageLayout` 管理宽度与留白。

不要在页面级重新组合 `container`、`mx-auto`、`max-w-*`、`px-*`、`py-*`。局部表单或长文的 inner width 可以保留，但不能再次拥有整页 gutter。赛事导航条和 breadcrumb 等 full-bleed/navigation surface 内部的 alignment frame 是例外：它只对齐导航内容，不负责 page body 的宽度或垂直几何。

四种 PageLayout variant 按信息架构和交互密度选择：

- narrow：auth、single action、confirmation、长文阅读、单列长表单和小型纵向状态页；目标是阅读 measure 与任务聚焦。
- standard：entity/detail page 和中等复杂度 workflow；纵向内容为主，但需要正常的数据、卡片和指标横向空间。
- wide：最大外框 1440px；首页、赛事总览、directory、card grid 和多区域 detail。
- workbench：最大外框 1760px；数据 explorer、选秀阵容墙、队长工作区、推演 canvas 与 season-admin。父级拥有最大可用页面宽度，子页面不再对整页重新加 max-w-*。

选择 variant 时先看页面的信息架构和交互密度，不按历史 max-w-* 机械套用。inner max-w-* 只服务真实的阅读或表单 measure；如果它包住整个 list、grid、operator workspace 或多区块 detail page，它实际上又在决定 page sizing，应回到 PageLayout 语义重新审查。

全站沿用深色橙色竞技品牌。首页采用单一赛事主视觉与有主次的内容编排；分析、表单和操作背景保持安静，网格只进入展示层。控件、普通 surface 和展示面的圆角由共享语义 token 拥有。保存的赛事色用于识别；深色主题按常规及高亮面板推导可读 accent、配对前景、soft/edge、选中边界和聚焦。Tailwind 别名在控件所在作用域求值；挂载到 body 的浮层沿 React 上下文继承赛事语义色，遮罩和面板使用根级中性色。导航 alignment frame 复用 `pageAlignmentFrame`。

赛事入口由 `src/lib/seasons/entries.ts` 维护轻量 presentation metadata；能力门禁继续消费实际配置与既有 read model，入口不承担授权或 transition。Rivals 投票和选秀在历史中保持原目的地；Major 的预测与竞猜、赛事推演保持分别可发现。

颜色不能单独承担 success/warning/danger；状态同时使用文字、图标或结构表达。10–11px mono 只用于 code、marker、ticker 和 compact metadata，不承担正文解释。

## Information hierarchy

### 管理后台工作范围

后台以平台和一届赛事区分工作范围。赛事侧栏稳定显示参赛管理、开赛筹备、比赛与赛程、竞猜、公告、信息、结果与荣誉及治理工具；队长、选秀、社区奖按赛事能力显示，赛事设置保留超管权限。范围选择器只列出有管理权的赛事，切换赛事进入总览，不根据一次历史访问自动改变默认赛事。

总览同时提供办赛进度与工作台入口。Major 筹备进度复用六阶段 owner；正赛开始后弱化筹备，突出比赛及阶段工作。Major 名单指标展示实际正赛冻结事实；其它组队赛事展示已批准参赛队伍，不以审核通过代替冻结。已有生效裁定属于记录，不作为待办。

比赛区域以 URL 中的执行／赛程／赛后资料视图区分单场任务、阶段编排和资料缺口，并按视图读取所需数据。我的当前／下一场独立于工作范围筛选；赛务与可认领解说共用阶段、队伍范围；比赛列表以阶段页签选择当前阶段，并在列表附近筛选状态和队伍；资料区按阶段、队伍筛选缺口。赛务待办类别同样保存在 URL。待办组件保留原筛选、工作台和催办入口：对阵与开赛时间是主层，明确下一步是任务层，负责人联系与解说/完成期限是辅助层；完整排期回应规则可展开，同刻撞档独立警示，不改后台页面布局或品牌色。进入单场携带本届来源，返回恢复视图、范围、待办类别及来源行位置，队列行与普通比赛行使用同样的返回机制。

本届公告的新建、编辑、保存与取消均留在本届工作区，复用平台公告的同一编辑与授权流程；赛事信息复用公开信息管理器。平台运营概览继续对赛事管理员可读，但用户名单入口仅向超管显示。

页面顺序从当前任务与关键事实开始，再到历史和辅助操作。我的参赛工作台合并原因及责任相同的个人资料待办，保留关联赛事入口，资料区不重复已列出的待办；桌面当前队伍与赛事并排，手机纵排。队长工作区先展示成员与邀请，再展示资料和招募；单条赛事记录使用完整可用宽度。管理视图把可编辑事实、blocker/readiness、确认动作和危险操作分组，不把整个 domain 塞进一张万能 Card。

Major 赛前工作区按报名收口、资格方案、资格赛、正赛名单、正赛种子、开赛确认六阶段组织；顶部始终显示进度，默认只完整展开当前阶段，已完成阶段提供可展开摘要，未来阶段只提示前置条件。报名截止、最终名单调整截止和 Main Event 计划开始分别在报名收口、正赛名单和开赛确认阶段编辑，并受当前 lifecycle gate 约束；未来阶段不提前暴露编辑面，计划时间不代表实际开赛。Qualification 比赛在工作区只显示汇总和统一比赛管理入口。

报名期的系统参考、Qualification 预排名和最终种子共用一队一行的 Ranking Workspace：排名、系统参考、队伍、五个独立主力列和一个替补区。默认每人只显示 canonical identity 和综合段位；S 四档使用铜、金、冰蓝和 crimson 小面积 token，颜色同时配明确档位文本及星数。默认 100% 时行高约 28px；可主动选择 50/60/75% 总览缩放，默认可读性不依赖缩小；局部横向滚动保留固定排名/队伍列。排名承担 drag handle，hover/focus 显示上下微调，点击排名打开精确移至；这些操作只修改本地顺序，保存草稿和确认配置仍分别执行。桌面选手证据使用右侧非 modal inspector，可连续选择不同选手，移动端使用 Dialog。直通/Play-in 切线和入场批次用空间边界标示。

公开页面只消费 public DTO/read model。email、QQ、`studentId`、`authId`、教育证据、管理员范围和内部备注默认不进入 public HTML/Client props。

人物主标签必须消费 canonical identity formatter：公开 surface 使用 `displayName → official Steam personaName → perfectName → 未知用户`；内部/operator surface 使用 `displayName → official Steam personaName → perfectName → email local-part → 未知用户`。`users` 中不存在可进入 canonical resolver 的手填 Steam 昵称；官方 personaName 只来自按 Steam64 键控的服务端缓存投影。完整邮箱只有在账号、联系、核验、归并或 disambiguation 本身就是当前任务时，才作为明确标注的 detail 展示，不能冒充人物主标签。Major 排名默认只显示选手 identity + 综合段位，完整历史、参考赛季、近期/当前段位、星数、Rating 与来源证据按需下钻；内部强度标量、axis 参数和并列组编号不进入普通 UI。

比赛结果的单图与整场统计表保留赛后昵称事实，并由 `getMatchPlayerDisplayName` 统一裁去所属队伍的完整开头前缀（含明确 `[队名]` / `【队名】` 包裹）及空白或明确分隔符。未知队伍、简称、无分隔边界、队名只在中间或裁剪后为空时保留原文；原始昵称继续作为悬停标题，选手链接按原身份解析，不更改个人主页、证据、统计匹配或导出。

### 遥测分析

后台「产品使用与体验」按产品概况、用户任务、页面体验、问题排查、业务流程、长期趋势和数据质量组织。页面分析默认最近 24 小时，聚合筛选写入 URL；显式七天及超过 24 小时的范围使用长窗口汇总，通用查询与 CLI 的七天默认不变。首页以四张关键指标、趋势和关注问题为主，复杂筛选与审计细节可展开；页面体验优先展示 Web Vitals，长窗只绘制已有桶计数分布，不伪造时间趋势。覆盖不完整或筛选不支持以紧凑状态呈现，数据质量视图保留完整说明。业务流程和长期趋势各自使用页面内明确标注的独立条件。任务开始、成熟窗口、完成分子与分母由遥测 read model 定义，UI 不拼接独立操作数量形成漏斗。系统响应、个人活跃/经过用时与多人周期分别命名。

耗时趋势显示中位数，至少 20 个样本时附尾部分位数；每桶可展开样本量，缺失断线。双窗口/版本/设备/赛事比较显示两侧实际范围、样本数、设备构成和覆盖，不自动宣称改善或因果。后台问题按客户端异常、结果未知与业务拒绝分类；requestId、指纹和有界会话证据按需展开。普通视图使用产品名称。读取失败、处理中、缺少采集、查询截断及保留边界裁剪分别呈现，旧响应不得冒充新条件结果。

### Entity navigation

所有 public/admin surface 只要持有 canonical Team / Player identity，就提供对应公开资料页入口。裸 `userId` 只证明 User 身份，不等于 Player；历史公开参赛记录（不限赛事），或已填写 Steam、完美昵称、打法/比赛经历、竞技档案、位置/地图偏好之一，可由统一 read model 确认长期 Player 身份；普通昵称、联系方式、直播间不构成 Player 身份。只有明确 Player DTO 或 read model 验证的选手身份才进入选手资料页。BET account user、解说与社区奖相关人员不能从 User role 推断 Player，未确认的身份保留公开姓名文本。社区奖由 read model 投影 `playerUserId` / `recipientTarget`，UI 不根据候选人、提交人或获奖者的裸 userId 构造 Player 链接。Player 默认使用 `PlayerProfileLink`；Team 使用 `TeamProfileLink` 和唯一 resolver `teamProfileHref`。Player 进入 `/players/[userId]`；赛事 Team 使用 `seasonSlug + entryId` 进入 `/[seasonSlug]/teams/[entryId]`；长期 Team 使用 `slug` 进入 `/teams/[slug]`。同时持有两者时，赛事 surface 优先进入赛事 Team profile。赛事路由内可消费 `[seasonSlug]` 上下文；跨赛事的 Stats/career surface 必须显式传入 read-model owner 投影的 canonical destination，不根据 label 反查 identity。缺少 canonical identity 的 placeholder / legacy label 保持文本。

昵称、队名和 avatar/logo 构成自然 identity 命中区域。共享链接提供 inherit / dense / subtle 外观、可见 focus，以及可选事件隔离；dense secondary affordance 有明确 accessible name 和至少 24px 命中区域，在手机与锁定/read-only 状态下仍可访问资料。

身份同时承担选择、BET、Pick’Em、投票、Draft、Ranking evidence inspector、拖拽或 accordion/details 展开时，保留 primary action，并在同一 identity surface 使用独立 sibling profile affordance。不要将 link 放进 button、label/selector 或其它 link；details summary 内的独立入口隔离 click/keyboard 传播。整卡/整行进入 Match 或 workflow 时，拆为合法 compound navigation，保留 Match/workflow 入口及各实体入口，禁止 nested anchor/button。

read model 保留已有 public-safe canonical identity：BET option entity 由 market type、冻结 subject 和 option key 投影为 Team/Player/null，Match summary 保留双方 entryId；Draft roster/pick 与目录的次级身份同样保留 canonical userId/slug。联系方式只由有权限的 server read model 显式投影给 `AdminPlayerContact`，仅在后台提供查看、复制或打开，不进入 public Player DTO。

长期 Team membership、Entry roster、EventRoster、MatchRoster 和 StageRun entrant 是不同事实；UI 必须使用对应业务名称，不能为了简化展示把一种状态冒充另一种。

内部模型和领域文档可以使用 long-lived Team / 长期 Team 来区分 CompetitionEntry；用户可见界面统一称为「队伍」。普通界面不得出现「长期 Team」「长期队伍」或「active 队伍」；涉及赛事上下文时使用「队伍」「本届赛事」「本届名单」或「赛事队伍」等业务名称。

### Personal Workspace composition

`/my` 是登录用户的私有任务路由：`/my` 先展示需要本人处理的事项，再展示接下来、当前队伍、当前赛事、长期资料与历史；管理员审核中的事项不冒充用户任务。`/my/teams` 按无队伍、成员、队长三种身份组合内容：成员只读队伍身份和成员列表，队长才看到资料、招募、邀请、成员管理与解散操作。`/my/competitions` 以赛季和参与上下文组织报名、参赛确认、比赛与历史，不把长期 Team membership 解释为已确认参赛。

无队伍时，创建队伍的名称、简介与提交按钮在客户端事件处理就绪前禁用，并显示简短准备状态；就绪后首次填写与提交保留输入，成功后回读真实队伍工作区。

个人待办显示赛事与队伍上下文；相同竞技资料缺项只说明一次，每届赛事原操作入口分别保留。个人工作区使用真实导航链接和 `aria-current`，窄屏允许换行；父级 `PageLayout` 持有整页宽度与 gutter，子路由不重复创建页面壳。离开长期队伍的说明必须明确：该操作不会自动改写已经提交、审核通过或冻结的赛事名单。

### Platform data center

全站固定入口为「赛事 / 队伍 / 数据中心」，桌面、移动与 fallback 复用相同目的地。公共数据加载后，在「赛事」之后增加最多一个活跃赛事名称入口，复用生命周期分组与首页优先级；无活跃赛事时不以历史赛事补位。桌面长名称有界截断，移动菜单允许换行。活跃赛事内部页面高亮该入口，其它赛事页面高亮「赛事」，路径匹配遵守 segment 边界。公共导航与 viewer/session Suspense island 保持隔离。赛事页保留「首页 → 赛事 → 本届名称」breadcrumb 与内部业务导航，不再重复显示赛事名称选择框；切换其它赛事通过「赛事」目录完成。导航默认项不作为比赛归属或授权依据。

`/stats` 使用平台主题与 `PageLayout workbench`，默认全部公开赛事，包括 archived 历史。赛事是可搜索的上下文筛选，不是统计页面归属；选择器只接收 public-safe 摘要，确认选项才导航，支持键盘、焦点返回与内部滚动。阶段只用于单届；赛制与地图属于共享 scope。Overview / Players / Teams / Maps / Weapons / Records 是固定六个内容 tab。旧公开赛事统计入口永久迁移到 canonical URL；授权 draft preview 继续隔离在薄适配入口中。

单届统计上下文提供“返回本届赛事 / 查看赛程”。主 explorer 的排序、方向、分页、指标 family 和搜索共用浏览器 URL 状态，更新已加载数据的展示。赛事、阶段、地图等数据范围变化由路由获取，按导航规则使用当前 URL 的阅读状态。列的可排序能力仍在表格边界校验，嵌入表保留本地状态。大型独立表使用单一有界滚动区和吸顶表头；身份列固定，窄屏收紧身份列以露出主指标，桌面维持阅读宽度；全部指标继续在表格局部横滚中可达。当前排序列仅轻量强调。从统计进入资料时通过上下文携带本站 `/stats` 返回地址，返回校验拒绝外部或其它路由。

公开选秀只有一套真实状态主区：preview 保持只读并刷新状态，active / paused 受控刷新，complete / archive 停止轮询。阵容墙按真实队伍与已选轮次展示；archive 不呈现 LIVE、倒计时或待选空池。队长工作区默认露出本队阵容，详情阅读与实际选入是两个独立动作。宽桌面详情在第三栏，窄屏在当前候选行就近展开；点击详情保留焦点，不提交选人。投票侧栏在窄屏先于候选列表显示。阵容墙在1440保持紧凑可读行距，1920保留八队同排；手机折叠头提供展开标识和状态。推演标题与赛事上下文同排，为棋盘留出首屏空间。

统计标签与说明由 `src/lib/stats/metrics.ts` 统一定义；无额外上下文时复用中央名称。地图 Opening Conversion / Comeback 使用发生有效首杀对枪的回合为分母，R2 Conversion / Break 使用对应手枪局结果后的第二回合机会为分母，不能共用指标定义。1vX 分项使用对应人数的残局说明和尝试次数；阵营、人数等必要的上下文标签可以保留。

Players Opening 在 FD/100r 后显示 Traded FD%；Utility 在 Blind/Flash 后显示 Net Blind/Flash。两列沿用排序、dynamic qualification、样本与 tooltip contract，次级列在窄屏隐藏，净值保留负数。搜索与队伍展示过滤不改变指标资格总体。

Overview 按赛事概要、核心榜单、地图概览、Insights、情境分析组织；核心榜单优先进入桌面首屏。Insights 至多六条，宽屏三列、中屏两列、手机单列，无候选时省略。每条提供范围、自然中文、分子/分母或秒/颗与投掷数、可展开的「为何出现」及相关统计链接；不使用能力分、奖项标签、因果或显著性断言。Round Situations 保留九宫格；5v4、5v3 Conversion 标明 Lowest，取达到共享动态样本门槛的最低胜率，其余项目取最高值。标题问号解释选择方向，单项问号继续解释指标口径，不增加常驻说明段落。

Records 按 Performance / Clutch / Rounds 分组，以当前范围内完整有效的单图或回合事实比较极值。保持者与发生次数分开，全部并列通过有界分页追溯赛事、比赛、地图、比分和回合；没有回合详情路由时链接比赛并注明 Rn。覆盖说明限定纪录结论，未知值不解释为零。

### Public Team profile composition

选手打法画像使用 PRISM 2.0，默认 NJU，可原地切换 PRO。概览保留七条总分，详情的火力横跨两列，其余六项两两并排，单卡内纵向列出原始值。显示观察回合，不足 100 回合标为小样本，缺值显示破折号。残局列出胜场和尝试数。仅在有附加计数时展示 ZIP 详情与覆盖范围。

公开队伍详情只有一个 canonical `TeamPublicProfile` composition owner。长期队伍路由 `/teams/[slug]` 只注入长期 Team read model；赛事队伍路由 `/[seasonSlug]/teams/[entryId]` 注入本届赛事的 public event context，并在 `entry.teamId` 存在时一并注入长期 Team read model。两条路由保持各自的事实 owner，不把一届赛事中的参赛队伍当作长期 Team。

存在赛事 context 时，队名、图标、名次/荣誉、赛事战绩、本届名单、正式地图表现与比赛链接展示本届事实；公开 Hero 不呈现报名审核、名单冻结等流程状态、解释文案或 seed。长期 Team 以简短入口承接当前成员、招募、赛事履历、名称/队长历史。没有长期 Team 的 event-native entry 复用同一 shell，省略长期 Team 入口。

标准 Major 的公开参赛阵容、赛事队伍详情和赛事首页摘要共享一个 server-only public participant read model。审核期由页面级文案说明候选队伍；正式参赛队集合完整后切换集合说明，名单仍在调整时使用「当前参赛名单」，冻结后使用「最终参赛名单」。详情页在赛事结束后将名单标题收敛为「本届名单」。官方 seed fact 仍由 Major read model 提供给依赖 seeding 的赛事上下文；公开队伍目录和 Team profile 不以 seed 标识队伍。这些页面只接收显式 public DTO，不在页面内重算生命周期或把报名名单冒充赛事名单。

`TeamPublicProfile` 的本届名单只展示 Player identity 与首发/替补标记；区分当前、已审核或最终名单时使用 public read model 提供的自然标题，不渲染流程状态 pill，也不从长期资料或 `seasonRegistrations` 补写本届位置。`CompetitionEntry`、`EventRoster`、revision、snapshot 等实现术语不进入正常公开文案。

公开选手与队伍主页采用 `PageLayout standard` 的紧凑概览，以真实链接提供概览、比赛、统计、资料四个任务入口。主入口与有效筛选保存在 URL，刷新和前后退可恢复；Opening、Teamplay 等指标 family 保留在完整统计内部。选手比赛继续使用 `/players/[userId]/matches` 的既有完整记录与分页；宽表保持 `PageLayout wide`。概览的核心表现与紧凑七维画像使用同一赛事/地图范围的 projection，Limited、缺失值与说明不因缩短展示而消失；完整画像链接携带当前范围和合法的 `fromStats`。近期比赛独立标明全生涯最近五场，不受上方竞技统计筛选影响。基本资料、已结束赛事履历、公开纪律历史和自填资料在资料入口保留，当前队伍与公开有效处罚在概览仍可发现。

公开队伍详情只有一个 `TeamPublicProfile` composition owner：概览按紧凑身份、任务导航、范围与 headline、名单、三张阵容打法图、地图画像/近期比赛组织。队名下不显示「长期队伍主页」等内部分类；当前参赛和原队伍入口继续承接上下文。三张打法图直接展示并保留成员点选；它们的成员个人生涯/PRISM 2.0 基准（默认 NJU，可切换 PRO）与本届队伍战绩分开标注。地图画像展示全部地图，按地图数降序，胜率/Pick/Ban 控制不变；桌面地图与近期比赛等宽，窄屏自然纵排。完整比赛、Performance 与阵容地图参考、阵容/资料/履历分别进入对应任务入口。

`TeamRoster` 统一紧凑成员排列：赛事页按本届首发/替补分组，长期资料保留当前成员、队长与非活跃成员状态，不从长期成员补写赛事名单。队伍身份、已确认名次/荣誉、公开裁定与合法管理入口保留；赛事页不额外生成 seed 或报名流程状态。招募沿用既有 viewer state 与权限入口。概览不再叠加完整统计长表和大块空履历；资料入口保留简介、历史、招募和已确认赛事经历。两种队伍入口仅在数据范围与专属内容上有差异，不维护两套布局。

Team Performance 固定使用 **Overview / Rounds & Economy / Teamplay / Maps / Players / Weapons**。Long Team scope 固定 All-time，不增加赛事 selector；赛事队伍 scope 固定本届。Overview 与 Hero 必须互补而非机械复读；指标 family 使用 shared `MetricSection`、`MetricValue`、metric help contract，collection grain 使用 `StatsDataTable`。Players 的长期队伍语义是“实际代表 linked 赛事队伍出战时的表现”，不混入其它队伍样本。专业指标解释使用 shared tooltip；常驻正文表达页面事实，不解释聚合实现、来源步骤或开发 contract。

Maps tab 只展示队伍自身正式地图表现。阵容成员历史正式地图经验和自报地图熟练度位于其后的独立「阵容地图参考」区，按 coverage progressive disclosure：有队伍正式地图样本时折叠两类参考；没有队伍样本且历史经验覆盖全 roster 时展开历史经验、折叠自报；历史经验只覆盖部分 roster 时两类都展开；没有历史经验时有内容的自报偏好作为主要参考。没有任何参考数据时省略该 section。Pick/Ban/Decider 只来自 canonical veto 记录，不从 Demo 推断。

玩家身份浏览/卡片界面统一使用 `PlayerAvatar`：公开页面只消费已持久化的头像 URL，缺失或加载失败时显示姓名首字母；页面不在渲染路径请求 Steam，也不各自实现平行回退逻辑。公开 Player identity DTO 必须提供 `avatarUrl: string | null`，以区分“没有持久化头像”和“投影遗漏字段”；高密度比赛表格或运营者表格可以文字优先，但必须作为明确例外登记，不能因漏接头像而默默退化。

### Single-match operator workbench

赛事总览对已有比赛的进行中赛事直接提供「进入比赛执行」。赛事导航使用单一「比赛执行」入口，页面内提供赛程与阶段、赛后资料视图。首发在开赛时自动核验并定格，总览不将未确认首发列为管理员待办；旧首发队列链接进入比赛执行。比赛执行的赛务待办处理排期、解说和同刻冲突，入口指向对应单场任务。赛后资料按本人负责场次优先，未认领也保留计分板和 Demo 缺口，链接直达对应地图或赛后资料。处理中的 Demo 与待上传、失败、待审核分开显示。工作台及 BP 往返保留本届来源、筛选和行位置。BET 历史盘口缺少正式比赛时提供历史入口。

单场工作台以当前任务为视觉主体。比分记录方式、个人下一场及设备入口留在紧凑辅助栏。待进行场次在 BP 房间入口旁显示双方首发状态及核对操作，完整名单按需查看。解说认领沿用独立的「解说管理」入口，完赛后使用「解说与录像」。待进行可修改开赛时间，待进行及进行中可修改最晚完成时间，完赛后可在结果恢复区更正实际完成时间。每个时间字段明确标注北京时间，失败反馈就地呈现并保留原值。

工作台按赛前、BP、建房、比赛中、图间与赛后组织内容；手动确认开局与采集到的开局事实共用公开页的阶段判定，已开图后转入录分，不继续提示建房。赛前首发缺口只提示一次；建房值与录分按当前阶段展示，赛后复用完成投影只列缺项，解说录像待办置于地图历史之前。已完成数据、固定配置、上传器帮助和数据质量详情按需展开；异常处理及危险操作的影响和确认不可省略。赛前主入口为「进入 BP」，赛中及赛后为「查看 BP」；沿用既有 BP 页面，当前禁选、地图和倒计时居主位，首发详情与更换负责人按需展开。赛前摘要读取正式名单与 BP 状态，首发在开赛事务中核验确认；Perfect 建房以正式赛程及 BP 结果提供六项复制和配置指引。

常态文案陈述状态与动作，如「Map 1 · Ancient 进行中」「比赛数据暂未更新」。异常展示已知差异、对应处理入口和恢复条件，备用手动录分收起。设备与授权撤销放在赛事比赛总览的工具区，确认步骤显示影响范围。地图比分更正位于工作台次级「比分更正与系列恢复」区域，逐图填写比分与原因、核对影响、确认保存。服务端发现更正将提前结束进行中系列时，提供独立「更正系列赛果」入口；预览系列比分、地图比分、比赛状态、实际地图、下游和赛后资料，再填写整场原因并显式确认后续地图尚未开打。冲突显示「无法直接完成更正」及具体地图/下游影响，禁止确认。

Perfect 仅六项复制按钮：轮次、短描述、Team 1、Team 2、GOTV 线路 2 延迟、密码；全部表单项按后台「创建团队赛」的区块顺序与空间位置直接展开对应，以边框和文字层级区分须改选/填写项（含服务器选择、选图模式与选边方式）与保持默认/留空项，不再折叠隐藏服务器等设置。未知值显示待核对并禁用复制。图间 OCR 与下一图建房入口同时可用，保存/清除后更新当前任务；距上一图正式 completed_at 正计时，10 分钟提供非阻塞软提醒，不意味着外部房间未创建；下一图开始或系列赛结束后停止提醒。系列赛结束后的 Demo 下载/上传器入口、每图同步状态与赛后资料都不依赖 OCR 齐备。Demo 待处理项独立于可 OCR 的地图列表，避免历史事实缺失时失去恢复入口。已有 Demo 数据但 Rating/RWS/WE 不齐时直接提供补传截图入口；未匹配截图行可由管理员明确选择已有 Demo 选手并合并这三个指标，消费重复草稿，不按相似昵称推断身份或覆盖 Demo 比赛数据。取消恢复已保存数据。

### BP 的角色与阶段展示

既有公开 BP 页共用正式地图计划与服务端权限。观众查看进度、地图顺序与起始阵营；首发可按权限认领 BP 负责人；当前负责人操作本轮；管理员处理暂停、恢复与负责人调整。BP 页仅为赛事管理员提供返回工作台的入口，建房指引由工作台按当前比赛阶段展示。等待方与观众使用状态提示，当前操作方使用行动提示。正常操作记录省略内部来源标签，超时自动选择与管理员调整保留可理解的说明。完成页读取正式地图结果汇总；取消后展示历史记录并停止操作倒计时与边界推进。历史技术申诉沿用责任队伍与管理员的既有权限，申诉表单按需展开。明确刷新给出完成反馈，后台轮询保持安静。

BP 操作页与公开记录共用 BAN / PICK / SIDE / DECIDER 标签。地图操作使用现有地图缩略图与深色遮罩，地图名称保持中性色，BAN / PICK 仅以局部红／绿标记区分；选中地图用边框与勾选共同标识，确认栏显示动作与地图名。CT / T 选边卡片使用蓝／黄局部标记和起始阵营文字。手机端地图区随页面自然滚动，避免浮动操作区遮住倒计时或将确认按钮藏入嵌套滚动。当前操作和 CT/T 起始方的解释放入共享问号提示；BP 优先权使用短标签与按需说明。关键修复动作与后果保持可见，常规页面省略重复用途介绍。

### Public event browsing

首页使用单一赛事 Hero，比赛期的近期对阵紧接主视觉，其后才是个人提醒与相关入口；非比赛期展示实际报名、投票或选秀进展。首页与赛事总览共享公开主行动的 presentation owner：已有官方比赛优先赛程，报名按真实窗口，投票和选秀按启用能力，历史进入回顾；配置了赛制不代表已经有比赛。登录者的报名阻塞事项使用 readiness owner 的个人投影，公开内容与 session Suspense 保持分离。赛事总览使用紧凑标题和一次性队伍、选手、比赛摘要，当前内容在主栏，公告、规则与少量相关入口在侧栏；完整赛事入口仍由内部导航承接。比赛摘要共享状态、阶段和明确的比赛入口，队伍名称保留独立资料链接。Major 队伍数量标签消费 public participant owner 的实际名单阶段。赛事目录按生命周期分组，首页历史赛事使用紧凑列表；已结束赛事以正式冠军、决赛、排名与荣誉组织历史入口。冠军和名次来自明确赛果/荣誉事实，撤销荣誉不自动递补。选手目录标题固定为「选手」，队伍与选手搜索使用共享列表工具及 URL 查询参数。

队伍地图画像区分三类事实：赛事队伍自身本届正式地图表现（长期队伍为自身正式历史）、当前阵容成员历史正式赛事地图经验、成员自报地图熟练度。正式地图表现属于 Performance → Maps；后两类在 Performance 后进入「阵容地图参考」。队伍 W/L 只归属于实际参赛队伍；成员经验供 scouting 参考，不能转换为当前队伍 W/L 或合成地图强度分。公开文案陈述统计事实，不常驻解释数据聚合和来源实现。

赛程阶段以 URL 的 `stage` 选择，首次只加载当前阶段；切换保留队伍高亮、可分享链接与浏览器历史。当前阶段的对阵上下文在队伍筛选时保持完整，通过高亮定位相关比赛；历史赛事默认展示结果。BO1 在唯一已完成地图的合法回合比分与正式胜者一致时展示单图回合比分；弃权、缺图或冲突事实保留系列比分，BO3/BO5 保持系列胜场语义。展示投影不参与排名或竞猜结算。未知比分显示破折号，比赛状态统一复用中央 presentation：显式管理员开赛后的 `in_progress` 展示「进行中」，结束展示「已结束」，取消展示「已取消」；排期和直播地址不能自行推导实时 LIVE 状态。Match Detail 赛前依次提供阵容、带真实样本数的地图胜/选/禁对照、双方近期赛果和次级历史交锋，不在比赛页重复六维能力图或手动两人对比；只有相关队长、BP 负责人或管理员看到「你的赛务」，排期与首发编辑使用聚焦弹窗。赛后每张已有正式比分的地图显示确认的静态 Scoreboard，整场汇总随已完成且有确认数据的地图累计，详细指标按整场/单图范围复用 Stats Center；缺少当前 Demo detail 时，高级指标显示 —，不从基础数据反算。Scoreboard 简洁视图按 Player、K–D、+/−、A、ADR、KAST、Rating 排列；详细视图按 Player、Op. K–D、MKs、KAST、1vsX、K (hs)、A (f)、D (t)、ADR、Rating 排列，括号分别表示爆头击杀、闪光助攻和被队友补掉的死亡。队内按 Rating 降序排列，缺失值排在末尾。两队沿用共享 Panel 内的紧凑区块与队伍淡色背景，使用相同列宽与数值右对齐；身份列使用响应式固定宽度并在局部横向滚动时保持可见，问号不参与标签宽度，表头和数值保持对齐。公开页面不挂载后台录入或确认控件。比赛详情提供轻量 BET 奖池入口，完整投入交互只在独立 BET 页面维护。MatchRoster 仅在赛事具备 registration-position capability 时通过共享 PosChip 与 positionLabel 展示英文位置标签（IGL、AWPer、Opener、Closer、Anchor），不重复「报名位置」前缀，不把报名位置解释为本场位置；其它赛事不查询或显示该字段。赛前及比赛期存在有效直播资源时，在 Hero 附近提供「进入直播间」入口及解说信息；结束后隐藏直播入口，录像/VOD 作为历史资料置于页面后部。

Major Play-in 管理使用正赛规模、候选与直通/晋级数等紧凑统计；配置确认前展示完整预排名与「路径」，每轮生成前展示队名和冻结预排名种子对阵，赛制定义通过 tooltip 提供。赛事总览的 Play-in 摘要与当前比赛放在同一区块，按 configured、in progress、completed 展示赛程待生成、当前 Round、晋级队数与正赛名单确认状态；完整阶段进度在当前内容之后以细条呈现。Play-in 期间 REGISTER 完成、Main Event 阶段待开始且不设置当前 Main Event 阶段。赛程页把 PLAY-IN tab 与 Main Event 阶段分隔；正式 Swiss 赛程固定使用紧凑对阵，不提供展示方式切换；阶段 Tab 下保留赛制与进度摘要，阶段标题仅供辅助技术识别，避免重复显示。结果卡在整轮确认前即可展示当前轮已结束比赛带来的晋级/淘汰战绩；只作展示补充，不改变正式 standings、种子、配对和轮次确认。赛程表优先于下方比赛列表，保留轮次居中编排；赛事推演继续独立提供布局切换。Short Swiss summary 展示 Play-in 人数到晋级席位、赛制和当前轮次/结束状态；standings 按当前排名排序，Seed、P1…Pn 标签保持冻结预排名，列头使用 Seed / Team / W-L / BU ? / Status，并仅显示 R1–R3。

社区奖公开页面以进行中、已结奖、未颁/取消及个人提交组织浏览。申报与证据表单由 CTA 打开，复用既有 action workflow；候选人及比赛选项仅在已登录用户打开证据弹窗后读取，加载失败可显式重试，不把空选项当加载成功；候选人与获奖者保持赛事相关人员语义，仅在相关人员确认具有长期选手公开身份（历史参赛或已填写选手资料）时链接选手主页，非选手相关人员展示公开姓名，公开 DTO 与管理审核字段保持分离。单人奖沿用单选，多人奖才显示名单复选；人数和结算策略在后台紧凑展示，规则编辑收于展开控件。公开卡片逐个展示全部获奖者，候选核验不改变进行中分组。

### Public Match live composition

公开比赛用 shared Match phase projection 区分 BP、等待正式对局、对局和图间；freshness 与直播资源独立。详情页 Hero 在赛前、对局与图间保留弱化的 VS，只有赛后显示最终系列赛比分；进行中「地图胜场」放在地图区，通过地图上下文与可访问说明明确当前图比分。地图卡与实时数据区共用单份 viewer state，CT/T 换边后按 canonical 队伍 A/B 映射比分。BP 当前进度先于其它赛前内容。启用预测与 BET 的赛事在宽屏将 BP 状态与双支持率同排，窄屏纵向排列；队长和管理员赛务操作、完整 BP 过程保持独立整行。赛后支持率置于地图结果与基础选手数据之后，保留盘口入口和真实支持率，不因空态移除赛前入口。地图卡按可用宽度和实际地图数排列，单图使用整行；真实地图底图组成独立图带，图名居中，下方两侧展示队标、队名与本图总分，中间紧凑展示半场与加时比分，PICK 放在选图方一侧，DECIDER 保持可见，未进行地图弱化展示。双方与半场比分保持 canonical 队伍 A/B 顺序，已完成地图总分以绿色 ok、红色 danger 区分胜负，平分与缺分保持中性；半场 CT/T 使用蓝黄区分并提供可访问说明，OT 以中性比分展示。真实零分、缺分段、已结束但缺总分与未进行分别保留其语义；已结束缺总分时仍显示状态。队标复用既有已加载资料，不增加查询。无实际地图且无双方阵容的弃赛不展示空名单。完整禁选记录在进行中展开，BP 完成后与地图序列一起固定在顶部（含 POST），过程默认折叠；行首使用轻量彩色文字 BAN / PICK / DECIDER / SIDE，正文使用 removed / picked / was left over / chose … on，选边说明收进共享问号提示。BP 后固定为地图序列/BP 结果、直播播放器、比赛数据，三个阶段复用同一布局；没有直播入口显示紧凑缺省文案。桌面比赛数据为左侧基础数据、右侧共享雷达；两队紧凑表格的总高度与雷达面板齐平，回合记录放在整行下方。窄屏纵向排列、表格局部滚动。赛程和比赛详情使用 wide 布局。阵容与赛前资料默认展开，仅由用户显式展开或收起；实时画面的首次到达、失鲜、图间与恢复均不自动改变该区域高度。已有正式地图结果继续显示（包括健康 GSI 可靠事件自动采纳的结果，不要求重复人工确认）；未产生结果时不重复展示待进行的地图详情。

实时基础表以名称为高密度 identity，不重复头像，展示当前边、存活、HP、Armor、Money、K/D/A、ADR；选手表与雷达 marker 使用同一数字编号，按 source identity 稳定排序，不随昵称或 CT/T 换边改变；不展示武器、弹药、装备值、kill feed 或来源诊断。共享雷达展示真实协议已有的玩家、C4、楼层、投掷物、烟雾及火焰，缺失本地增强不补造。接收后不超过三秒为 fresh，三至十秒明确显示「实时数据暂时中断」并冻结时钟/雷达；超过十秒或尚无合法帧时隐藏动态画面，保留 canonical 比赛内容。C4 常态携带不占状态栏，仅显示掉落、安放、拆除等状态。图间不沿用上一图动态画面，地图/比赛切换重置视觉历史。外部赛程列表的进行中卡片在窄屏将队名上下排列、比分置于右侧，保留队名阅读宽度；只在可见且处于 gameplay 的比赛行订阅同一 private viewer，比赛行在桌面统一高度和列宽，以「(A 地图胜场) 本图回合比分 (B 地图胜场)」紧凑显示，地图名仅为次级文字，不重复标注「实时」；BP/等待显示 canonical 阶段；图间保持「(地图胜场) 上一图回合比分 (地图胜场)」，不增加结束/等待文案，地图名称与比分范围由可访问说明补充，失鲜标注中断，unavailable 移除实时比分，赛后只展示最终结果。

### Event participant directory and team profile

赛事导航将队伍与选手统一为「参赛阵容」，按队伍展示首发和替补，统一搜索队名与选手名并突出匹配成员；名单不依赖正式统计资格。官方名次优先，无名次队伍保留形成顺序，不由胜率推算名次。Major 不再提供独立选手列表，旧 `/[seasonSlug]/players` 地址转到本届参赛阵容并保留姓名搜索。Rivals 报名名单与候选人保留次级入口和原有位置筛选，导航归属参赛阵容。

赛事队伍详情使用 wide 布局，先展示身份成绩与紧凑名单，再以宽屏两栏展示本届地图画像和近期比赛，窄屏纵向排列；其余比赛可展开，完整竞技统计保留在下方。地图画像按实际出场数排列，胜率附胜负与地图样本，Pick/Ban 附次数及拥有对应禁选动作的本队比赛样本；未出场但有禁选记录的地图仍可见，无样本显示破折号。队伍 Deciders 只统计该队参与的比赛，赛事汇总保持赛事范围。个人打法画像评分与整队聚合另行设计，不由此布局变更推导。

### Public player profile

MVP 已结算卡保留 Rating、K/D/A、ADR 主指标，次级使用 HS%、FK、MK、CL、RWS、WE 标签。已提交胜者具备有效统计投影时，通过现有公开统计缓存读取整场 KAST、Trade/100r、Util/r、FA/100r 与回合样本，复用 Stats Center 的口径、格式与说明；单图/其他选手标签不会改变 MVP 范围。缺少投影时保留基础表现，不从原始 Demo Evidence 重建，也不从最高 Rating 推导胜者。完整数据链接定位本场该选手的整场面板。专业标签复用简短英文，指标解释使用共享问号提示，MVP 问号附在标签右侧且不参与居中宽度计算，支持悬停、键盘与触屏；表格内不重复“本图回合”等说明。

`/players/[userId]` 是选手的长期资料页，维持 PageLayout standard，保留当前身份、活动、找队状态、报名时资料、公开竞技档案、自报地图熟练度和选手自述。页面顶部保留独立、横贯内容区的选手身份栏，头像与名称横向排列，近期比赛不得进入该区域；身份栏按内容自然定高，不为未来背景加入空白占位。其下将基本资料、当前活动与 Career Stats 组合为一栏，与近期比赛在桌面并排，比赛栏保留较宽的对阵阅读空间；窄屏依次堆叠，不让单行统计独占与五场比赛等高的空栏。其后依次展示赛事履历、Performance 与既有七维画像及详细数据、中性历史纪律记录和长期资料。有效的个人纪律处罚在身份区域显著显示所属赛事、具体限制、生效窗口和公开说明；到期与撤销记录只在下方显示，撤销明确标注，不作为当前处罚。PlayerAvatar 统一消费 request-time 的最小 active public sanction fact，以统一的红色矩形「已禁赛」文字条斜向覆盖，条幅采用纤细矩形，文字居中且左右留白；条幅长宽、字号与伸出距离随头像实际尺寸等比例缩放，各尺寸均保留文字，两端略伸出头像且不被圆形裁切，并提供无障碍语义，不把赛事限制称为全局封号。列表通过同一 SQL 查询投影布尔事实，不为每个头像独立查询；Team logo 与内部证据 UI 不参与。顶部 Career Stats 的 Rating / ADR / K/D / Maps 固定为全部公开赛事、全部地图的生涯汇总，不随 Event / Map 筛选变化；Performance 默认使用 All-time；Event 和 Map 是可分享、刷新可恢复的 URL scope，默认值从 URL 省略，切换 Event 时只在所选赛事不包含当前 Map 时清除 Map。Side（Overall / T / CT）留在指标 workspace 内。系列赛 W/L 与 MVP 随 Event scope 变化，不随 Map scope 变化；Map 只筛选地图、回合和选手表现。指标沿用赛事 Player detail 的 Overview、Opening、Teamplay、Utility、Clutch、Maps、Weapons 家族、MetricValue、样本与 tooltip 语义。Player detail 以 full-width metric section 和紧凑数据行组织，不用等高卡片墙填充指标；Opening 与 Teamplay 分离，地图与武器按列表/表格 grain 展示，不把赛事 Players 宽表直接嵌入 standard 页面。Radar 仅显示所选单届赛事的赛事内标准化结果，不合并不同赛事的分数。赛事履历展示当届队伍、正式战绩、已确认名次和有效官方荣誉；报名时资料默认折叠，荣誉撤销、空缺与未授予以中性历史状态保留，不递补或重算成绩。赛事结果与队伍页复用正式结果和公开裁决，裁决正文与荣誉变更记录可展开，冠军空缺不显示为尚未公布；并链接到赛事队伍页与选手统计；用户文案使用「队伍 / Team」，不泄漏 `CompetitionEntry` 等内部术语。

个人比赛记录以地图为行，同系列连续排列，通过细分隔线与交替 surface 分组，不额外插入系列标题行或重复系列比分列。右缘贯穿同组的窄条只表达整场系列赛结果，获胜与失利复用绿色 ok、红色 danger token，未知保持中性；整场比分和赛果同时保留在日期链接与分组的可访问说明中，不从单图比分或个人表现推断。日期进入整场，地图进入对应单图；没有已确认个人地图的真实出场仍保留一条记录及明确标为系列赛的真实比分。紧凑、标准、宽松只在浏览器改变行距，不改变字号、筛选、分页粒度或读取范围；分页始终按完整系列赛处理，赛事与地图 scope 保留原 URL 语义。

### Public information and feedback entry

公开页面使用一个固定的「信息与反馈」入口。入口里的最新公告、重要提醒和赛事公开信息由 server-side public read model 提供；客户端只负责本地确认状态、Dialog 展开和反馈表单交互，不自行推导公告范围、赛事内容或权限。重要提醒的确认记录只保存在当前浏览器的 `localStorage`，公告更新后以新的 `updatedAt` 重新提示；管理员页面不显示该入口。

反馈表单只提交明确的反馈类型、正文、当前同站 pathname、可选赛事上下文和版本标识。服务端负责正文规范化、honeypot、匿名频率限制、已登录用户冷却、重复正文去重与最终持久化；公开 DTO 不包含 fingerprint、secret、cookie、完整 URL 或内部运行时日志。赛事规则与交流群加入链接只接受同站路径或显式 HTTP(S) 地址，公开联系方式另外允许显式 `mailto:`；展示层对历史脏数据仍 fail closed。

Major 排名的预排名草稿、未保存修改、版本冲突和最终锁定是独立明确的状态。排名偏移只在系统非并列时显示；并列不伪造精确位移。

## Dense data

表格和高密度列表遵守：

- 稳定列序和可扫描 identity/status/date；密度来自分组与行距，不靠不可读字号。
- 数字使用稳定对齐和 `tabular-nums`；`null/unknown` 与数值 `0` 明确区分。
- 二维 overflow 由最近的局部容器拥有，普通页面不产生 document-level 横向滚动。
- 数据 explorer 的表格最小宽度按断点设置，隐藏次要列时同步回收其宽度；手机初始视图应可见身份与核心指标，不让桌面最小宽度把剩余数字列撑成空白。详细指标保留局部横向滚动。
- `StatsDataTable` 可显式标记 bounded identity column；sticky identity 内容在该列内截断，numeric columns 保持 `whitespace-nowrap` 与 `tabular-nums`。
- 移动端首屏必须读到 primary identity + primary metric/action；必要时提供摘要/卡片，而不是只把桌面表格横向塞入。
- `ScrollHint` 只表达局部横向内容是否仍可滚动，不拥有 domain navigation。

## List and query interaction

高价值审核队列和 discovery list 共享薄的 interaction primitives：

```text
ListToolbar
ListSearchField
ResultSummary
ClearFilters
PaginationControls
useListQueryParams
```

shared layer 只拥有 presentation / URL mechanics：

- search/filter/sort/page 可分享、刷新恢复、back/forward 正确；
- 改变 search/filter/sort 时重置 `page=1`，翻页保留其它 query；
- 默认值从 URL 省略，非法 query 由 domain parser deterministic fallback；
- search 可保留本地输入与 debounce，查询结果仍以 server/domain owner 为 authority；
- toolbar 在窄屏正常换行，control 有 label，非默认筛选可一键清除；
- result summary、loading、dataset empty、no match 和 server error 不互相伪装。

shared layer **不拥有** allowed query、validation、SQL `WHERE/ORDER BY`、qualification、stats、relevance 或其它业务排序。Review queue 可以定义 actionable-first，discovery list 可以定义 domain relevance；不建立万能 DataTable 或中央业务 query engine。

## Forms and mutations

- 使用既有 labeled controls。Field 默认生成稳定 ID 关联可见标签；筛选器提供当前范围的名称，互斥按钮公开选择态。字段错误靠近对应控件，保留服务端反馈。
- pending/success/failure 状态明确，避免重复 mutation。
- 长期 profile、赛事报名和单场 roster 等不同事实不混成同一表单。
- 已通过的队伍报名默认展示当前本届只读名单，将主力／替补和确认状态合并到成员行；不展示禁用的编辑复选框或未入选候选队员。当前资料检查可展开查看，并明确其不改变已通过结果；可用的名单变更及负责人交接入口继续保留。名单调整提示区分时间截止、赛事阶段限制和名单锁定。
- 文件上传客户端提示、服务端再次验证；敏感材料只呈现任务最小信息。教育认证 fallback 是学信网材料不可得时的新生兜底，使用 canonical 高校 selector、单张非空 JPG/PNG/WebP 图片（最大 5 MiB），界面必须直接说明必要页面、遮挡身份证号/考生号/条形码或二维码、审核完成七天后自动删除且不会公开展示；不得让用户理解或操作 Storage key、signed URL 或内部 evidence enum。
- qualification、seed、lineup、start 等关键判断展示最新服务端事实，不让乐观 UI 成为最终结论。
- 从本届名单进入参赛资料后，设置导航、教育身份、账号与安全及邮箱验证结果保留同一个报名返回入口。返回上下文只携带赛事报名路径与可选的名单 ID，名单访问仍由赛事报名页校验。

高影响操作（比分更正、纪律、裁决/荣誉撤销、归档、名单冻结、开赛等）使用 `InlineConfirm` 或等价明确确认，并继续由服务端授权、审计和 fail-closed validation 保护；浏览器原生 `confirm()` 不替代任务语义。

Super-admin 系统状态页的 scheduler health 只展示 job label、primary freshness、endpoint/fallback/manual/业务推进时间和“正常/已降级”状态；不展示 secret、raw error 或 provider response。“立即运行一次”是故障恢复 mutation，必须是可键盘到达的真实 button、可见 focus，并使用 `InlineConfirm` 解释可能推进业务状态后再调用受保护 Server Action。

## Player and match statistics

选手主页在赛事履历和画像之前展示近期系列赛，完整记录独立页面按系列赛分组逐图展示。完整记录的 +/− 正数绿色、负数红色、零白色；Rating 按显示值分为 ≥1.05 绿色、≤0.95 红色、其余白色；缺失值沿用原有样式。比赛页的地图、阵营和简洁／详细切换使用同一 URL 范围，十人表与个人详细统计保持一致；Maps 和 Weapons 标明只提供 Overall。计分板昵称直接进入选手主页，个人详细统计使用本区块的独立选手切换，不占用昵称导航。选手身份列保持可辨，宽表仅在表格容器内横向滚动。地图分段比分按同一双方顺序显示，数据不完整时保留总比分。

## Responsive and accessibility

- 320–390px 下关键任务仍可完整完成，按钮不依赖单行空间，长标识不撑破页面。
- 所有操作可键盘到达并有可见 `:focus-visible`；图标按钮提供明确 accessible name。
- heading、label、状态与动态更新可被辅助技术理解；颜色不是唯一信息通道。
- Dialog/Toast 保持合理 focus management；动效支持 `prefers-reduced-motion`。
- 桌面布局可以更密，但不能为了密度牺牲正文、状态和 primary metric 可读性。

## Spectator prediction interaction

Prediction uses the workbench layout with shared view/action controls above the tournament board and Pick’Em dock. 两侧工作区外框顶边对齐，赛程内部保留各轮居中与上下平衡的构图；横向队徽卡片采用 200px 列宽、40px 队徽与 11px 队名，双行对阵采用 220px 列宽和 24px 队伍行。桌面赛程高度随内容展开，由整页上下滚动；预测单停靠在全局导航下方，仅预测单按可用视口高度独立滚动。五轮横向视图保留可读列宽，空间不足时在棋盘内部横向滚动；晋级、淘汰区完整展示具体队伍，不能用队伍数量替代。展开预测单使用橙色描边和展开状态底色，主操作「保存推演为 Pick’Em」使用橙色实底。 赛事推演的三种视图共享同一模拟状态：晋级路径按轮次横向排列并在后续轮次插入已晋级/出局结果卡；紧凑对阵按战绩分组显示两队行；轮次列表按轮次纵向排列，组内对阵居中平铺。横向视图只在棋盘内滚动，纵向视图在窄屏以双列卡片展示，每次显示一个轮次，通过 R1–R5 / 结果切换；避免单列长页。对阵以队标、队名和中央比分/选择标记组织；仅官方事实显示真实比分，系统补全和个人选择不能伪造比分。最终结果独立分组，空组明确标记等待赛果。 Main Event keeps Pick’Em on the same page in a collapsible desktop dock / mobile task switch, only when an eligible contest exists. Closed/void contests without a viewer submission show no dock; submitted picks remain read-only with deadline/void status. Play-in uses the full width with no Pick’Em prompt, empty dock or admin controls. 竞猜平台导航统一使用中文；BET 总览按开赛时间排序，开放视图可筛选本人尚未提交且当前可提交的免费赛果预测；排序与筛选保存在 URL，比赛详情及单场往返保留列表上下文。BET 总览使用独立 wide 页面，单场视图使用 standard；宽度与居中由 PageLayout 统一拥有，标题复用 PageHeader，不再给盘口列表单独套左侧限宽。以比赛分组和赛事盘筛选展示盘口；同场卡片保留紧凑头区，以「赛果 / 地图」tab 只显示当前类别；BO1 胜负与总回合盘口子区同在赛果 tab；总回合复用标准盘口选项，明确阈值及大于/小于按钮、开放/锁定与奖池支持，不压缩成文字链接，历史盘口与精确比分、总图数仍可查看。对应免费人数与积分支持率采用两行紧凑双色支持条，左右对齐双方队伍；人数以有效免费预测计票，积分以BET奖池计占比，零分母显示暂无预测/暂无投入，不填50/50。统计与队名操作分层，规则收进问号；赛果默认主胜负、地图默认主 BP，次级赛果、逐图与历史盘口保留在紧凑折叠入口。完赛卡片展示 canonical 显示比分、免费人数与积分双支持率及本人预测结果；同场未结算盘口使比赛保留在当前列表并标为待结算，支持率读取该场完整胜负盘口历史，不随列表状态丢失。没有可提交的免费预测或积分盘口时，选项使用只读内容，仍保留队伍资料与比赛详情入口。BET 管理确认与公开参与入口在客户端就绪前保留内容和布局，禁用依赖脚本的操作并显示简短准备状态；就绪后首次点击即可打开确认或继续登录返回流程。原队伍选项共用参与入口，点击打开既有 Dialog，上半免费预测可独立选择任一队伍，下半明确固定给点击的队伍投入；免费改选不改变 BET 对象，双方显式提交独立；余额和 BET 开放状态不限制免费判断。初始积分领取入口消费服务端实际资格，弹窗内领取后回读钱包并保留所点队伍及免费草稿；已投入另一选项时明确说明只能向原选项追加，免费选择仍独立。关闭弹窗返回原 tab 和触发选项，取消与 Escape 不提交；进行中的提交保持操作保护。等价数据刷新保留未提交草稿，新官方锁定事实关闭操作。比赛详情仅显示赛果的预测人数与 BET 积分双支持率，零分母显示暂无预测/暂无投入，不公开个人名单。竞猜排行榜以净收益、赛果命中次数、赛果命中率切换排序，始终保留三列成绩；资格、并列名次和完整赛事总体基线由 canonical read model 提供，复用统计表 ranked/limited 风格，未参加显示破折号。余额、净收益和排名置于顶部，低保入口消费服务端资格并只由显式点击领取，规则收进问号；无已结算参与显示未上榜，同收益并列。记录视图按时间倒序展示本人初始积分、阶段补给、投入、结算、退款和更正冲正，不暴露内部流水标识。规则与预计返还口径放在共享问号提示，说明显式领取、未来正赛阶段补给、晚加入不补历史阶段及参赛名单限制。选项打开聚焦投入弹窗，同选项追加、ALL IN 明确二次确认；中文状态与操作不显示内部 revision、subject 或 ledger 字段。BET 后台按比赛／赛事盘分组，默认展示摘要、展开后管理盘口；复用 ListToolbar、ListSearchField、Select、ClearFilters、ResultSummary 和 PaginationControls，搜索、状态、类别、阶段与分页保存在 URL。按整组分页，确认动作显示目标比赛、盘口和地图，不默认展开历史盘口。

Official schedules and Prediction share TournamentFlow, record groups, result cards and responsive styles. Official adapters show only persisted match links, canonical standings and record-path placeholders for ungenerated rounds; simulation adapters retain their source legend and editable choices. Stage tabs scroll horizontally with no vertical overflow. The admin commentary queue displays every active match the current user can claim in canonical order, including matches with zero or one commentator. It shows commentary occupancy as 0/2 or 1/2; claim actions follow the server-authorized canClaim fact.

Swiss rounds and Qualified / Eliminated buckets use the owning policy: Main Event 3W3L, Play-in Short Swiss 2W2L. Source labels distinguish official scores, user choices and high-seed previews. Compact matches use aligned seed / logo / team / displayed-score rows, with the entire winning row highlighted; a local winner displays a check, while system preview stays neutral; only official results display scores. Desktop columns fit the stage overview when space allows; the horizontal viewport preserves readable columns on narrow screens. Hypothetical matches never invent scores. Layout changes preserve current choices; upstream edits clear affected downstream choices and recompute high-seed previews. Choices and undo exist only in memory. Page refresh/re-entry restores current official facts; refreshing official revisions also resets the worldline. No scenario name/save/share controls or browser storage are provided.

推演对阵保持既有外框尺寸；队伍行只负责选择胜者。紧凑视图使用独立右侧窄栏提供整场唯一的比赛入口，其它视图将同一入口放在中央比分区。入口使用推演器保留的当前路径真实比赛身份；未排期但已创建的比赛仍可进入详情；假设路径的未来对阵在同一入口区提供分别指向双方队伍资料的双箭头，紧凑视图上下对应队伍行，其它视图在中央区左右对应双方。队名截断时保留完整名称提示，比分与胜者状态不被入口覆盖。桌面赛程信息区按内容分配宽度并保持单行，窄屏允许信息区整体下移并正常折行。

Swiss Pick’Em retains logo slots and a visible team pool, keyboard/tap assignment and optional drag. 选队槽位、队伍池与淘汰赛选项只提供预测选择和必要的清空操作，不附加队伍资料跳转；锁定后保留只读选择状态。 Draft save, PNG export and formal submission remain distinct; simulation never automatically submits. Eligible displayed results (including system-filled winners) can be explicitly saved as the current stage draft, opening the dock; replacing a different nonempty draft requires confirmation. First save/submission creates participation and initial credit atomically through the existing program lock, with idempotent retries; no separate join step is required. 推演保存后标明与草稿的关系，上游改选提示可更新草稿，手动编辑保持独立，正式提交始终由预测单内的独立操作完成。 Export derives submission status from a fresh server read. Rules and interaction explanations use shared HelpTooltip; normal UI shows stage, teams, results, choices and submitted/deadline/lock status without revision or internal keys.

推演页头用纪念币成就组件替代独立战绩页切换：币图、已完成任务数常显；桌面左侧标题和阶段导航保持原有纵向关系，右侧组件向下延伸，移除整行横分隔线；任务与排行榜按需展开，同一时刻一个面板。放大视图使用 immersive Dialog，在桌面约 80vw × 80dvh，左侧三维币、右侧任务／排行榜 tabs，窄屏纵向排布。当前八项任务中，完整正式提交立即完成该阶段提交任务，首次完整提交即获得铜币；截止取当前阶段最早开赛时间，首轮排期未齐时标注“暂定”，已锁定不再标暂定；截止前可修改并重新提交，以最后一次正式提交为准，草稿不覆盖正式提交，命中任务仍在阶段锁定并结算后计分，银／金／钻门槛为 2／5／8；排行榜按完成任务数并列，同任务数内部按真实命中数降序排列。任务、纪念币和榜单由同一服务端投影计算；常规推演轮询仅读取本人进度，全榜仅在主动展开时读取。三维模块只在放大时加载，关闭时释放 GPU 资源，提供键盘可用的旋转和复位操作。币体为自有几何，按铜／银／金／钻选择用户提供的透明币图，当前正反面共用对应等级素材；未解锁通过状态文字表达，币图保留明亮原色；币面受柔和主光、补光和轮廓光照亮，侧边和立体边框使用从对应币图不透明外圈采样的金属底色，未解锁沿用铜币素材及铜色侧边，保留既有金属高光和灯光强度，不携带 Valve 原模型或材质。

队伍地图参考保留既有布局；缺少正式地图统计的成员在自报熟练地图旁显示完美平台历史最高段位与对应 Rating Pro，使用公共竞技资料展示 owner，已有正式地图数据的成员省略这组兜底参考。

## Visual regression

Visual regression 只锁定少量 deterministic reference；功能 E2E 继续验证真实任务。baseline 使用固定 viewport、关闭动画/caret，并尽量排除实时人数、动态时间和其它非确定内容。只有 presentation contract 有预期变化时更新 baseline。

新增 UI pattern 前先确认现有 primitive 是否已经拥有该职责；如果新模式确实跨页面稳定，再收口 shared contract，而不是在每个 consumer 各写一份样式和交互。

页面版本失效时保留当前页面输入并暂停受影响的后台更新；通用更新入口先提示未保存内容会丢失并请求确认，登录页沿用邮箱恢复流程。
