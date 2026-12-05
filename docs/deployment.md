# RivalHub 自托管

单机部署运行 Caddy、RivalHub 和 PostgreSQL 17。Caddy 在 80/443 提供 HTTPS，RivalHub 运行单个 Next.js 进程，PostgreSQL 在内部网络保存业务数据、认证凭据和附件。业务数据使用一个卷，Caddy 用两个卷保存证书与配置状态。

## 首次安装

1. **准备主机和实例目录。** 安装 Docker 与支持 `up --wait` 的 Compose，配置域名 DNS 和入站 80/443。将发布 commit 对应的 `compose.yaml`、`Caddyfile`、`.env.example` 和 `scripts/ops/` 放进实例目录，保留相对路径。

2. **配置实例。** 从示例创建仅当前用户可读的 `.env`：

   ```sh
   umask 077
   cp -n .env.example .env
   ```

   填写域名（`RIVALHUB_DOMAIN`）、首个超级管理员邮箱（`RIVALHUB_OWNER_EMAIL`）、SMTP 发信配置，并用 `openssl rand -hex 32` 分别随机生成以下 3 项：
   - `POSTGRES_PASSWORD`：PostgreSQL 数据库超级管理员密码（仅容器初始化使用）
   - `RIVALHUB_DB_PASSWORD`：RivalHub 应用专用的受限数据库账号密码
   - `ADMIN_SESSION_SECRET`：用于加密浏览器登录 Cookie 的应用会话密钥

   预构建镜像支持 `linux/amd64`。从 `v2.28.0` 起，正式 [GitHub Release](https://github.com/Starfie1d1272/RivalHub/releases) 附有 OCI 镜像地址和 digest。快速安装默认拉取公开的 `ghcr.io/starfie1d1272/rivalhub:latest`。生产环境建议把对应 Release 的完整 `ghcr.io/...@sha256:...` 地址填入 `RIVALHUB_IMAGE`，并使用同一版本的部署文件。

3. **初始化数据库，再从发布镜像执行迁移。** PostgreSQL 首次启动时创建受限的 `rivalhub` 登录角色，并将数据库与 `public` schema 的所有权交给它。一次性容器使用 Compose 提供的 `DATABASE_URL` 和镜像内的迁移链。

   ```sh
   docker compose pull &&
     docker compose up -d --pull never --wait postgres &&
     docker compose run --rm --no-deps --pull never rivalhub node /app/migrate.cjs &&
     docker compose up -d --no-build --pull never --wait
   ```

   迁移和启动都使用刚拉取的应用镜像。已有备份的实例从 [空卷恢复](operations/disaster-recovery.md#恢复) 开始。

4. **验证实例。** 将下方域名替换为实际域名。核对版本响应中的 tag 和 commit，再登录检查邮件、比赛页面、资产读取，以及管理员设置里的任务状态。

   ```sh
   origin=https://match.example.org
   curl --fail --silent --show-error "$origin/api/health"
   curl --fail --silent --show-error "$origin/api/system/release"
   ```

### 复用宿主机已有 Caddy

如果宿主机已有 Caddy，将同一发布版本的 `compose.host-caddy.yaml` 放在 `compose.yaml` 旁边，启动前在实例的 `.env` 中设置：

```dotenv
COMPOSE_FILE=compose.yaml:compose.host-caddy.yaml
```

覆盖文件默认关闭内置 Caddy，将应用绑定到 `127.0.0.1:3000`。这里使用 Docker Engine 28 或以上版本来隔离回环端口，并确保宿主机的 3000 端口可用。已有内置 Caddy 的实例切换前，先使用原配置执行 `docker compose stop caddy`。

在宿主机 Caddyfile 添加站点并重载 Caddy。RivalHub 使用 Caddy 写入的客户端 IP 做认证限流：

```caddyfile
match.example.org {
	respond /api/cron/* 404
	encode zstd gzip
	reverse_proxy 127.0.0.1:3000 {
		header_up X-RivalHub-Client-IP {http.vars.client_ip}
	}
}
```

安装、升级、备份和恢复均从实例目录运行，Compose 会自动读取 `.env` 中的部署配置。

### 从源码构建本地镜像

在开发实例的 `.env` 中设置：

```dotenv
RIVALHUB_IMAGE=rivalhub:local
RIVALHUB_PULL_POLICY=never
```

有完整源码的开发主机可以构建应用镜像，再用同一镜像迁移和启动：

```sh
docker compose pull --ignore-buildable &&
  docker compose build rivalhub &&
  docker compose up -d --pull never --wait postgres &&
  docker compose run --rm --no-deps --pull never rivalhub node /app/migrate.cjs &&
  docker compose up -d --no-build --pull never --wait
```

## 升级

1. 阅读目标版本的迁移要求，备份当前实例并记录当前镜像 digest。对旧应用不兼容的迁移，先进入维护窗口。
2. 把目标 digest 写入 `.env`，保持 PostgreSQL 运行。先拉取镜像，再停止应用。迁移成功后用同一镜像重建应用容器。

   ```sh
   docker compose pull rivalhub &&
     docker compose stop rivalhub &&
     docker compose run --rm --no-deps --pull never rivalhub node /app/migrate.cjs &&
     docker compose up -d --no-deps --no-build --pull never --wait rivalhub
   ```

3. 使用内置 Caddy 的实例如果更新了 `Caddyfile`，重新创建 Caddy 容器以加载新配置。使用宿主机 Caddy 的实例更新站点配置后，重载宿主机 Caddy。

   ```sh
   docker compose up -d --no-deps --no-build --pull never --wait --force-recreate caddy
   ```

4. 按首次安装的验收步骤回读版本和业务路径。迁移失败时保留日志并参考 [迁移账本规则](operations/database-migrations.md) 和 [发布回退](operations/release.md#3-部署与回退)。

## 从 Supabase 切换

1. **冻结源端。** 在批准的切换窗口停止旧实例的写入口和定时任务，待在途写入完成后保留数据库和附件备份。目标实例从独立空卷开始，先设置 `RIVALHUB_SCHEDULER_ENABLED=0`，只启动 PostgreSQL 并执行镜像迁移。
2. **导入业务数据。** 执行事先在隔离环境演练过的导入方案，明确列映射、内置目录冲突和触发器执行顺序。保留业务主键与外键，沿用目标库的 Baseline 账本。参见 [迁移世代](operations/database-migrations.md#迁移世代)。
3. **迁移附件和认证。** 在有受控源、目标连接的运维终端，从发布对应源码运行一次性命令。通过安全方式注入目标库的 `DATABASE_URL`、附件源的 `RIVALHUB_ASSET_SOURCE_URL` 与 `RIVALHUB_ASSET_SOURCE_SECRET_KEY`，以及只读认证源的 `RIVALHUB_AUTH_SOURCE_DATABASE_URL`。认证 dry run 出现冲突时先核对源数据。

   ```sh
   pnpm db:migrate-stored-assets --apply
   pnpm db:migrate-auth-identities --dry-run
   ```

   冲突归零后执行并核对回读的 `verified` 与 `expected`。

   ```sh
   pnpm db:migrate-auth-identities --apply
   ```

4. **轮换密钥并隔离验收。** 在目标 `.env` 中设置新的 `ADMIN_SESSION_SECRET`，启动应用，按下表核对业务。完成后切换流量，恢复自动任务并回查首次成功执行。

   | 验收项 | 核对内容 |
   | --- | --- |
   | 版本和业务 | 版本身份与发布记录一致，赛事、比赛、名单及历史结果可读 |
   | 账号与邮件 | 已确认的活跃账号可使用原密码登录，未确认账号可走邮件找回，封禁或软删除账号按迁移摘要保持撤销 |
   | 附件 | 历史公开图可读取，教育凭证仍受超级管理员权限保护 |
   | Mizar / DAK 与任务 | 用实际设备验证接入和赛事范围，切流后查看定时任务成功记录 |

## 运行与配置边界

生产、本地和 CI 各用独立数据库、卷与凭据。数据库连接沿用 [共享 TLS 策略](../src/db/postgres-connection.ts)。明文用于 loopback 和 Compose 内部的 `postgres`，外部数据库校验 TLS 和主机身份。SMTP 用于认证邮件，R2 保存异地密文。Steam、OCR、Turnstile 和产品遥测的配置见 [环境示例](../.env.example)。

UTC 时刻表与健康窗口由 [调度定义](../src/lib/scheduler/definitions.ts) 管理。应用启动时根据 `scheduled_job_health` 补跑最近一次缺失执行。自动和超级管理员手动执行共用 runner，手动操作写入审计。隔离演练可设置 `RIVALHUB_SCHEDULER_ENABLED=0`。
