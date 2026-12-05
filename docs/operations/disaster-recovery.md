# Disaster recovery

本页是 RivalHub production 数据恢复的 canonical runbook。代码 owner 位于 [`scripts/db/recovery/`](../../scripts/db/recovery/)，本页只规定边界、证据和操作顺序，不保存 PII、signed URL、object key 明文、secret 或 private key。

计划性迁往新 Supabase 组织时，按 [迁库 SOP](./supabase-relocation.md) 编排恢复、配置同步与切流；仅应用层切换见 [备用机 SOP](./standby.md)。

## 单机 Compose

在自托管实例目录运行 [`scripts/ops/backup.sh`](../../scripts/ops/backup.sh)。它从内网 PostgreSQL 导出自定义格式备份，并记录最小实例配置、实际镜像身份和应用版本。备份使用原生 age 公钥加密，再上传到实例专用的 R2 私有桶。保留期默认 21 天，可在 1–30 天内调整。脚本仅清理备份前缀下符合命名约定的过期对象。

备份主机需要 Bash、Docker Compose、AWS CLI v2、OpenSSL 和 age v1.0 或更新版本。在离线环境运行 `age-keygen -o rivalhub-backup.agekey` 生成 X25519 密钥对。若当前 `age-keygen` 提供 `-pq` 选项，添加 `-pq=false` 以兼容 age v1.0。将输出的公钥配置为备份主机的 `RIVALHUB_BACKUP_RECIPIENT`。私钥文件以 `0600` 权限离线保存，仅在恢复环境导出 `RIVALHUB_BACKUP_KEY_FILE` 指向它。在需要访问 R2 的环境导出账号、桶和 AWS 凭据，或使用限定到此桶的 AWS CLI profile。

恢复时，在隔离的 Compose 项目准备配置，只启动健康的 PostgreSQL 17 服务。使用新数据卷，并保持应用停止：

```sh
docker compose -p rivalhub-restore up -d --wait postgres
COMPOSE_PROJECT_NAME=rivalhub-restore scripts/ops/restore.sh \
  'rivalhub-self-hosted/<object>.tar.age' ./restored-metadata
```

也可传入已有的本地 `.tar.age` 文件。使用旧口令模式生成的归档，须在隔离环境用原来的工具和口令解密，再用当前公钥重新加密。恢复先校验加密内容，再检查目标数据库为空并用单个 PostgreSQL 事务还原。输出目录必须是新目录，供对照实例配置与版本。开放访问前按脚本输出的检查清单核对同版镜像、登录、比赛和图片，轮换会话密钥，清空恢复库的 `auth_email_tokens` 与 `auth_pending_signups`，并取消恢复出的 pending `identity_link_requests`。先在禁用自动调度的状态下验证，再启用调度并确认运行成功。当前 Supabase Auth 身份与配置由其自身的恢复流程管理。

## 目标与当前边界

RivalHub 使用 Recovery format 2 的 typed recovery artifact：full artifact 将 production Supabase 数据库与真实 Storage objects 绑定到同一个 run identity；DB-only checkpoint 只捕获 logical database。runner 在临时目录生成明文、计算 checksum、压缩后用 age 公钥加密，最后只上传 private Cloudflare R2 中的 encrypted artifact、sidecar manifest 和 completion marker。`producer` 是生成工具的 code/package identity；`source` 是备份时 production 实际部署的 release/commit 与 database migration terminal；两者可以不同。

数据恢复目标与窗口定义如下：

- **RPO**：正常情况下日常定时备份保障 RPO ≤ 24h；watchdog 单独核对最近一次成功且已回读的生产备份开始时间，超过 24 小时或缺证据时报失败。关键比赛日或高价值操作前后，可按需手动触发 manual backup。Release 不再机械触发 full backup：只有 Release Plan 识别到 release-time Storage mutation capability（发布过程将不可逆修改既有 Production Storage object）时才创建 full checkpoint，识别到不可逆数据库变更时创建 DB-only checkpoint。
- **RTO**：2026-11-12 JST 从启动离线取件到隔离管理员路径通过用时约 14 分钟，隔离服务已预启动。该演练包含取件与应用验证。生产接管、DNS 切流和调度恢复的用时需要单独演练。

数据库 dump 与 Storage inventory/download 是顺序操作，不是跨系统原子快照；`createdAt` 是 run identity，不代表严格 point-in-time。backup 在 database dump 前由 [`storage-policy.ts`](../../scripts/db/recovery/storage-policy.ts) 读取 managed references，Storage snapshot 完成后再次读取；两次 reference set 必须 exact equal，且第一组 references 必须全部出现在同一份 Storage inventory 中，否则整个 run fail closed。

## Owner 与 artifact

| Owner | 作用 |
| --- | --- |
| `.github/workflows/recovery-backup.yml` | 每日低峰（00:15 UTC）定时执行，并支持受保护的 manual dispatch |
| `.github/workflows/release.yml` | 消费 Release Plan，并按 mutation/risk 条件编排 checkpoint、migration、deploy 与 scheduler |
| `scripts/db/recovery/backup.ts` | 唯一 logical backup、Storage snapshot、age、R2 PUT/HEAD/GET read-back owner |
| `scripts/db/recovery/checkpoint.ts` | 不读取 Storage 的 DB-only release checkpoint owner |
| `scripts/db/recovery/artifact.ts` | backup 与 checkpoint 共用的 manifest、age、R2 PUT/HEAD/GET read-back owner |
| `scripts/db/recovery/storage-policy.ts` | Storage recovery policy 与 managed DB reference owner |
| `scripts/db/recovery/r2-config.ts` | R2 lifecycle、bucket lock、private-access provider contract owner |
| `scripts/db/recovery/fetch.ts` | offline R2 completion → sidecar → artifact fetch owner，代码路径严格只读，不解密、不连接数据库 |
| `scripts/db/recovery/restore.ts` | 仅允许 isolated target 的解密与恢复入口 |
| `scripts/db/recovery/verify.ts` | terminal migration、critical tables、constraints、FK 与 5 项核心业务 invariant verifier |
| `scripts/db/recovery/lifecycle.ts` | isolated restore 后复用应用 scheduler 的 education retention algorithm |

artifact 逻辑内容为：

```text
# full artifact
backup/
├── roles.sql
├── schema.sql
├── data.sql
├── storage/
│   ├── buckets.json
│   ├── index.ndjson
│   └── objects/*.bin
└── manifest.json

# db-checkpoint artifact
backup/
├── roles.sql
├── schema.sql
├── data.sql
└── manifest.json
```

`manifest.json` 包含 format version、UTC 时间、固定 production project identity、PostgreSQL/Supabase CLI identity、`artifactKind`、SQL digest、以及 full artifact 的 Storage count/bytes/inventory digest 和 backup class。Release Plan 的 `scripts/release/release-time-capabilities.json` 单独声明发布过程是否具备 release-time Storage mutation capability；业务源码路径不会改变 artifact kind。Storage private object key 只存在于 encrypted full artifact 的 `index.ndjson`，不进入 CI summary、Issue 或 PR。

DB-only release checkpoint 使用 `artifactKind=db-checkpoint` 与 `backupClass=release-db`，只包含 logical database dump、manifest/checksum、encrypted artifact、sidecar 与 completion marker；artifact 中没有 Storage snapshot，也不连接 Supabase Storage。`db:recovery:restore` 只接受 `artifactKind=full`，DB-only 产物必须使用显式的 `db:recovery:restore-db-checkpoint` 数据库恢复/验证 contract，不能把“未采集 Storage”伪装成空 Storage snapshot。`daily`、`manual` 和按需 `pre-release` artifact 才包含真实 Storage inventory/object copy，并使用 `artifactKind=full`。

## 离线消费者安全计量

计量输出为 best-effort：输出或 Step Summary 写入失败只尝试记录固定 `offline_consumer_accounting_unavailable` warning，不输出原始错误/路径，不把已完成的 artifact/read-back 或 snapshot 改判为失败。真实 dump、备份、read-back、export 或落盘错误仍遵循原失败门禁。

成功完成 canonical artifact 的 R2 read-back 后，artifact owner 将已有 manifest 投影为 `offline_consumer_summary` JSON，并写入 GitHub Step Summary。只输出 consumer、run/GitHub run、source release/project、开始/结束时间、`exported` 状态与聚合数字；不输出 SQL/业务行、Auth hash、文件 checksum、对象路径或 credential。它不新增 dump、COUNT 或业务 SELECT，也不改变 full/checkpoint、retention、guard 或 completion contract。

| 字段 | Recovery 口径 |
| --- | --- |
| `dump_file_bytes` | manifest 中 roles/schema/data 三个未压缩 SQL 文件的 bytes 之和，包含 COPY 转义与文件语法 |
| `compressed_artifact_bytes` | 同次已验证的最终 `.tar.gz.age` 文件 bytes，含压缩和加密开销 |
| `storage_download_bytes` / `storage_objects` | full manifest 已捕获对象的 bytes/count；DB-only 未采集，写 `null` |
| `rows` / `logical_payload_bytes` / `snapshot_file_bytes` / `tables` | recovery 没有对应既有计量，写 `null`，不解析 dump 或补查生产 |

这些数字分别描述文件、逻辑数据或对象内容，均不是供应商计费 Egress；不含 PostgreSQL/HTTP/TLS framing、重试、R2 read-back 等网络开销，不能相加推导官方账单。Preview 的同格式计量见 [Preview mirror](./preview-mirror.md#离线消费者安全计量)。生产费用改善仍需同负载窗口与供应商账单独立验收。

## Storage policy 与 retention 语义

Storage inventory 只接受 `STANDARD` bucket，并且每个 bucket 必须命中以下 registry；缺失 type、unsupported type 或未知 bucket 一律 fail closed：

| Bucket | Recovery class | Restore mode | 语义 |
| --- | --- | --- | --- |
| `team-logos` | `durable` | `always` | 作为长期业务资产恢复 |
| `season-public-assets` | `durable` | `always` | 公开赛事运营图片（当前为群二维码）作为长期业务资产恢复 |
| `education-evidence` | `temporary-sensitive` | `active-reference-only` | 只恢复恢复后数据库仍 active reference 的 object |

`education-evidence` 的 active business copy 仍由应用 canonical retention policy 管理：审核完成后 7 天清理，顺序是先删 Storage object、再清空数据库 reference。private encrypted DR copy 统一按 `production/` 的 30 天 retention 保留；这只是灾备证据窗口，不延长 active business copy 的生命周期。恢复时，snapshot 中已过期或已不再是 active reference 的 evidence 永远不会重新上传或重新激活，只在安全 summary 中计数。

backup 不直接写 education-specific SQL。所有 managed references 必须经过 policy owner；未来新增 bucket 先新增 registry、reference owner 和正反例测试，再允许进入 snapshot/restore。

## Provider 配置与凭据

GitHub `production` job 读取以下名称；值不得写入仓库、Issue、PR、CI summary 或日志：

| 名称 | 类型 | 用途 |
| --- | --- | --- |
| `DATABASE_URL` | secret | production runtime/migration 使用的 Transaction Pooler URL（`:6543 / pgbouncer=true`） |
| `RIVALHUB_PRODUCTION_BACKUP_DATABASE_URL` | secret，可选 | 经过固定 project/host 校验的 Session Pooler（`:5432`）backup connection；缺省从 `DATABASE_URL` 派生 |
| `SUPABASE_SECRET_KEY` | secret | backup 的 canonical Supabase API credential；脚本只执行受控 dump/Storage read |
| `RIVALHUB_BACKUP_AGE_RECIPIENT` | environment variable | backup runner 只能使用的 age 公钥 |
| `RIVALHUB_PRODUCTION_BASE_URL` | environment variable | canonical production HTTPS origin 与 release identity read-back |
| `RIVALHUB_R2_ACCOUNT_ID` / `RIVALHUB_R2_BUCKET` | environment variables | private recovery bucket identity |
| `RIVALHUB_R2_ACCESS_KEY_ID` / `RIVALHUB_R2_SECRET_ACCESS_KEY` | secrets | 标准 R2 S3 API credentials，用于 backup 写入核验及 fetch 离线拉取 |
| `CLOUDFLARE_API_TOKEN` | secret（本地按需） | 本地按需执行 `pnpm db:recovery:r2:verify` / `apply` 时的 Cloudflare R2 provider read/apply |

这次 hardening 不进行 PostgreSQL TLS 设置迁移，也不进行 `service_role` 全仓库改名或权限扩大；现有 backup connection 的 TLS 行为保持其既有 owner。`db:recovery:fetch` 复用标准 R2 credential（`RIVALHUB_R2_ACCESS_KEY_ID`、`RIVALHUB_R2_SECRET_ACCESS_KEY`、`RIVALHUB_R2_ACCOUNT_ID`、`RIVALHUB_R2_BUCKET`），在完全隔离的环境中抓取加密备份产物；脚本仅暴露 `head` 与 `download` 只读接口。

age private key 只保存在离线 recovery kit/password manager。它不能进入 GitHub Environment、仓库或 R2；只在本地 isolated restore 时短暂提供给 `restore.ts`。

## R2 retention contract

首次配置或变更时运行 `pnpm db:recovery:r2:apply`；日常/变更后运行 `pnpm db:recovery:r2:verify` 做 provider read-back。脚本先验证 Cloudflare GET shape 与私有访问属性，再核验 30 天生命周期与锁定规则。

Cloudflare 默认的 `Default Multipart Abort Rule` 只清理 incomplete multipart upload，不等同于 completed-object deletion，不会被误判为冲突。所有生产恢复产物统一使用单一规则：

| Rule ID | Prefix | Retention | Bucket lock |
| --- | --- | ---: | ---: |
| `rivalhub-production-30d` / `rivalhub-production-lock` | `production/` | 30d | 30d |

所有 `daily`、`pre-release`、`manual`、`release-db` 产物均归属于 `production/` 前缀，30 天内由 Cloudflare R2 bucket lock 保护不可被覆盖或删除，30 天后由 lifecycle 规则自动清理。字段与 API payload 以 [Cloudflare R2 Lifecycle API](https://developers.cloudflare.com/api/resources/r2/subresources/buckets/subresources/lifecycle/)、[Object lifecycles](https://developers.cloudflare.com/r2/buckets/object-lifecycles/) 和 [Bucket Lock API](https://developers.cloudflare.com/api/resources/r2/subresources/buckets/subresources/locks/) 为准。

`recovery-backup.yml` 与 Release 的 `production_migration` job 共享 `rivalhub-production-state-serialization` concurrency group（`queue: max`、`cancel-in-progress: false`），确保备份与 production migration 不并发。Release 自身使用独立的 `rivalhub-release-lineage` 保持版本谱系串行。

## Backup 命令与失败语义

普通本地 shell 不应运行 production backup。受保护 workflow 调用：

```bash
pnpm db:recovery:backup daily
pnpm db:recovery:backup manual
pnpm db:recovery:backup pre-release
pnpm db:recovery:checkpoint
```

`db:recovery:backup` 必须通过 production target/project/host/URL、Session Pooler、Supabase key、age recipient 与 R2 writer 校验；`db:recovery:checkpoint` 只通过 production database、age recipient 与 R2 writer 校验。两者都不要求 remote DB write authorization，也不执行 application mutation。任何 database dump、policy-owned reference read、full artifact 的 Storage snapshot、加密、R2 PUT/HEAD/real GET/hash read-back 失败，整个 run 失败且不得产生可信 completion 状态；DB-only checkpoint 不读取 Storage，workflow 不上传明文 Actions artifact。

Storage inventory/download 失败只记录操作阶段和经过校验的 HTTP status，不输出 provider 原始错误、object key 或凭据。HTTP 402 时先在 Supabase Dashboard 核实账单、用量或 Spend Cap 限制；401/403 时检查受保护 workflow 的 Storage 凭据和权限。修复 provider 配置后重新运行受保护 backup workflow，并核实完整 artifact 的 completion 与 read-back；不得跳过 Storage、把失败伪装成空清单或依靠反复重试绕过限制。

`pnpm db:recovery:checkpoint` 是不可逆 migration 的 DB-only gate：它只要求 database、age recipient 与 R2 credentials，不要求 Supabase Storage secret；完成 marker 出现前，Release 不得执行 production mutation。普通 application-only、forward-compatible migration 或仅 release infra 的发布不自动执行上述 backup/checkpoint。

## Offline read-only fetch

在离线取证或准备演练的机器上，设置标准 R2 凭据并指定输出目录：

```bash
export RIVALHUB_R2_ACCOUNT_ID='...'
export RIVALHUB_R2_BUCKET='rivalhub-recovery'
export RIVALHUB_R2_ACCESS_KEY_ID='...'
export RIVALHUB_R2_SECRET_ACCESS_KEY='...'

pnpm db:recovery:fetch \
  --completion-key production/manual/YYYY-MM-DD/<run-uuid>.complete.json \
  --output /private/path/new-recovery-run
```

fetch 固定按 completion → sidecar → encrypted artifact 顺序执行 HEAD/真实 GET 与 checksum 验证，核对 run identity、artifact size/hash 和 sidecar/completion relationship；只把三个已验证文件放进一个全新的 `0700` 目录，拒绝覆盖已存在目录。它严格只执行 HEAD/GET 下载，不连接 PostgreSQL/Supabase，不调用 Cloudflare configuration API，不执行 PUT，不读取 age private key，也不在 fetch 阶段解密 artifact。

### 没有本地 R2 凭据时取件

从受保护的 `main` 手动运行 **Recovery offline download**，输入已完成 full backup 的 R2 completion key。工作流核对三个对象，并将 15 分钟有效的三个 GET URL 加密给现有离线灾备 identity。Actions 只保存加密凭据，R2 继续保存原备份。按 completion、sidecar、encrypted artifact 的顺序取件到私有目录，立即用 `db:recovery:restore` 的 manifest、completion 和 artifact 校验。签名 URL 不写入终端输出、仓库或验收记录。

## Recovery format baseline

当前 Recovery format 固定为版本 2（`RECOVERY_FORMAT_VERSION = 2`）。解析器直接校验 format version 相符性，不支持未知版本。

## Isolated restore

普通 restore 使用当前官方 production 项目的最近备份，不再接受旧 Supabase 项目来源；目标只接受显式 isolated loopback target，代码没有 production destructive restore command。最小环境如下：

```bash
export RIVALHUB_RECOVERY_TARGET=isolated
export RIVALHUB_RECOVERY_DATABASE_URL='postgresql://...@127.0.0.1:.../postgres'
export RIVALHUB_RECOVERY_SUPABASE_URL='http://127.0.0.1:54321'
export RIVALHUB_RECOVERY_PUBLISHABLE_KEY='...'
export RIVALHUB_RECOVERY_SERVICE_ROLE_KEY='...'
export RIVALHUB_BACKUP_AGE_IDENTITY_FILE='/private/path/recovery-identity.txt'
unset RIVALHUB_ALLOW_REMOTE_DB_WRITE
```

full restore 必须运行在 exact shipped tag 的兼容 application release；它按 snapshot 的 migration terminal 截取 active prefix，不自动推进 fresh target，也不 downgrade 既有 ledger。目标已有 application/Auth/Storage rows 或 Drizzle migrations 时拒绝继续，必须换 disposable target。DB-only restore 同样要求 exact shipped tag 与 fresh isolated PostgreSQL target，但不要求 Supabase API/Storage credentials。

```bash
pnpm db:recovery:restore \
  --artifact /private/path/new-recovery-run/artifact.tar.gz.age \
  --manifest /private/path/new-recovery-run/sidecar.json \
  --completion /private/path/new-recovery-run/completion.json
```

上面的 `db:recovery:restore` 是 full recovery restore，只接受 `artifactKind=full`，要求 isolated Supabase API/Storage target。DB-only checkpoint 使用下面的显式入口；它只接受 `artifactKind=db-checkpoint`，只要求 isolated PostgreSQL target，不读取或写入 Supabase Storage：

```bash
pnpm db:recovery:restore-db-checkpoint \
  --artifact /private/path/new-recovery-run/artifact.tar.gz.age \
  --manifest /private/path/new-recovery-run/sidecar.json \
  --completion /private/path/new-recovery-run/completion.json
```

### 最近备份恢复后的权限处理

项目接受日常备份窗口内的数据和权限变更丢失风险。正常备份成功时 RPO 目标为 24 小时；实际损失窗口以最近一次可用备份的时间为准。恢复最近可用备份后，由维护者根据已知变更重新禁用账号、撤销会话或设备授权，并核对管理员权限和身份归并。使用现有管理能力处理，不建设快照外撤销账本、自动对账或恢复放行状态机。

恢复在维护窗口内执行：停用应用及独立写者，验证恢复数据与 provider 配置，完成上述人工权限处理，再恢复服务和 scheduler。普通隔离恢复命令仍只接受 isolated target；生产切流按对应操作流程执行。计划迁库使用停写后的最终数据并对账，见 [迁库 SOP](./supabase-relocation.md)。

顺序固定为：

```text
sidecar/completion/artifact checksum
→ age decrypt + safe archive inspection
→ format/source identity + compatible shipped release
→ fresh target empty check + exact migration prefix
→ DB data restore + migration/constraint/FK/domain/identity verification
→ canonical education retention reconciliation
→ policy-driven Storage bucket/object restore + per-object read-back
→ final DB/domain/privacy verification + application smoke
```

DB-only restore 使用独立的简化顺序：

```text
sidecar/completion/artifact checksum
→ age decrypt + safe archive inspection（拒绝任何 Storage snapshot）
→ artifactKind=db-checkpoint + compatible shipped release
→ fresh PostgreSQL target empty check + exact migration prefix
→ DB data restore + database integrity/domain verification
→ explicit DB-only verification summary（Storage=not-captured）
```

`roles.sql` 只作审查证据，不由普通 isolated command 自动回放；`schema.sql` 也不是 replay input，目标 schema 由 active migration prefix 重建。恢复后的 active business copy 继续遵守 7 天 policy；旧 snapshot 中过期或失去 active reference 的 temporary-sensitive evidence 不重新激活。

隔离恢复期间 scheduler 保持 disabled/not provisioned，不复制 Vault/root encryption/provider secret，也不 dispatch production endpoint。应用 smoke 只使用与 snapshot terminal 兼容的 shipped code 和 isolated URL，至少覆盖 public read-model 与受控 admin/session 代表路径；scheduler 只有在 DB/domain/privacy、Storage 和 config presence 证据齐全后，才由现有 protected owner 最后 provision/verify。

Verifier 分为两层：
1. **通用数据库完整性**：检查 terminal migration、critical tables 存在性、PG constraint 校验状态，并通过通用外键校验器扫描所有孤立外键行。
2. **核心业务 Invariants**：检查 5 项数据库约束无法完全覆盖的跨域一致性事实：
   - `auth.active_users_auth_id_mapping`：active 用户必须映射至有效的 auth.users；
   - `identity.merged_target_invalid`：merged 用户必须指向合法的 active canonical 用户；
   - `entry.roster_member_scope`：报名成员必须在同一队伍参赛申请范围内；
   - `match.major_ownership_shape`：阶段比赛归属与 managed key 形状一致性；
   - `education.expired_sensitive_evidence`：已过期的敏感凭证不作为有效事实复活。

`SELECT 1`、首页 HTTP 200 或 `auth.users` 与 `public.users` 数量相等都不能单独作为 restore success。

## Cold-start provider configuration inventory

真实恢复 acceptance 还必须人工 read back 下列 provider/config presence；只记录存在性、owner、版本/plan、capability 和 retention，不记录 secret value、用户数据或下载内容：

| System | Cold-start inventory |
| --- | --- |
| Supabase | project/plan；physical backup/PITR capability 与 retention；Auth settings/API keys；Realtime settings；required DB extensions/settings；Storage bucket/config；Edge Functions/triggers/policies |
| Cloudflare R2 | account/bucket identity；30d lifecycle/lock；managed/custom domain disabled；标准 S3 credentials presence |
| GitHub | `production` Environment；required secrets/vars presence；release/recovery workflow permissions；`rivalhub-release-lineage` 与 `rivalhub-production-state-serialization` concurrency groups |
| Scheduler | 进程内调度开关、启动补跑、自动与人工执行的健康记录 |

Supabase database backup 不包含 Storage objects；clone/restore 还需人工重建上述 Storage/Auth/Realtime/extension/provider 配置。没有 provider read-back 时，不能把 automatic backup、PITR、scheduler 或 cutover 写成已可用；R2 logical snapshot 也不能代替 provider physical backup。

## Rehearsal 与关闭条件

2026-11-12 JST 演练使用 v2.25.43 的 2026-11-11 06:06:36 UTC 生产快照，开始取件时快照约 14 小时。加密制品 27,957,518 字节，离线回读核对 SHA-256。隔离恢复命令用时 5.34 秒，核对迁移终点 `0106_vengeful_paibok`、数据库约束与领域不变量，并回读 84 个 Storage 对象。该快照没有需跳过的已失效临时对象。以原版应用验证首页与版本端点、匿名管理页跳转、隔离合成账号密码登录，以及授予管理员角色后读取设置页。 [生产备份](https://github.com/Starfie1d1272/RivalHub/actions/runs/42970047756) [离线取件](https://github.com/Starfie1d1272/RivalHub/actions/runs/43093499170)

Issue 只有在以下真实 evidence 全部完成后才允许关闭：

```text
production encrypted backup
→ private R2 artifact/sidecar/completion PUT + HEAD + real GET/hash read-back
→ offline fetch (使用标准 R2 凭证，只读路径)
→ 离线 private key 解密
→ disposable isolated target restore/verify
→ policy-driven Storage restore、retention/privacy verification
→ compatible shipped code public/admin smoke
→ measured RPO/RTO 与 target gap
```

记录安全摘要即可：run identity、snapshot/restore 时间、migration terminal、producer/source identity、DB/object count/bytes、verification、RPO/RTO、isolated target cleanup。不得把 raw dump、PII、教育 evidence、object key 明文、secret 或 private key 作为 Issue/PR evidence。Production destructive restore、provider cutover 和 incident freeze 仍须另建 emergency approval path；普通 `db:recovery:*` 命令永远不承担这些写操作。
