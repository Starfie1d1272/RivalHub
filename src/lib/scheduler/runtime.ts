import { captureException } from "@/lib/observability/server";
import { isMaintenanceLockActive } from "@/lib/maintenance/protocol";
import { shouldGuideToSetup } from "@/lib/setup/gate";
import { SCHEDULER_JOB_DEFINITIONS, type SchedulerJobKey } from "./definitions";
import { executeScheduledJobInProcess } from "./execution";
import { readAllSchedulerHealth } from "./health";
import { schedulerState } from "./in-flight";
import { runSchedulerJobByKey } from "./runners";

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const MAX_RETRIES = 3;

/** In-flight scheduler work, reused by the maintenance readiness contract. */
export function readSchedulerInFlightJobKeys(): SchedulerJobKey[] {
  return [...schedulerState.running];
}

/** The registry only uses wildcards, steps and fixed values in the UTC minute/hour fields. */
function matchesField(field: string, part: number): boolean {
  if (field === "*") return true;
  if (field.startsWith("*/")) return part % Number(field.slice(2)) === 0;
  return part === Number(field);
}

export function latestScheduledMinute(cron: string, now: number): number {
  const [minuteField, hourField, ...calendar] = cron.split(" ");
  if (!minuteField || !hourField || calendar.join(" ") !== "* * *") {
    throw new Error(`Unsupported scheduler expression: ${cron}`);
  }

  const currentMinute = Math.floor(now / MINUTE) * MINUTE;
  for (let time = currentMinute; time > currentMinute - DAY; time -= MINUTE) {
    const date = new Date(time);
    if (
      matchesField(minuteField, date.getUTCMinutes()) &&
      matchesField(hourField, date.getUTCHours())
    ) {
      return time;
    }
  }
  throw new Error(`Scheduler expression has no daily occurrence: ${cron}`);
}

export function startScheduler(startupDelayMs = 3_000): void {
  if (schedulerState.started) return;
  schedulerState.started = true;
  void runScheduler(startupDelayMs).catch((error: unknown) => {
    captureException("scheduler.startup.failure", error, {
      scope: "scheduler",
      operation: "startup",
    });
  });
}

async function runScheduler(startupDelayMs: number): Promise<void> {
  // Allow startup initialization to settle before the first in-process tick.
  await new Promise<void>((resolve) => setTimeout(resolve, startupDelayMs).unref());
  const byKey = new Map((await readAllSchedulerHealth()).map((record) => [record.jobKey, record]));
  const retriesRemaining = new Map<SchedulerJobKey, number>();

  const tick = async (previousTick?: number) => {
    const now = Date.now();
    const hold = () => {
      // Keep the timer alive and the effective scheduling baseline untouched so
      // maintenance-window work is neither dispatched nor silently dropped.
      setTimeout(() => void tick(previousTick), MINUTE - (Date.now() % MINUTE)).unref();
    };
    if (isMaintenanceLockActive() || (await isSchedulerHeldForSetup())) {
      hold();
      return;
    }
    // The setup read above awaits; a lock taken while it was pending must still
    // fence this tick instead of letting a dispatch slip into the window.
    if (isMaintenanceLockActive()) {
      hold();
      return;
    }
    for (const { key: jobKey, primaryCron } of SCHEDULER_JOB_DEFINITIONS) {
      const record = byKey.get(jobKey);
      const lastSuccess = Math.max(
        record?.lastPrimaryEndpointSucceededAt?.getTime() ?? 0,
        record?.lastManualSucceededAt?.getTime() ?? 0,
      );
      const since = previousTick ?? lastSuccess;
      const pendingRetries = retriesRemaining.get(jobKey) ?? 0;
      if (latestScheduledMinute(primaryCron, now) <= since && pendingRetries === 0) continue;
      void (async () => {
        try {
          // Admission and the single-flight guard live inside the in-process
          // execution owner, so a manual run and this dispatch can never overlap.
          const run = await executeScheduledJobInProcess(jobKey, () =>
            runSchedulerJobByKey(jobKey),
          );
          if (run) retriesRemaining.delete(jobKey);
        } catch (error) {
          const nextRetries = pendingRetries === 0 ? MAX_RETRIES : pendingRetries - 1;
          retriesRemaining.set(jobKey, nextRetries);
          captureException("scheduler.dispatch.failure", error, {
            scope: "scheduler",
            operation: "job.execute",
            safeContext: { jobKey },
          });
        }
      })();
    }
    setTimeout(() => void tick(now), MINUTE - (Date.now() % MINUTE)).unref();
  };
  void tick();
}

/**
 * An instance that has not finished the web wizard has no owner yet, so no
 * official job may advance business state. Deployments that never issue a
 * one-time setup token keep the legacy bootstrap and are not gated.
 */
async function isSchedulerHeldForSetup(): Promise<boolean> {
  try {
    return await shouldGuideToSetup();
  } catch {
    return false;
  }
}
