export function GET() {
  return new Response(
    `# RivalHub

> 公开 CS2 赛事目录、赛果、统计与单图 Demo 事实。

- OpenAPI: /api/public/v1/openapi.json
- 公开赛事: /api/public/v1/seasons
- 批量分析: GET /api/public/v1/seasons/{slug}/dataset 获取完整赛季。重复下载请发送 If-None-Match。
- 收到 HTTP 429 或 503 时，请按 Retry-After 指定的秒数等待。
`,
    {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "public, max-age=300",
      },
    },
  );
}
