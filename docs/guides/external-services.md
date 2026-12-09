# 外部服务配置

所有外部服务均可在后台 **系统管理 → 外部服务** 中直接填写并一键实测，保存后即时生效，无需修改 `.env` 或重启服务器。

> 如果某些服务组由运维人员通过服务器环境变量显式接管，页面会将其标为「由部署环境管理（只读）」。

<a id="smtp"></a>

## 一、发信邮件（SMTP）

用于选手注册验证、找回密码与邮箱绑定。后台内置常见预设：

- **[QQ 邮箱](https://mail.qq.com/)**：登录网页版 QQ 邮箱 → 设置 → 账号 → 开启「POP3/SMTP 服务」→ 生成 16 位授权码；后台选择「QQ 邮箱」预设，填入邮箱与授权码即可。
- **[163 邮箱](https://mail.163.com/)**：登录网易邮箱 → 设置 → POP3/SMTP/IMAP → 开启 SMTP 服务获取授权密码；后台选择「163 邮箱」预设。
- **[Resend](https://resend.com/)**：适合已绑定自定义域名的组织。在 Resend 控制台验证域名并创建 API Key；后台选择「Resend」预设。**注意**：Resend 免费版每日上限 100 封，如果单日集中报名人数超过百人，建议使用付费档或国内云邮件推送服务。
- **自定义 SMTP**：填写主机、端口（465 隐式 TLS 或 587 STARTTLS）、账号、密码与发件人地址。

点击 **保存发信配置** 后，在「测试收件邮箱」填入你的邮箱，再点击 **实测连通** 验证发信链路，系统会在失败时返回可读原因（连接失败、鉴权失败、发件人未验证或频率受限）。

<a id="turnstile"></a>

## 二、Cloudflare Turnstile（人机验证）

用于防止恶意批量注册与刷接口，**不需要将你的域名托管在 Cloudflare**：

1. 注册并登录 [Cloudflare Dashboard](https://dash.cloudflare.com/)；
2. 左侧菜单进入 **Turnstile** → 点击 **Add widget**；
3. 填写名称并添加你的赛事域名（例如 `match.example.org`），模式选择 **Managed**；
4. 复制生成的 **Site Key** 与 **Secret Key** 填入后台「站点密钥」与「私钥」，点击 **保存验证码配置**；
5. 保存后在卡片下方完成一次人机验证组件校验，再点击 **实测连通** 验证配置。

> 建议同时用校园网和移动网络打开登录页确认 Turnstile 验证码加载顺畅。

<a id="steam"></a>

## 三、Steam 选手资料

用于自动同步参赛选手的 Steam 昵称、头像与公开资料（未配置不影响正常办赛）：

1. 登录 [Steam Web API Key 申请页](https://steamcommunity.com/dev/apikey)；
2. 填写你的赛事域名并同意条款获取 API Key；
3. 填入后台 **Steam 选手资料**，点击 **保存 Steam 配置** 后再点击 **实测连通**。

<a id="ocr"></a>

## 四、计分板 OCR 识别

用于赛后上传结算截图自动识别选手数据（如未配置或识别异常，随时可手动录入）：

1. 注册 [SiliconFlow（硅基流动）](https://cloud.siliconflow.cn/) 账号并创建 API Key；
2. 填入后台 **计分板 OCR**（默认使用 `Qwen/Qwen3.5-27B`，端点与模型已预填，普通用户无需展开高级选项），点击 **保存识别服务配置**；
3. 点击 **实测连通**，系统会使用内置示例计分板验证识别链路是否可用。

> **费用参考**：按实际调用 Token 计费（见 [SiliconFlow 价格页](https://www.siliconflow.cn/pricing)），默认模型识别单张计分板截图的成本通常不到 1 分钱；一届高校赛事识别几十张结算图，总花费一般在几毛钱左右，新用户注册通常还附带赠送额度。

<a id="mizar-与-dak-生态集成"></a>

## 五、Mizar 与 DAK 生态集成

后台 **外部服务** 底部集中展示了 RivalHub 生态工具的接入状态与入口：

- **Mizar 实时雷达与制播**：配合 CS2 观赛与直播制作，将实时比分、击杀与战术雷达同步到比赛页。从 [Mizar 仓库](https://github.com/Starfie1d1272/Mizar) 下载安装客户端，由客户端发起配对后在浏览器完成授权。
- **DAK / Demo 自动统计导入**：赛后上传 CS2 Demo 归档，自动生成多维度选手与队伍统计并写入 `/stats` 数据中心。从 [DAK 仓库](https://github.com/Starfie1d1272/cs2-demo-analysis-kit) 下载安装客户端，由客户端发起配对并上传对局证据。
- **Public Data API v1**：默认开启只读公开数据接口（`/api/public/v1`、`/llms.txt` 与 OpenAPI 文档），方便社区开发者与数据分析工具消费赛事数据。
