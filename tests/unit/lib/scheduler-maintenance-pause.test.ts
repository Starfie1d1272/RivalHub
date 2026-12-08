import { afterEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  readAllSchedulerHealth: vi.fn(),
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
vi.mock("@/lib/observability/server", () => ({
  captureException: vi.fn(),
  logEvent: vi.fn(),
}));
vi.mock("@/lib/observability/db-traffic", () => ({
  withDbTrafficSource: (_source: string, callback: () => unknown) => callback(),
}));
vi.mock("@/lib/maintenance/protocol", () => ({
  isMaintenanceLockActive: mocks.maintenanceLock,
}));
vi.mock("@/lib/setup/gate", () => ({ shouldGuideToSetup: mocks.setupGate }));

import { SCHEDULER_JOB_DEFINITIONS } from "@/lib/scheduler/definitions";

const NOW = Date.parse("2026-12-05T00:07:30Z");

async function bootScheduler() {
  vi.resetModules();
  const { startScheduler } = await import("@/lib/scheduler/runtime");
  vi.useFakeTimers();
  vi.stubEnv("PORT", "3131");
  vi.setSystemTime(NOW);
  mocks.readAllSchedulerHealth.mockResolvedValue(
    SCHEDULER_JOB_DEFINITIONS.map(({ key }) => ({
      jobKey: key,
      lastPrimaryEndpointSucceededAt: new Date(0),
    })),
  );
  const fetch = vi.fn(async () => new Response(null, { status: 204 }));
  vi.stubGlobal("fetch", fetch);
  startScheduler(0);
  await vi.advanceTimersByTimeAsync(0);
  return fetch;
}

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  const schedulerKey = Symbol.for("rivalhub.scheduler");
  Reflect.deleteProperty(globalThis, schedulerKey);
  Reflect.deleteProperty(process, schedulerKey);
});

describe("scheduler holds during a maintenance lock", () => {
  it("keeps the timer alive without dispatching or advancing the baseline", async () => {
    mocks.maintenanceLock.mockReturnValue(true);
    mocks.setupGate.mockResolvedValue(false);
    const fetch = await bootScheduler();

    await vi.advanceTimersByTimeAsync(5 * 60_000);
    expect(fetch).not.toHaveBeenCalled();

    // Releasing the lock must immediately catch up: the baseline was never advanced.
    mocks.maintenanceLock.mockReturnValue(false);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(fetch).toHaveBeenCalled();
  });

  it("holds while the instance has not finished the web wizard", async () => {
    mocks.maintenanceLock.mockReturnValue(false);
    mocks.setupGate.mockResolvedValue(true);
    const fetch = await bootScheduler();

    await vi.advanceTimersByTimeAsync(5 * 60_000);
    expect(fetch).not.toHaveBeenCalled();

    mocks.setupGate.mockResolvedValue(false);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(fetch).toHaveBeenCalled();
  });

  it("holds when the lock is taken while the setup gate is still resolving", async () => {
    mocks.maintenanceLock.mockReturnValue(false);
    mocks.setupGate.mockImplementation(async () => {
      mocks.maintenanceLock.mockReturnValue(true);
      return false;
    });
    const fetch = await bootScheduler();

    await vi.advanceTimersByTimeAsync(5 * 60_000);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("dispatches normally when neither gate is active", async () => {
    mocks.maintenanceLock.mockReturnValue(false);
    mocks.setupGate.mockResolvedValue(false);
    const fetch = await bootScheduler();

    await vi.advanceTimersByTimeAsync(60_000);
    expect(fetch).toHaveBeenCalled();
  });
});
