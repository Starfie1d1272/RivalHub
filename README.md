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
  <a href="https://match.starfie1d.top">线上站点</a> ·
  <a href="#快速自托管部署">快速部署</a> ·
  <a href="./docs/README.md">文档</a> ·
  <a href="./docs/roadmap.md">Roadmap</a> ·
  <a href="./CONTRIBUTING.md">参与贡献</a>
</p>

![RivalHub — 赛事首页](./docs/assets/screenshots/rivalhub-home.png)

RivalHub 是一个面向高校与社区 CS2 赛事的开源运营平台，目前服务于 NJU Rivals 与 NJU Major。它把报名审核、组队选秀、在线地图 BP、实时赛况、赛后统计与观赛互动整合在一套可独立自托管的系统里。

## 核心功能

- **多赛制赛事运行**：原生支持个人选秀联赛（Rivals）与长期战队杯赛（Major），共用账号、战队和历史数据底座，覆盖循环赛、Play-in、三阶段 Swiss、双败淘汰与 Playoffs。
- **完整单场赛务链路**：打通时间协商、赛前首发与选手核心数据对位、在线 Veto Room 地图 BP、Mizar 实时赛况与战术雷达、计分板 OCR / DAK Demo 赛后导入、赛果更正与解说录像回放。
- **数据中心与生涯档案**：在 `/stats` 汇总全站与单届赛事的选手、队伍、地图池、武器分布与单场纪录（多杀、残局、经济转化等），支持按阶段、赛制与地图筛选，并沉淀长期选手与队伍履历。
- **观赛推演与 Pick'Em**：提供交互式 Swiss / 淘汰赛晋级路径推演与一键保存 Pick'Em，配套 3D 可旋转赛事纪念币与挑战任务，以及免费赛果预测、社区积分竞猜和社区奖评选。
- **赛事运营后台**：面向办赛方、裁判与解说的统一工作区，内置高校教育认证审核、解说自助认领、纪律处罚、审计日志与定时任务监控。

## 界面预览

<table>
  <tr>
    <td width="50%" align="center">
      <img src="./docs/assets/screenshots/match-live.webp" alt="实时赛况与战术雷达" /><br />
      <sub><b>实时赛况与战术雷达</b></sub>
    </td>
    <td width="50%" align="center">
      <img src="./docs/assets/screenshots/match-detail.png" alt="比赛详情与多图统计" /><br />
      <sub><b>比赛详情与多图统计</b></sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="./docs/assets/screenshots/match-veto.webp" alt="在线 BP 与完整禁选记录" /><br />
      <sub><b>在线 BP 与完整禁选记录</b></sub>
    </td>
    <td width="50%" align="center">
      <img src="./docs/assets/screenshots/match-lineup-h2h.webp" alt="赛前首发与核心数据对位" /><br />
      <sub><b>赛前首发与核心数据对位</b></sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="./docs/assets/screenshots/match-map-profile.webp" alt="双队地图画像与近期战绩" /><br />
      <sub><b>双队地图画像与近期战绩</b></sub>
    </td>
    <td width="50%" align="center">
      <img src="./docs/assets/screenshots/stats-hub.png" alt="全站与单届数据中心" /><br />
      <sub><b>全站与单届数据中心</b></sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="./docs/assets/screenshots/swiss-pickem.webp" alt="Swiss 交互推演与 Pick'Em" /><br />
      <sub><b>Swiss 交互推演与 Pick'Em</b></sub>
    </td>
    <td width="50%" align="center">
      <img src="./docs/assets/screenshots/pickem-coin.png" alt="3D 赛事纪念币与挑战任务" /><br />
      <sub><b>3D 赛事纪念币与挑战任务</b></sub>
    </td>
  </tr>
</table>

## 快速自托管部署

> 第一次自己买服务器、配域名？直接看 **[零基础高校办赛自托管教程](docs/getting-started-self-hosting.md)**，从买服务器、解析域名、配发信邮箱到上线建赛一步步带你跑通。

RivalHub 通过 Docker Compose 在单台 Linux 主机（`linux/amd64`）上运行 Caddy、Next.js 应用与 PostgreSQL 17，2C2G 起即可部署。业务数据、本地账号和图片附件全部保存在 PostgreSQL 中，部署主机只需拉取预构建镜像。

1. **获取部署文件**（宿主机需已安装 Docker 与支持 `up --wait` 的 Docker Compose，域名解析到本机并放行 80/443）：

   ```sh
   git clone https://github.com/Starfie1d1272/RivalHub.git
   cd RivalHub
   ```

2. **创建配置文件 `.env`**：

   ```sh
   umask 077 && cp -n .env.example .env
   ```

   编辑 `.env`，按注释填写站点域名（`RIVALHUB_DOMAIN`）、首个超级管理员邮箱（`RIVALHUB_OWNER_EMAIL`）、发信邮箱（`SMTP_*`），并用 `openssl rand -hex 32` 分别随机生成 3 项密码/密钥：
   - `POSTGRES_PASSWORD`：PostgreSQL 超级管理员密码（仅用于容器首次初始化）
   - `RIVALHUB_DB_PASSWORD`：RivalHub 应用专用的受限数据库密码
   - `ADMIN_SESSION_SECRET`：浏览器登录态 Cookie 的加密密钥

3. **拉取镜像、初始化数据库并启动**：

   ```sh
   docker compose pull &&
     docker compose up -d --pull never --wait postgres &&
     docker compose run --rm --no-deps --pull never rivalhub node /app/migrate.cjs &&
     docker compose up -d --no-build --pull never --wait
   ```

4. **初始化首个超级管理员**：浏览器打开实例域名。在实例尚无超级管理员时，使用 `.env` 中填写的 `RIVALHUB_OWNER_EMAIL` 注册并完成邮箱验证，系统会自动授予该账号超级管理员权限。

从 `v2.28.0` 起，每个正式 [GitHub Release](https://github.com/Starfie1d1272/RivalHub/releases) 都会附上 OCI 镜像地址与不可变 digest，生产环境建议在 `.env` 中固定 digest。复用宿主机已有 Caddy、日常升级以及 R2 加密备份恢复见 [自托管部署指南](docs/deployment.md)。

<a name="rivals-与-major"></a>

## 内置赛制

| 赛事体系   | 参赛方式           | 典型流程                                                         |
| ---------- | ------------------ | ---------------------------------------------------------------- |
| **Rivals** | 个人报名           | 资格审核 → 队长投票 → 蛇形选秀 → 循环赛 → 双败淘汰               |
| **Major**  | 长期 Team 组队报名 | 成员确认 → 资格审核 → 赛前冻结 → Play-in / 三阶段 Swiss → 淘汰赛 |

## 本地开发

本地开发需要 `.nvmrc` 指定的 Node、`package.json` 指定的 pnpm 以及一台独立的本地 PostgreSQL 17。建好空开发库后运行：

```sh
pnpm install --frozen-lockfile
export RIVALHUB_LOCAL_DATABASE_URL='postgresql://rivalhub@127.0.0.1:5432/rivalhub_dev'
pnpm db:local:bootstrap
pnpm dev:local
```

关于测试 SMTP、真实 PostgreSQL 集成测试与端到端测试，见 [本地开发指南](docs/operations/local-development.md)。

## 文档

| 文档                                                                             | 内容                                                 |
| -------------------------------------------------------------------------------- | ---------------------------------------------------- |
| [`docs/getting-started-self-hosting.md`](./docs/getting-started-self-hosting.md) | 零基础高校办赛自托管教程（服务器、域名、发信与上线） |
| [`docs/deployment.md`](./docs/deployment.md)                                     | 自托管安装、复用宿主机 Caddy、升级与迁移切换         |
| [`docs/operations/disaster-recovery.md`](./docs/operations/disaster-recovery.md) | 加密备份与空卷恢复                                   |
| [`docs/operations/release.md`](./docs/operations/release.md)                     | OCI 镜像发布与回退流程                               |
| [`docs/README.md`](./docs/README.md)                                             | 完整文档导航（架构、领域模型、工作流与运维手册）     |
| [`CONTRIBUTING.md`](./CONTRIBUTING.md)                                           | 开发约定与提交流程                                   |

## 共享基础设施

RivalHub 的版本化 CS2 游戏数据、官方雷达素材与 WebGL 2 雷达渲染基于开源基础设施 [cs2-toolkit](https://github.com/Starfie1d1272/cs2-toolkit)（`@cs2-toolkit/game-data`、`@cs2-toolkit/assets`、`@cs2-toolkit/radar`）。

## 安全

如发现安全漏洞，请勿在公开 Issue 中披露细节，请通过仓库的 [Security Policy](https://github.com/Starfie1d1272/RivalHub/security/policy) 私密报告。

## 许可证

[GNU Affero General Public License v3.0](./LICENSE)
