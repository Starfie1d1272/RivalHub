# 本地开发

安装 `.nvmrc` 与 `package.json#packageManager` 指定的工具，运行 `pnpm install --frozen-lockfile`。准备独立、只监听 loopback 的 PostgreSQL 17，本机进程或容器均可。创建空的本地开发库，使用有该库和 `public` schema 所有权的账号。

```sh
export RIVALHUB_LOCAL_DATABASE_URL='postgresql://rivalhub@127.0.0.1:5432/rivalhub_dev'
pnpm db:local:bootstrap
pnpm dev:local
```

连接串按本地账号设置。首次 bootstrap 回放迁移并写入开发种子。后续迁移用 `pnpm db:local:migrate`。本地登录邮件若需要送达，配置测试 SMTP；隔离的浏览器 fixture 也可直接准备本地凭据。

普通迭代用 [测试指南](../testing.md) 的定向检查。使用真实 PostgreSQL 集成套件时，连接到专用测试集群，其测试账号需创建、删除隔离数据库。部分测试需要临时停用触发器或注入故障，只在可丢弃测试集群以管理员运行。

```sh
RIVALHUB_ALLOW_LOCAL_CONTAINERS=1 pnpm test:integration:pg17
```

已有本地 fixture 后可运行 `pnpm test:e2e -- <spec>`。浏览器 fixture 的清理依赖可丢弃测试数据库的权限。生产形态验证见 [部署](../deployment.md) 和 [CI](ci.md)。
