<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./public/brand/rivalhub/rivalhub-lockup-horizontal-transparent-tight.png" />
    <source media="(prefers-color-scheme: light)" srcset="./public/brand/rivalhub/rivalhub-lockup-horizontal-transparent-tight-light.png" />
    <img src="./public/brand/rivalhub/rivalhub-lockup-horizontal-transparent-tight-light.png" alt="RivalHub" width="360" />
  </picture>
</p>

<p align="center">
  <strong>面向高校电竞赛事的开源赛事运营平台</strong><br />
  <sub>Open-source tournament operations for collegiate esports.</sub>
</p>

<p align="center">
  <a href="https://github.com/Starfie1d1272/RivalHub/releases"><img src="https://img.shields.io/github/v/release/Starfie1d1272/RivalHub?display_name=tag" alt="Latest Release" /></a>
  <a href="https://github.com/Starfie1d1272/RivalHub/actions/workflows/ci.yml"><img src="https://github.com/Starfie1d1272/RivalHub/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI" /></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/License-AGPL--3.0-blue.svg" alt="License: AGPL-3.0" /></a>
  <img src="https://img.shields.io/badge/Next.js-App_Router-black?logo=next.js" alt="Next.js" />
  <img src="https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Drizzle-ORM-C5F74F?logo=drizzle&logoColor=black" alt="Drizzle ORM" />
  <img src="https://img.shields.io/badge/PostgreSQL-17-4169E1?logo=postgresql&logoColor=white" alt="PostgreSQL 17" />
  <img src="https://img.shields.io/badge/pnpm-12-F69220?logo=pnpm&logoColor=white" alt="pnpm" />
  <a href="./CONTRIBUTING.md"><img src="https://img.shields.io/badge/PRs-welcome-brightgreen.svg" alt="PRs Welcome" /></a>
</p>

<p align="center">
  <a href="https://match.starfie1d.top">Live Site</a> ·
  <a href="./docs/README.md">Docs</a> ·
  <a href="./docs/roadmap.md">Roadmap</a> ·
  <a href="./CONTRIBUTING.md">Contributing</a>
</p>

![RivalHub — 赛事首页](./docs/assets/screenshots/rivalhub-home.png)

RivalHub 是一个面向高校电竞赛事的开源赛事平台。目前主要用于 NJU Rivals 和 NJU Major，覆盖报名、组队、资格审核、赛程、比赛管理、数据统计和赛事历史。

Rivals 与 Major 共用账号、长期 Team、比赛和数据基础设施，同时保留各自不同的报名方式和赛制流程。

平台数据中心位于 `/stats`，默认汇总全部公开历史赛事；赛事选择器可切换单届范围。全站导航固定为赛事、队伍、数据中心，赛事内部业务入口保持独立。统计口径与公开数据边界见 [领域模型](docs/domain-model.md)，交互 contract 见 [UI system](docs/ui-system.md)。

## 主要功能

- **选手与竞技档案** — 统一维护身份、教育资格和竞技资料，并在不同赛事之间复用。
- **Team 与参赛管理** — Team 长期存在，每届赛事单独管理参赛名单、成员确认和审核状态。
- **报名与资格审核** — 支持个人或队伍报名、资格核验、补正、候补和管理员审核。
- **赛事流程** — 已覆盖选秀、循环赛、Swiss、双败淘汰和 Playoffs 等流程。
- **比赛管理** — 支持时间协商、阵容与 BP、地图和系列赛结果、弃赛、更正、恢复与纪律处理。
- **数据统计** — 提供赛季排行榜、比赛结果和选手统计，并持续完善跨赛事历史展示。

## Rivals 与 Major

| 体系 | 参赛方式 | 主要流程 |
| --- | --- | --- |
| **Rivals** | 个人报名 | 审核 → 队长投票 → 蛇形选秀 → 循环赛 → 双败淘汰 |
| **Major** | 长期 Team 组队报名 | 成员确认 → 资格审核 → 管理审核 → 赛前冻结 → 三阶段 Swiss → Playoffs |

2026 NJU Rivals 已完整通过 RivalHub 运行，覆盖从报名、选秀到比赛、统计和赛季收尾的完整流程。

## 赛事运行

### 按角色开始

| 角色 | 入口与下一步 |
| --- | --- |
| 办赛方／赛事管理员 | 新建赛事由超级管理员操作；办赛方先联系平台运营取得赛事及对应管理授权。从赛事后台的赛前工作区完成配置、审核和冻结，再进入比赛工作台。见 [赛事生命周期](docs/workflows.md#season-lifecycle)、[Major 赛前流程](docs/workflows.md#major-prestart)。 |
| 队长／队员 | 登录后从「我的」查看本人待办，再进入目标赛事报名。Major 由长期队伍队长创建本届报名、维护名单，成员逐一确认；个人报名赛事按本届报名入口办理。见 [账号与资料](docs/workflows.md#account-and-long-lived-profile)、[队伍报名与审核](docs/workflows.md#major-registration-and-review)、[Rivals 流程](docs/workflows.md#rivals)。 |
| 裁判／解说 | 从赛事管理的比赛总览认领并进入自己的比赛，按 [裁判与管理员手册](docs/operations/major-referee-guide.md) 核对首发、BP、逐图赛果与赛后资料。Perfect 建房、房间内操作和现场协调由人执行；Mizar 设备与 OBS 节目制作在 Mizar 侧处理。 |

资格或名单阻塞先按页面提示补正并联系本届管理员；赛果争议、回档和处罚由管理员保留原因与证据，按 [异常处理与赛后争议](docs/operations/major-referee-guide.md#赛后与争议) 升级赛委会。权限或平台故障交平台运营处理，公开反馈不要包含账号凭据或私密材料。

手册描述已实现的操作路径；代码与隔离测试不等于 Perfect／Mizar／OBS 实机或生产验收，现场仍需赛前联调。下方本地开发入口只用于开发环境。

从选秀、循环赛到双败淘汰，赛程和晋级关系都在 RivalHub 内推进；Major 则进一步覆盖 Team 报名、资格审核、Swiss 和 Playoffs。管理员可以在后台处理名单、比赛结果、更正和恢复等赛务工作。

![Rivals 双败淘汰赛](./docs/assets/screenshots/rivals-bracket.png)

## 数据与历史

比赛结果和选手数据会继续用于赛季排行榜与统计页面。更完整的 Player、Team 与 Event 跨赛事历史仍在 2.x 中继续完善。

![Rivals 赛季排行榜](./docs/assets/screenshots/rivals-ranking.png)

## 项目范围

RivalHub 面向高校和社区的 CS2 赛事运营，代码以 AGPL-3.0 开源。独立实例按下方步骤部署，生产切换和验收由实例维护者负责。

后续产品方向见 [`docs/roadmap.md`](./docs/roadmap.md)，具体开发状态以 GitHub Issues 为准。

## 快速自托管部署

RivalHub 使用 Docker Compose 在一台 Linux 主机（`linux/amd64`）上运行 Caddy、应用和 PostgreSQL 17，2C2G 起即可部署。业务数据、本地账号和图片附件全部保存在 PostgreSQL 中，部署主机只需拉取预构建镜像。

1. **获取部署文件**（宿主机需已安装 Docker 和支持 `up --wait` 的 Docker Compose，域名已解析到本机并开放 80/443）：

   ```sh
   git clone https://github.com/Starfie1d1272/RivalHub.git
   cd RivalHub
   ```

2. **创建配置文件 `.env`**：

   ```sh
   umask 077 && cp -n .env.example .env
   ```

   打开 `.env`，按注释填写域名（`RIVALHUB_DOMAIN`）、首个超级管理员邮箱（`RIVALHUB_OWNER_EMAIL`）、发信邮箱（`SMTP_*`），以及用 `openssl rand -hex 32` 分别随机生成的 3 项密码/密钥：
   - `POSTGRES_PASSWORD`：PostgreSQL 超级管理员密码（容器内部初始化用）
   - `RIVALHUB_DB_PASSWORD`：RivalHub 应用专用的受限数据库密码
   - `ADMIN_SESSION_SECRET`：浏览器登录态 Cookie 的加密密钥

3. **拉取镜像、初始化数据库并启动**：

   ```sh
   docker compose pull &&
     docker compose up -d --pull never --wait postgres &&
     docker compose run --rm --no-deps --pull never rivalhub node /app/migrate.cjs &&
     docker compose up -d --no-build --pull never --wait
   ```

4. **初始化管理员**：打开实例域名。实例尚无超级管理员时，使用 `.env` 中的 `RIVALHUB_OWNER_EMAIL` 注册并完成邮箱验证，系统会为该账号授予超级管理员权限。

从 `v2.28.0` 起，正式 [GitHub Release](https://github.com/Starfie1d1272/RivalHub/releases) 附有 OCI 镜像地址和 digest。生产部署建议固定 digest。复用宿主机 Caddy、升级与 R2 加密备份恢复见 [自托管部署指南](docs/deployment.md)。

## 本地开发

本地开发使用 `.nvmrc` 指定的 Node、`package.json` 指定的 pnpm 和独立 PostgreSQL 17。创建空开发库后运行：

```sh
pnpm install --frozen-lockfile
export RIVALHUB_LOCAL_DATABASE_URL='postgresql://rivalhub@127.0.0.1:5432/rivalhub_dev'
pnpm db:local:bootstrap
pnpm dev:local
```

测试 SMTP、真实 PG 集成和浏览器验证见 [本地开发](docs/operations/local-development.md)。

## 文档

| 文档 | 用途 |
| --- | --- |
| [`docs/README.md`](./docs/README.md) | 文档入口 |
| [`docs/roadmap.md`](./docs/roadmap.md) | 2.x 主线与 3.x 展望 |
| [`docs/architecture.md`](./docs/architecture.md) | 系统架构 |
| [`docs/domain-model.md`](./docs/domain-model.md) | 核心领域模型 |
| [`CONTRIBUTING.md`](./CONTRIBUTING.md) | 开发与提交规范 |

## 安全

安全问题请不要在公开 Issue 中披露技术细节，按仓库的 [Security Policy](https://github.com/Starfie1d1272/RivalHub/security/policy) 使用私密渠道报告。

## 许可证

[GNU Affero General Public License v3.0](./LICENSE)
