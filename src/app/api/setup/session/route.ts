import { NextResponse } from "next/server";

import { consumeSetupToken } from "@/lib/settings/service";
import { createSetupSession, isSetupTokenExpired, verifySetupToken } from "@/lib/setup/session";

const NO_STORE_HEADERS = { "Cache-Control": "private, no-store" };

function reject(url: URL, error: string): Response {
  const target = new URL("/setup", url);
  target.searchParams.set("error", error);
  return NextResponse.redirect(target, { status: 302, headers: NO_STORE_HEADERS });
}

/**
 * One-time token exchange. The token never survives in the address bar: this
 * handler validates it, consumes it exactly once, seals the short-lived setup
 * session and redirects to a clean `/setup`. The token itself is never logged.
 */
export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);
  if (!verifySetupToken(url.searchParams.get("token"))) return reject(url, "invalid_token");
  if (isSetupTokenExpired()) return reject(url, "expired_token");

  let consumption: Awaited<ReturnType<typeof consumeSetupToken>>;
  try {
    consumption = await consumeSetupToken();
  } catch {
    return reject(url, "unavailable");
  }
  if (consumption !== "consumed") return reject(url, "token_used");

  await createSetupSession();
  return NextResponse.redirect(new URL("/setup", url), { status: 302, headers: NO_STORE_HEADERS });
}
