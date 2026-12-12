import { afterEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  readAllSchedulerHealth: vi.fn(),
  markEndpointStarted: vi.fn(),
  markJobSucceeded: vi.fn(),
  markBusinessTransition: vi.fn(),
  markJobFailed: vi.fn(),
  runSchedulerJobByKey: vi.fn(),
  maintenanceLock: vi.fn(),
  setupGate: vi.fn(),
  captureException: vi.fn(),
}));

vi.mock("@/lib/scheduler/health", () => ({
  readAllSchedulerHealth: mocks.readAllSchedulerHealth,
  markEndpointStarted: mocks.markEndpointStarted,
  markJobSucceeded: mocks.markJobSucceeded,
  markBusinessTransition: mocks.markBusinessTransition,
  markJobFailed: mocks.markJobFailed,
}));
vi.mock("@/lib/scheduler/runners", () => ({ runSchedulerJobByKey: mocks.runSchedulerJobByKey }));
vi.mock("@/lib/maintenance/protocol", () => ({
  isMaintenanceLockActive: mocks.maintenanceLock,
}));
vi.mock("@/lib/setup/gate", () => ({ shouldGuideToSetup: mocks.setupGate }));
vi.mock("@/lib/observability/server", () => ({
  captureException: mocks.captureException,
  logEvent: vi.fn(),
}));

import { SCHEDULER_JOB_DEFINITIONS } from "@/lib/scheduler/definitions";

const NOW = Date.parse("2026-12-05T00:07:30Z");
const schedulerKey = Symbol.for("rivalhub.scheduler");

async function loadRuntime() {
  vi.resetModules();
  return await import("@/lib/scheduler/runtime");
}

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  Reflect.deleteProperty(globalThis, schedulerKey);
  Reflect.deleteProperty(process, schedulerKey);
});

describe("in-process scheduler runtime", () => {
  it("finds UTC minute, step, and previous-day occurrences", async () => {
    const { latestScheduledMinute } = await loadRuntime();
    const now = Date.parse("2026-12-05T00:07:30Z");
    expect(latestScheduledMinute("* * * * *", now)).toBe(Date.parse("2026-12-05T00:07Z"));
    expect(latestScheduledMinute("*/5 * * * *", now)).toBe(Date.parse("2026-12-05T00:05Z"));
    expect(latestScheduledMinute("0 */6 * * *", now)).toBe(Date.parse("2026-12-05T00:00Z"));
    expect(latestScheduledMinute("0 22 * * *", now)).toBe(Date.parse("2026-12-04T22:00Z"));
  });

  it("starts once, catches up overdue jobs in process, and shares admission with manual runs", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
    mocks.maintenanceLock.mockReturnValue(false);
    mocks.setupGate.mockResolvedValue(false);
    mocks.readAllSchedulerHealth.mockResolvedValue(
      SCHEDULER_JOB_DEFINITIONS.filter(({ key }) => key !== "draft-timeout").map(({ key }) => ({
        jobKey: key,
        lastPrimaryEndpointSucceededAt: new Date(NOW - 1_000),
      })),
    );

    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    let finish!: () => void;
    const gate = new Promise<void>((resolve) => {
      finish = resolve;
    });
    mocks.runSchedulerJobByKey.mockImplementation(async () => {
      await gate;
      return { result: {}, businessTransitions: 1 };
    });

    const runtime = await loadRuntime();
    const execution = await import("@/lib/scheduler/execution");
    runtime.startScheduler();
    runtime.startScheduler(0);
    await vi.advanceTimersByTimeAsync(2_999);
    expect(mocks.runSchedulerJobByKey).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);

    expect(mocks.readAllSchedulerHealth).toHaveBeenCalledTimes(1);
    expect(mocks.runSchedulerJobByKey).toHaveBeenCalledExactlyOnceWith("draft-timeout");
    expect(runtime.readSchedulerInFlightJobKeys()).toEqual(["draft-timeout"]);
    expect(fetch).not.toHaveBeenCalled();
    await expect(execution.executeScheduledJobManually("draft-timeout", vi.fn())).rejects.toThrow(
      "定时任务正在运行",
    );

    finish();
    await vi.advanceTimersByTimeAsync(0);
    expect(mocks.markJobSucceeded).toHaveBeenCalledWith("draft-timeout", "in-process");
    expect(runtime.readSchedulerInFlightJobKeys()).toEqual([]);

    await expect(
      execution.executeScheduledJobManually("draft-timeout", async () => ({
        result: {},
        businessTransitions: 1,
      })),
    ).resolves.toMatchObject({ businessTransitions: 1 });
    expect(mocks.markJobSucceeded).toHaveBeenLastCalledWith("draft-timeout", "super-admin-manual");

    await vi.advanceTimersByTimeAsync(27_000);
    expect(mocks.runSchedulerJobByKey.mock.calls.map(([jobKey]) => jobKey)).toEqual([
      "draft-timeout",
      "draft-timeout",
      "check-registration-deadline",
      "resolve-match-veto-timeouts",
      "reconcile-predictions",
    ]);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("dispatches every due job in process without any HTTP request", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
    mocks.maintenanceLock.mockReturnValue(false);
    mocks.setupGate.mockResolvedValue(false);
    mocks.readAllSchedulerHealth.mockResolvedValue([]);
    mocks.runSchedulerJobByKey.mockResolvedValue({ result: {}, businessTransitions: 0 });
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);

    const runtime = await loadRuntime();
    runtime.startScheduler(0);
    await vi.advanceTimersByTimeAsync(0);

    expect(mocks.runSchedulerJobByKey.mock.calls.map(([jobKey]) => jobKey).sort()).toEqual(
      SCHEDULER_JOB_DEFINITIONS.map(({ key }) => key).sort(),
    );
    expect(mocks.markEndpointStarted).toHaveBeenCalledTimes(SCHEDULER_JOB_DEFINITIONS.length);
    expect(mocks.markJobSucceeded).toHaveBeenCalledTimes(SCHEDULER_JOB_DEFINITIONS.length);
    expect(runtime.readSchedulerInFlightJobKeys()).toEqual([]);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("retries failed infrequent jobs with a bounded budget", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
    mocks.maintenanceLock.mockReturnValue(false);
    mocks.setupGate.mockResolvedValue(false);
    const failing = new Set(["cleanup-education-evidence", "refresh-steam-profiles"]);
    mocks.readAllSchedulerHealth.mockResolvedValue(
      SCHEDULER_JOB_DEFINITIONS.filter(({ key }) => !failing.has(key)).map(({ key }) => ({
        jobKey: key,
        lastPrimaryEndpointSucceededAt: new Date(NOW - 1_000),
      })),
    );
    mocks.runSchedulerJobByKey.mockImplementation(async (jobKey: string) => {
      if (failing.has(jobKey)) throw new Error(`${jobKey} upstream unavailable`);
      return { result: {}, businessTransitions: 0 };
    });

    const runtime = await loadRuntime();
    runtime.startScheduler(0);
    await vi.advanceTimersByTimeAsync(0);

    const dailyCalls = () =>
      mocks.runSchedulerJobByKey.mock.calls.filter(
        ([jobKey]) => jobKey === "cleanup-education-evidence",
      ).length;
    const sixHourlyCalls = () =>
      mocks.runSchedulerJobByKey.mock.calls.filter(
        ([jobKey]) => jobKey === "refresh-steam-profiles",
      ).length;

    expect(dailyCalls()).toBe(1);
    expect(sixHourlyCalls()).toBe(1);
    await vi.advanceTimersByTimeAsync(29_999);
    expect(dailyCalls()).toBe(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(dailyCalls()).toBe(2);
    expect(sixHourlyCalls()).toBe(2);
    await vi.advanceTimersByTimeAsync(3 * 60_000);
    expect(dailyCalls()).toBe(4);
    expect(sixHourlyCalls()).toBe(4);
    await vi.advanceTimersByTimeAsync(2 * 60_000);
    expect(dailyCalls()).toBe(4);
    expect(sixHourlyCalls()).toBe(4);
    expect(mocks.captureException).toHaveBeenCalledWith(
      "scheduler.dispatch.failure",
      expect.any(Error),
      expect.objectContaining({ safeContext: { jobKey: expect.any(String) } }),
    );
  });

  it("clears the retry budget once a failed job succeeds", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
    mocks.maintenanceLock.mockReturnValue(false);
    mocks.setupGate.mockResolvedValue(false);
    mocks.readAllSchedulerHealth.mockResolvedValue(
      SCHEDULER_JOB_DEFINITIONS.filter(({ key }) => key !== "cleanup-education-evidence").map(
        ({ key }) => ({ jobKey: key, lastPrimaryEndpointSucceededAt: new Date(NOW - 1_000) }),
      ),
    );
    let dailyAttempts = 0;
    mocks.runSchedulerJobByKey.mockImplementation(async (jobKey: string) => {
      if (jobKey === "cleanup-education-evidence") {
        dailyAttempts += 1;
        if (dailyAttempts === 1) throw new Error("transient database failure");
      }
      return { result: {}, businessTransitions: 1 };
    });

    const runtime = await loadRuntime();
    runtime.startScheduler(0);
    await vi.advanceTimersByTimeAsync(0);
    expect(dailyAttempts).toBe(1);
    expect(mocks.markJobFailed).toHaveBeenCalledWith(
      "cleanup-education-evidence",
      "in-process",
      expect.any(Error),
    );

    await vi.advanceTimersByTimeAsync(30_000);
    expect(dailyAttempts).toBe(2);
    expect(mocks.markJobSucceeded).toHaveBeenCalledWith("cleanup-education-evidence", "in-process");

    await vi.advanceTimersByTimeAsync(2 * 60_000);
    expect(dailyAttempts).toBe(2);
  });
});
