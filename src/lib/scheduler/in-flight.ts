import type { SchedulerJobKey } from "./definitions";

type SchedulerState = {
  started: boolean;
  /** Single admission set covering a job from admission to final completion. */
  running: Set<SchedulerJobKey>;
};

const key = Symbol.for("rivalhub.scheduler");
const globals = globalThis as typeof globalThis & { [key]?: SchedulerState };
const nodeProcess = process as NodeJS.Process & { [key]?: SchedulerState };

export const schedulerState =
  (globals[key] ??=
  nodeProcess[key] ??=
    {
      started: false,
      running: new Set(),
    });

export const runningSchedulerJobs = schedulerState.running;
