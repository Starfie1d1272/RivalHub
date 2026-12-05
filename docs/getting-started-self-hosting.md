# 零基础高校办赛自托管教程

如果你是高校电竞社或社区办赛者，以前没买过服务器、没配过域名，也没用过 Docker，跟着这篇一步步操作，大约 20 分钟就能把属于你们自己的 RivalHub 赛事网站跑起来。

> 如果你已经熟悉 Linux、Docker 和反向代理，可以直接看精简版的 [自托管部署指南](deployment.md)。

## 第一步：准备三样东西

开赛前只需要准备下面三样基础资源（总成本通常在百元以内）：

1. **一台 Linux 云服务器**
   - **配置**：2 核 CPU、2 GiB 内存、40 GiB 硬盘（2C2G 起即可），系统选 **Ubuntu 24.04 LTS**，架构选 **x86_64（`linux/amd64`）**。
   - **地域选择**：
     - 如果不想走 ICP 备案流程，直接选**中国香港、新加坡或日本**等非大陆节点的轻量应用服务器，买完立刻能绑定域名访问，且拉取海外镜像更顺畅；
     - 如果选**中国大陆节点**，域名必须先在云厂商完成 ICP 备案才能开放 80/443 端口访问。
   - 买好后记下服务器的**公网 IP**（例如 `203.0.113.10`）和登录密码。

2. **一个域名**
   - 在任意域名注册商（阿里云、腾讯云、Cloudflare、Namecheap 等）买一个便宜的域名（如 `.top`、`.org`、`.xyz`，首年通常 10–30 元）。
   - 进入域名的 **DNS 解析控制台**，添加一条 **`A` 记录**：
     - **主机记录**：填你想用的子域名（比如 `match`，最终网址就是 `https://match.example.org`；想用主域名就填 `@`）
     - **记录类型**：`A`
     - **记录值**：填刚才那台服务器的公网 IP
   - 保存后通常 1–5 分钟生效。

3. **一个用于发注册验证邮件的邮箱**
   - RivalHub 通过邮件发送注册确认和找回密码链接。最省事的方式是直接用 **QQ 邮箱**、**163 邮箱**或高校/企业邮箱，或者免费额度的专业发信服务（如 Resend、Brevo）。
   - 如果用 QQ / 163 邮箱：登录网页版邮箱 → 进入「设置」→「账号/POP3/SMTP 服务」→ 开启 **SMTP 服务**，拿到一串 **授权码**（注意：**后面填配置用的是这串授权码，不是你的邮箱登录密码**）。

## 第二步：放行端口、连上服务器并安装 Docker

1. **放行 80 和 443 端口**
   回到云服务器控制台，找到**防火墙 / 安全组**设置，确保入站规则允许 **TCP 80** 和 **TCP 443** 端口（用于网页访问和自动申请免费 HTTPS 证书）。

2. **远程连接服务器**
   打开自己电脑的终端（macOS 打开「终端」，Windows 打开「PowerShell」），连接你的服务器，按提示输入 `yes` 和登录密码：

   ```sh
   ssh root@203.0.113.10
   ```

   （把 `203.0.113.10` 换成你的实际公网 IP。）看到命令行前缀变成 `root@...:~#` 就说明连上了。

3. **安装 Git 和 Docker**
   先安装基础工具：

   ```sh
   apt-get update && apt-get install -y git curl openssl
   ```

   再按 Docker 官方的 Ubuntu 安装指引安装 Docker Engine 与 Compose 插件（如果买的是云厂商自带 Docker 应用镜像的轻量服务器，可跳过安装）。安装完成后运行下面命令确认版本（能正常输出版本号即可）：

   ```sh
   docker compose version
   ```

## 第三步：下载 RivalHub 并填写最小配置

1. **下载部署文件并生成 `.env` 配置文件**：

   ```sh
   git clone https://github.com/Starfie1d1272/RivalHub.git
   cd RivalHub
   umask 077 && cp -n .env.example .env
   ```

2. **生成 3 串随机密码/密钥**
   在终端连续运行三次下面命令，分别记下生成的 3 串互不相同的随机字符串：

   ```sh
   openssl rand -hex 32
   ```

3. **编辑 `.env` 文件**
   运行 `nano .env` 打开配置文件（用方向键移动，改完按 `Ctrl + O` 回车保存，再按 `Ctrl + X` 退出）。

   文件里虽然有很多配置项，但**首次上线只需要改下面这 10 项，其余（Steam、OCR、Turnstile、R2 备份等）全部保持默认留空即可**：

   | 配置项 | 填写内容 | 示例 |
   | --- | --- | --- |
   | `RIVALHUB_DOMAIN` | 你的网站域名（不带 `https://` 和末尾斜杠） | `match.example.org` |
   | `POSTGRES_PASSWORD` | 第 1 串随机字符串（数据库管理员密码，仅建库内部使用） | `openssl rand -hex 32` 输出 |
   | `RIVALHUB_DB_PASSWORD` | 第 2 串随机字符串（应用专用数据库密码） | `openssl rand -hex 32` 输出 |
   | `ADMIN_SESSION_SECRET` | 第 3 串随机字符串（浏览器登录态加密密钥） | `openssl rand -hex 32` 输出 |
   | `RIVALHUB_OWNER_EMAIL` | 你的邮箱（首个注册此邮箱的账号自动成为超级管理员） | `you@example.edu.cn` |
   | `SMTP_HOST` | 邮箱 SMTP 服务器地址 | `smtp.qq.com` / `smtp.163.com` |
   | `SMTP_PORT` | SMTP 端口（SSL 常用 `465`，STARTTLS 常用 `587`） | `465` |
   | `SMTP_SECURE` | `465` 填 `true`，`587` 填 `false` | `true` |
   | `SMTP_USER` | 发信邮箱账号 | `you@qq.com` |
   | `SMTP_PASS` | 邮箱后台生成的 **SMTP 授权码**（非登录密码） | 16 位授权码 |
   | `SMTP_FROM` | 发件人邮箱（通常与 `SMTP_USER` 相同） | `you@qq.com` |

## 第四步：启动网站

在 `RivalHub` 目录下复制执行下面一整段命令（自动拉取预构建镜像、初始化 PostgreSQL 17 数据库并启动网站）：

```sh
docker compose pull &&
  docker compose up -d --pull never --wait postgres &&
  docker compose run --rm --no-deps --pull never rivalhub node /app/migrate.cjs &&
  docker compose up -d --no-build --pull never --wait
```

看到容器状态全部显示 `Started` / `Healthy` 后，等 10–30 秒让 Caddy 自动签发免费 HTTPS 证书，然后用浏览器打开 `https://你的域名`。能正常看到 RivalHub 首页，就说明部署成功了！

## 第五步：注册首个超级管理员并开始办赛

1. 点击网站右上角「**登录**」，切到「**注册**」。
2. 使用你在 `.env` 的 `RIVALHUB_OWNER_EMAIL` 中填写的同一个邮箱注册账号。
3. 去邮箱打开验证邮件并点击确认链接。
4. 确认完成后登录——由于当前实例还没有超级管理员，系统会自动授予该账号**超级管理员**权限。
5. 点击右上角头像进入管理后台，就可以创建第一届 **Rivals（个人选秀联赛）** 或 **Major（长期战队杯赛）**、配置规则与赛程，并把网址发给选手报名了。

## 常见问题排查

- **打开域名一直转圈，或提示不安全/证书错误**
  1. 检查域名控制台的 `A` 记录是否指向了正确的服务器公网 IP；
  2. 检查云服务器安全组/防火墙是否放行了入站 `80` 和 `443` 端口；
  3. 在服务器上执行 `docker compose logs --tail=50 caddy` 查看证书申请日志。
- **注册后收不到验证邮件**
  1. 检查邮箱垃圾箱；
  2. 核对 `.env` 中的 `SMTP_PASS` 是否为邮箱的**授权码**（不是登录密码），`SMTP_FROM` 是否与 `SMTP_USER` 一致，且 `465` 对应 `SMTP_SECURE=true`、`587` 对应 `SMTP_SECURE=false`；
  3. 修改 `.env` 后执行 `docker compose up -d --no-build --pull never --wait rivalhub` 让配置生效，并用 `docker compose logs --tail=50 rivalhub` 查看发信报错。
- **中国大陆服务器执行 `docker compose pull` 超时**
  国内直连 Docker Hub / GHCR 可能较慢，建议优先选用香港/新加坡节点，或在服务器 Docker 守护进程中配置镜像拉取代理后重试。

## 上线后的推荐进阶配置

网站跑通后，随时可以按需开启以下能力（都在 `.env` 中配置并重启 `rivalhub` 容器即可生效）：

- **自动拉取选手 Steam 头像与资料**：在 Steam 开发者页面申请免费的 Steam Web API Key 填入 `STEAM_API_KEY`。
- **防止恶意批量注册**：接入免费的 Cloudflare Turnstile，填入 `NEXT_PUBLIC_TURNSTILE_SITE_KEY` 和 `TURNSTILE_SECRET_KEY`。
- **赛后计分板截图 OCR 识别**：配置 `SILICONFLOW_API_KEY`（默认使用 `Qwen/Qwen3.5-27B`）。
- **每天自动异地加密备份**（强烈建议正式开赛前配好）：使用免费的 Cloudflare R2 对象存储 + `age` 加密，步骤见 [加密备份与空卷恢复](operations/disaster-recovery.md)。
- **版本升级与维护**：见 [自托管部署指南](deployment.md#日常升级)。
