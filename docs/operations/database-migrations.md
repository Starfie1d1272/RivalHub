# 数据库迁移指南

`drizzle/migrations/` 存放当前唯一的活动迁移链，以 `0000_baseline.sql` 作为 PostgreSQL 17 基线，包含全部业务表、预置参考数据、自定义函数和触发器。Drizzle snapshot 负责跟踪 ORM Schema 变更，Baseline 里手写的函数、约束和触发器则通过 SQL 迁移继续维护。

## 开发与校验

1. 修改 Drizzle Schema 后，生成迁移文件并人工检查生成的 SQL 与数据影响：

   ```sh
   pnpm db:generate
   ```

2. 如果涉及手写 SQL 或业务约束变更，放到同一次提交中一起交付，然后运行风险与元数据检查：

   ```sh
   pnpm db:check
   ```

3. 生产和自托管升级统一通过镜像内置的 `/app/migrate.cjs` 执行（见 [自托管部署指南](../deployment.md)）。迁移器会先校验当前数据库账本与活动链前缀完全一致，再按顺序执行待应用迁移；遇到新增 PostgreSQL 枚举值被后续迁移依赖的情况，会自动分段提交。已经发布并执行过的迁移严禁回改，后续调整一律追加新迁移。

## 迁移世代说明

- `0000_baseline.sql` 用于全新自托管安装，以及经过隔离演练验证的旧系统切换。
- 旧版托管架构（Supabase 时代）的迁移脚本与账本保留在 Git tag [`v2.27.3`](https://github.com/Starfie1d1272/RivalHub/tree/v2.27.3)，旧版 Drizzle 账本不能直接衔接当前新链。
- 从旧库一次性导入业务数据时，需保留原始主键、外键与触发器语义，并沿用目标库的 Baseline 账本；而日常灾备恢复（见 [备份与恢复手册](disaster-recovery.md)）则是直接还原新体系自身导出的完整数据库与账本。
