# Mizar LIVE 接收与容量验证

`src/lib/mizar/` 核验 installation、来源、权威版本、地图和事件顺序。LIVE 上报在短事务内核验并更新 `src/lib/runtime/live-snapshots.ts` 中的最新帧。公开页面以短轮询读取匿名投影。可靠赛果、来源接管和正式结果写入沿用各自业务 owner，协议见 [Mizar 契约](../contracts/)。共享读取和比赛页的常规刷新见 [技术架构](../architecture.md)。

## 容量证据

- 用真实 PG 集成验证设备撤销、来源切换、地图顺序、过期帧和背压。
- 用 `pnpm exec tsx scripts/db/run-server-cli.ts scripts/db/mizar-http-resource-fixture.ts` 构造本地赛事负载。按脚本参数准备只连接 loopback 的开发库和应用。
- 用结构化日志区分入口拒绝、数据库等待和帧可见性。记录 Producer 数、轮询请求数、app/DB CPU、pool 等待和 p95，跨测试窗使用相同观测口径。
- 进程重启后的首帧由来源重新上报。验证无人写入时帧到期，完赛、撤回公开、切图或换源后旧帧消失。

早期发布窗口和旧投递方式的测量数据可从 [历史版本](https://github.com/Starfie1d1272/RivalHub/tree/v2.27.3/docs/operations/evidence) 查阅。
