import { NextResponse } from "next/server";

import { createSetupSession, verifySetupToken } from "@/lib/setup/session";

const NO_STORE_HEADERS = { "Cache-Control": "private, no-store" };

/**
 * One-time token exchange. The token never survives in the address bar: this
 * handler validates it, seals the short-lived setup session and redirects to a
 * clean `/setup`. The token itself is never logged.
 */
export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const target = new URL("/setup", url);
  if (!verifySetupToken(url.searchParams.get("token"))) {
    target.searchParams.set("error", "invalid_token");
    return NextResponse.redirect(target, { status: 302, headers: NO_STORE_HEADERS });
  }
  await createSetupSession();
  return NextResponse.redirect(target, { status: 302, headers: NO_STORE_HEADERS });
}
