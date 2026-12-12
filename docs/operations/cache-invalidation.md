# 公共缓存失效合同

共享 owner 是 `src/lib/cache/tags.ts`、`src/lib/cache/life.ts` 与 `src/lib/revalidation.ts`。领域 mutation 提供已提交的真实变化；Server Action 与 Route Handler 的 entrypoint 在提交后调用失效，再做可失败的响应投影。stale/idempotent/响应失败不代表没有提交。权限与 public membership 仍在缓存外 fresh 校验，私有余额、选择和管理员 DTO 不进入共享公共缓存。

## 读写分级

强一致读路径直读 PostgreSQL，不进入跨请求缓存：统计与公开资料中的选手名称按 UUID 批量直读（`src/lib/stats/public-player-labels.ts`），账号归并、昵称修改和 Steam 资料刷新后下一次读取即为新值。

其余公开聚合读路径使用框架标准的 `"use cache"`（进程内 handler，重启清空，实例间不共享），不引入 Redis 或自建缓存层。仓库不导入 `next/dist/*` 等框架私有模块；仓库只有 `next/cache`、`next/navigation` 等公开接口。

每处保留的缓存都声明有界 `cacheLife`，上界是仅由后台任务写入时的陈旧兜底：

| 读模型                                                            | stale / revalidate / expire（秒）              | 缓存依赖                                                          |
| ----------------------------------------------------------------- | ---------------------------------------------- | ----------------------------------------------------------------- |
| 平台/赛事统计、选手生涯与 benchmark、队伍详情、单场表现、阵容风格 | `PUBLIC_STATS_CACHE_LIFE` = 30 / 60 / 600      | 平台统计 tag；赛事统计 tag 与跨赛事身份 tag；单场表现使用比赛 tag |
| BET 公共统计、赛事公开赛果                                        | 0 / 60 / 600                                   | 单赛事 BET、公开 season、赛事统计 tag 与跨赛事身份 tag            |
| 首页                                                              | 60 / 300 / 900                                 | 首页 tag 与公开赛事目录 tag                                       |
| lineup comparison                                                 | 60 / 600 / 3600                                | key 含事务内推进的公开总体 revision                               |
| 赛前分析                                                          | 0 / 60 / 120                                   | 对应比赛                                                          |
| 公告、赛季公开信息、公开选手列表                                  | `minutes` = 300 / 60 / 3600                    | 公告、赛季信息与 public player tag                                |
| Public Data API v1                                                | `seconds` = 30 / 1 / 60；Dataset 0 / 300 / 300 | 对应公开读模型 tag；ETag 与条件请求契约不变                       |
| 竞赛目录                                                          | 60 / 3600 / 86400                              | 公开竞赛目录 tag                                                  |
| 公开赛季列表                                                      | `seconds` = 30 / 1 / 60                        | 公开赛季目录 tag                                                  |
| 生产 Bilibili 接口                                                | 0 / 300 / 301 与 0 / 60 / 61                   | 无 tag                                                            |

预设数值以锁定的 Next 16.5.0 为准（`node_modules/next/dist/server/config-shared.js` 的 `cacheLife` profile）。

Public API 外层 `"use cache"` 响应（`readDataset`、`readMatch`、`readPlayerStats`）中的选手展示名称在填充时按 UUID 直读 PostgreSQL，随后随该响应的 `cacheLife` 窗口有界陈旧。昵称或身份变化不为此重算整份 Dataset，也不重新引入高基数名称 tag。`src/app/rules/page.tsx` 使用框架默认 `"use cache"` 而不声明 `cacheLife`，属于随镜像发布的不可变内容例外。

前台写入在提交后立即失效对应 tag：Server Action 用 `updateTag`，Route Handler 用 `revalidateTag(tag, { expire: 0 })` 或 `"max"`。调度器及其下层服务不调用任何需要 Next 请求上下文的缓存 API；MVP 结算、统计投影补建、BP 超时、自动判负、选秀/报名截止和 Steam 资料刷新等后台写入产生的陈旧，由上表的上界约束。

## 消费者和事实边界

| 读模型                                       | 缓存依赖                                                                                                                       | 必须保留的 fresh 边界                                                      |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------- |
| 平台/赛事统计、地图/选手/队伍详情与 MVP 摘要 | 平台使用平台统计 tag，赛事使用赛事 tag 与跨赛事身份 tag，单场表现使用比赛 tag 与跨赛事身份 tag；公开范围及投影版本进入对应 key | 公开赛事/entry 可见性；统计只使用 canonical 当前证据及冻结人口             |
| career、benchmark、lineup style              | 全局统计安全 tag                                                                                                               | 身份归属、完整历史人口与当前证据选择                                       |
| lineup comparison                            | 事务内推进的公开总体版本；固定 cutoff 和必要的比赛排除进入 key                                                                 | 比赛与公开权限 fresh 校验；总体回填在同一只读快照校验采纳 Demo、名单与身份 |
| BET 公共池与免费预测支持率                   | 单赛事 BET、公开 season、赛事统计 tag 与跨赛事身份 tag                                                                         | 每次请求的个人资金/选择、准入、封盘与事实签名；草稿不共享                  |
| 进行中 BP 房间                               | 无跨请求共享 room cache；no-store transport                                                                                    | fresh 权限、DB 时钟、revision、实际 lineup 与命令状态                      |
| 公共玩家资料                                 | public player tag                                                                                                              | viewer overlay、资格与当前身份授权                                         |
| 统计里的玩家名称                             | 无；每次按 UUID 批量直读 PostgreSQL                                                                                            | 昵称、完美昵称与 Steam 昵称的当前值                                        |

不按页面名称推断依赖：统计中的 veto reader 限定 finished；BET 公共 snapshot 则确实消费进行中 BP 的支持率和市场事实。lineup/appeal 等已证明无地图目录变化的 BP 变化豁免历史统计重建时，BET tag 仍必须立即过期。`veto` 旧 receipt 同时包含普通步骤与 map-plan 完成/重建；后者改变 scheduled/in_progress 地图目录及统计 selection/options，因此仍走宽失效。只有 locks canonical owner 明确产生的 veto_step 表示普通非地图计划步骤；map_plan、旧 veto 和未知事实始终宽失效，混合事实采用并集，不能用不存在 map_plan 来推断旧 veto 等同 veto_step。不能仅凭 finished veto reader 推断全部统计消费者只依赖完赛事实。

## Mutation 合同

`src/lib/matches/projection-invalidation/` 负责已提交比赛事实的提交后扇出，前台写入口共用同一份失效计划。只有 `changed` 的 receipt 触发失效：按比赛当前的 slug 与状态规划范围，再失效比赛、赛事、平台统计与 BET 依赖；no-op reconcile 不冲刷共享缓存。Server Action 用 `updateTag`，Route Handler 用 `{ expire: 0 }。

失效在提交后尽力执行，不持久化待办。扇出失败向调用方报告：HTTP/Action 入口记录 `match.veto.invalidation_failed` 并照常返回已提交的回执与房间投影；漏掉的失效由上表的有界 `cacheLife` 自愈。BP 房间不暴露缓存同步状态，前端不为此轮询。

同值保存、审核时间戳及等价的统计传输 sidecar 不触发 lineup 总体版本推进。赛果、正式名单、地图、Demo 采纳、统计投影与已核实记分板在事务内直接推进 `lineup_population_state.revision`（仅完赛且非测试、非草稿赛事的比赛计入）；BP 会话与步骤变化不推进。

单场结果、赛事及平台的统计依赖按范围显式传入。跨赛事身份修改使用全局身份 tag；公开范围由读入口 fresh 校验。普通 season/page 刷新仅更新展示。进行中的 BP 会继续立即过期对应赛事的 BET；仅 lineup、appeal 和普通 veto step 的开赛前及直播变化保留历史统计。旧或未知类别保守处理。

公开统计和荣誉 DTO 通过显式、带类型的展示投影指定选手字段，按 UUID 一次批量读取 Steam 昵称、站内昵称与完美昵称。头像和资料链接通过个人资料缓存更新。Steam 身份绑定、退役和账号归并保留跨赛事统计失效。队伍名称仅刷新其变更的 active entry 和平台展示。

## 测量边界

`"use cache"` 函数调用不是已知 miss；真实填充 body 内的 span 可以表示 fill，但外层调用减 fill 不能直接当 hit（存在并发合并）。缓存命中、填充和驱逐只从框架公开的调试输出观察，不依赖框架内部 handler，也不作为可公开生产遥测。缓存对象、序列化峰值和共享连接预算须在集成混合负载中量测后决定是否调整基础设施。
