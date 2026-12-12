import { NextResponse } from "next/server";
import { withRouteObservability } from "@/lib/observability/route";
import { executeScheduledJob } from "@/lib/scheduler/execution";
import { runMatchVetoTimeoutJob } from "@/lib/scheduler/runners";

export async function GET(request: Request) {
  return withRouteObservability(request, "/api/cron/resolve-match-veto-timeouts", async () => {
    const result = await executeScheduledJob(
      request,
      "resolve-match-veto-timeouts",
      runMatchVetoTimeoutJob,
    );
    if (result instanceof Response) return result;
    return NextResponse.json({ ok: true, ...result.result });
  });
}
