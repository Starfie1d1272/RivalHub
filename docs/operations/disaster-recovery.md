# 加密备份与空卷恢复（CLI 手册）

> 日常备份配置、立即备份下载以及 100 MB 以内的跨机恢复，推荐直接在浏览器后台 `/admin/settings` →「备份与更新」或新机 `/setup` 向导完成（参见 [日常维护与换届交接](../guides/maintenance-and-handover.md)）。当备份超过 100 MB、经过 Cloudflare 代理，或需要在命令行执行隔离容灾演练时，请按本手册操作。

RivalHub 通过 `age` 非对称加密把数据库快照、实例元信息与加密配置主密钥（`config-master.key`，`v2.30.0+`）打包归档，支持本地滚动留存与自动同步到私有 Cloudflare R2。

## 生成备份

1. **准备依赖与密钥**
   在宿主机安装 Docker Compose、`age`、OpenSSL；如需上传 R2，另需安装 `awscli`。`install.sh` 会自动生成 `age` 公钥（`RIVALHUB_BACKUP_RECIPIENT`）与 `RIVALHUB_BACKUP_INSTANCE_ID`；对应的离线 `age` 私钥请务必妥善保管。

2. **执行备份脚本**
   在实例目录运行。`--local-rolling` 会在 `.backups/daily/` 保留最近 `RIVALHUB_BACKUP_LOCAL_COPIES`（默认 7）份本地滚动副本，并在配置了 R2 时同步上传；传入路径则仅生成单份本地密文：

   ```sh
   bash scripts/ops/backup.sh --local-rolling
   bash scripts/ops/backup.sh "./rivalhub-$(date -u +%Y%m%dT%H%M%SZ).tar.age"
   ```

   归档内包含 `pg_dump -Fc` 全库快照、迁移账本、非敏感实例配置、当前运行的镜像身份以及 `config-master.key`（用于恢复后台加密保存的外部服务凭据）。脚本会自动清理超过保留期的旧 R2 备份，保留天数由 `RIVALHUB_BACKUP_RETENTION_DAYS` 控制，默认 21 天。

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

3. **对齐镜像、恢复主密钥并轮换会话密钥**
   根据 `restored-metadata/version.txt` 固定目标镜像版本（或更晚的兼容版本并运行 `/app/migrate.cjs`）；如果 `restored-metadata/config-master.key` 存在，将其写回 `.env` 的 `RIVALHUB_CONFIG_MASTER_KEY` 以解密既有外部服务配置（`v2.29.x` 旧备份无此文件，生成新密钥即可）。同时从恢复私钥导出公钥写回 `.env` 的 `RIVALHUB_BACKUP_RECIPIENT`（`age-keygen -y "$RIVALHUB_BACKUP_KEY_FILE"`），保持后续备份密钥一致。务必换用一个新的 `ADMIN_SESSION_SECRET`，让旧登录态全部失效；如果备份时间点之后发生过账号封禁、管理员撤权或设备撤销，恢复后记得同步补处理。

4. **启动、验收并切流**
   拉取并启动对应版本的应用容器：

   ```sh
   docker compose pull &&
     docker compose up -d --no-build --pull never --wait
   ```

   按 [首次安装验收](../deployment.md#首次安装) 检查 `/api/health` 与 `/api/system/release`，再人工确认账号登录、比赛页面、图片和私有附件完整可用。确认无误后切流，把 `RIVALHUB_SCHEDULER_ENABLED` 改回 `1` 重建应用容器，并检查定时任务是否恢复正常执行。

> 本手册适用于单机自托管生成的全库加密归档；如果是从旧版 Supabase 首次迁入，请走 [从旧版 Supabase 切换](../deployment.md#从旧版-supabase-切换)。
