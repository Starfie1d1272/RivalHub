---
"rivalhub": patch
---

新增公开数据 API 的机器发现闭环：`robots.txt` 在开启时精确放行 `/api/public/v1/`，`/llms.txt` 补齐查找链与统计口径，新增 `/.well-known/api-catalog`（RFC 9727）；公开页面输出 RFC 8631 发现 `<link>`，公开赛季页输出 `Schema.org Dataset` JSON-LD。设置 `RIVALHUB_PUBLIC_API_ENABLED=0` 时，这些发现入口返回 `404` 且页面不再输出发现元数据。
