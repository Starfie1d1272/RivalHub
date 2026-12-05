# 加密备份与空卷恢复

RivalHub 通过 `age` 非对称加密把数据库快照与实例元信息打包归档，支持每天自动上传到私有 Cloudflare R2，也支持随时导出到本地做恢复演练。

## 生成备份

1. **准备依赖与密钥**
   在宿主机安装 Docker Compose、`age`、OpenSSL 和 AWS CLI。按 [`.env.example`](../../.env.example) 配置私有 R2 Bucket、AWS 凭据以及 `age` 公钥（`RIVALHUB_BACKUP_RECIPIENT`）。对应的 `age` 私钥和 `.env` 密钥请务必离线妥善保管。

2. **执行备份脚本**
   在实例目录运行。第一条适合配置到宿主机的定时任务（每天跑一次自动上传 R2）；第二条会在当前目录生成一份本地密文，方便随时演练恢复：

   ```sh
   bash scripts/ops/backup.sh
   bash scripts/ops/backup.sh "./rivalhub-$(date -u +%Y%m%dT%H%M%SZ).tar.age"
   ```

   归档内包含 `pg_dump -Fc` 全库快照、迁移账本、非敏感实例配置以及当前运行的镜像身份（因此生产环境建议在 `RIVALHUB_IMAGE` 中固定 digest，恢复时可以直接拉回完全一致的版本）。脚本会自动清理超过保留期的旧 R2 备份，保留天数由 `RIVALHUB_BACKUP_RETENTION_DAYS` 控制，默认 21 天。

3. **定期验证可恢复性**
   备份本身不等于可用，建议定期抽查 R2 文件上传与清理记录，并按下方流程做一次隔离空卷恢复演练。

## 恢复

1. **准备隔离环境**
   新建独立目录、使用不同的 Compose 项目名和空卷。配置好隔离域名、数据库密码，并把 `RIVALHUB_SCHEDULER_ENABLED` 设为 `0`，只启动 PostgreSQL（先不要启动应用）。如果同一台机器上还跑着原生产实例，隔离验证需要避开 80/443；使用宿主机 Caddy 时，在隔离实例的 `.env` 中保留 `COMPOSE_FILE` 配置，并为隔离应用分配独立的回环端口。

   ```sh
   export COMPOSE_PROJECT_NAME=rivalhub-restore
   docker compose up -d --wait postgres
   ```

2. **解密并导入备份**
   将下面的密钥路径和备份路径替换为实际位置（第一个参数也支持直接传 R2 对象键；第二个参数必须是一个尚不存在的目录，用来存放解出的版本与元信息）：

   ```sh
   export RIVALHUB_BACKUP_KEY_FILE=/secure/rivalhub-backup.agekey
   bash scripts/ops/restore.sh /secure/rivalhub-backup.tar.age ./restored-metadata
   cat ./restored-metadata/version.txt
   ```

   脚本会先校验密文完整性并确认目标库为空，随后在单个事务内恢复完整数据库和原迁移账本。导入完成后，脚本会自动清理历史邮件验证 Token、待验证注册记录与待确认的身份绑定，避免旧链接在恢复后被误触发。

3. **对齐镜像并轮换会话密钥**
   根据 `restored-metadata/version.txt` 固定目标镜像版本，核对 `instance.json` 并从离线记录补全 `.env` 密钥。务必换用一个新的 `ADMIN_SESSION_SECRET`，让旧登录态全部失效；如果备份时间点之后发生过账号封禁、管理员撤权或设备撤销，恢复后记得同步补处理。

4. **启动、验收并切流**
   拉取并启动对应版本的应用容器：

   ```sh
   docker compose pull &&
     docker compose up -d --no-build --pull never --wait
   ```

   按 [首次安装验收](../deployment.md#首次安装) 检查 `/api/health` 与 `/api/system/release`，再人工确认账号登录、比赛页面、图片和私有附件完整可用。确认无误后切流，把 `RIVALHUB_SCHEDULER_ENABLED` 改回 `1` 重建应用容器，并检查定时任务是否恢复正常执行。

> 本手册适用于单机自托管生成的全库加密归档；如果是从旧版 Supabase 首次迁入，请走 [从旧版 Supabase 切换](../deployment.md#从旧版-supabase-切换)。
