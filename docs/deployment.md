# RivalHub 部署与环境边界

本文件定义稳定环境模型；具体命令见 [`operations/`](./operations/)。RivalHub 2.x 优先服务官方实例，不承诺第三方 production self-hosting。

## PostgreSQL TLS

应用从 `DATABASE_URL` 懒加载进程级 PostgreSQL 池。运行时和 Node 数据库工具统一使用 `src/db/postgres-connection.ts` 校验证书及主机名，信任 Node 的默认 CA 和现有 Hosted Supabase 公共 CA。旧连接串的 `sslmode=require` 也执行完整校验。loopback 默认允许明文，Compose 内网服务 `postgres` 通过 `sslmode=disable` 明确选择明文。更新连接配置后重启应用进程。

Hosted Production 和 Preview 运维入口仍独立校验各自的数据库目标及 Pooler 端口。

Recovery 使用 Supabase CLI 的 canonical dump filters，但该 CLI 模板不会传播 URL SSL 参数，因此 `scripts/db/recovery/verified-dump.ts` 在 disposable PostgreSQL 17 client container 内显式设置 `PGSSLMODE=verify-full` 与同一公开 CA。无需维护额外 DB password/CA secret，也不修改 operator 全局 trust store。

Provider SSL enforcement 是独立的第二阶段：先验证 Preview/runtime/tools/backup 兼容并发布，再在 Dashboard 受控启用，随后核验连接、scheduler、full backup。启用可能导致短暂数据库重启；不能用 enforcement 开关代替客户端身份校验。

## Environments

| 环境 | 用途 | 写入边界 |
| --- | --- | --- |
| local | 开发、migration replay、integration、E2E | 只允许 loopback Local Supabase/PostgreSQL |
| preview | PR / branch 应用预览 | 只写入可重置的 `rivalhub-dev`，永不获得 production credential |
| staging | 远程 migration/schema rehearsal | 仅受保护 workflow |
| production | 正式赛事与真实用户 | 仅正式 release path |

核心原则：**Preview ≠ staging authorization；main merge ≠ production deployment。**

## Release identity

`main` 是唯一长期 releasable trunk；不可移动的 `vX.Y.Z` tag 才是 shipped production identity。正式发布在验证 exact tag SHA 拥有成功的 canonical CI 证据后，围绕同一个 tag commit 按 Release Plan 选择性完成 DB-only 或 release-time Storage mutation 所需的 full checkpoint、DB-only migration rehearsal、production migration/verify、Linux production 包构建与安装、应用 smoke、canonical domain smoke 与 GitHub Release；失败时重试同一安全步骤，不移动已公开 tag。

Production 对外提供 public、no-store 的 `/api/system/release` read-back endpoint，只返回 deployed `releaseTag` 与 `releaseCommit`；受保护 backup runner 以该响应作为 production source identity，并在本地 checkout 验证 tag 到 commit 的关系。

执行流程见 [`operations/release.md`](./operations/release.md)。

## Supabase API credentials

Hosted 公开客户端仅读取现代 `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`；服务端特权客户端仅读取现代 `SUPABASE_SECRET_KEY`，缺失或 key 类型不匹配时拒绝启动。secret 只能留在服务端，不能配置到任何 `NEXT_PUBLIC_*` 变量。Local Supabase adapter 将官方工具输出的 JWT-shaped keys 映射到这两个变量，仅在 loopback URL 下接受。`public-config.ts` 在请求时读取应用 origin、Supabase 公开 origin/key、Turnstile site key 和邮件重发间隔。页面只向客户端传递这些公开字段。

新版 API key 是 opaque credential，不能当作用户 JWT 放入 `Authorization: Bearer`；SDK 负责 API key 传输，已认证请求使用真实用户 access token。`SUPABASE_JWT_SECRET`（自定义 Realtime JWT 签名）独立于 API key。本地验证和恢复入口覆盖或清除继承的 hosted keys，始终使用已校验目标自己的凭据。

代码兼容不等于完成生产轮换。目标环境应先配置新 key，重新构建并验证 Auth、Storage、Realtime 和定时任务，再决定撤销旧 key；正式切换遵循 release procedure。

## Database authority

- `src/db/schema/`：当前应用 schema；
- `drizzle/migrations/`：active migration ledger；
- `drizzle/legacy-migrations/`：历史只读；
- `pnpm db:push`：禁止。

RLS、GRANT、trigger、policy、backfill 和 custom SQL 都进入 active migration。schema evolution 默认遵守 expand → deploy → contract；会破坏上一稳定应用兼容性的 cleanup 必须等待旧 owner 不再被 shipped version 依赖。

队标、公开赛事图片与教育凭证存放在 PostgreSQL 的 `stored_assets`。从旧 Supabase 实例切换时，先对目标库应用 Drizzle 迁移，再按[资产迁移流程](operations/database-migrations.md#旧-storage-资产切换)导入仍被业务引用的对象，最后启动新版应用。

迁移开发见 [`operations/database-migrations.md`](./operations/database-migrations.md)。

## Remote write policy

远程写入必须同时具备：

1. 明确 target environment；
2. 受保护 workflow/environment；
3. canonical wrapper 的 fail-closed target 校验；
4. 显式 remote-write authorization；
5. 固定 migrate/verify/deploy/smoke 顺序。

普通本地 shell、Preview、Dashboard 手工 patch 或裸 Drizzle CLI 都不是 production/staging write path。本地工具也不能从 `.env.local` 静默 fallback 到远程数据库。

## 单机 Compose

[Compose](../compose.yaml) 启动 Caddy、单个 Next.js standalone 应用和 PostgreSQL 17。Caddy 接收公网 80/443 并自动管理 TLS，PostgreSQL 独占内部数据库网络。系统保留一个数据库数据卷和两个 Caddy 状态卷。应用以非 root 用户运行，容器的 `/api/health` 检测 HTTP 存活。通过登录、比赛页和管理员定时任务状态确认业务就绪。

在实例目录将 [`.env.example`](../.env.example) 复制为 `.env`，填写域名、独立的数据库口令和会话密钥。配置 `SMTP_HOST`、`SMTP_PORT`、`SMTP_SECURE`、`SMTP_FROM` 及邮件中继需要的 `SMTP_USER`、`SMTP_PASS`。邮件链接使用实例的 `NEXT_PUBLIC_APP_URL`。首次创建数据卷时，PostgreSQL 初始化脚本创建应用登录和当前 Drizzle 链所需的角色，并将 `public` schema 所有权授予 `rivalhub`。已有数据卷如需补齐权限，在确认目标库后由数据库管理员在 `rivalhub` 库执行 `ALTER SCHEMA public OWNER TO rivalhub;`。将已有数据还原到空库，或通过同一源码版本的构建阶段执行 active Drizzle migrations：

```sh
docker compose up -d --wait postgres
docker build --target build -t rivalhub-migrate:local .
RIVALHUB_DB_PASSWORD="$(docker compose exec -T postgres printenv RIVALHUB_DB_PASSWORD)" \
  docker run --rm --network rivalhub_database -e RIVALHUB_DB_PASSWORD rivalhub-migrate:local \
  pnpm exec tsx scripts/db/canonical-migrate-cli.ts scripts/db/self-hosted.config.ts drizzle/migrations
docker compose up -d
```

使用自定义 Compose 项目名时，将迁移容器的网络改为该项目的 `<project>_database`。升级前先按对应版本检查迁移风险并备份。使用预构建镜像时，将 `RIVALHUB_IMAGE` 设为不可变镜像引用、`RIVALHUB_PULL_POLICY` 设为 `always`，并用 `docker compose up -d --no-build` 启动。迁移使用与镜像对应的源码。备份与恢复见 [单机 Compose 恢复](operations/disaster-recovery.md#单机-compose)。

### 导入 Supabase Auth 凭据

迁移到包含现有 RivalHub 用户及身份数据的自托管库时，先应用 `0118_local_auth.sql`。在切换窗口停止源端身份写入，保持目标应用停止，向一次性脚本注入只读源库连接 `RIVALHUB_AUTH_SOURCE_DATABASE_URL` 和自托管目标库连接 `DATABASE_URL`。

```bash
pnpm db:migrate-auth-identities --dry-run
pnpm db:migrate-auth-identities --apply
```

用 dry run 对照切换时的源账号总数、哈希数、业务绑定数及各类状态。所有冲突计数归零后再执行 apply，确认回读摘要中 `verified` 等于 `expected`。相同数据再次执行时新增数为零。目标已有变化时脚本报告冲突并保留目标记录。

已软删除、仍在封禁期或缺少可用邮箱的源记录保留 UUID 和原始哈希，并标为 `revoked`。没有可用邮箱的记录使用保留的 `auth-migration.invalid` 地址。脚本统计仍在封禁期的记录，有限期封禁在本地库保留为撤销状态，按原封禁期限核对后再恢复。业务身份归并沿现有 alias 链解析，迁移脚本只写 `auth_credentials`。

切换时轮换 `ADMIN_SESSION_SECRET`。已确认且持有有效密码的活跃凭据可沿用原密码登录。尚未确认邮箱的活跃账号通过找回密码确认邮箱并设置密码。

## Scheduler boundary

单个 Node.js 生产进程通过 Next.js instrumentation 启动调度循环。`src/lib/scheduler/definitions.ts` 维护 9 个任务的 UTC cron 和各自的健康窗口。任务在启动时根据 `scheduled_job_health` 补跑最近一次已到期但尚无成功记录的执行，随后在 UTC 分钟边界调度。教育凭证清理每天北京时间 06:00 执行。

调度器使用进程内生成的凭据，经 `127.0.0.1:$PORT` 访问 `/api/cron/<job-key>`，在 Next.js 请求上下文中调用现有 runner 并执行缓存失效。超级管理员可在后台手动执行同一 runner，写入审计记录。自动和人工执行共享进程内的任务级互斥。自动派发遇到 HTTP 5xx、连接失败或超时，在接下来的分钟 tick 最多重试 3 次。

隔离恢复或演练时可设置 `RIVALHUB_SCHEDULER_ENABLED=0` 暂停自动运行。由旧 Supabase 实例切换前，停止旧部署的调度入口和数据库中的 RivalHub 命名任务，排空执行中的任务后再启动新实例。启动后检查管理员设置中自动运行的开始及成功时间，并核对任务日志。

参与者在报名页看到“已到开放时间但 canonical opening fact 尚未落库”时，页面只触发一次受保护的 recovery Server Action。真正的 `registrationOpenedAt` 物化、重读和后续报名写入仍在同一 transaction owner 中完成。GET/RSC 本身不执行 mutation。

## Operations

- 本地环境：[`operations/local-development.md`](./operations/local-development.md)
- migration：[`operations/database-migrations.md`](./operations/database-migrations.md)
- staging：[`operations/staging.md`](./operations/staging.md)
- release：[`operations/release.md`](./operations/release.md)
- Supabase 新组织迁库：[`operations/supabase-relocation.md`](./operations/supabase-relocation.md)
- Linux 应用托管与 Preview 备用机：[`operations/standby.md`](./operations/standby.md)
- 测试证据：[`testing.md`](./testing.md)

provider project ID、host、secret 和 workflow 具体实现由受保护配置/代码拥有，不在本文件复制。

## Preview 数据边界

Preview 固定使用可牺牲、可重置的 `rivalhub-dev`。它拥有正常的 dev 写入体验，却永不连接或持有 production DB/Auth/Storage/provider credential。该环境由 production 派生的脱敏快照定期恢复基线，不使用 #569 的正式 R2 DR artifact；详见 [Preview 脱敏镜像运行手册](./operations/preview-mirror.md)。

官方 Hosted production 与 Preview 的公开目标由 `src/lib/runtime/official-deployment-profile.mjs` 维护；数据库、备份、发布及 cron 消费此 profile 并保留各自的目标、环境隔离和 TLS 校验。它不是自托管配置接口；通用工具的显式输入与独立校验仍按其操作契约执行。profile 只包含公开值，不包含凭据。
