import { NextResponse } from "next/server";
import { withRouteObservability } from "@/lib/observability/route";
import { executeScheduledJob } from "@/lib/scheduler/execution";
import { runSteamProfileRefreshJob } from "@/lib/scheduler/runners";

export async function GET(request: Request) {
  return withRouteObservability(request, "/api/cron/refresh-steam-profiles", async () => {
    const result = await executeScheduledJob(
      request,
      "refresh-steam-profiles",
      runSteamProfileRefreshJob,
    );
    if (result instanceof Response) return result;
    return NextResponse.json({ ok: true, ...result.result });
  });
}
