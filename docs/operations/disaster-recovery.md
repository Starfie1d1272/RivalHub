# 单机 Compose 备份与恢复

## 生成备份

1. **准备存储和密钥。** 宿主机安装 Docker Compose、age、OpenSSL 和 AWS CLI。按 [环境示例](../../.env.example) 为备份进程配置私有 R2 bucket、AWS 凭据和 `RIVALHUB_BACKUP_RECIPIENT`。age 私钥和实例密钥另行离线保管。
2. **在实例目录运行脚本。** 将第一个命令加入宿主机的每日调度。第二个命令可在当前目录生成一个新的本地密文，用于隔离恢复演练。

   ```sh
   bash scripts/ops/backup.sh
   bash scripts/ops/backup.sh "./rivalhub-$(date -u +%Y%m%dT%H%M%SZ).tar.age"
   ```

   备份包括 `pg_dump -Fc` 数据库快照、迁移账本、实例非密配置和镜像身份。脚本只清理自身命名规则内的 R2 对象，保留期由 `RIVALHUB_BACKUP_RETENTION_DAYS` 设置，默认 21 天。
3. **验收可恢复性。** 定期核对对象上传和保留期，并执行下面的隔离恢复，记录快照时间、版本和验证结果。

## 恢复

1. **准备隔离实例。** 使用新目录、不同 Compose 项目名和新卷。配置隔离域名、数据库口令及 `RIVALHUB_SCHEDULER_ENABLED=0`。保持应用停止，只启动 PostgreSQL。若原实例仍在同一主机上监听 80/443，隔离验证使用独立主机或独立端口。

   ```sh
   export COMPOSE_PROJECT_NAME=rivalhub-restore
   docker compose up -d --wait postgres
   ```

2. **导入密文。** 将示例路径替换为离线密钥和备份路径。第一个脚本参数也接受受控 R2 对象键，第二个参数必须是尚未创建的目录。

   ```sh
   export RIVALHUB_BACKUP_KEY_FILE=/secure/rivalhub-backup.agekey
   bash scripts/ops/restore.sh /secure/rivalhub-backup.tar.age ./restored-metadata
   cat ./restored-metadata/version.txt
   ```

   脚本验证完整密文，确认目标库为空，然后在一个事务内恢复数据库和原迁移账本。全库恢复会先加载表和历史数据，再安装触发器及外键。

3. **隔离旧凭据和会话。** 根据 `version.txt` 固定镜像，核对 `instance.json`，从离线记录补齐密钥。在 `.env` 中设置新的 `ADMIN_SESSION_SECRET`。应用仍停止时执行以下 SQL，防止旧邮件链接或待注册记录恢复有效。

   ```sh
   docker compose exec -T postgres psql -X -v ON_ERROR_STOP=1 -U rivalhub -d rivalhub <<'SQL'
   BEGIN;
   DELETE FROM public.auth_email_tokens;
   DELETE FROM public.auth_pending_signups;
   UPDATE public.identity_link_requests
   SET status = 'cancelled', completed_at = now()
   WHERE status = 'pending';
   COMMIT;

   SELECT
     (SELECT count(*) FROM public.auth_email_tokens) AS email_tokens,
     (SELECT count(*) FROM public.auth_pending_signups) AS pending_signups,
     (SELECT count(*) FROM public.identity_link_requests WHERE status = 'pending') AS pending_links;
   SQL
   ```

   三个计数均应为零。根据备份后的变更记录重新处理账号、管理员和设备撤销。

4. **启动、验证和接流量。** 用备份对应的镜像先启动隔离实例，按 [安装验收](../deployment.md#首次安装) 核对 HTTP 和版本，再检查账号、比赛、图片及私有材料保留。确认接受的恢复时间点后切流。把 `RIVALHUB_SCHEDULER_ENABLED` 改回 `1`，刷新应用容器并核对一次实际成功执行。

   ```sh
   docker compose pull
   docker compose up -d --no-build --wait
   ```

旧系统的业务数据转换依照 [迁移世代](database-migrations.md#迁移世代) 演练，恢复脚本适用于本手册生成的全库归档。
