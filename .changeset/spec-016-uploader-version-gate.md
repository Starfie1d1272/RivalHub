---
"rivalhub": minor
---

新增可选的官方 RivalHub Demo Uploader 在线最低版本准入配置 `DAK_UPLOADER_MIN_VERSION`（默认关闭）。开启后，携带 `X-Uploader-Version` 且低于最低版本的 `POST /api/integrations/dak/evidence` 请求返回 HTTP `409` 与 `CLIENT_UPDATE_REQUIRED`（含产品、当前/最低版本与官方安装入口）；缺失该请求头的老客户端、第三方 API 客户端及历史归档补传不受影响。
