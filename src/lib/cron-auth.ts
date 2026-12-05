import "server-only";

import { NextResponse } from "next/server";
import { isSchedulerAuthorization } from "@/lib/scheduler/runtime";
import { logEvent } from "@/lib/observability/server";

export function validateCronAuth(request: Request): Response | null {
  if (!isSchedulerAuthorization(request.headers.get("authorization"))) {
    logEvent({
      level: "info",
      event: "cron.auth.rejected",
      scope: "security",
      operation: "cron.auth",
      errorClass: "expected",
      safeContext: { reason: "missing_or_invalid_credentials" },
    });
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  return null;
}
