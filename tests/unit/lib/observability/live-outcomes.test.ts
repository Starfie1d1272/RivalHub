import { runInNewContext } from "node:vm";
import { afterEach, expect, it, vi } from "vitest";
import { getObservabilityContext, withObservabilityContext } from "@/lib/observability/context";

vi.mock("@/lib/observability/logger", () => ({ logEvent: vi.fn() }));
import { logEvent } from "@/lib/observability/logger";
import { stopRuntimeHealthSampling } from "@/lib/observability/runtime-health";

afterEach(() => {
  stopRuntimeHealthSampling();
  vi.useRealTimers();
  Reflect.deleteProperty(process, Symbol.for("rivalhub.live-outcome-window.v1"));
  vi.restoreAllMocks();
  vi.clearAllMocks();
  vi.resetModules();
});

it("flushes the final idle window on a sampler tick, bounded and detached from request context", async () => {
  let now = 0;
  vi.spyOn(performance, "now").mockImplementation(() => now);
  const contexts: unknown[] = [];
  vi.mocked(logEvent).mockImplementation(() => {
    contexts.push(getObservabilityContext());
    return {} as ReturnType<typeof logEvent>;
  });
  const { recordLiveIngestOutcome, recordLiveIngestStage, flushLiveIngestOutcomes } =
    await import("@/lib/observability/live-outcomes");
  recordLiveIngestOutcome("accepted", 100);
  recordLiveIngestOutcome("accepted", 300);
  recordLiveIngestOutcome("frame_expired", 900);
  recordLiveIngestStage("received");
  recordLiveIngestStage("authorized", 2000);
  recordLiveIngestOutcome("accepted", Number.NaN);
  recordLiveIngestOutcome("not-an-outcome" as never, 0);
  recordLiveIngestStage("not-a-stage" as never);
  flushLiveIngestOutcomes(59_999);
  expect(logEvent).not.toHaveBeenCalled();
  now = 60_000;
  withObservabilityContext({ requestId: "request-fixture" }, () => flushLiveIngestOutcomes());
  expect(contexts.length).toBeGreaterThan(0);
  expect(contexts.every((value) => Object.keys(value as object).length === 0)).toBe(true);
  expect(vi.mocked(logEvent).mock.calls.map(([value]) => value)).toEqual([
    {
      event: "mizar.live.outcome_window",
      scope: "match",
      operation: "live.ingest",
      durationMs: 200,
      safeContext: { outcome: "accepted", count: 2, phase: "periodic_window", durationMs: 60_000 },
    },
    {
      event: "mizar.live.outcome_window",
      scope: "match",
      operation: "live.ingest",
      durationMs: 900,
      safeContext: {
        outcome: "frame_expired",
        count: 1,
        phase: "periodic_window",
        durationMs: 60_000,
      },
    },
    {
      event: "mizar.live.stage_window",
      scope: "match",
      operation: "live.ingest",
      durationMs: 0,
      safeContext: { outcome: "received", count: 1, phase: "periodic_window", durationMs: 60_000 },
    },
    {
      event: "mizar.live.stage_window",
      scope: "match",
      operation: "live.ingest",
      durationMs: 2000,
      safeContext: {
        outcome: "authorized",
        count: 1,
        phase: "periodic_window",
        durationMs: 60_000,
      },
    },
  ]);
  flushLiveIngestOutcomes(120_000);
  expect(logEvent).toHaveBeenCalledTimes(4);
});

it("aggregates drop reasons into the existing 60-second window without per-frame logs", async () => {
  let now = 0;
  vi.spyOn(performance, "now").mockImplementation(() => now);
  const { recordLiveDropReason, flushLiveIngestOutcomes } =
    await import("@/lib/observability/live-outcomes");
  recordLiveDropReason("telemetry_stale");
  recordLiveDropReason("telemetry_stale");
  recordLiveDropReason("map_completed");
  recordLiveDropReason("not-a-drop-reason" as never);
  flushLiveIngestOutcomes(59_999);
  expect(logEvent).not.toHaveBeenCalled();
  now = 60_000;
  flushLiveIngestOutcomes();
  expect(vi.mocked(logEvent).mock.calls.map(([value]) => value)).toEqual([
    {
      event: "mizar.live.drop_reason_window",
      scope: "match",
      operation: "live.ingest",
      safeContext: {
        reason: "telemetry_stale",
        count: 2,
        phase: "periodic_window",
        durationMs: 60_000,
      },
    },
    {
      event: "mizar.live.drop_reason_window",
      scope: "match",
      operation: "live.ingest",
      safeContext: {
        reason: "map_completed",
        count: 1,
        phase: "periodic_window",
        durationMs: 60_000,
      },
    },
  ]);
  flushLiveIngestOutcomes(120_000);
  expect(logEvent).toHaveBeenCalledTimes(2);
});

it("shares bounded counters across module reloads without installing timers", async () => {
  vi.spyOn(performance, "now").mockReturnValue(0);
  const timer = vi.spyOn(globalThis, "setInterval");
  const first = await import("@/lib/observability/live-outcomes");
  first.recordLiveIngestStage("contended", 5);
  vi.resetModules();
  const second = await import("@/lib/observability/live-outcomes");
  second.recordLiveIngestStage("contended", 15);
  const otherView = runInNewContext(
    '({ view: globalThis, window: process[Symbol.for("rivalhub.live-outcome-window.v1")] })',
    { process },
  );
  expect(otherView.view).not.toBe(globalThis);
  expect(otherView.window).toBe(
    Reflect.get(process, Symbol.for("rivalhub.live-outcome-window.v1")),
  );
  expect(otherView.window.stages.get("contended").count).toBe(2);
  second.flushLiveIngestOutcomes(60_000);
  expect(logEvent).toHaveBeenCalledWith(
    expect.objectContaining({
      durationMs: 10,
      safeContext: expect.objectContaining({ outcome: "contended", count: 2 }),
    }),
  );
  expect(timer).not.toHaveBeenCalled();
});

it("flushes the same idle window through A's single sampler after a second G module graph registers", async () => {
  vi.useFakeTimers();
  let now = 0;
  vi.spyOn(performance, "now").mockImplementation(() => now);
  const first = await import("@/lib/observability/live-outcomes");
  first.recordLiveIngestOutcome("accepted", 40);
  vi.resetModules();
  const second = await import("@/lib/observability/live-outcomes");
  second.recordLiveIngestStage("published", 35);
  const sampler = await import("@/lib/observability/runtime-health");
  const stop = sampler.startRuntimeHealthSampling();
  expect(sampler.startRuntimeHealthSampling()).toBe(stop);
  expect(vi.getTimerCount()).toBe(1);
  now = 60_000;
  vi.advanceTimersByTime(60_000);
  expect(logEvent).toHaveBeenCalledWith(
    expect.objectContaining({
      event: "mizar.live.outcome_window",
      durationMs: 40,
      safeContext: expect.objectContaining({ outcome: "accepted", count: 1 }),
    }),
  );
  expect(logEvent).toHaveBeenCalledWith(
    expect.objectContaining({
      event: "mizar.live.stage_window",
      durationMs: 35,
      safeContext: expect.objectContaining({ outcome: "published", count: 1 }),
    }),
  );
  const windowLogs = () =>
    vi.mocked(logEvent).mock.calls.filter(([event]) => event.event.startsWith("mizar.live."));
  expect(windowLogs()).toHaveLength(2);
  now = 120_000;
  vi.advanceTimersByTime(60_000);
  expect(windowLogs()).toHaveLength(2);
  stop();
  expect(vi.getTimerCount()).toBe(0);
});
