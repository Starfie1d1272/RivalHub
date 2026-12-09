import { NextResponse } from "next/server";

import { requireApplicationOrigin } from "@/lib/runtime/public-config";
import { consumeSetupToken } from "@/lib/settings/service";
import { createSetupSession, isSetupTokenExpired, verifySetupToken } from "@/lib/setup/session";

const NO_STORE_HEADERS = { "Cache-Control": "private, no-store" };

function reject(error: string): Response {
  const target = new URL("/setup", requireApplicationOrigin());
  target.searchParams.set("error", error);
  return NextResponse.redirect(target, { status: 302, headers: NO_STORE_HEADERS });
}

/**
 * One-time token exchange. The token never survives in the address bar: this
 * handler validates it, consumes it exactly once, seals the short-lived setup
 * session and redirects to a clean `/setup`. The token itself is never logged.
 */
export async function GET(request: Request): Promise<Response> {
  const token = new URL(request.url).searchParams.get("token");
  if (!verifySetupToken(token)) return reject("invalid_token");
  if (isSetupTokenExpired()) return reject("expired_token");

  let consumption: Awaited<ReturnType<typeof consumeSetupToken>>;
  try {
    consumption = await consumeSetupToken();
  } catch {
    return reject("unavailable");
  }
  if (consumption !== "consumed") return reject("token_used");

  await createSetupSession();
  return NextResponse.redirect(new URL("/setup", requireApplicationOrigin()), {
    status: 302,
    headers: NO_STORE_HEADERS,
  });
}
