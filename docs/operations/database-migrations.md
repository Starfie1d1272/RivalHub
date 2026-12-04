# Database migrations

RivalHub 的数据库变更只通过 active Drizzle migration chain 演进。

## Authority

- `src/db/schema/`：当前应用 schema model；
- `drizzle/migrations/`：active migration ledger 与 SQL；
- `drizzle/legacy-migrations/`：只读历史，不参与当前迁移；
- `pnpm db:push`：被显式阻止。

不要用手工 SQL patch、Supabase Dashboard schema edit 或裸 `drizzle-kit migrate` 建立第二套 production migration path。

## 标准流程

### 1. 修改 canonical schema / domain owner

先明确结构变化属于哪个领域、是否改变现有 invariant，以及上一稳定版本是否仍依赖被修改的 owner。

### 2. 生成并审查 migration

```bash
pnpm db:generate
```

生成后必须人工阅读 SQL。需要 RLS、policy、grant、trigger、backfill 或 fail-closed validation 时，把 custom SQL 放入同一个 active migration，而不是另建手工步骤。

如果领域同时依赖 Supabase Storage，private bucket 的 contract 也必须由同一条 active migration 在 `storage.buckets` 可用时幂等收敛；plain PostgreSQL replay 可以条件跳过 Storage schema，但不能跳过对应的 public schema/constraint。不要在 Supabase Dashboard、`supabase/config.toml` 或第二条 provider migration chain 复制 bucket owner。

### 3. 运行 migration checks

```bash
pnpm db:check
```

`db:check` 同时执行 changed-surface migration risk classifier 与 Drizzle chain check。

对于 DROP、rename、ALTER TYPE、SET NOT NULL、可能 rewrite / exclusive lock 等风险，必须按 checker contract 提供对应的 durable annotation 和可解释理由；annotation 只记录已经完成的审查，不是绕过安全证明的开关。

Release Plan 使用同一 owner 将 active migration SQL 归类为 `none`、`forward-compatible` 或 `irreversible`；未识别的 SQL 按 `irreversible` fail closed。`forward-compatible` migration 进入 PostgreSQL 17 replay 与 production migrate/verify；`irreversible` migration 在 production mutation 前还必须完成 DB-only encrypted checkpoint。Storage object mutation 另行要求 full checkpoint。

### 4. 用真实 PostgreSQL 回放

```bash
pnpm test:integration
```

migration、constraint、transaction、locking 与 backfill 不能只靠 unit mock 证明。

Release workflow 的 plain PostgreSQL 17 rehearsal 使用：

```bash
pnpm db:release-rehearsal
```

该命令复用 `preparePg17Database()` 与 `scripts/db/migration-replay.ts`；CI PostgreSQL lane、Release 和本地 `db:local:migrate` 不维护相互漂移的 replay runner。所有 replay / protected remote migration 通过 `canonical-migrate.ts` 执行原始 active chain，在含 `ALTER TYPE ... ADD VALUE` 的 migration 后提交事务，再执行后续 migration；每一阶段仍由 Drizzle ORM migrator 维护原始 SQL hash 与 ledger，避免 PostgreSQL 在同一事务中使用尚未提交的 enum value。CLI wrapper 在独立子进程加载已校验的目标配置，使用 canonical `postgresConnection` 创建 node-postgres Pool；不把 URL 与显式 TLS 选项交给会丢弃 SSL 参数的 Drizzle Kit migrate 分支。

### 5. 验证 release compatibility

```bash
pnpm db:release-compat
```

该 gate 检查 previous stable shipped app 与 candidate migration 的 N/N+1 兼容边界。默认策略是：

```text
Release N+1: expand + backfill + app switch
Release N+2: old owner 不再被上一稳定版本依赖后再 contract cleanup
```

Issue #806 的 `0073_careless_pretty_boy` 是明确的未开放功能清理例外：赛事负责人确认推演从未开放并授权直接删除 `prediction_scenarios`，不做 N/N+1 staged rollout。兼容 checker 只对该精确 migration/relation 记录这一授权，其它 owner 继续按默认规则检查。

纯 additive migration 不要求机械拆成多个 release；会破坏上一稳定应用读写的变化必须跨 release 收敛。

## 旧 Storage 资产切换

1. 停止会向源 Storage 或目标数据库写入的应用，完成业务数据导入，并在目标库应用 `0117_stored_assets`。
2. 将 `DATABASE_URL` 指向自托管 PostgreSQL。脚本拒绝 Supabase 托管数据库域名。设置源项目的 `RIVALHUB_ASSET_SOURCE_URL` 和 `RIVALHUB_ASSET_SOURCE_SECRET_KEY`，运行 `pnpm db:migrate-stored-assets --apply`。
3. 核对输出的对象和引用计数，再用新版应用打开代表性队标、赛事 Logo、群二维码和私有教育材料。确认二维码撤回后旧路径返回 404。

脚本先只读扫描业务引用，在事务外下载并验证图片。每个源对象只下载一次，外部图片链接和原 Storage 对象保留。目标库在一个短事务内写入附件，并仅切换仍保留原值的引用。若引用并发变更或被删除，整批写入回滚。源对象缺失或验证失败时不会写入目标库。核对数据后可重跑，脚本会跳过已迁引用。备份与还原目标库时，`stored_assets` 与业务引用一起导出和恢复。

## 社区奖名单与结果版本

`community_award_recipients` 是完整名单事实。当前 service 在同一事务内锁定奖项、校验结奖策略与预期版本，维护完整名单、首位获奖者投影 `recipient_user_id` 和完整旧/新结果审计。延迟约束在提交时校验状态、名单与人数上限；数据库不再为旧单人 writer 同步名单或补写审计，也不使用 writer GUC 切换行为。

`community_awards_advance_result_version` 在状态、结果字段或显式 `result_version` 更新时统一落下 `OLD.result_version + 1`。审核、修改后重提和撤回仍由状态更新触发；规则设置与证据核验通过 service 的显式版本更新触发；结奖、更正与身份合并即使同时写多个触发列也只增加一次。仅请求补充说明或提交候选证据不推进结果版本。

迁移保留当前 shipped 应用仍使用的首位获奖者投影和约束。上一版完整名单 writer 在迁移后的滚动窗口内可继续运行，其显式版本更新仍只增加一次；更早的单人 writer 不再是受支持入口。删除投影列必须另行确认上一稳定 shipped 应用不再读写该列。

## Staging

存在远程状态、锁、兼容性或 release 风险时，使用受保护 staging workflow rehearsal；不要从个人 shell 直接写 staging。

见 [`staging.md`](./staging.md)。

## Production

Production migration 只由正式 release workflow 通过 canonical protected wrapper 执行。不要：

- 手工跑 `ALTER TABLE`；
- 使用 `db:push`；
- 对 production seed/reset；
- 从 Preview 或本地环境继承 production credential；
- 在 release 之外单独推进 schema 而不推进对应应用版本。

正式发布顺序见 [`release.md`](./release.md)。

## 历史身份与 BP 兼容性

涉及 additive 0096/0097/0098、durable generations 或 receipts 的迁移和恢复，应保留相应记录。旧 identity registry 不识别 receipt 外键时 merge 会失败，旧 BP worker 也不消费新 pending generation；恢复这些功能时需使用兼容版本并验证，不能仅凭首页恢复判断业务已经恢复。
