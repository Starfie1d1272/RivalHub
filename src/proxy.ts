import { NextResponse, type NextRequest } from "next/server";

import { MATCH_ID_PATTERN } from "@/lib/matches/match-id";

const NOT_FOUND_HTML = `<!doctype html>
<html lang="zh-CN">
<head><meta charset="utf-8"><meta name="robots" content="noindex"><title>页面不存在</title></head>
<body style="margin:0;display:flex;min-height:100vh;align-items:center;justify-content:center;font-family:system-ui,sans-serif">
<main style="text-align:center"><h1 style="margin:0 0 8px;font-size:20px">页面不存在</h1><p style="margin:0 0 16px">比赛地址无效。</p><a href="/">返回首页</a></main>
</body>
</html>`;

function notFoundResponse(): NextResponse {
  return new NextResponse(NOT_FOUND_HTML, {
    status: 404,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store",
      "x-robots-tag": "noindex",
    },
  });
}

/**
 * The match detail route streams a partial-prerender shell, so `notFound()`
 * inside it can only produce a soft 404 with HTTP 200. Malformed ids are
 * rejected here, before rendering, so crawlers and monitors see a real 404.
 */
export function proxy(request: NextRequest) {
  const [, section, rawMatchId] = request.nextUrl.pathname.split("/").filter(Boolean);
  if (section !== "matches" || rawMatchId === undefined) return NextResponse.next();
  let matchId: string;
  try {
    matchId = decodeURIComponent(rawMatchId);
  } catch {
    return notFoundResponse();
  }
  return MATCH_ID_PATTERN.test(matchId) ? NextResponse.next() : notFoundResponse();
}

export const config = {
  matcher: ["/:seasonSlug/matches/:matchId"],
};
