# RivalHub 自托管部署指南（高级运维）

> 推荐大多数办赛方直接使用一条命令安装脚本与网页 `/setup` 向导，参见 **[安装与初始化指南](guides/install.md)**。本手册面向需要复用宿主机 Caddy、手工 Compose 运维或从源码构建镜像的场景。

RivalHub 采用单机三容器架构（Caddy + Next.js 应用 + PostgreSQL 17）。Caddy 负责 80/443 HTTPS 反代与静态维护页接管，RivalHub 运行单个独立进程，PostgreSQL 仅在 Docker 内网中运行，统一存放业务数据、本地账号凭据和图片附件。宿主机维护器通过 systemd 定时任务读写 `/var/lib/rivalhub/maintenance`（三目录协议），不向应用容器暴露 Docker socket。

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

在宿主机的 Caddyfile 中添加站点配置并重载 Caddy。推荐直接引入仓库附带的 [`scripts/ops/host-caddy-maintenance.snippet`](../scripts/ops/host-caddy-maintenance.snippet)，即可一次性接入 `X-RivalHub-Client-IP` 透传、维护期静态页接管以及 `/api/public/*` 503 JSON 错误响应：

```caddyfile
match.example.org {
	import /opt/rivalhub/scripts/ops/host-caddy-maintenance.snippet
}
```

如需手写站点块，务必保留 `header_up X-RivalHub-Client-IP {http.vars.client_ip}`（用于按客户端 IP 限流），并对照仓库 [`Caddyfile`](../Caddyfile) 同步维护路由与 `handle_errors` 块。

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
  docker compose build --build-arg NODE_VERSION="$(cat .nvmrc)" rivalhub &&
  docker compose up -d --pull never --wait postgres &&
  docker compose run --rm --no-deps --pull never rivalhub node /app/migrate.cjs &&
  docker compose up -d --no-build --pull never --wait
```

如不使用 Compose，可在同一完整源码目录运行 `bash scripts/ci/build-oci-image.sh -t rivalhub:local`；它和正式发版使用同一构建入口，从当前提交的 `.nvmrc` 读取 Node 精确版本。

## 日常升级

在实例目录运行宿主机升级脚本。目标版本从首个随 GitHub Release 附带 `release-manifest.json` 的正式版起支持自动升级。首次使用时，从该版本的源码取得 `scripts/ops/update.sh`。

```sh
# 对最新正式版执行只读预检
bash scripts/ops/update.sh --check
# 升级到最新正式版
bash scripts/ops/update.sh
# 指定带有清单的正式版
bash scripts/ops/update.sh vX.Y.Z
```

升级主机需提供 `curl`、`jq`、`flock`、`age` 和 Docker Compose。预检核对当前版本与清单下界（`minAutoUpgradeFrom`）、`.env` 权限、磁盘空间、PostgreSQL 健康、赛况及 Mizar 会话，并用目标版本的精简部署包检查 Compose 拓扑；配置了 `RIVALHUB_MAINTENANCE_TOKEN` 时，还会经容器内就绪接口做一次只读 admission 预检（`--check` 同样执行，拉取镜像后再次确认）。正式升级会拉起维护锁、等待在途任务排空，然后在停止应用后生成一份静默加密备份（含 `config-master.key`，可通过 `--local-only` 仅保留本地副本），迁移与验活通过后自动清理旧快照——只清理包含 `database.tar.age` 的完整快照并保留最近两份，中断遗留的不完整目录不会被自动删除。

设置 `RIVALHUB_RESULT_FILE` 时，脚本在退出前向该路径写入最小 JSON 结果（`status`、`phase`、`siteState`、`summary`、`rawDetail`），供维护 Worker 记录最近一次维护结果；命令行输出保持人类可读。`siteState` 如实区分：停机前失败为 `unchanged`，成功回退旧版本并验活为 `recovered`，仍停在维护页为 `maintenance`。

目标版本修改 `Caddyfile` 时，内置 Caddy 模式会重建 Caddy 容器。宿主机 Caddy 模式需先核对代理配置，运行时加上 `--ack-caddy-change`，升级后手工同步并重载宿主机代理。切换阶段失败且清单允许回退（`backwardCompatibleSince`）时，脚本会用快照恢复旧版本的全部部署文件并重新验活；其余失败按脚本输出的快照路径和 [发布回退流程](operations/release.md#3-部署与回退) 排查。

### 网络与代理（中国大陆服务器）

安装与升级前，确认服务器能访问 GitHub（`api.github.com` 与 Release 下载）、GHCR（`ghcr.io`）和 Docker Hub；无法直连时先配置代理：

- **手工执行脚本**：`update.sh` 保留 `HTTP_PROXY`/`HTTPS_PROXY`/`ALL_PROXY`/`NO_PROXY`，导出后直接运行即可。
- **systemd 维护 Worker**：用 `systemctl edit rivalhub-maintenance.service` 追加 drop-in，不要整份覆盖既有 unit 配置：

  ```ini
  [Service]
  Environment=HTTPS_PROXY=http://127.0.0.1:7890
  Environment=NO_PROXY=localhost,127.0.0.1,postgres,rivalhub
  ```

  保存后自动生效于下一次触发。

- **Docker 拉取镜像**：为 Docker daemon 配置代理（如 `/etc/systemd/system/docker.service.d/http-proxy.conf` 写入同样的 `Environment=`），然后 `systemctl daemon-reload && systemctl restart docker`；重启 daemon 会影响运行中的容器，请安排在维护窗口执行。

如需手动执行（也是 v2.30.0 / v2.30.1 实例的一次性恢复升级路径——旧容器会以 401 拒绝就绪请求，升级器预检无法通过），在实例目录按以下步骤操作：

1. 查看目标版本的 Release 说明与迁移变更。暂停维护 Worker 并确认没有运行中的维护任务，避免手动升级期间定时任务介入：

   ```sh
   sudo systemctl stop rivalhub-maintenance.timer &&
     ! systemctl is-active --quiet rivalhub-maintenance.service &&
     echo 'maintenance worker idle'
   ```

2. 下载发行清单与部署包并校验（`&&` 串联，任一步失败即停止）：

   ```sh
   TAG=vX.Y.Z
   curl -fsSL -o /tmp/release-manifest.json \
     "https://github.com/Starfie1d1272/RivalHub/releases/download/$TAG/release-manifest.json" &&
     curl -fsSL -o /tmp/deploy-bundle.tar.gz "$(jq -r .deployBundleUrl /tmp/release-manifest.json)" &&
     echo "$(jq -r .deployBundleSha256 /tmp/release-manifest.json)  /tmp/deploy-bundle.tar.gz" | sha256sum -c -
   ```

3. 备份旧配置并提前拉取新镜像（按清单 digest 拉取，不依赖 `.env` 当前值）：

   ```sh
   mkdir -p /tmp/rivalhub-manual &&
     cp -a .env compose.yaml compose.host-caddy.yaml Caddyfile /tmp/rivalhub-manual/ &&
     docker pull "$(jq -r .image /tmp/release-manifest.json)"
   ```

4. 确认后台没有进行中或即将开始的比赛、BP 与直播后，先停应用再做加密备份（指定本地路径，未配置 R2 也可用）：

   ```sh
   docker compose stop rivalhub &&
     mkdir -p .backups &&
     bash scripts/ops/backup.sh .backups/preupgrade-manual.tar.age
   ```

5. 同步部署包文件与 `scripts/ops`（`.env` 不覆盖、保持 600 权限），并把清单里的镜像 digest、版本与提交写入 `.env`：

   ```sh
   mkdir -p /tmp/rivalhub-bundle &&
     tar -xzf /tmp/deploy-bundle.tar.gz -C /tmp/rivalhub-bundle --strip-components=1 &&
     cp -a /tmp/rivalhub-bundle/scripts/ops/. scripts/ops/ &&
     cp /tmp/rivalhub-bundle/compose.yaml /tmp/rivalhub-bundle/compose.host-caddy.yaml \
       /tmp/rivalhub-bundle/Caddyfile /tmp/rivalhub-bundle/.env.example . &&
     chmod 600 .env &&
     bash -c 'source scripts/ops/backup-common.sh;
       upsert_env_scalar .env RIVALHUB_IMAGE "$1";
       upsert_env_scalar .env RIVALHUB_RELEASE_TAG "$2";
       upsert_env_scalar .env RIVALHUB_RELEASE_COMMIT "$3"' _ \
       "$(jq -r .image /tmp/release-manifest.json)" \
       "$(jq -r .tag /tmp/release-manifest.json)" \
       "$(jq -r .commit /tmp/release-manifest.json)"
   ```

6. 跑迁移并启动新版本：

   ```sh
   docker compose run --rm --no-deps --pull never rivalhub node /app/migrate.cjs &&
     docker compose up -d --no-deps --no-build --pull never --wait rivalhub
   ```

7. 如果本次升级修改了 `Caddyfile`：
   - 使用内置 Caddy 的实例重建一下 Caddy 容器：
     ```sh
     docker compose up -d --no-deps --no-build --pull never --wait --force-recreate caddy
     ```
   - 使用宿主机 Caddy 的实例更新站点配置后重载宿主机 Caddy 即可。
8. 按首次安装的验收命令检查 `/api/health` 与 `/api/system/release`，通过后恢复维护 Worker：

   ```sh
   sudo systemctl start rivalhub-maintenance.timer
   ```

   如遇异常或需要回退，参考 [数据库迁移手册](operations/database-migrations.md) 与 [发布回退流程](operations/release.md#3-部署与回退)，旧配置备份在 `/tmp/rivalhub-manual`。完成后宿主机维护脚本已同步到目标版本，后续可恢复后台一键更新与低峰自动更新。

## 从旧版 Supabase 切换（已退役）

实例已完成一次性迁移，仓库自 `v2.29.0` 起不再携带 Supabase Auth/Storage SDK、Supabase 数据库 CA 与两个一次性迁移脚本；运行时只使用自托管 PostgreSQL 17，认证身份以 `user_identities.provider = 'supabase_auth'` 的历史取值保留既有账号归属。

需要重放历史迁移时，从 `v2.29.0` 或更早的发布 tag 取回 `scripts/db/migrate-auth-identities.ts`、`scripts/db/migrate-stored-assets.ts` 与本节历史说明，并按 [迁移世代](operations/database-migrations.md#迁移世代说明) 的账本语义执行。

## 运行与配置说明

- **数据库连接策略**：所有环境共享 [TLS 策略](../src/db/postgres-connection.ts)——回环地址与 Compose 内网 `postgres` 走明文连接，外部数据库强制校验 TLS 与主机身份。
- **可选外部集成**：发信使用 SMTP，异地加密备份使用 Cloudflare R2；Steam、OCR、Turnstile 与产品遥测等可选配置均列在 [`.env.example`](../.env.example)。
- **内置定时任务**：任务周期与健康阈值定义在 [`src/lib/scheduler/definitions.ts`](../src/lib/scheduler/definitions.ts)。应用启动时会自动补跑最近一次错过的任务；做隔离演练或数据导入时，可通过 `RIVALHUB_SCHEDULER_ENABLED=0` 临时关闭调度器。
