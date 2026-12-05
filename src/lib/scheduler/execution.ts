import "server-only";
import { NextResponse } from "next/server";
import { validateCronAuth } from "@/lib/cron-auth";
import { AppError, ErrorCode } from "@/lib/errors";
import { withDbTrafficSource } from "@/lib/observability/db-traffic";
import { captureException } from "@/lib/observability/server";
import { getSchedulerRoute, type SchedulerJobKey, type SchedulerSource } from "./definitions";
import {
  markBusinessTransition,
  markEndpointStarted,
  markJobFailed,
  markJobSucceeded,
} from "./health";
import { runningSchedulerJobs } from "./runtime";

export interface SchedulerRunnerResult<T> {
  result: T;
  /** Number of committed domain facts changed by this run. */
  businessTransitions: number;
}

export async function executeScheduledJob<T>(
  request: Request,
  jobKey: SchedulerJobKey,
  runner: () => Promise<SchedulerRunnerResult<T>>,
): Promise<SchedulerRunnerResult<T> | Response> {
  const authError = validateCronAuth(request);
  if (authError) return authError;

  return (
    executeScheduledJobCore(jobKey, "in-process", runner) ??
    NextResponse.json({ error: "Scheduler job is already running" }, { status: 409 })
  );
}

export async function executeScheduledJobManually<T>(
  jobKey: SchedulerJobKey,
  runner: () => Promise<SchedulerRunnerResult<T>>,
): Promise<SchedulerRunnerResult<T>> {
  const run = executeScheduledJobCore(jobKey, "super-admin-manual", runner);
  if (!run) throw new AppError(ErrorCode.VALIDATION_FAILED, "定时任务正在运行，请稍后再试。");
  return run;
}

function executeScheduledJobCore<T>(
  jobKey: SchedulerJobKey,
  source: SchedulerSource,
  runner: () => Promise<SchedulerRunnerResult<T>>,
): Promise<SchedulerRunnerResult<T>> | null {
  if (runningSchedulerJobs.has(jobKey)) return null;
  runningSchedulerJobs.add(jobKey);
  return withDbTrafficSource(`scheduler.${jobKey}`, async () => {
    try {
      await markEndpointStarted(jobKey, source);
      const { result, businessTransitions: count } = await runner();
      const businessTransitions = Number.isFinite(count) && count > 0 ? Math.floor(count) : 0;
      await markJobSucceeded(jobKey, source);
      await markBusinessTransition(jobKey, businessTransitions);
      return { result, businessTransitions };
    } catch (error) {
      await markJobFailed(jobKey, source, error);
      captureException("scheduler.job.failure", error, {
        scope: "scheduler",
        operation: "job.execute",
        route: getSchedulerRoute(jobKey),
        safeContext: { jobKey, source },
      });
      throw error;
    } finally {
      runningSchedulerJobs.delete(jobKey);
    }
  });
}
