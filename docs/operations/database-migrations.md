# PostgreSQL 迁移

`drizzle/migrations/` 保存唯一活动链，`0000_baseline.sql` 建立 PostgreSQL 17 的业务表、参考数据、函数和触发器。Drizzle snapshot 跟踪 ORM schema，Baseline 中手写的函数、约束和触发器继续由 SQL 迁移显式维护。

## 开发与升级

变更 ORM schema 后运行 `pnpm db:generate`，审阅 SQL、metadata 和数据影响。手写 SQL 与依赖的业务约束同一次交付。运行 `pnpm db:check` 检查已变更的 SQL 风险和元数据。真实 PG 回放见 [测试](../testing.md)。

运行 [部署文档](../deployment.md) 的 canonical migration runner。它检查账本是活动链的精确前缀，然后应用待执行迁移。枚举新增值若被后续迁移使用，runner 先提交枚举变更。已经在用的迁移由 SQL 内容和时间戳标识，后续修改应追加新迁移。

## 迁移世代

Baseline 用于新安装和经过单独验收的旧系统切换。旧版数据库、脚本和账本见 [`v2.27.3`](https://github.com/Starfie1d1272/RivalHub/tree/v2.27.3)。旧 Drizzle ledger 不能直接延续到新链。正式业务导入先确认目标 schema、列映射和内置目录冲突，并在隔离环境演练保存主键、引用及触发器行为。全库恢复与旧系统业务数据转换是两条操作路径，前者沿用 [当前备份](disaster-recovery.md) 自带的 schema 和 ledger。
