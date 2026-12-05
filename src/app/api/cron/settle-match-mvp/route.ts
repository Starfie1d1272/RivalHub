import { NextResponse } from "next/server";
import { withRouteObservability } from "@/lib/observability/route";
import { executeScheduledJob } from "@/lib/scheduler/execution";
import { runMatchMvpSettlementJob } from "@/lib/scheduler/runners";

export async function GET(request: Request) {
  return withRouteObservability(request, "/api/cron/settle-match-mvp", async () => {
    const result = await executeScheduledJob(request, "settle-match-mvp", runMatchMvpSettlementJob);
    if (result instanceof Response) return result;
    return NextResponse.json({ ok: true, ...result.result });
  });
}
