---
"rivalhub": minor
---

退役自研 DB 流量遥测、Telemetry Worker 与浏览器产品遥测：

- 移除 `/admin/telemetry` 遥测分析页、`/api/product-telemetry` 接口与后台导航入口；`/admin/settings` 高级诊断只保留「定时任务」「完整性」「依赖与备份保障」三项健康状态。
- 移除浏览器产品遥测埋点（操作、筛选、任务步骤与内容就绪事件），前端不再上报任何客户端遥测事件。
- 移除 DB 流量遥测、SQLite spool、pg client 测量包装与 Cloudflare Telemetry Worker；连接池快照不再返回 client 字段，`runtime.pool.query` 与 `runtime.pool.hold` 日志不再输出。
- 自托管 `.env` 与 compose 不再需要 `PRODUCT_TELEMETRY_*`、`DB_TRAFFIC_KEY`、`DB_TRAFFIC_SPOOL_DIRECTORY`；postgres 服务通过启动参数开启 `log_min_duration_statement=500` 与 `pg_stat_statements`，慢查询与语句统计由 PostgreSQL 自身记录。
- 保留 `/api/health`、结构化脱敏日志、Mizar 读预算诊断计数、连接池获取统计、定时任务健康检查与全部业务功能。
