# 零基础高校办赛自托管教程

如果你是高校电竞社或社区办赛者，以前没买过服务器、没配过域名，也没用过 Docker，可以跟着这篇从零一步步把 RivalHub 赛事网站跑起来。

> 如果你已经熟悉 Linux、Docker 和反向代理，可以直接看精简版的 [自托管部署指南](deployment.md)。

## 开始前先了解：自托管到底在干什么？

你不需要懂写代码。RivalHub 已经把网站程序、数据库（PostgreSQL 17）和自动 HTTPS 网关（Caddy）全部打包好了，部署只需要做三件事：

1. 准备一台联网的 Linux 服务器、一个域名和一个用来发注册验证邮件的邮箱；
2. 把 RivalHub 的部署文件下载到服务器，填好一份配置文件（`.env`）；
3. 复制粘贴一条命令启动网站，然后用浏览器打开域名注册你的超级管理员账号。

## 第一步：准备三样东西

开赛前先备齐下面三样基础资源（实际费用取决于所选云厂商与域名后缀）：

1. **一台 Linux 云服务器**
   - **最低配置**：2 核 CPU、2 GiB 内存、40 GiB 系统盘（2C2G 起即可运行），系统选 **Ubuntu 24.04 LTS**，CPU 架构选 **x86_64（`linux/amd64`）**。
   - **地域选择**：
     - **推荐选中国香港、新加坡或日本**等非大陆节点的轻量应用服务器：买完无需走 ICP 备案，立刻能绑定域名打开网站，而且拉取 Docker 镜像速度稳、不易超时；
     - 如果选**中国大陆节点**，域名必须先在云厂商完成 ICP 备案，否则 80/443 端口会被拦截无法访问。
   - 买好后记下服务器的**公网 IP**（下文以 `203.0.113.10` 为例）和 `root` 登录密码。

2. **一个域名并配好解析**
   - 在任意域名注册商（阿里云、腾讯云、Cloudflare、Namecheap 等）买一个便宜的域名（如 `.top`、`.org`、`.xyz`，首年通常 10–30 元）。
   - 进入域名的 **DNS 解析控制台**，添加一条 **`A` 记录**：
     - **主机记录**：填你想用的前缀（比如 `match`，最终网址就是 `https://match.example.org`；想直接用主域名就填 `@`）
     - **记录类型**：`A`
     - **记录值**：填刚才那台服务器的公网 IP
   - 保存后通常 1–5 分钟生效。

3. **一个发信邮箱（用于注册验证与找回密码）**
   - **小规模测试或分散报名**：可以用 **QQ 邮箱**、**163 邮箱**或 **Resend 免费版**（注意：Resend 免费版虽有每月 3,000 封额度，但**每日上限为 100 封**；个人邮箱也存在日发送限额和风控）。使用 QQ / 163 邮箱时，登录网页版邮箱 →「设置」→「账号 / POP3/SMTP 服务」→ 开启 **SMTP 服务**，获取 **16 位授权码**（注意：**配置里填的是授权码，不是邮箱登录密码**）。
   - **百人以上集中同日报名**：建议直接使用 **Resend 付费档**或阿里云/腾讯云等专业邮件推送服务，避免报名高峰撞上每日发信限额。

## 第二步：放行端口、连上服务器并安装 Docker

1. **放行 80 和 443 端口**
   回到云服务器控制台，找到**防火墙 / 安全组**设置，确保入站规则允许 **TCP 22**（远程登录）、**TCP 80** 和 **TCP 443**（网页访问与自动申请免费 HTTPS 证书）。

2. **远程连接服务器**
   打开自己电脑的终端（macOS 打开「终端」，Windows 打开「PowerShell」），连接你的服务器：

   ```sh
   ssh root@203.0.113.10
   ```

   把 `203.0.113.10` 换成你的实际公网 IP。首次连接按提示输入 `yes` 回车，再输入服务器密码（输入密码时屏幕不显示星号，输完直接回车）。看到命令行前缀变成 `root@...:~#` 就连上了。

3. **确认域名解析已经生效**
   在服务器上运行（把域名换成你自己的）：

   ```sh
   ping -c 2 match.example.org
   ```

   看到括号里返回的 IP 与你的服务器公网 IP 一致，说明 DNS 解析已生效；如果还不一致，先回域名控制台核对 `A` 记录。

4. **安装 Git、Docker 与 Docker Compose**
   先运行 `docker compose version` 检查是否已预装 Docker Compose。如果已经输出 `v2.x.x` 版本号，直接进入第三步；如果提示未安装，在 Ubuntu 24.04 上直接运行下面命令一键装齐（走系统软件源，国内外服务器都能直接装）：

   ```sh
   apt-get update && apt-get install -y git curl openssl docker.io docker-compose-v2
   ```

   安装完成后再跑一次确认版本号（能正常打印即可）：

   ```sh
   docker compose version
   ```

## 第三步：下载 RivalHub 并填写 `.env` 配置

1. **下载部署文件到固定目录并生成 `.env`**
   建议统一放在用户目录下的 `rivalhub` 文件夹，以后每次登录服务器都能直接找到：

   ```sh
   git clone https://github.com/Starfie1d1272/RivalHub.git ~/rivalhub
   cd ~/rivalhub
   umask 077 && cp -n .env.example .env
   ```

2. **生成 3 串随机密码/密钥**
   在终端连续运行三次下面命令，分别记下生成的 3 串互不相同的随机字符串：

   ```sh
   openssl rand -hex 32
   ```

3. **编辑 `.env` 文件**
   运行 `nano .env` 打开配置文件（用方向键移动，改完按 **`Ctrl + O`** → 按 **回车** 保存 → 按 **`Ctrl + X`** 退出）。

   文件里虽然有很多配置项，但**首次上线只需要改下面这 11 项，其余（Steam、OCR、Turnstile、R2 备份等）全部保持默认留空即可**：

   | 配置项                 | 填写内容                                                  | 示例                                       |
   | ---------------------- | --------------------------------------------------------- | ------------------------------------------ |
   | `RIVALHUB_DOMAIN`      | 你的网站域名（不带 `https://` 和末尾 `/`）                | `match.example.org`                        |
   | `POSTGRES_PASSWORD`    | 第 1 串随机字符串（数据库管理员密码，仅首次建库内部使用） | `openssl rand -hex 32` 输出                |
   | `RIVALHUB_DB_PASSWORD` | 第 2 串随机字符串（应用专用数据库密码）                   | `openssl rand -hex 32` 输出                |
   | `ADMIN_SESSION_SECRET` | 第 3 串随机字符串（浏览器登录态加密密钥）                 | `openssl rand -hex 32` 输出                |
   | `RIVALHUB_OWNER_EMAIL` | 你的邮箱（首个注册此邮箱并验证的账号自动成为超级管理员）  | `you@example.edu.cn`                       |
   | `SMTP_HOST`            | 邮箱 SMTP 服务器地址                                      | QQ 填 `smtp.qq.com`；163 填 `smtp.163.com` |
   | `SMTP_PORT`            | SMTP 端口（SSL 常用 `465`，STARTTLS 常用 `587`）          | `465`                                      |
   | `SMTP_SECURE`          | `465` 填 `true`，`587` 填 `false`                         | `true`                                     |
   | `SMTP_USER`            | 发信邮箱账号                                              | `you@qq.com`                               |
   | `SMTP_PASS`            | 邮箱后台生成的 **SMTP 授权码**（非登录密码）              | 16 位授权码                                |
   | `SMTP_FROM`            | 发件人邮箱（QQ / 163 需与 `SMTP_USER` 相同）              | `you@qq.com`                               |

## 第四步：启动网站并验证

确保当前位于 `~/rivalhub` 目录，复制执行下面一整段命令（自动拉取预构建镜像、初始化 PostgreSQL 17 数据库并启动网站）：

```sh
docker compose pull &&
  docker compose up -d --pull never --wait postgres &&
  docker compose run --rm --no-deps --pull never rivalhub node /app/migrate.cjs &&
  docker compose up -d --no-build --pull never --wait
```

看到容器状态全部显示 `Started` / `Healthy` 后，等 10–30 秒让 Caddy 自动签发免费 HTTPS 证书，再执行健康检查（把域名换成你自己的）：

```sh
origin=https://match.example.org
curl --fail --silent --show-error "$origin/api/health"
```

看到返回包含 `ok` 的 JSON，就可以在浏览器打开 `https://你的域名` 看到 RivalHub 首页了！

## 第五步：注册首个超级管理员并开始办赛

1. 点击网站右上角「**登录**」，切到「**注册**」。
2. 使用你在 `.env` 的 `RIVALHUB_OWNER_EMAIL` 中填写的同一个邮箱注册账号。
3. 去邮箱打开验证邮件并点击确认链接。
4. 确认完成后登录——由于当前实例还没有超级管理员，系统会自动授予该账号**超级管理员**权限。
5. 点击右上角头像进入管理后台，就可以创建第一届 **Rivals（个人选秀联赛）** 或 **Major（长期战队杯赛）**、配置规则与赛程，并把网址发给选手报名了。

> 如果部署时在 `.env` 里签发了一次性初始化 Token（`RIVALHUB_SETUP_TOKEN`），首次初始化改由浏览器完成：打开安装脚本打印的 `/setup?token=…` 链接，按向导创建管理员、下载离线恢复密钥、设置组织品牌并配置发信；向导完成前公众自助注册保持关闭。此时本节的注册流程不再适用。

## 日常管理常用命令小抄

以后每次重新 SSH 登录服务器后，先执行 `cd ~/rivalhub`，常见维护只需要这 4 条命令：

- **查看运行状态**：`docker compose ps`
- **查看网站实时日志**（按 `Ctrl + C` 退出）：`docker compose logs -f --tail=100 rivalhub`
- **修改 `.env` 后让配置生效**：`docker compose up -d --no-build --pull never --wait rivalhub`
- **升级到新版本**：见 [自托管部署指南 · 日常升级](deployment.md#日常升级)

## 常见问题排查

- **打开域名一直转圈，或提示不安全/证书错误**
  1. 在服务器上跑 `ping -c 2 你的域名`，确认解析到的 IP 就是当前服务器公网 IP；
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
- **每天自动异地加密备份**（强烈建议正式开赛前配好）：使用 Cloudflare R2 对象存储（每月含 10 GB 免费存储额度，超出按用量计费）+ `age` 加密，步骤见 [加密备份与空卷恢复](operations/disaster-recovery.md)。
- **同机已有其他网站 / 复用宿主机 Caddy**：见 [自托管部署指南 · 复用宿主机已有 Caddy](deployment.md#复用宿主机已有-caddy)。
