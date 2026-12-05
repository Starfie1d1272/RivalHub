import { NextResponse } from "next/server";
import { withRouteObservability } from "@/lib/observability/route";
import { executeScheduledJob } from "@/lib/scheduler/execution";
import { runRegistrationDeadlineJob } from "@/lib/scheduler/runners";

export async function GET(request: Request) {
  return withRouteObservability(request, "/api/cron/check-registration-deadline", async () => {
    const result = await executeScheduledJob(
      request,
      "check-registration-deadline",
      runRegistrationDeadlineJob,
    );
    if (result instanceof Response) return result;
    return NextResponse.json({ ok: true, ...result.result });
  });
}
