import { timingSafeEqual } from "node:crypto";

import { readMaintenanceReadiness } from "@/lib/maintenance/readiness";

const NO_STORE_HEADERS = { "Cache-Control": "private, no-store" };
export const MAINTENANCE_TOKEN_ENV = "RIVALHUB_MAINTENANCE_TOKEN";

function unauthorized(): Response {
  return Response.json(
    { error: "Internal maintenance readiness requires a local authenticated request." },
    { status: 401, headers: NO_STORE_HEADERS },
  );
}

/**
 * Host-side contract with `scripts/ops/update.sh`: only a direct call into the
 * container with the deployment-layer token is accepted. Reverse-proxied public
 * traffic always carries forwarding headers and is rejected.
 */
function isAuthorizedInternalRequest(request: Request): boolean {
  const token = process.env[MAINTENANCE_TOKEN_ENV]?.trim();
  if (!token) return false;
  if (request.headers.get("x-forwarded-for") || request.headers.get("x-forwarded-host")) {
    return false;
  }
  const authorization = request.headers.get("authorization") ?? "";
  if (!authorization.startsWith("Bearer ")) return false;
  const provided = Buffer.from(authorization.slice("Bearer ".length));
  const expected = Buffer.from(token);
  return provided.byteLength === expected.byteLength && timingSafeEqual(provided, expected);
}

export async function GET(request: Request): Promise<Response> {
  if (!isAuthorizedInternalRequest(request)) return unauthorized();
  try {
    return Response.json(await readMaintenanceReadiness(), { headers: NO_STORE_HEADERS });
  } catch {
    return Response.json(
      { error: "Maintenance readiness is temporarily unavailable." },
      { status: 503, headers: NO_STORE_HEADERS },
    );
  }
}
