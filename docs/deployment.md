# RivalHub 自托管部署指南

> 第一次部署网站、还不熟悉服务器、域名或 Docker？建议先看 [零基础高校办赛自托管教程](getting-started-self-hosting.md)。

RivalHub 采用单机三容器架构（Caddy + Next.js 应用 + PostgreSQL 17）。Caddy 负责 80/443 HTTPS 反代，RivalHub 运行单个独立进程，PostgreSQL 仅在 Docker 内网中运行，统一存放业务数据、本地账号凭据和图片附件。数据卷包含 1 个数据库卷和 2 个 Caddy 证书/配置卷。

## 首次安装

1. **准备主机与部署文件**
   在 Linux 主机上安装 Docker 和支持 `up --wait` 的 Docker Compose，把域名解析到本机并开放 80/443 端口。从仓库获取同一发布版本的 `compose.yaml`、`Caddyfile`、`.env.example` 与 `scripts/ops/`（直接 `git clone` 即可，保留相对路径）。

2. **创建并填写 `.env`**
   从模板复制一份仅当前用户可读的 `.env`：

   ```sh
   umask 077
   cp -n .env.example .env
   ```

   按注释填写站点域名（`RIVALHUB_DOMAIN`）、首个超级管理员邮箱（`RIVALHUB_OWNER_EMAIL`）、发信邮箱配置（`SMTP_*`），并用 `openssl rand -hex 32` 分别随机生成以下 3 项：
   - `POSTGRES_PASSWORD`：PostgreSQL 超级管理员密码（仅容器初始化使用）
   - `RIVALHUB_DB_PASSWORD`：RivalHub 应用专用的受限数据库账号密码
   - `ADMIN_SESSION_SECRET`：用于加密浏览器登录 Cookie 的应用会话密钥

   预构建镜像支持 `linux/amd64`。快速安装默认拉取公开的 `ghcr.io/starfie1d1272/rivalhub:latest`。从 `v2.28.0` 起，每个正式 [GitHub Release](https://github.com/Starfie1d1272/RivalHub/releases) 都会附上不可变镜像 digest，生产环境建议将对应版本的 `ghcr.io/...@sha256:...` 写入 `RIVALHUB_IMAGE`，并配合同一版本的部署文件使用。

3. **拉取镜像、初始化数据库并启动**
   PostgreSQL 首次启动时会自动创建受限的 `rivalhub` 角色并授予数据库所有权，随后通过发布镜像内置的 `/app/migrate.cjs` 完成建表与迁移：

   ```sh
   docker compose pull &&
     docker compose up -d --pull never --wait postgres &&
     docker compose run --rm --no-deps --pull never rivalhub node /app/migrate.cjs &&
     docker compose up -d --no-build --pull never --wait
   ```

   迁移与启动均复用刚拉取的本地镜像；如果迁移失败，命令会立刻停止，不会启动新应用。如果是从已有加密备份恢复，请直接按 [空卷恢复](operations/disaster-recovery.md#恢复) 操作。

4. **检查服务与初始化管理员**
   将下方域名替换为你的实际域名，确认健康检查与版本信息返回正常：

   ```sh
   origin=https://match.example.org
   curl --fail --silent --show-error "$origin/api/health"
   curl --fail --silent --show-error "$origin/api/system/release"
   ```

   接着打开站点，使用 `.env` 中的 `RIVALHUB_OWNER_EMAIL` 注册并完成邮箱验证（实例尚无超级管理员时会自动授予超级管理员权限），顺手检查发信、比赛页面、图片读取以及后台定时任务状态。

### 复用宿主机已有 Caddy

如果宿主机本身已经跑了 Caddy（例如同一台服务器反代了多个服务），将同一版本的 `compose.host-caddy.yaml` 放在 `compose.yaml` 同级目录，启动前在 `.env` 中加入：

```dotenv
COMPOSE_FILE=compose.yaml:compose.host-caddy.yaml
```

该覆盖配置会关闭内置 Caddy 容器，并将应用绑定到 `127.0.0.1:3000`（需要 Docker Engine 28+ 以确保回环端口隔离，且宿主机 3000 端口未被占用）。如果之前已经启过内置 Caddy，切换前先执行 `docker compose stop caddy`。

在宿主机的 Caddyfile 中添加站点配置并重载 Caddy。务必保留 `header_up X-RivalHub-Client-IP {http.vars.client_ip}`，RivalHub 依靠该请求头执行按客户端 IP 的认证限流：

```caddyfile
match.example.org {
	respond /api/cron/* 404
	encode zstd gzip
	reverse_proxy 127.0.0.1:3000 {
		header_up X-RivalHub-Client-IP {http.vars.client_ip}
	}
}
```

宿主机 Caddy 同时复用仓库 [`Caddyfile`](../Caddyfile) 的 `handle_errors` 配置，使应用升级期间无法连接上游时，`/api/public/*` 返回带 `Retry-After` 的 `503 application/problem+json`。如果站点使用静态维护页，在维护路由中对该路径先执行 `error /api/public/* 503`，由同一错误处理块响应。

配置好 `.env` 中的 `COMPOSE_FILE` 后，后续在实例目录直接执行常规的安装、升级、备份和恢复命令即可，Compose 会自动沿用宿主机反代模式。

### 从源码构建本地镜像

如需在拥有完整源码的主机上自行构建测试镜像，先在 `.env` 中指定本地镜像名并关闭自动拉取：

```dotenv
RIVALHUB_IMAGE=rivalhub:local
RIVALHUB_PULL_POLICY=never
```

然后构建、迁移并启动：

```sh
docker compose pull --ignore-buildable &&
  docker compose build rivalhub &&
  docker compose up -d --pull never --wait postgres &&
  docker compose run --rm --no-deps --pull never rivalhub node /app/migrate.cjs &&
  docker compose up -d --no-build --pull never --wait
```

## 日常升级

1. 查看目标版本的 Release 说明与迁移变更，先做一次加密备份并记下当前正在运行的镜像 digest。如果包含不兼容旧应用的数据库变更，建议先安排简短维护窗口。
2. 将 `.env` 中的 `RIVALHUB_IMAGE` 更新为新版本 digest，保持 PostgreSQL 运行，依次拉取镜像、停应用、跑迁移并重建应用容器：

   ```sh
   docker compose pull rivalhub &&
     docker compose stop rivalhub &&
     docker compose run --rm --no-deps --pull never rivalhub node /app/migrate.cjs &&
     docker compose up -d --no-deps --no-build --pull never --wait rivalhub
   ```

3. 如果本次升级修改了 `Caddyfile`：
   - 使用内置 Caddy 的实例重建一下 Caddy 容器：
     ```sh
     docker compose up -d --no-deps --no-build --pull never --wait --force-recreate caddy
     ```
   - 使用宿主机 Caddy 的实例更新站点配置后重载宿主机 Caddy 即可。
4. 按首次安装的验收命令检查 `/api/health` 与 `/api/system/release`。如遇异常或需要回退，参考 [数据库迁移手册](operations/database-migrations.md) 与 [发布回退流程](operations/release.md#3-部署与回退)。

## 从旧版 Supabase 切换

适用于将旧版托管在 Supabase 上的生产数据一次性迁移到自托管 PostgreSQL 17：

1. **冻结旧环境并初始化目标库**
   在切换窗口停止旧实例的写入与定时任务，做好数据库与 Storage 备份。目标主机从全新空卷起步，先在 `.env` 中设置 `RIVALHUB_SCHEDULER_ENABLED=0`，只启动 PostgreSQL 并执行镜像内迁移，建立好 Baseline 表结构与账本。
2. **导入业务数据**
   按提前在隔离环境演练验证过的导入方案，从只读快照导入 `public` 业务数据，保留原始主键与外键，沿用目标库的 Baseline 迁移账本（细节见 [迁移世代](operations/database-migrations.md#迁移世代说明)）。
3. **迁移附件与本地认证凭据**
   在可同时安全访问源端与目标库的运维终端上，从对应发布版本的源码运行两个一次性迁移脚本（通过环境变量注入目标库 `DATABASE_URL`、附件源 `RIVALHUB_ASSET_SOURCE_URL` / `RIVALHUB_ASSET_SOURCE_SECRET_KEY`，以及只读认证源 `RIVALHUB_AUTH_SOURCE_DATABASE_URL`）：

   ```sh
   pnpm db:migrate-stored-assets --apply
   pnpm db:migrate-auth-identities --dry-run
   ```

   确认身份 `dry-run` 无冲突后执行写入，并核对回读输出的 `verified` 与 `expected` 一致：

   ```sh
   pnpm db:migrate-auth-identities --apply
   ```

4. **轮换密钥、验收并切流**
   在目标 `.env` 中换入新的 `ADMIN_SESSION_SECRET` 后启动应用，逐项核对下表；确认无误后切换正式域名解析，再将 `RIVALHUB_SCHEDULER_ENABLED` 改回 `1` 重建应用容器，观察定时任务首次正常执行。

   | 验收项             | 检查内容                                                                  |
   | ------------------ | ------------------------------------------------------------------------- |
   | 版本与业务数据     | `/api/system/release` 版本一致，赛事、赛程、名单与历史统计均可正常访问    |
   | 账号与发信         | 活跃账号可用原密码直接登录，未验证账号可走邮件找回，封禁/注销账号保持禁用 |
   | 图片与私有附件     | 公开队标/赛事图加载正常，教育认证材料仍受超级管理员权限保护               |
   | Mizar / DAK 与任务 | 实机验证制播与 Demo 上传接入，切流后确认后台定时任务出现成功记录          |

## 运行与配置说明

- **数据库连接策略**：所有环境共享 [TLS 策略](../src/db/postgres-connection.ts)——回环地址与 Compose 内网 `postgres` 走明文连接，外部数据库强制校验 TLS 与主机身份。
- **可选外部集成**：发信使用 SMTP，异地加密备份使用 Cloudflare R2；Steam、OCR、Turnstile 与产品遥测等可选配置均列在 [`.env.example`](../.env.example)。
- **内置定时任务**：任务周期与健康阈值定义在 [`src/lib/scheduler/definitions.ts`](../src/lib/scheduler/definitions.ts)。应用启动时会自动补跑最近一次错过的任务；做隔离演练或数据导入时，可通过 `RIVALHUB_SCHEDULER_ENABLED=0` 临时关闭调度器。
