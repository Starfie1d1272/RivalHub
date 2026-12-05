# 鉴权、权限与 Data API

本文件只描述安全 contract。精确输入、错误码和 transaction 以 auth code/tests 为准；表级访问事实见生成式 [`security/database-access-matrix.md`](./security/database-access-matrix.md)。
数据分类、保留、删除与备份恢复边界由 [`security/data-lifecycle.md`](./security/data-lifecycle.md) 统一定义；失去登录或授权资格不等于个人数据已物理删除。

## Account path

业务账号以 `users.id` 为准。每个登录邮箱在 `auth_credentials` 中持有自己的 bcrypt 哈希。应用通过 `user_identities`、既有兼容字段与归并别名确定 canonical user。归并后的多组活跃凭据可以独立登录。

注册在 `auth_pending_signups` 暂存邮箱和密码哈希。SMTP 邮件送达后，用户主动提交确认，应用在一个 PostgreSQL 事务内消费 Token、创建正式凭据、同步业务身份和签发数据库会话。响应写入 `rivalhub-session` cookie。注册和找回请求统一返回通用提示，邮箱发信共用冷却窗口及每小时五封的上限。

注册、找回密码、已有邮箱重新验证与二级邮箱绑定均使用 `auth_email_tokens`。数据库仅保存 32 字节随机 Token 的 SHA-256 哈希。确认页的 GET 和找回表单的预核验只读取状态，显式提交才会在业务事务中消费 Token。注册链接有效期为一小时，其余三类为 30 分钟。每次改密或重置均校验新密码的 72 UTF-8 字节上限，登录保留历史 bcrypt 截断语义。

Fresh deployment 的 owner bootstrap 只通过 `RIVALHUB_OWNER_EMAIL`：当尚无 `super_admin` 时，该邮箱的正常账号流程可在锁保护下完成首次提权；一旦已有 super admin，此路径失效。

## Authorization

`users.role` 只有 `user` 与 `super_admin`；赛季管理员由 `season_admin_grants` 表达，不是第三个全局 role。

| Guard | Scope |
| --- | --- |
| `requireAuth()` | 当前登录用户允许的 participant 操作 |
| `requireSeasonAdmin(seasonId)` | 指定赛季授权 |
| `requireAdmin()` | super admin 或至少一个 season grant |
| `requireSuperAdmin()` | 全局高权限操作 |

| 能力 | 普通用户 | Season admin | Super admin |
| --- | ---: | ---: | ---: |
| 账户、报名、Team 等参与者操作 | ✓ | ✓ | ✓ |
| 管理获授权赛事的报名、比赛、纪律与赛后 | — | ✓ | ✓ |
| 创建/配置赛事、管理全局用户/机构/邀请码 | — | — | ✓ |
| 查询全局 audit | — | — | ✓ |

解说自助认领和取消使用同一赛事管理资格：本届 season grant 或全局 `super_admin` 均可；超级管理员无需额外的本届授权。解说名单的数据库约束同步校验当前角色/授权，每场最多两人，已提交名单仍需先撤销提交才能更改。

客户端隐藏按钮不构成授权。所有 privileged mutation 必须在服务端重新鉴权，并在适用时写 audit。

后台未登录时返回登录页，登录后进入后台赛事目录。参赛资料流程只携带校验后的本届报名返回路径及可选名单 ID；邮箱票据和归并授权由各自确认入口校验。

Server Action 返回赛事范围的读取 DTO 时，也必须在 action 自身解析赛事公开状态或草稿授权，并确认目标资源属于该赛事；页面 Route 的访问检查不能替代 action 边界的校验。

教育证据是敏感的 server-only 数据。CHSI 与录取通知书提交必须重新验证当前 canonical user、verified email ownership 和 canonical institution；学校邮箱即时认证还必须命中 exact、active、auto-verify 且 `credentialType=student` 的 registry mapping。录取通知书图片只能由提交者经 Server Action 写入 private Storage，普通用户、season admin 和浏览器 Data API 没有 direct Storage 读策略；只有 `super_admin` 能通过受保护的 GET Route Handler 获取 60 秒 signed URL 并重定向至材料。object key、signed URL、原始文件名、图片内容和 CHSI code 不进入 public/client DTO 或 runtime log。人工审核在事务内锁定目标认证，再核对 pending 状态并提交结论与审计；并发审核只能产生一次有效结论。

管理员邀请只给已认证用户授予 `season_admin` scope 或 `super_admin`。invite usage、claim ledger、并发上限和重复领取由 transaction + DB constraint 保护。超级管理员核对目标账号、全局权限和赛事授权后确认撤销。服务端禁止撤销本人，并按事务内读取的当前授权将目标设为普通用户、清除全部赛事授权和记录审计。

系统状态页中的 scheduler health 和“立即运行一次”属于 `requireSuperAdmin()` 保护的 break-glass 能力。人工运行通过 shared scheduler execution owner 调用 canonical runner，并写入 `scheduler.manual_trigger` audit；按钮不是授权边界，也不允许客户端直接调用数据库或 endpoint。

## Session

`rivalhub-session` 保存最小身份信息和随机 session id；每个请求必须同时命中未过期的 `application_sessions` 注册记录及 active user。有效期 30 天，旧版本没有 session id 的 cookie 一律要求重新登录。读取不沿 merged alias 继承身份；当前邮箱、role 和 season grants 从数据库读取，权限撤销仍独立于登录撤销生效。React cache 只复用当前请求的认证快照，不跨请求缓存。canonical `getUserSession` 在 cookie 解密前等待 `connection()`：启用 Partial Prefetching 时 `cookies()` 可在 session App Shell 预渲染中解析，但解密的过期时钟及后续认证状态必须在真实请求阶段运行。公开壳与 public cache 继续独立；不缓存 session 过期结论，也不依赖父 layout 的等待来约束并行渲染的子页面。

| 操作 | 会话结果 |
| --- | --- |
| 主动退出 | 删除当前注册记录；复制的同一 cookie 也失效，其它登录保留 |
| 改密、找回、撤销备用登录凭据 | 撤销该 canonical user 的全部应用会话，要求重新登录 |
| 账号归并 | 双方全部旧会话失效；重新证明凭据后才能登录保留账号 |
| 管理员强制退出 | 经 `revokeUserSessions`、`requireSuperAdmin` 与 audit 撤销目标的全部应用会话 |
| 修改角色、赛季授权、领取邀请码 | 后续请求读取最新权限，不补发登录会话 |

撤销备用邮箱前，确认窗口展示所选邮箱及该账号的全设备退出影响。旧应用会话在下一次服务端校验时失效。事务已完成但当前页面尚未退出时，界面提示用保留的邮箱重新登录。撤销结果尚未确认时，先核对绑定状态再继续。

`src/lib/auth/session-registry.ts` 是唯一注册/校验/撤销 owner。颁发与撤销按 user row lock 串行；密码校验前从数据库获取 authentication start timestamp，注册时与持久化撤销边界比较，避免旧登录请求在撤销后补发会话。时间比较留在 PostgreSQL，不将微秒精度降为 JavaScript Date 毫秒。注册时按用户清理过期记录，退出和全撤销直接删除对应记录。`user_sessions` 仅是在线心跳表，不承担认证。

改密根据当前会话登录的凭据核验原密码，找回通过 Token 证明邮箱归属。未验证的存量邮箱在找回时确认归属并设置新密码。密码写入、相关邮件凭据失效、canonical user 的全会话撤销与审计在同一事务提交。Cookie 在提交后清除。灾难恢复切换前必须轮换 `ADMIN_SESSION_SECRET` 并清理恢复出的邮件 Token 与待注册记录。

## Data API baseline

业务数据库默认 **server-only**。应用自有业务表启用 RLS，并撤销 `anon`、`authenticated` 和 PUBLIC 的直接授权。公开比赛直播通过应用 HTTP 读取进程内快照。

如果未来新增 direct Data API 或 Realtime surface，同一变更必须同时定义：

1. 实际 browser consumer；
2. 最小 `GRANT`；
3. 对应 RLS policy/publication；
4. 一致性与授权语义；
5. 允许与拒绝路径测试；
6. database access matrix 更新。

不得先在客户端接表、再把权限治理留作后续工作。

## Secrets

- `SMTP_USER`、`SMTP_PASS`、`ADMIN_SESSION_SECRET` 和 Turnstile secret 只在服务端使用。
- `/api/cron/<job-key>` 仅接受调度循环生成的进程内 bearer 凭据。超级管理员通过受保护的 Server Action 手动执行，系统记录执行审计。
- `scheduled_job_health` 是 server-only 的有界当前投影，默认 RLS deny 且撤销 `anon`/`authenticated` grants；不提供浏览器 Data API 或 Realtime surface。
- secret 不进入 `NEXT_PUBLIC_*`、Client props、Issue/PR、fixture 或日志。
- Preview persona password 是公开的 disposable fixture credential，不属于 secret contract；具体账号和统一密码由 [`operations/preview-mirror.md`](./operations/preview-mirror.md) 维护。
- recovery/signup/token、Cookie、Authorization 和教育证据遵守相同的默认敏感边界。
- runtime 日志的脱敏与安全序列化见 [`operations/observability.md`](./operations/observability.md)。

## Preview personas

Preview 仍沿用独立数据库隔离约束。旧镜像工具生成的 Supabase persona 供旧认证路径使用。本地认证构建需要在目标实例准备对应的本地测试凭据。公开 fixture 密码由 [Preview Mirror](operations/preview-mirror.md) 维护。

## 在线活跃状态

`src/actions/online.ts` 的单一 `heartbeatOnline()` 每次从当前服务端 session 校验账号，客户端不能指定身份；匿名请求只读取人数，不登记匿名标识。浏览器只在页面可见时发送，失败隐藏旧计数，重新可见立即刷新。

正式 Linux launcher 明确启用 `RIVALHUB_PRESENCE_MODE=single-process`：进程内共享有界状态按账号去重，页面每分钟心跳，近两分钟内有心跳的登录账号计入人数。它是最近活跃估计，不代表实时 TCP 连接或当前正在操作；多个标签页/设备共用一个账号只计一次。进程重启后随心跳恢复，页面悬挂、网络中断或退出后的旧活动至多保留两分钟。若扩为多个 Node worker/副本，必须先替换共享状态 owner；进程状态不能跨实例汇总。

PostgreSQL `user_sessions.last_active_at` 继续保存最近活跃检查点，每账号最多五分钟更新一次，支撑后台 24h/7d/30d 活跃统计，时间精度沿用五分钟心跳口径；没有新增历史轨迹或 timer 写入。并发标签页共享在途写入，失败不标记检查点成功，下次重试。身份校验仍按每次请求执行，不复用鉴权缓存。其它 launcher 默认使用同一个 action 的五分钟 PostgreSQL fallback，不使用跨实例内存计数。UI 提示明确当前统计窗口。
