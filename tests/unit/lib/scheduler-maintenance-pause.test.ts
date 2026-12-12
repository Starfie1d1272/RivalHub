import { afterEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  readAllSchedulerHealth: vi.fn(),
  runSchedulerJobByKey: vi.fn(),
  maintenanceLock: vi.fn(),
  setupGate: vi.fn(),
}));

vi.mock("@/lib/scheduler/health", () => ({
  readAllSchedulerHealth: mocks.readAllSchedulerHealth,
  markEndpointStarted: vi.fn(),
  markJobSucceeded: vi.fn(),
  markBusinessTransition: vi.fn(),
  markJobFailed: vi.fn(),
}));
vi.mock("@/lib/scheduler/runners", () => ({ runSchedulerJobByKey: mocks.runSchedulerJobByKey }));
vi.mock("@/lib/maintenance/protocol", () => ({
  isMaintenanceLockActive: mocks.maintenanceLock,
}));
vi.mock("@/lib/setup/gate", () => ({ shouldGuideToSetup: mocks.setupGate }));
vi.mock("@/lib/observability/server", () => ({
  captureException: vi.fn(),
  logEvent: vi.fn(),
}));

import { SCHEDULER_JOB_DEFINITIONS } from "@/lib/scheduler/definitions";

const NOW = Date.parse("2026-12-05T00:07:30Z");
const schedulerKey = Symbol.for("rivalhub.scheduler");

async function bootScheduler() {
  vi.resetModules();
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
  mocks.readAllSchedulerHealth.mockResolvedValue(
    SCHEDULER_JOB_DEFINITIONS.map(({ key }) => ({
      jobKey: key,
      lastPrimaryEndpointSucceededAt: new Date(0),
    })),
  );
  mocks.runSchedulerJobByKey.mockResolvedValue({ result: {}, businessTransitions: 0 });
  const runtime = await import("@/lib/scheduler/runtime");
  runtime.startScheduler(0);
  await vi.advanceTimersByTimeAsync(0);
  return mocks.runSchedulerJobByKey;
}

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.clearAllMocks();
  Reflect.deleteProperty(globalThis, schedulerKey);
  Reflect.deleteProperty(process, schedulerKey);
});

describe("scheduler holds during a maintenance lock", () => {
  it("keeps the timer alive without dispatching or advancing the baseline", async () => {
    mocks.maintenanceLock.mockReturnValue(true);
    mocks.setupGate.mockResolvedValue(false);
    const run = await bootScheduler();

    await vi.advanceTimersByTimeAsync(5 * 60_000);
    expect(run).not.toHaveBeenCalled();

    // Releasing the lock must immediately catch up: the baseline was never advanced.
    mocks.maintenanceLock.mockReturnValue(false);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(run.mock.calls.map(([jobKey]) => jobKey).sort()).toEqual(
      SCHEDULER_JOB_DEFINITIONS.map(({ key }) => key).sort(),
    );
  });

  it("holds while the instance has not finished the web wizard", async () => {
    mocks.maintenanceLock.mockReturnValue(false);
    mocks.setupGate.mockResolvedValue(true);
    const run = await bootScheduler();

    await vi.advanceTimersByTimeAsync(5 * 60_000);
    expect(run).not.toHaveBeenCalled();

    mocks.setupGate.mockResolvedValue(false);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(run).toHaveBeenCalled();
  });

  it("holds when the lock is taken while the setup gate is still resolving", async () => {
    mocks.maintenanceLock.mockReturnValue(false);
    mocks.setupGate.mockImplementation(async () => {
      mocks.maintenanceLock.mockReturnValue(true);
      return false;
    });
    const run = await bootScheduler();

    await vi.advanceTimersByTimeAsync(5 * 60_000);
    expect(run).not.toHaveBeenCalled();
  });

  it("dispatches normally when neither gate is active", async () => {
    mocks.maintenanceLock.mockReturnValue(false);
    mocks.setupGate.mockResolvedValue(false);
    const run = await bootScheduler();

    await vi.advanceTimersByTimeAsync(60_000);
    expect(run).toHaveBeenCalled();
  });
});
