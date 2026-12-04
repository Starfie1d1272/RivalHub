import { NextResponse } from "next/server";
import { withRouteObservability } from "@/lib/observability/route";
import { executeScheduledJob } from "@/lib/scheduler/execution";
import { runStatisticsProjectionRebuildJob } from "@/lib/scheduler/runners";

export async function GET(request: Request) {
  return withRouteObservability(request, "/api/cron/rebuild-statistics-projections", async () => {
    const result = await executeScheduledJob(
      request,
      "rebuild-statistics-projections",
      runStatisticsProjectionRebuildJob,
    );
    if (result instanceof Response) return result;
    return NextResponse.json({ ok: true, ...result.result });
  });
}
