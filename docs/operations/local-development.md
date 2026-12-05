# 本地开发指南

## 环境准备与启动

先安装 `.nvmrc` 与 `package.json` 指定的 Node 和 pnpm 版本，安装依赖：

```sh
pnpm install --frozen-lockfile
```

准备一个仅监听本地回环地址的 PostgreSQL 17（本机安装或 Docker 容器都可以），建好空开发库，并确保连接账号拥有该库和 `public` schema 的所有权。然后初始化数据库并启动开发服务：

```sh
export RIVALHUB_LOCAL_DATABASE_URL='postgresql://rivalhub@127.0.0.1:5432/rivalhub_dev'
pnpm db:local:bootstrap
pnpm dev:local
```

- 首次运行 `pnpm db:local:bootstrap` 会执行全量迁移并写入本地开发种子数据；后续只跑新增迁移用 `pnpm db:local:migrate`。
- 如需在本地测试注册/找回密码邮件，可在环境变量里配一个测试 SMTP；隔离的浏览器测试也可以直接用 fixture 准备本地测试账号。

## 运行测试

- 日常开发按 [测试指南](../testing.md) 跑对应的单测或定向检查即可。
- 真实 PostgreSQL 17 集成测试需要可随时重建和清理的专用测试库（部分用例会临时停用触发器或注入故障，切勿指向有重要数据的库）：

  ```sh
  RIVALHUB_ALLOW_LOCAL_CONTAINERS=1 pnpm test:integration:pg17
  ```

- 端到端浏览器测试（依赖本地测试库 fixture）：

  ```sh
  pnpm test:e2e -- <spec>
  ```

如需验证完整的容器化生产形态，参考 [自托管部署指南](../deployment.md#从源码构建本地镜像) 与 [CI 说明](ci.md)。
