import "server-only";

import { AppError, ErrorCode } from "@/lib/errors";

/**
 * The setup session cookie is `SameSite=Lax`, so a cross-site POST cannot
 * carry it. `Sec-Fetch-Site` is the second, explicit fence for the routes that
 * consume raw request bodies.
 */
export function assertSameSiteRequest(request: Request): void {
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin" && site !== "none") {
    throw new AppError(ErrorCode.FORBIDDEN, "请求来源无效。");
  }
}
