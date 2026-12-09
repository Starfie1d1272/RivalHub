## 1. 总体方案

RivalHub 采用**纯进程环境变量 (process.env) 驱动的配置体系**，不存在 `.env` 作为运行期应用配置的入口——仓库根目录的 `.env.example` 仅作为安装器与 Compose 使用的模板，真正的实例配置写入 `$INSTALL_DIR/.env`。应用通过 `src/lib/runtime/public-config.ts` 显式暴露给浏览器的前端字段（`NEXT_PUBLIC_*`），所有后端、数据库凭据与运维开关以 `RIVALHUB_`、`NEXT_PUBLIC_`、`DATABASE_URL`、`NODE_ENV`、`COMPOSE_FILE`、`RIVALHUB_MAINTENANCE_HOST_DIR` 等命名。

构建期由 `next.config.ts` 注入 `RIVALHUB_RELEASE_TAG` / `RIVALHUB_RELEASE_COMMIT`；运行时各域库直接 `process.env` 取值或经由 `readPublicRuntimeConfig()` 集中聚合。Drizzle、Playwright、Vitest、PostCSS、Tailwind 各自通过约定加载；Cloudflare Worker 使用 `wrangler.example.jsonc` 模板；宿主侧自托管脚本集（`scripts/ops/*.sh`、systemd 单元、`host-caddy-maintenance.snippet`、`maintenance.html`）通过 `.env` + `rivalhub-maintenance.service/timer` 配合 SPEC-003.2 完成自托管安装、系统服务、Caddy 维护页与升级流程。

## 2. 关键文件

| 文件 | 职责 |
|---|---|
| `src/lib/runtime/public-config.ts` | 唯一公开的前端运行时配置入口（`appOrigin`、`turnstileSiteKey`、`authEmailResendCooldownSeconds`） |
| `next.config.ts` | Next.js 配置 + 构建期 env 注入 + 安全响应头策略 |
| `scripts/db/local-environment.ts` | 本地/生产 `RIVALHUB_DB_TARGET` 校验、loopback 地址白名单、远程写授权守卫 |
| `drizzle.local.config.ts` | 本地 Drizzle 迁移（强制从 `RIVALHUB_LOCAL_DATABASE_URL` 读取且关闭 TLS） |
| `drizzle.config.ts` | 主库 Drizzle 迁移定义（schema/out/dialect 常量） |
| `workers/telemetry/wrangler.example.jsonc` | Telemetry Worker 环境变量模板（vars / d1_databases / crons） |
| `scripts/with-node-options.ts` | 统一向子进程注入 `NODE_OPTIONS=--dns-result-order=ipv4first` |
| `scripts/db/self-hosted-migrate.ts` | 自托管迁移入口，要求 `DATABASE_URL` 必填 |
| `scripts/db/seed-local-fixtures.ts` | 开发 fixture 种子写入器，禁止在非 local 目标执行 |
| `scripts/ops/install.sh` | 单命令宿主机安装器（生成 secrets、.env、Docker/age/jq，启动 stack 并输出 /setup token） |
| `scripts/ops/build-deploy-bundle.sh` | 打包部署清单：校验 compose.yaml / Caddyfile / .env.example / scripts/ops 完整后生成 tar.gz |
| `scripts/ops/update.sh` | 版本切换：拉 manifest → 校验兼容表 → 镜像替换 → 迁移回滚钩子 |n| `scripts/ops/maintenance-worker.sh` | systemd oneshot+timer 调度的受限维护 worker，消费请求队列并轮询 readiness |n| `scripts/ops/init-postgres.sh` | 初始化 PostgreSQL 用户与 schema owner，强制 `RIVALHUB_DB_PASSWORD` 为 64 hex |n| `scripts/ops/release-compatibility.json` | 发行兼容性表（`minAutoUpgradeFrom`、`backwardCompatibleSince`、`upgradeNotice`） |
| `scripts/ops/host-caddy-maintenance.snippet` | host Caddy 反向代理中维护页路由片段 |
| `scripts/ops/systemd/rivalhub-maintenance.*` | `rivalhub-maintenance.service` + `rivalhub-maintenance.timer` 守护 worker 运行节拍 |
| `scripts/ops/maintenance.html` | 自托管站点的静态“维护中”页面资源，被 build-deploy-bundle 纳入发布清单 |n| `.env.example` | 安装器与 Compose 使用的变量模板（非运行期载入路径） |

## 3. 分层与约定

### 3.1 前端公开配置（浏览器可读）
- 仅 `NEXT_PUBLIC_*` 前缀键会被 Next 编译进客户端包。
- 访问方式为 `readPublicRuntimeConfig(process.env)`，返回类型 `PublicRuntimeConfig`；`runtimePublicValue()` 按需动态读取，避免被 Next 提前序列化（见其注释说明）。
- `NEXT_PUBLIC_APP_URL` 经 `requireHttpOrigin()` 校验：只允许 `https://`，或 `http://` + loopback (`localhost`/`127.0.0.1`/[`::1`])，不允许 username/password/pathname/search/hash；非 loopback 必须 HTTPS。
- `NEXT_PUBLIC_TURNSTILE_SITE_KEY` 为空时返回空串；`NEXT_PUBLIC_AUTH_EMAIL_RESEND_COOLDOWN_SECONDS` 非正整数静默降级为 `60`。

### 3.2 后端与数据库配置
- 数据库 URL：`DATABASE_URL`（生产）或 `RIVALHUB_LOCAL_DATABASE_URL`（本地），后者经 `assertLocalDatabaseUrl()` 强制协议为 `postgres:`/`postgresql:` 且主机必须在 loopback 内。
- 写入目标锁定：`assertDeclaredDatabaseTarget(env)` 要求 `RIVALHUB_DB_TARGET` 必须是 `local`、`staging`、`production` 三选一；非 local 目标还必须满足：`DATABASE_URL.host:port` 等于 `RIVALHUB_DB_HOST_CONFIRM`；`RIVALHUB_ALLOW_REMOTE_DB_WRITE=<target>`。
- 各类 destructive 脚本需要额外保护变量：`RIVALHUB_PROTECTED_WRITE_TARGET`、`RIVALHUB_STEAM_PROFILE_WRITE_CONFIRM`、`RIVALHUB_STATS_PROJECTION_WRITE_CONFIRM`，缺失则抛出带提示的错误信息。

### 3.3 构建期配置
- `next.config.ts` 的 `env` 段注入 `RIVALHUB_RELEASE_TAG` / `RIVALHUB_RELEASE_COMMIT`；`RIVALHUB_RELEASE_TAG` 缺省为 `""`，缺失标记使发布检查 fail-closed。
- `isCIE2E` 依赖 `CI=1|true` 且 `RIVALHUB_E2E_AUTH_BOOTSTRAP=1`；`RIVALHUB_DB_TARGET=local` 时才添加 `allowedDevOrigins: ["127.0.0.1"]`；`RIVALHUB_STANDALONE=1` 才开启 `output: "standalone"`。
- 所有安全响应头集中在 `headers()` 中。

### 3.4 数据库迁移配置
- `drizzle.config.ts` 仅声明 schema 路径、输出目录与方言；连接由调用方提供。
- `drizzle.local.config.ts` 导入 `assertLocalDatabaseUrl(RIVALHUB_LOCAL_DATABASE_URL, 'RIVALHUB_LOCAL_DATABASE_URL')` 并硬编码 `ssl: false`。
- `scripts/db/self-hosted-migrate.ts` 要求 `DATABASE_URL` 非空后调用 `migratePostgres()`。

### 3.5 Worker / 其他工具链
- Cloudflare Worker 使用 `wrangler.example.jsonc`，其中 `vars` 定义 `ACCEPTING`、`RETENTION_APPROVED`、`SUMMARY_RETENTION_DAYS`、`HISTORY_RETENTION_DAYS`、`ALLOWED_ORIGIN` 以及 `d1_databases[].binding="DB"`，`triggers.crons` 设为 `"0 * * * *"`，文件注释明确是 review-only template。
- `scripts/with-node-options.ts` 自动追加 `--dns-result-order=ipv4first` 至 `NODE_OPTIONS`。

### 3.6 自托管宿主机配置（SPEC-003.2）
- **安装器** `scripts/ops/install.sh` 接受 `--dir`、`--domain`、`--tag`、`--host-caddy`、`--reissue-setup-token`、`--force-during-match`、`--non-interactive`、`--skip-systemd` 等选项，负责：校验 root/Linux/amd64；安装 curl/jq/tar/openssl/age，必要时安装 Docker Engine + Compose；拉取 `release-manifest.json` 取得 image/bundle URL；生成 32 位随机 `RIVALHUB_DB_PASSWORD`；将 `RIVALHUB_DOMAIN`、`RIVALHUB_IMAGE`、`RIVALHUB_DB_PASSWORD`、`RIVALHUB_MAINTENANCE_HOST_DIR`、`COMPOSE_FILE` 等标量写入 `$INSTALL_DIR/.env`（`umask 077`，读写通过 `upsert_scalar` / `read_scalar` 精确更新单行）；首次安装还生成 24h 有效的 `RIVALHUB_SETUP_TOKEN` 并打印 `/setup` 引导链接。
- **部署工件清单** `scripts/ops/build-deploy-bundle.sh` 在压缩前先校验 `compose.yaml`、`compose.host-caddy.yaml`、`Caddyfile`、`.env.example`、`scripts/ops/update.sh`、`scripts/ops/backup.sh`、`scripts/ops/restore.sh`、`scripts/ops/maintenance.html` 全部存在，任一缺失即 `exit`；输出 `sha256sum` 供发布者核验。
- **升级管线** `scripts/ops/update.sh` 解析 `RIVALHUB_GITHUB_REPO`、`RIVALHUB_ROOT_DIR`、`RIVALHUB_BACKUP_DIR`、`RIVALHUB_LOCAL_ORIGIN`、`RIVALHUB_RELEASE_MANIFEST_URL`、`RIVALHUB_ARCHIVE_URL`、`RIVALHUB_SKIP_PULL` 等宿主机级变量；校验 `RIVALHUB_DOMAIN` 与 `RIVALHUB_IMAGE` 同时存在；通过 `read_env_scalar .env RIVALHUB_MAINTENANCE_TOKEN` 调用 `GET /api/internal/maintenance/readiness` 获取 `ready` + `inFlightSchedulerJobs` + `inFlightMatchAdmissions`，在 `wait_for_drain()` 中轮询最多 30s 并允许 `--force-during-match` 跳过；用 `flock -n` 保证同一目录下不并行升级；`sync_managed()` 镜像目标 release 的 `managed` 文件集合及整个 `scripts/ops` 树，删除旧 release 不再分发的文件（`backup-common.sh` 除外），并通过 `atomic_install` 以原子方式覆盖文件、保留 644/655 权限；遇到失败进入 `rollback_to_previous()`，把 `RIVALHUB_IMAGE`、`RIVALHUB_RELEASE_TAG`、`RIVALHUB_RELEASE_COMMIT` 复原并重启。
- **维护 worker** `scripts/ops/maintenance-worker.sh` 通过 `RIVALHUB_MAINTENANCE_HOST_DIR`（默认 `/var/lib/rivalhub/maintenance`）建立 `public/`、`state/`、`requests/staging/` 等目录结构；`exec 8>` + `flock -n` 做互斥；消费 `requests/req-*.json` 执行 `handle_upgrade()`（最终委派到 `update.sh`）与 `handle_configure_upgrade()`（写出 `policy-upgrade.json`，含 `enabled`/`windowStart`/`windowEnd`/`timezone`，且 start/end 须为合法时间且不相等）；每次循环写出 `worker-status.json`（协议版 1，含 `installed`/`workerHeartbeatAt`/`currentJob`/`lastResult`/`backupPolicy`/`upgradePolicy`/`lastBackup`/`ageKeyFingerprint`/`pendingKeyPath`）。备份策略参数来自 `RIVALHUB_BACKUP_LOCAL_COPIES`（缺省 7）、`RIVALHUB_BACKUP_RETENTION_DAYS`（缺省 21）、`RIVALHUB_R2_BUCKET`、`RIVALHUB_R2_ACCOUNT_ID`。
- **兼容性表** `scripts/ops/release-compatibility.json` 声明 `minAutoUpgradeFrom`（默认 `v2.29.0`）、`backwardCompatibleSince`（默认 `v2.30.0`）、`upgradeNotice`，为 upgrade 阶段的版本下限判定依据。
- **PostgreSQL 初始化** `scripts/ops/init-postgres.sh` 校验 `RIVALHUB_DB_PASSWORD =~ ^[[:xdigit:]]{64}$`，然后通过 psql 的 `\getenv password RIVALHUB_DB_PASSWORD` 创建角色并转移 public schema owner。
- **systemd 单元** `scripts/ops/systemd/rivalhub-maintenance.service` + `rivalhub-maintenance.timer` 组合成 oneshot + timer 节拍，定时唤醒 worker，并将当前 job 状态持久化到 `last-result.json`。
- **host Caddy 片段** `host-caddy-maintenance.snippet` 在反向代理中挂载静态维护页（`maintenance.html`），配合 `maintenance-worker` 输出的 status 展示维护信息。

## 4. 已观察到的惯例与约束

**惯例（descriptive）**
- 应用配置一律通过 `process.env` 读取，没有全局 config store；`.env` 仅服务于 `install.sh`/Compose/自托管脚本对宿主机进行标量级读写，从不被 Node 进程 `dotenv` 载入。
- 前端可公开值集中于 `readPublicRuntimeConfig()`，类型 `PublicRuntimeConfig` 显式列出三个字段。
- 运维相关开关统一以 `RIVALHUB_` 前缀，包括应用层（`RIVALHUB_DB_TARGET`、`RIVALHUB_RELEASE_TAG`、`RIVALHUB_RUNTIME_HEALTH_ENABLED`、`RIVALHUB_PRESENCE_MODE`、`RIVALHUB_TRUST_CADDY_CLIENT_IP`、`RIVALHUB_OWNER_EMAIL`、`RIVALHUB_PUBLIC_API_ENABLED`、`RIVALHUB_ORGANIZATION_NAME`）、自托管宿主机层（`RIVALHUB_MAINTENANCE_HOST_DIR`、`RIVALHUB_MAINTENANCE_TOKEN`、`RIVALHUB_DOMAIN`、`RIVALHUB_IMAGE`、`RIVALHUB_SETUP_TOKEN`、`RIVALHUB_SETUP_TOKEN_EXPIRES_AT`、`RIVALHUB_DB_PASSWORD`、`RIVALHUB_BACKUP_*`、`RIVALHUB_ROOT_DIR`、`RIVALHUB_BACKUP_DIR`、`RIVALHUB_GITHUB_REPO`、`RIVALHUB_LOCAL_ORIGIN`、`RIVALHUB_RELEASE_MANIFEST_URL`、`RIVALHUB_ARCHIVE_URL`、`RIVALHUB_SKIP_PULL`、`COMPOSE_FILE`）。
- 仅浏览器可见的值加 `NEXT_PUBLIC_` 前缀。
- 危险操作防护采用“显式确认变量”模式：`*_HOST_CONFIRM` / `*_WRITE_CONFIRM` / `*_CONFLICT` 必须与目标一致。
- 安装器的 `.env` 写入严格逐行匹配 key=`value`，支持 `"` 单引号包裹值，注释与空白由 `read_scalar`/`upsert_scalar` 正则处理。

**真正被强制的规则（enforced by code）**
1. `assertDeclaredDatabaseTarget()` 要求 `RIVALHUB_DB_TARGET` 必须是 `local`、`staging` 或 `production` 三选一；否则抛错（`scripts/db/local-environment.ts`）。
2. 非 local 目标：`DATABASE_URL.host:port` 必须严格等于 `RIVALHUB_DB_HOST_CONFIRM`，否则抛错。
3. 非 local 目标：必须设置 `RIVALHUB_ALLOW_REMOTE_DB_WRITE` 且值等于 `RIVALHUB_DB_TARGET`，否则抛错。
4. `assertLocalDatabaseUrl()` 强制协议属于 `{postgres, postgresql}`，主机必须是 `localhost`/`127.0.0.1`/`::1`/`[::1]`，否则抛错。
5. `seed-local-fixtures.ts` 在执行开头检查 `RIVALHUB_DB_TARGET !== "local"` 就抛错。**开发 fixtures 只能写入明确验证过的本地数据库**。
6. `requireHttpOrigin()` 要求 `NEXT_PUBLIC_APP_URL` 为合法 HTTP(S) origin，且非 loopback 必须为 `https:`，否则抛错。
7. `self-hosted-migrate.ts` 要求 `DATABASE_URL` 非空，否则抛错 `DATABASE_URL is required.`。
8. `drizzle.local.config.ts` 通过 `assertLocalDatabaseUrl(RIVALHUB_LOCAL_DATABASE_URL)` 强制本地迁移走该变量而非 `DATABASE_URL`，并关闭 SSL。
9. `assertLoopbackUrl()` 与 `requiredString()` 对缺失值统一抛 `[Label] 未设置。` 错误。
10. `NEXT_PUBLIC_AUTH_EMAIL_RESEND_COOLDOWN_SECONDS` 非正整数时静默降级为 `60`。
11. `init-postgres.sh` 强制 `RIVALHUB_DB_PASSWORD` 必须是 64 个十六进制字符，否则退出并报错；否则通过 `\getenv` 注入密码创建 role。
12. `build-deploy-bundle.sh` 要求 compose.yaml、compose.host-caddy.yaml、Caddyfile、.env.example、scripts/ops/update.sh、scripts/ops/backup.sh、scripts/ops/restore.sh、scripts/ops/maintenance.html 全部存在，缺少即 `exit`。
13. `update.sh` 要求 `.env` 与 `compose.yaml` 都存在，且必须同时设置 `RIVALHUB_DOMAIN` 与 `RIVALHUB_IMAGE`；`COMPOSE_FILE` 仅允许 `compose.yaml` 或 `compose.yaml:compose.host-caddy.yaml`，其他分支直接 `fail`。
14. `update.sh` 在同一 `root_dir` 上使用 `flock -n` 保证串行执行，并发时直接 `fail`。
15. `maintenance-worker.sh` 校验 target_tag 格式 `^v[0-9]+\.[0-9]+\.[0-9]+$`，`handle_configure_upgrade()` 校验 `start`/`end` 为 00:00–23:59 且不相等，非法参数均记录 `failed` 结果而不执行。