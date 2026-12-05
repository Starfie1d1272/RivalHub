import { NextResponse } from "next/server";
import { withRouteObservability } from "@/lib/observability/route";
import { executeScheduledJob } from "@/lib/scheduler/execution";
import { runPredictionReconciliationJob } from "@/lib/predictions/reconciliation";

export async function GET(request: Request) {
  return withRouteObservability(request, "/api/cron/reconcile-predictions", async () => {
    const result = await executeScheduledJob(
      request,
      "reconcile-predictions",
      runPredictionReconciliationJob,
    );
    if (result instanceof Response) return result;
    return NextResponse.json({ ok: true, ...result.result });
  });
}
