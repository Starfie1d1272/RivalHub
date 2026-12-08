import { randomBytes, timingSafeEqual } from "node:crypto";
import { captureException } from "@/lib/observability/server";
import { isMaintenanceLockActive } from "@/lib/maintenance/protocol";
import { shouldGuideToSetup } from "@/lib/setup/gate";
import { getSchedulerRoute, SCHEDULER_JOB_DEFINITIONS, type SchedulerJobKey } from "./definitions";
import { readAllSchedulerHealth } from "./health";

const key = Symbol.for("rivalhub.scheduler");
type State = {
  token: string;
  started: boolean;
  running: Set<SchedulerJobKey>;
  dispatching: Set<SchedulerJobKey>;
};
const globals = globalThis as typeof globalThis & { [key]?: State };
const nodeProcess = process as NodeJS.Process & { [key]?: State };
const state =
  (globals[key] ??=
  nodeProcess[key] ??=
    {
      token: randomBytes(32).toString("hex"),
      started: false,
      running: new Set(),
      dispatching: new Set(),
    });

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const MAX_RETRIES = 3;

export function isSchedulerAuthorization(value: string | null): boolean {
  return (
    state.started &&
    value !== null &&
    /^Bearer [a-f0-9]{64}$/.test(value) &&
    timingSafeEqual(Buffer.from(value.slice(7)), Buffer.from(state.token))
  );
}

export const runningSchedulerJobs = state.running;
export const dispatchingSchedulerJobs = state.dispatching;

/** In-flight scheduler work, reused by the maintenance readiness contract. */
export function readSchedulerInFlightJobKeys(): SchedulerJobKey[] {
  return [...new Set([...state.dispatching, ...state.running])];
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
  if (state.started) return;
  state.started = true;
  void runScheduler(startupDelayMs).catch((error: unknown) => {
    captureException("scheduler.startup.failure", error, {
      scope: "scheduler",
      operation: "startup",
    });
  });
}

async function runScheduler(startupDelayMs: number): Promise<void> {
  // Let Next.js finish opening its HTTP listener before the first dispatch.
  await new Promise<void>((resolve) => setTimeout(resolve, startupDelayMs).unref());
  const byKey = new Map((await readAllSchedulerHealth()).map((record) => [record.jobKey, record]));
  const port = process.env.PORT || "3000";
  const dispatching = state.dispatching;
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
      if (dispatching.has(jobKey) || state.running.has(jobKey)) continue;
      dispatching.add(jobKey);
      const route = getSchedulerRoute(jobKey);
      void (async () => {
        let status: number | undefined;
        try {
          const response = await fetch(`http://127.0.0.1:${port}${route}`, {
            headers: { authorization: `Bearer ${state.token}` },
            redirect: "error",
            signal: AbortSignal.timeout(120_000),
          });
          status = response.status;
          await response.arrayBuffer();
          if (!response.ok && status !== 409) {
            throw new Error(`Scheduler endpoint returned HTTP ${status}`);
          }
          retriesRemaining.delete(jobKey);
        } catch (error) {
          const networkFailure =
            error instanceof TypeError || (error instanceof Error && error.name === "TimeoutError");
          const retryable =
            (status !== undefined && status >= 500) ||
            (networkFailure && (status === undefined || status < 400 || status === 409));
          const nextRetries = pendingRetries === 0 ? MAX_RETRIES : pendingRetries - 1;
          retriesRemaining.set(jobKey, retryable ? nextRetries : 0);
          captureException("scheduler.dispatch.failure", error, {
            scope: "scheduler",
            operation: "job.dispatch",
            route,
            safeContext: { jobKey },
          });
        } finally {
          dispatching.delete(jobKey);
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
