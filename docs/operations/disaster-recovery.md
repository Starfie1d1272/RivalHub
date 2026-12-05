# 单机 Compose 备份与恢复

## 备份

在 Compose 主机从实例目录运行 `bash scripts/ops/backup.sh`，由宿主机每天调度。脚本通过 `pg_dump -Fc` 捕获一致的 PostgreSQL 数据及迁移账本，加入实例非密配置和镜像身份，用 age 公钥加密后上传至私有 R2 bucket。用 `bash scripts/ops/backup.sh /path/to/new.tar.age` 生成同格式的本地密文。

主机需要 Docker Compose、age、OpenSSL 和 AWS CLI。R2 账户、bucket、凭据和 `RIVALHUB_BACKUP_RECIPIENT` 见 [环境示例](../../.env.example)。备份脚本按 `RIVALHUB_BACKUP_RETENTION_DAYS` 清理自己命名的对象，默认 21 天。age 私钥与实例 secret 另行离线保存。定期核对上传与过期清理，然后在隔离项目验证实际可恢复性。

## 恢复

1. 创建新 Compose 项目和卷，配置隔离域名、凭据和 `RIVALHUB_SCHEDULER_ENABLED=0`。只启动 PostgreSQL。
2. 设置 `RIVALHUB_BACKUP_KEY_FILE`。执行 `bash scripts/ops/restore.sh <本地密文或R2对象键> <新建元数据目录>`。脚本验证 age 密文，检查目标库为空，用单事务恢复数据库和迁移账本。
3. 依照 `version.txt` 固定镜像，核对 `instance.json` 并从离线记录补齐 secret。轮换会话密钥。按脚本输出清除旧的邮件证明和待注册记录，重核备份之后的账号、管理员和设备撤销。
4. 隔离启动，核对 HTTP、release identity、账号、比赛、图片和私有凭证的保留规则。确认要接受的备份时间点，再切换流量。启用 scheduler 后核对一次实际成功执行。

全库备份恢复会先加载表和数据，再安装触发器及外键，历史行不会作为新的赛事动作执行。如果单独移动旧版本的业务数据，按 [数据库迁移](database-migrations.md) 的世代切换边界处理。
