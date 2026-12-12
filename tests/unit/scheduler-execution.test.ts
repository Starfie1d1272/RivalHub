import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const health = vi.hoisted(() => ({
  readAllSchedulerHealth: vi.fn(),
  markEndpointStarted: vi.fn(),
  markJobSucceeded: vi.fn(),
  markBusinessTransition: vi.fn(),
  markJobFailed: vi.fn(),
}));
const maintenance = vi.hoisted(() => ({ isMaintenanceLockActive: vi.fn() }));
vi.mock("@/lib/scheduler/health", () => health);
vi.mock("@/lib/scheduler/runners", () => ({ runSchedulerJobByKey: vi.fn() }));
vi.mock("@/lib/maintenance/protocol", () => ({
  isMaintenanceLockActive: maintenance.isMaintenanceLockActive,
}));
vi.mock("@/lib/observability/server", () => ({
  captureException: vi.fn(),
  logEvent: vi.fn(),
}));

import { SCHEDULER_JOB_KEYS } from "@/lib/scheduler/definitions";
import { AppError, ErrorCode } from "@/lib/errors";
import {
  executeScheduledJobInProcess,
  executeScheduledJobManually,
} from "@/lib/scheduler/execution";
import { readSchedulerInFlightJobKeys } from "@/lib/scheduler/runtime";

beforeEach(() => {
  maintenance.isMaintenanceLockActive.mockReturnValue(false);
});

afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

describe("in-process scheduled execution", () => {
  it("runs all nine registered jobs in process and records their health", async () => {
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);

    for (const jobKey of SCHEDULER_JOB_KEYS) {
      const runner = vi.fn(async () => ({ result: { jobKey }, businessTransitions: 1 }));
      await expect(executeScheduledJobInProcess(jobKey, runner)).resolves.toEqual({
        result: { jobKey },
        businessTransitions: 1,
      });
      expect(runner).toHaveBeenCalledTimes(1);
      expect(readSchedulerInFlightJobKeys()).toEqual([]);
    }

    expect(fetch).not.toHaveBeenCalled();
    expect(health.markEndpointStarted.mock.calls).toEqual(
      SCHEDULER_JOB_KEYS.map((jobKey) => [jobKey, "in-process"]),
    );
    expect(health.markJobSucceeded.mock.calls).toEqual(
      SCHEDULER_JOB_KEYS.map((jobKey) => [jobKey, "in-process"]),
    );
    expect(health.markBusinessTransition).toHaveBeenCalledTimes(SCHEDULER_JOB_KEYS.length);
    expect(health.markJobFailed).not.toHaveBeenCalled();
  });

  it("guards a running job with the single in-flight set shared by scheduled and manual runs", async () => {
    const jobKey = "draft-timeout";
    let finish!: () => void;
    const gate = new Promise<void>((resolve) => {
      finish = resolve;
    });
    const scheduled = executeScheduledJobInProcess(jobKey, async () => {
      await gate;
      return { result: {}, businessTransitions: 2 };
    });

    expect(readSchedulerInFlightJobKeys()).toEqual([jobKey]);
    await expect(executeScheduledJobInProcess(jobKey, vi.fn())).resolves.toBeNull();
    await expect(executeScheduledJobManually(jobKey, vi.fn())).rejects.toMatchObject({
      code: ErrorCode.VALIDATION_FAILED,
      message: "定时任务正在运行，请稍后再试。",
    });
    await expect(executeScheduledJobManually(jobKey, vi.fn())).rejects.toBeInstanceOf(AppError);

    finish();
    await expect(scheduled).resolves.toEqual({ result: {}, businessTransitions: 2 });
    expect(readSchedulerInFlightJobKeys()).toEqual([]);

    await expect(
      executeScheduledJobManually(jobKey, async () => ({ result: {}, businessTransitions: 1 })),
    ).resolves.toEqual({ result: {}, businessTransitions: 1 });
    expect(health.markJobSucceeded).toHaveBeenLastCalledWith(jobKey, "super-admin-manual");
    // Health owns source scoping: only the in-process start is recorded as a row.
    expect(health.markEndpointStarted).toHaveBeenNthCalledWith(1, jobKey, "in-process");
    expect(health.markEndpointStarted).toHaveBeenNthCalledWith(2, jobKey, "super-admin-manual");
  });

  it("rejects manual execution while the maintenance lock is active", async () => {
    maintenance.isMaintenanceLockActive.mockReturnValue(true);
    const runner = vi.fn(async () => ({ result: {}, businessTransitions: 1 }));

    await expect(executeScheduledJobManually("draft-timeout", runner)).rejects.toMatchObject({
      code: ErrorCode.VALIDATION_FAILED,
      message: "系统正在维护中，暂不支持手动执行定时任务。",
    });
    expect(runner).not.toHaveBeenCalled();
    expect(readSchedulerInFlightJobKeys()).toEqual([]);
  });
});
