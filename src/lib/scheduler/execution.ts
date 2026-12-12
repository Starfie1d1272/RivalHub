import "server-only";
import { AppError, ErrorCode } from "@/lib/errors";
import { isMaintenanceLockActive } from "@/lib/maintenance/protocol";
import { captureException } from "@/lib/observability/server";
import type { SchedulerJobKey, SchedulerSource } from "./definitions";
import {
  markBusinessTransition,
  markEndpointStarted,
  markJobFailed,
  markJobSucceeded,
} from "./health";
import { runningSchedulerJobs } from "./in-flight";

export interface SchedulerRunnerResult<T> {
  result: T;
  /** Number of committed domain facts changed by this run. */
  businessTransitions: number;
}

export async function executeScheduledJobInProcess<T>(
  jobKey: SchedulerJobKey,
  runner: () => Promise<SchedulerRunnerResult<T>>,
): Promise<SchedulerRunnerResult<T> | null> {
  return executeScheduledJobCore(jobKey, "in-process", runner);
}

export async function executeScheduledJobManually<T>(
  jobKey: SchedulerJobKey,
  runner: () => Promise<SchedulerRunnerResult<T>>,
): Promise<SchedulerRunnerResult<T>> {
  if (isMaintenanceLockActive())
    throw new AppError(ErrorCode.VALIDATION_FAILED, "系统正在维护中，暂不支持手动执行定时任务。");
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
  return (async () => {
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
        safeContext: { jobKey, source },
      });
      throw error;
    } finally {
      runningSchedulerJobs.delete(jobKey);
    }
  })();
}
