# RivalHub 自托管

RivalHub 在一台主机运行三个 Compose 服务。Caddy 接收公网 80/443 并管理 TLS。单个 Next.js standalone 进程服务页面、认证、Mizar/DAK 和定时任务。PostgreSQL 17 保存全部业务数据，包括附件字节、本地认证和 Demo 数据。PostgreSQL 只在内部网络可达。一个数据库卷保存业务数据，Caddy 的两个卷保存证书和配置状态。

## 首次安装

1. 获取与 OCI 镜像对应的源码版本。安装支持 `docker compose up --wait` 的 Docker Compose，配置域名 DNS 和入站端口。
2. 将 [`.env.example`](../.env.example) 复制为 `.env`，设置域名、独立的数据库管理员和应用口令、会话密钥。三项密钥分别用 `openssl rand -hex 32` 生成。设置 `RIVALHUB_OWNER_EMAIL`，并配置 SMTP 供确认邮箱和重置密码。
3. 设置 `RIVALHUB_IMAGE` 为 [发布流程](operations/release.md) 给出的 `ghcr.io/...@sha256:...`，将 `RIVALHUB_PULL_POLICY` 设为 `always`。GHCR 私有包需先登录。使用本地构建时，沿用示例的 `build` 设置。
4. 启动 PostgreSQL，由初始化脚本将数据库和 `public` schema 的所有权交给受限的 `rivalhub` 登录角色。新装执行下方迁移。恢复备份时按 [恢复手册](operations/disaster-recovery.md) 将备份还原到空库，备份已含迁移账本。

```sh
docker compose up -d --wait postgres
docker build --target dependencies -t rivalhub-migrate:local .
RIVALHUB_DB_PASSWORD="$(docker compose exec -T postgres printenv RIVALHUB_DB_PASSWORD)" \
  docker run --rm --network rivalhub_database -e RIVALHUB_DB_PASSWORD rivalhub-migrate:local \
  pnpm exec tsx scripts/db/canonical-migrate-cli.ts scripts/db/self-hosted.config.ts drizzle/migrations
docker compose up -d --no-build --wait
```

本地构建改用 `docker compose up -d --build --wait`。自定义项目名时，迁移容器使用 `<project>_database`。升级前先备份、检查迁移风险，然后用候选镜像对应的源码运行迁移。迁移不兼容旧应用时，先停止应用并安排停机窗口。

通过 Caddy 访问 `/api/health` 确认 HTTP 存活。逐项验证登录与邮件、比赛页面、资产读取和管理员任务健康。启用发布标记的镜像可通过 `/api/system/release` 核对构建时的 tag 和 commit。

## 环境隔离

本地和 CI 使用独立 PostgreSQL，生产使用独立 Compose 项目、数据卷和凭据。数据库工具使用 [共享连接策略](../src/db/postgres-connection.ts)。仅 loopback 或 Compose 内部的 `postgres` 主机允许明文，外部数据库连接校验 TLS 和主机身份。远程写入工具需要显式声明目标、确认连接地址并开启对应目标的写入授权。

SMTP 负责账号邮件。R2 保存异地密文备份。Steam、OCR、Turnstile 和 Cloudflare Worker/D1 产品遥测按实例需要启用，配置见 `.env.example`。

## 从 Supabase 切换

旧账本与新 Baseline 分属两个安装世代。经独立获批的切换将兼容的业务数据导入已准备的新库，停掉源实例的写入和定时任务，并在目标停服期间运行两个一次性迁移。

- `pnpm db:migrate-stored-assets --apply` 导入历史对象，重建业务引用。
- `pnpm db:migrate-auth-identities --dry-run` 对账。冲突归零后执行 `pnpm db:migrate-auth-identities --apply`，核对回读的 `verified` 与 `expected`。

一次性迁移的参数和输入以 [附件脚本](../scripts/db/migrate-stored-assets.ts) 与 [认证脚本](../scripts/db/migrate-auth-identities.ts) 为准。切换时轮换 `ADMIN_SESSION_SECRET`，确认至少一个现有账号可登录、邮件和附件可读。已确认的活跃账号可沿用原密码。未确认邮箱的活跃账号走邮件找回。封禁、软删除或缺少可用邮箱的账号按迁移摘要核对撤销状态。

## 定时任务

`src/lib/scheduler/definitions.ts` 拥有 UTC 时刻表和健康窗口。单个 Node 进程启动后，根据 `scheduled_job_health` 补跑最近一次缺失执行。自动任务经过进程内凭据和 loopback 请求调用现有 runner。超级管理员手动执行同一 runner，并写入审计。隔离恢复和演练用 `RIVALHUB_SCHEDULER_ENABLED=0`。

继续阅读 [发布](operations/release.md)、[数据库迁移](operations/database-migrations.md)、[备份恢复](operations/disaster-recovery.md) 和 [本地开发](operations/local-development.md)。
