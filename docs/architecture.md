# RivalHub 技术架构

本文件描述跨模块稳定边界。从 [领域 Owner 导航](./domain-ownership.md) 查找入口、事务和验证；事实语义见 [`domain-model.md`](./domain-model.md)，生命周期见 [`workflows.md`](./workflows.md)，精确实现以 code/schema/tests 为准。

## System shape

部署由 Caddy、一个 Next.js standalone 进程和 PostgreSQL 17 组成。Caddy 负责入口与 TLS，应用拥有业务事务、进程内 LIVE 最新帧和调度，PostgreSQL 拥有持久化事实。SMTP、R2 和遥测是独立的外部集成。页面默认是 Server Components；first-party mutation 通常通过 Server Actions，协议型 HTTP integration 可使用 Route Handler，但都必须委托同一个 canonical domain operation。

```text
Browser
  └─ Next.js App Router
       ├─ Server Components ───────────────┐
       ├─ Server Actions / Route Handlers ─┼─ canonical domain owner
       └─ Client islands                   │     ├─ Drizzle → PostgreSQL
                                           │     └─ SMTP 认证邮件
                                           └─ explicit public projection
```

客户端负责交互，不拥有持久化业务规则。数据库、secret、privileged SDK、复杂事务、资格、赛制和恢复逻辑保持 server-only。

## Application boundaries

### Entrypoint vs domain owner

Entrypoint 负责不可信输入、服务端鉴权、transport result 和 revalidation；可复用规则与事实由明确的领域 owner 拥有。跨领域用例负责协调这些 owner 和必要的事务，不把事实复制成第二套规则。adapter 负责协议、外部数据转换与委托，不决定业务结果。相同 transition、derived fact、validation 或 formatter 不在 page/action/component 中复制第二份。涉及多个 owner 的事务仍须遵循既有锁序和原子性，见 [比赛锁序](operations/match-lock-order.md) 与 [锁契约](operations/locking.md)。

预期业务结果统一使用 `ActionResult<T>`；unexpected runtime failure 进入 canonical observability，而不是把 exception 当业务状态。

### Stable dependency direction

跨领域的运行时依赖由 [owner 矩阵](../scripts/architecture/domain-dependencies.ts) 表达。赛事定义可消费 Identity 的已声明事实，名单与阶段可消费定义，阶段推进与比赛结果可各自调用对方的明确入口。跨领域 workflow 协调命令及锁序，共享值契约保持无运行时实现依赖。模块依赖从实际消费方向判断，业务生命周期顺序不能代替导入规则。

Page、Proxy、Server Action、Route Handler 和 Client Component 是 entrypoint/presentation 层，只调用 canonical `src/lib/` owner；`src/lib/` domain/library 代码不得反向依赖 `src/actions/`、`src/app/` 或 `src/components/`。Client graph 不能到达数据库、secret/provider owner 或 server-only observability facade。mutation 经 `use server` action boundary；BET/Pick’Em 的高频私有只读通过显式 DTO 的 GET transport 委托同一个 canonical reader，客户端薄封装只持请求参数、取消信号与响应类型，不导入 server workflow。

`pnpm architecture:check` 使用 TypeScript resolver 解析相对路径、alias、运行时 re-export 及字面量动态 import。门禁检查 Client→Server、lib→entrypoint、provider、schema 持久值契约、审计写入和页面聚合，同时拒绝不在矩阵中的新边、不可解析的本地执行模块和未经批准的模块循环。Client 的 Server Action 代理在边界终止，type-only 引用不计入运行时图，provider 与既有 schema 专项约束仍检查适用的类型引用。

`pnpm architecture:check --report` 输出跨领域运行时模块边及强连通分量（SCC）。按 owner 聚合的 SCC 用于定位互相消费的领域，循环门禁使用实际模块图。既有例外按 [精确的文件边](../scripts/architecture/domain-exceptions.json) 记录责任方、原因与退出条件；边移除或进入允许范围时同步删例外。DTO 字段、事实唯一性和事务不变量由相应领域证据验证，见 [测试策略](./testing.md)。

### Public data

```text
DB/internal facts
→ server-only query/domain logic
→ explicit public DTO/read model
→ public RSC payload / Client props
```

Public profile routes compose server-only read models; scope selection and derived metrics stay in the read model instead of the route entrypoint. Player profiles create one request-scoped set of shared promises after canonical identity and public sanction checks. Basics, lifetime overview, history, scoped performance and attributes stream independently; unfiltered performance shares the lifetime read, while only attribute consumers await the public benchmark. Concurrent cold benchmark consumers reuse the existing no-argument public cache and its framework-managed cross-request fill deduplication; private identity and education facts remain outside shared caches. Runtime resource observation counts the shared eager profile read once and public statistics work inside the actual cache callbacks; cache lookups and RSC consumers do not duplicate fill counts.

赛事阶段 read model 在 React Server Component 单次请求内，按赛事 ID 与模板复用 StageRun、正式比赛阶段和资格赛事实读取；每个调用仍使用自己的赛事 stagePlan 生成展示。此请求级复用由 `src/lib/seasons/public-stage.ts` 拥有，请求结束后失效，不产生跨用户或跨请求的业务状态缓存。Major 展示读取使用经过共享冻结校验的最小 StageRun 展示 DTO；需要完整资格或运行事实的流程仍读取完整快照。

公开赛事、选手生涯、长期队伍与赛事队伍统计共同消费经过确认的每图统计投影。Demo 晋级 owner 在同一事务中保存版本化 `match_demo_stat_projections`，复用 DAK 的中间统计与组合规则；来源 import、Evidence revision、身份绑定和计算版本共同决定投影是否适用。原始 Evidence 保留用于审计、重检及显式回填；公开冷读只加载有效投影，不回退读取完整 payload。身份撤销或账号归并在原事务中将依赖旧归属的 import 标为待重检，避免已撤销的事实继续进入公开统计。Demo 提交、重检、补建与 gameplay identity 变更共用 `src/lib/identity/write-lock.ts` 的事务级排他 gate；先取 identity gate，再取地图 lineage、user/season 及业务行锁，持有到提交。管理员补身份再确认复用同一 gate，不做共享锁升级；公开读不取该锁。这样撤销必定先于确认校验，或在确认提交后扫描到并使其待重检。

公开页面默认不暴露 email、QQ、`studentId`、`authId`、管理员授权范围、教育证据或内部备注。不能把内部查询对象直接序列化给浏览器。

比赛详情先流式返回已完成可见性校验的对阵与比分，基础比分、高级选手统计、MVP、阵容生涯与赛前分析按真实依赖独立完成；默认高级统计仍自动加载，未到齐的权限不开放操作。公开赛前分析按赛事统计 tag 使用短生命周期 remote cache；草稿赛事仍在授权后直接读取。赛程按共享冻结阶段目录解析 URL，只读取和序列化所选阶段，Play-in 复用输入时重新校验赛事、run 与 ownership。公开比赛/赛程每 15 秒在可见标签页读取单语句事实指纹，未变时不重建 RSC；地图、赛果、更正、名单与阶段变化触发 canonical 刷新，每两分钟完整同步辅助和全局资料。该指纹不是业务 revision、授权或共享缓存；每次 action 仍检查赛事可见性。赛程的独立池级读取并行，单事务内仍串行。公开目录使用 canonical 结果摘要并分组流式返回，历史每页最多 12 场赛事；公告历史每页 20 条完整正文，最新项独立有界读取。公开导航使用 app-level Partial Prefetching；`params` / `searchParams` 驱动的内容留在最小 Suspense 区域，使同一路由可以复用 URL 无关的 shell。首页公共投影、公共选手资料、已发布公告候选和赛事公开介绍复用Next.js 运行时缓存，保留各自生命周期、DTO 与语义 tag；公告候选仅按公共 scope 缓存，分钟截止筛选在缓存外执行。展示身份与身份归并同时失效选手和首页投影；报名审核也立即失效首页。草稿赛事介绍仅在共享缓存外授权后直接读取；公开公告排除草稿赛事，发布、撤回、删除与名称/slug 修改由赛事 action 精确失效公告和介绍 tag；比赛/BP 与赛程更新不驱逐这两个缓存。群关闭或删除在原事务撤回资产引用并清理不再使用的版本。规则文件的纯本地缓存不变。公开统计和编译后的全站基准通过 `use cache: remote` 使用单实例 Next.js 运行时缓存；普通 `use cache` 的实例内存不能作为跨实例或长期保存保证。所有统计组合结果共享语义统计 tag；Demo、正式赛果、阵容、身份、参赛归属、公开状态和展示身份变更都使它失效。Server Action 使用 `updateTag()`，Route Handler、webhook 与 scheduler 使用 `revalidateTag(tag, { expire: 0 })`，撤回或归属更正不返回旧统计。队伍邀请的发送、拒绝、撤销只刷新邀请 UI，不失效统计；队伍资料、Logo 与成员/队长变更继续保守失效统计。公开玩家资料与招募列表通过独立竞技目录 tag 共享只读目录，目录 mutation 提交后立即失效；资格校验、管理页与发布冻结继续使用直接/事务内读取。公开赛事目录与 slug lookup 使用 remote cache，保留短生命周期和 draft 授权隔离。允许短时旧值的非统计 read model 才使用 `revalidateTag(tag, "max")`。

session、authorization、admin 与 draft facts 不进入共享 public cache；统计缓存外读取 fresh public membership；平台/单届聚合的 key 包含规范化 scope、有效公开赛事集合以及投影/规则版本。撤回公开状态或新增公开赛事改变 membership key；域 mutation 仍通过同一个 semantic tag 立即失效全部统计、benchmark、Records 和 Insights。单次 repeatable-read 聚合再次限定公开范围，实体文本搜索不进入共享缓存 key。Records分页仅在共享aggregate后的最大值并列集合切片，不用页码生成完整聚合缓存变体；全并列集合留服务器。统计 reader 按当前 tab 选择投影和计算：非纪录视图不读取纪录候选，Insights 只在概览构造；DAK 的 opaque performance accumulator 在需要时保持完整。公共 DTO 使用按 tab 区分的显式结构，概览在完整人口上确定样本门槛和排名后只发送 top 5、地图与情境摘要；纪录仍是有界页，全并列集合留服务端。不发送历史逐图 payload 或 internal provenance。统计中心的 Client shell 按当前 tab 动态加载视图组件，保留服务端预渲染；视图拆分不改变统计读取与授权边界。授权草稿读取绕过共享缓存，request boundary 由 `cookies()` / `headers()` 提供。公开身份页面将个人操作与共享统计分开，统计依赖暂时不可用时保留基础资料并明确显示不可用，不把失败解释为零样本，也不绕过远程缓存重新放大源站读取。依赖错误在统计缓存内部按原始 cause 分类，并通过固定、无业务数据的 digest 保留 production Flight 边界后的可降级语义；缓存外才转换为模块不可用，缓存内部仍抛错，不保存成功的空统计。程序错误继续传播。需要保持 production build 与 runtime 数据源隔离、由首次 runtime request 填充的 public cache，可在最小 Suspense leaf 使用 `io()`；它不会把真实 request / prefetch 推迟到完整 navigation。`connection()` 只用于确实要求真实用户 navigation 的语义。

### Persistence

- `src/db/schema/` 表达当前应用 schema；`drizzle/migrations/` 是唯一 active migration chain。架构检查按解析后的模块路径约束赛制与资格依赖，schema 使用各自的持久化值契约。
- `pnpm db:push` 被阻止；schema 写入经 [canonical migration runner](operations/database-migrations.md)。
- 常驻 Node 进程使用一个有界的 PostgreSQL 连接池；连接获取覆盖普通查询与显式事务，慢获取/失败保留耗时、入队前池计数及复用/建连/排队状态。事务内读取优先合并 SQL，避免跨区往返长期占用连接。
- 应用代码通过 server-only DB facade 取得 Drizzle client；CLI/runtime exception 使用显式共享 runtime boundary。Pool query 仅对明确建立连接前的失败自动重试一次；连接中断导致结果不明时记录告警并向调用方抛错，不依据 SQL 首词重放，后续恢复由 command 的幂等/状态回读契约负责。显式事务不自动重跑。
- Pool-level `DB` 可以并行执行互相独立的查询；单个 transaction 的 `TxDb` 共用一个 `pg.Client`，查询必须逐个 `await`，或合并为单条 SQL，不能在同一事务上用 `Promise.all` / `Promise.allSettled` 重叠执行。需要同时支持 pool 与 transaction 的 read model 必须暴露明确分开的 pool / `InTx` 执行入口，不能只依赖 TypeScript 结构类型收窄来区分执行器。
- 需要历史复现、审计或恢复的 snapshot 是领域事实，不因与 live data 重复而去重。

### Public Data API v1

`src/app/api/public/v1/` 提供匿名 GET，`src/lib/public-api/` 负责白名单 DTO、OpenAPI、请求限流和 Dataset 序列化。赛事目录、名单、赛果、OCR 记分板及 Demo 统计复用各领域读模型。比赛摘要、详情和单图事实内联本赛季参赛队名。比赛列表可用 `include=maps` 随页读取地图比分；战队统计支持按 `entryId` 筛选并提供系列赛和地图战绩。单图事实读取当前已确认且 revision 有效的 Evidence，用当前比赛阵容绑定的 `users.id` 替换观测身份。Demo 汇总保留原始分子与分母，OCR 的 ADR、爆头率使用记分板提供的比率及权重；OCR 未提供精确伤害或爆头总量。战队 Demo 的回合数为全队实际打过的回合，`playerCombat.rounds` 为各选手参与的回合之和。

每次读取业务资源先确认赛季公开状态与官方比赛范围，再使用带领域标签的 remote cache。HTTP 响应要求重验，Dataset 的弱 ETag 仅在通过公开守卫后参与匹配，按排除 `manifest.generatedAt` 的内容计算。同一进程内按赛季合并 Dataset 读取，并发最多两份。第三方客户端可从 `/api/public/v1` 导航到元信息、赛事目录、OpenAPI、`/llms.txt` 与 `/.well-known/api-catalog`（RFC 9727）。开启 `RIVALHUB_PUBLIC_API_ENABLED` 时，`robots.txt` 精确放行 API 根路径及子路径，公开页面在请求期输出 RFC 8631 发现 `<link>` 和页脚的 `/llms.txt` 链接，公开赛季页输出 `Schema.org Dataset` JSON-LD。关闭后 API 发现入口返回 `404`，爬虫规则和页面撤回对应发现信息。

### Ecosystem integrations

后台「系统管理 → 外部服务」集中展示下列集成的状态与入口；它们都由配套客户端发起配对，应用侧不保存客户端凭据。

#### Mizar live radar and broadcast

`src/app/api/mizar/` 是 Mizar 的机器接口，提供 Tournament Context、赛程窗口、reliable events 与 live 数据；`/integrations/mizar/connect` 是浏览器授权页。授权记录在比赛执行页的「Mizar 连接授权」中管理，没有全局开关。

#### DAK demo import

`src/app/api/integrations/dak/` 提供配对、事件、Evidence 与原始 Research ZIP 导入；`/integrations/dak/connect` 是浏览器授权页。DAK 导入的统计经 Demo 晋级 owner 确认后才进入公开投影。

## Competition architecture

赛事功能优先由 persisted capability/config 驱动，而不是按 `seasons.kind` 写业务分支；`competitionTemplate` 表达内置模板身份与固定语义。现有配置包含报名、阶段和院校关联规则，但这不表示已有可供任意社区使用的完整资格政策合同。报名、审核、名单和冻结各自仍需按当前实现核对；资格政策统一及普通社区路径属于 [3.0 工作](https://github.com/Starfie1d1272/RivalHub/issues/1326)，不能用未来合同重新解释既有冻结事实。

当前两个内置体系共享账号、Team、CompetitionEntry、Match、审计和数据基础设施：

| 体系   | 参与模型                                | 专属运行时                                                          |
| ------ | --------------------------------------- | ------------------------------------------------------------------- |
| Rivals | 个人报名后形成赛事原生 CompetitionEntry | 投票、选秀、循环赛/双败流程                                         |
| Major  | 长期 Team 创建 CompetitionEntry         | Play-in、赛前冻结、managed StageRun、Swiss/Playoffs、恢复与赛后事实 |

具体赛制属于赛事政策和 stage/runtime owner，不在架构文档复制当前轮次、人数或 BO 数字。

Season capability 的代码 ownership 固定为：`src/types/season.ts` 只表达 canonical data contract；`src/lib/competition/templates.ts` 只拥有当前内置赛事默认值；`src/lib/config/cs2-maps.ts` 拥有稳定地图目录与当前 Active Duty 轮换，`src/lib/config/cs2-positions.ts` 拥有位置目录；`src/lib/seasons/compatibility.ts` 只把 legacy/partial persisted shape 投影为 canonical shape；`src/lib/seasons/presentation.ts` 拥有 Season status、报名排期、player type 和 stage type 展示标签；`src/lib/maps.ts` 拥有地图展示与偏好 projection。current template 不依赖 historical compatibility fallback，frozen event facts 也不因 current preset/catalog 变化被重新解释。

## Runtime truth

定义态、报名态和运行态不能互相覆盖：

```text
Season capability/config
        ↓ open/freeze
CompetitionEntry / EventRoster
        ↓ start
StageRun + frozen rule/eligibility facts
        ↓ matches
official Match / Map facts
        ↓ finalize
FinalResult / adjudication / honor
```

Major runtime 的阶段参与者和已完成比赛是推进依据；standings、后台摘要和其它 UI projection 只是 read model。比赛更正如果影响下游配对，必须经过受控 recovery，而不是直接改 projection。

Match runtime 由 `src/lib/match-rosters/` 的阵容与开赛 transition、`src/lib/matches/` 的排期/覆盖名额/官方结果共同组成。地图结果只有一个 canonical owner，人工录入与后续经过校验的可靠数据源调用同一入口；`matches.startedAt` 是进入 `in_progress` 的 BP/赛务时间事实；`gameplayStartedAt` 与 `match_maps.startedAt` 分别永久记录实际对局与单图开始，可靠开图和人工确认共用 canonical owner，不从排期或 BP 完成时间推断。 RivalHub ↔ Mizar 的机器接口由 `src/lib/mizar/` 拥有：赛事管理员授权一次赛事级 installation credential 后，Mizar 只能经 server-only provider 读取该赛事的 Tournament Context 与赛程窗口，不能直连赛事数据库。详情读取每次新鲜验证 installation 和赛事归属；名单投影仅在同一 repeatable-read 快照下以完整查询结果的数据库摘要核验后复用进程内有界缓存，头像与身份变化也触发重读。比赛、BP 和比分等其他事实仍逐次读取；事务内可靠事件路径不复用该缓存。Mizar 的可靠事件与实时画面都必须先通过 installation、比赛、authority revision、session、generation、map epoch、序列、身份与首发证据校验；可靠事件只是候选，官方地图结果仍由唯一 canonical result owner 在事务内写入，实时画面只作为短暂投递，不进入 PostgreSQL 历史。 LIVE 上报在短时数据库事务中核验设备、赛季公开资格、比赛与来源，持锁同步更新进程内快照。

名单差异不等于参赛资格：机器请求可显式允许十个唯一现场账号建立来源；只有新鲜、明确 roster-only 的 matched/degraded 证据、已确认的 CT/T 队伍及本场当前地图才允许公开实时展示。展示分支将来源标为 review_required 并关闭自动赛果，仅绑定展示地图。认领和可靠事件按十个唯一 Steam64 与十名不同首发逐一核验主账号和 active gameplay alias。认领成功、可靠 v2 当前对局或旧协议获准正式开局时，完整匹配才按观察值更新本场账号并审计。v2 大名单回退仍要求双方各五名不同在册选手，换人保留核对提示。当前会话完整重认领、当前图 v2 核验通过或管理员修正后与待核对名单完全一致可恢复名单健康。迟到的前图结果不覆盖当前名单。旧协议的 matched 标记、generation 或 epoch 变化不能自行解除核对或重启自动录分。待核对期间，仅在观察到本图结束并推进 epoch 后展示紧邻计划图，不跳图且不补写正式比分。 首发完全匹配时，中途接入唯一匹配的后续计划图可独立恢复实时展示；前图结果缺失记录为 continuityHealth=history_incomplete；新鲜开图、来源、执行、地图与首发均通过核验时，可记录当前图的正式开始、结果与临时统计。前图保持未知，系列赛只有结果构成连续前缀时才能结束。可靠 v2 开图要求比赛进行中、BP 完成且唯一匹配未完成地图。旧图和无效绑定返回待处理，同图重连保留人工接管，新图成功绑定后解除上一图的人工接管。自动及人工录入当前图比分后，来源转为图间并保留当前地图，等待下一次有效开图；回补更早图不改变新的地图绑定或阶段。公开当前图读取已验证的 session 绑定。没有此显式证据的旧协议、错误比赛/地图、来源变化与不完整/重复名单继续拒绝。每场只保留最新一帧，以 authority revision、generation、map epoch、sequence 及 heartbeat 时间排序。完赛、切图、撤回公开和来源交接清除对应画面。LIVE 响应的 `accepted` 表示应用接收，超时、争用或过期帧可丢弃，可靠事件回执沿用原协议。

公开观众通过 `GET /api/matches/{matchId}/live-viewer` 每 750 毫秒读取进程内快照，GET 不查询 PostgreSQL。每个可见标签页按 matchId 合并 consumer，支持 Web Locks 和 BroadcastChannel 的浏览器跨标签共享请求。画面按原服务端收帧时间老化，视口离开和标签页隐藏会释放订阅，重新进入时读取当前公开画面。Radar 继续消费 `fromPublicRadar`，坐标与楼层标定由 Mizar 拥有。

通用 Stage 的 logical identity 是 `(seasonId, StageConfig.key)`；`StageConfig.name` 只用于展示。`brackets-manager` 只能经 `src/lib/bracket/` adapter 使用，每个 provider-backed Stage 独立拥有 `(competition_id, stage_key)` 状态，provider stage name 和 numeric participant id 不得扩散成领域 contract。参与者必须携带稳定的 `rivalhubEntryId`，比赛解析只消费该 metadata。

Major Swiss 不经过通用 provider adapter：它由 `majorStageEntrants`、official managed matches 和 StageRun 的 `finalizedRound` 投影，配对与晋级继续由 `src/lib/major/swiss.ts` / runtime owner 决定。Qualification 使用独立 run 与 Qualification-owned manual matches；它不属于 Season StagePlan 或 Major StageRun。`src/lib/swiss/` 只投影 canonical 赛果、W/L、对手、BU、状态和排名，并提供配对 building blocks；每种赛事自己的 policy 验证完整轮次、战绩组限制、轮次上限与 bye/floater 语义。

## Spectator predictions

`src/lib/predictions/` composes a public Prediction/Pick’Em read model with discriminated Major and Qualification contexts. Major simulation reuses the canonical Swiss, seeding and playoff rules; Play-in simulation is owned by `src/lib/competition-qualification/` and reuses Short Swiss pairing/projection and shared official-history validation. Prediction choices live only in browser memory and never write official matches or scenarios. Baselines expose only stage rules, entrant identities, display fields and official results; frozen eligibility/roster facts remain private. The Pick’Em transport excludes Bet balances, markets and ledgers. Official seed confirmation and phase transitions synchronously publish policy-derived Pick’Em windows; the durable official-fact outbox reconciles corrections. Public reads never create windows. A window may precede its StageRun and binds it only when the official entrant set matches. `src/lib/bet/` independently owns the BET catalog, read model, admission and append-only financial facts in `bet_*` tables. It does not require a Pick’Em program; the shared scheduler runner consumes separate durable Bet work.

BET 公共积分池、参与人数和免费预测支持率由 `src/lib/bet/public-stats-read.ts` 输出显式聚合 DTO，经有界 `"use cache"` 按赛事、比赛及规范化视图范围跨用户复用，由投注、免费选择、比赛与身份等变更触发标签失效，不再定时刷新；不构造无消费者的匿名完整面板。普通视图仍按可见性轮询；若提交后的标签失效失败，公共聚合最多陈旧到该读模型的有界 `cacheLife` 上界，调度器写入同样受此上界约束。缓存填充独立读取公共统计，首次读取增加工作量，收益取决于后续复用次数。缓存不含 voter、个人选择、账户或原始赛事事实，草稿绕过共享缓存。每次请求先直接核对当前赛事及草稿管理员权限，再取会话；授权和会话解析后，公共缓存 lookup/fill 与新鲜私有事务重叠，私有事务不等待缓存或读取公共池。事务结束后只附加展示聚合；免费支持率 subject 签名与私有事实不符或聚合不可用时，丢弃整个私有快照并在一个新事务完整读取，不混合不同连接的私有事实。草稿与 records/leaderboard 保留直接读取。各阶段复用同请求 trace；GET `/api/bet/[seasonId]` 与 `/api/predictions/[seasonId]` 使用严格 scope/view 参数、`private, no-store` 与 `Vary: Cookie`，不接受客户端 viewer 身份。事务内以同一 read-only repeatable-read executor 读取必要事实、私有状态与数据库时钟，提交后纯投影；只读语句有独立预算。客户端 HTTP 读有时限、abort 和 scope/sequence 保护；abort 不证明服务端查询或事务回滚。BET 普通视图按可见性轮询，记录/排行榜使用各自读取入口而不轮询整板；免费选择成功只刷新该场免费面板。记录以 `(created_at,id)` 游标继续翻页，保留旧 page URL。records/ranking 不读取完整盘口/BP，赛事盘、个人投入和结算盘先限定 market 集合；显式 open 视图按最新 settlement revision 排除 settled/refunded，保留无结算及最新 pending 的盘口，不按比赛完赛状态排除，也不收窄免费预测 facts/signature；管理员无 view 仍读取全部盘口。冻结历史不因当前官方比赛删除而丢失。

私人余额、下注、排名、永久封盘、资格与记录不进入共同缓存。免费预测个人读取包含 canonical viewer 的归并来源，沿用直接选择优先规则；公共支持率绑定对阵、run、赛制、地图池与有效状态，事实更正时回退重算。竞猜/free action 提交后失效本届 BET tag，赛事与统计 tag 继续覆盖赛果更正和身份归并。财务或选择回执已确认后，失效/刷新失败单独报告；投入传输结果未知时保留原 payload/requestId，只读核对该 viewer 的原始 stake receipt，缺失仍是未确认，不自动生成新 key 重扣。

Prediction mutations serialize by canonical user → season lifecycle guard → relevant official match rows → prediction outbox → event program. Join/save synchronously publish/void windows, bind official entrants and latch permanent deadlines; the first account, initial credit and accepted pick remain atomic. A rejected first save leaves no account/credit. Receipt replay still checks identity, lifecycle and content before returning. Stage rewards, judgements and legacy pool settlement belong to the durable worker; failed completion rolls back both ledger and dirty consumption. Legacy points spending continues to reconcile before balance admission. Settlement workers read official facts without taking tournament row locks, batch market inputs and append ledger rows in the same transaction, and keep account/source idempotency. Official triggers atomically enqueue work and close affected windows. Public reads never create windows, reconcile or acquire program/outbox locks.

The public Prediction/Pick’Em projection excludes legacy financial fields and does not compute a preview simulation that its transport discards. Simulation remains the client interaction model; official results alone drive windows and awards. Tasks read only the viewer, while the achievement leaderboard reads the full submitted population before top100 plus the viewer's own rank; others' drafts, Qualification display context and unused score payloads are excluded from summary reads. Latest judgement and revision count retain correction history. The read snapshot captures database time; browser clocks remain presentation only. Prediction render failures use the telemetry owner's private fingerprint projection and an explicit retry boundary; primary-ready is recorded beside actual hydrated BET/Pick’Em content, not fallbacks.

BET 排行榜由 `src/lib/bet/free-ranking.ts` 在同一个 read-only repeatable-read 事务载入一次全赛事投票及金融人口，页面 header 复用该快照的当前 wallet/rank。事务后生成收益、命中数和准确率投影，各自复制并赋值 rank/group，保留完整人口资格门槛、并列及筛选后排名语义；单榜 action 复用该 owner。

## Security and operations

- 本地邮箱凭据由 PostgreSQL 管理，会话通过 iron-session cookie 与数据库注册表校验。角色及赛季授权从数据库读取。
- PostgreSQL 在内部网络。业务读写只经 server-only owner，入口负责授权、scope 和最小 DTO。
- 管理 mutation 产生 `audit_logs` 业务审计；runtime logs/traces 由 `src/lib/observability/` 独立拥有。审计列表与详情共用服务端安全投影，只展示 action allowlist 中的字段，不返回 raw meta、设备凭据或内部标识。详情入口重新验证全局/本届管理员身份，并将赛事范围纳入查询；全局列表标注赛事。机器来源通过对应赛事的 Mizar installation 或 DAK pairing 解析，授权身份与设备执行身份分开显示，不推断当次设备操作人；已删除、历史或未支持目标使用明确状态。
- 业务关键 scheduler 由 UTC registry、单 Node 进程调度循环、进程内直接执行的 runner 和有界健康投影组成。自动与超管手动入口复用 runner 并共享任务级互斥。参与者报名恢复复用报名领域的开放规则。
- local / preview / staging / production 的写权限严格分离，见 [`deployment.md`](./deployment.md)。
- 时间持久化使用 UTC；产品展示按约定时区转换。

## Stable code areas

这里只维护长期边界，不列逐文件 inventory：

| 领域                                        | 主要区域                                                                                                                         |
| ------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| Auth / permissions                          | `src/lib/auth/`, auth actions/routes                                                                                             |
| Season contract / templates / compatibility | `src/types/season.ts`, `src/lib/competition/templates.ts`, `src/lib/seasons/compatibility.ts`, `src/lib/seasons/presentation.ts` |
| CS2 map / position catalogs                 | `src/lib/config/cs2-maps.ts`, `src/lib/config/cs2-positions.ts`, `src/lib/maps.ts`                                               |
| Identity / education / competitive          | `src/lib/identity/`, `src/lib/competitive/`, `src/lib/qualification/`                                                            |
| Teams / CompetitionEntry / recruitment      | `src/lib/teams/`, `src/lib/competition-entries/`, `src/lib/recruitment/`                                                         |
| Admin platform operations read model        | `src/lib/admin/platform-operations/`                                                                                             |
| Rivals voting / draft                       | `src/lib/captains/`, `src/lib/draft/`, corresponding actions                                                                     |
| Major prestart / runtime                    | `src/lib/major/`                                                                                                                 |
| Spectator predictions / points              | `src/lib/predictions/`                                                                                                           |
| Match / roster / result                     | `src/lib/matches/`, `src/lib/match-rosters/`, match actions                                                                      |
| Discipline / post-event / awards            | corresponding `src/lib/` domain owners                                                                                           |
| Scheduler / background recovery             | `src/lib/scheduler/`, `src/lib/seasons/registration-recovery.ts`                                                                 |
| Persistence / migration                     | `src/db/schema/`, `drizzle/migrations/`                                                                                          |

需要具体 owner 时先 repository search，再沿 tests 和 callers 确认；不要把本表扩成实时文件清单。

## 指标读取边界

页面和组件消费领域 read model，不直接定义数据库 count/sum/avg/min/max 聚合；`ARCH_PAGE_AGGREGATE` 检查聚合导入及 SQL 模板。相同含义的指标只有一个 owner：正式赛事完成/总场数归 `matches/read-official`，已审核参赛队数归 `competition-entries/counts`，参赛人数的单赛事入口复用批量入口的注册方式规则。选秀形成队伍数、审核通过数、Major 正赛名单人数等不同含义必须保留明确的领域范围，不能用同名函数掩盖差异。UI 搜索结果数量、编辑中选择数及图形宽度属于展示状态，不替代领域事实。

公开赛程的瑞士轮 read model 可复用当前请求已读取的比赛与展示比分，投影前仍按赛事、阶段、StageRun 和 `major_stage` ownership 筛选；管理入口独立读取时沿用相同范围。比赛详情双方名单通过 `match-rosters/read-model` 单语句读取，保留原始名单状态、来源和首发/替补字段；单队 action 复用该 owner。双方赛前地图统计共享地图与 BP 批量读取，每队独立保留历史比赛集合以及 pick/ban 分母。公开统计在 read-only repeatable-read 事务内完成事实与排行榜读取；事务结束后计算结果、分析、纪录与洞察摘要；选手详情、生涯、队伍、地图、阵容和 benchmark 也在快照提交后聚合，复用同一快照内已校验的完整有效名单，避免纯计算继续占用连接。

测试赛保留共用执行流程与显式测试入口；公开正式列表、统计及其地图/BP筛选目录均从正式比赛范围读取。不得把当前晋级名单当成赛事历史范围。
