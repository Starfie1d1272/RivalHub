import { afterEach, describe, expect, it, vi } from "vitest";

const health = vi.hoisted(() => ({
  readAllSchedulerHealth: vi.fn(),
  markEndpointStarted: vi.fn(),
  markJobSucceeded: vi.fn(),
  markBusinessTransition: vi.fn(),
  markJobFailed: vi.fn(),
}));
vi.mock("@/lib/scheduler/health", () => health);
vi.mock("@/lib/observability/server", () => ({
  captureException: vi.fn(),
  logEvent: vi.fn(),
}));
vi.mock("@/lib/observability/db-traffic", () => ({
  withDbTrafficSource: (_source: string, callback: () => unknown) => callback(),
}));

import { SCHEDULER_JOB_DEFINITIONS, type SchedulerJobKey } from "@/lib/scheduler/definitions";
import { executeScheduledJob, executeScheduledJobManually } from "@/lib/scheduler/execution";
import { latestScheduledMinute, startScheduler } from "@/lib/scheduler/runtime";

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("in-process scheduler", () => {
  it("finds UTC minute, step, and previous-day occurrences", () => {
    const now = Date.parse("2026-12-05T00:07:30Z");
    expect(latestScheduledMinute("* * * * *", now)).toBe(Date.parse("2026-12-05T00:07Z"));
    expect(latestScheduledMinute("*/5 * * * *", now)).toBe(Date.parse("2026-12-05T00:05Z"));
    expect(latestScheduledMinute("0 */6 * * *", now)).toBe(Date.parse("2026-12-05T00:00Z"));
    expect(latestScheduledMinute("0 22 * * *", now)).toBe(Date.parse("2026-12-04T22:00Z"));
  });

  it("starts once, catches up overdue jobs via authenticated loopback, and shares admission with manual runs", async () => {
    vi.useFakeTimers();
    vi.stubEnv("PORT", "3131");
    const now = Date.parse("2026-12-05T00:07:30Z");
    vi.setSystemTime(now);
    health.readAllSchedulerHealth.mockResolvedValue(
      SCHEDULER_JOB_DEFINITIONS.filter(({ key }) => key !== "draft-timeout").map(({ key }) => ({
        jobKey: key,
        lastPrimaryEndpointSucceededAt: new Date(now - 1_000),
      })),
    );

    const runner = vi.fn(async () => ({ result: {}, businessTransitions: 1 }));
    let finish!: () => void;
    const keepRunning = new Promise<void>((resolve) => { finish = resolve; });
    const fetch = vi.fn(async (url: string, init: RequestInit) => {
      const result = await executeScheduledJob(new Request(url, init), url.split("/").at(-1) as SchedulerJobKey, async () => {
        await keepRunning;
        return runner();
      });
      return result instanceof Response ? result : Response.json(result);
    });
    vi.stubGlobal("fetch", fetch);

    const timeout = vi.spyOn(AbortSignal, "timeout");
    startScheduler();
    startScheduler(0);
    await vi.advanceTimersByTimeAsync(2_999);
    expect(fetch).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(timeout).toHaveBeenCalledExactlyOnceWith(120_000);
    expect(health.readAllSchedulerHealth).toHaveBeenCalledTimes(1);
    expect(fetch).toHaveBeenCalledExactlyOnceWith(
      "http://127.0.0.1:3131/api/cron/draft-timeout",
      expect.objectContaining({ headers: { authorization: expect.stringMatching(/^Bearer [a-f0-9]{64}$/) } }),
    );
    const unauthenticated = await executeScheduledJob(new Request("http://localhost"), "draft-timeout", runner);
    expect(unauthenticated).toMatchObject({ status: 401 });
    await expect(executeScheduledJobManually("draft-timeout", runner)).rejects.toThrow("定时任务正在运行");
    expect(runner).not.toHaveBeenCalled();

    finish();
    await vi.advanceTimersByTimeAsync(0);
    expect(health.markJobSucceeded).toHaveBeenCalledWith("draft-timeout", "in-process");
    await expect(executeScheduledJobManually("draft-timeout", runner)).resolves.toMatchObject({ businessTransitions: 1 });
    expect(health.markJobSucceeded).toHaveBeenLastCalledWith("draft-timeout", "super-admin-manual");
    await vi.advanceTimersByTimeAsync(27_000);
    expect(fetch.mock.calls.map(([url]) => new URL(url).pathname)).toEqual([
      "/api/cron/draft-timeout",
      "/api/cron/draft-timeout",
      "/api/cron/check-registration-deadline",
      "/api/cron/resolve-match-veto-timeouts",
      "/api/cron/reconcile-predictions",
    ]);
  });
});
