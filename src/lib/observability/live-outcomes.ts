import { withoutObservabilityContext } from "./context";
import { logEvent } from "./logger";
import { registerRuntimeHealthFlush } from "./runtime-health";

const OUTCOMES = [
  "accepted",
  "frame_expired",
  "contended",
  "delivery_dropped",
  "rejected",
  "error",
] as const;
export type LiveIngestOutcome = (typeof OUTCOMES)[number];
const STAGES = [
  "received",
  "authorized",
  "published",
  "expired",
  "contended",
] as const;
type LiveIngestStage = (typeof STAGES)[number];
const DROP_REASONS = [
  "match_not_in_progress",
  "format_mismatch",
  "telemetry_stale",
  "context_stale",
  "identity_unmatched",
  "teams_uncanonical",
  "public_match_unavailable",
  "map_completed",
  "map_mismatch",
  "store_rejected",
] as const;
export type LiveDropReason = (typeof DROP_REASONS)[number];
type Totals = { count: number; duration: number };
type WindowState = {
  start: number;
  outcomes: Map<LiveIngestOutcome, Totals>;
  stages: Map<LiveIngestStage, Totals>;
  drops: Map<LiveDropReason, number>;
};
const KEY = Symbol.for("rivalhub.live-outcome-window.v1");
// Next module graphs can have distinct globalThis/VM views in one Node process.
const processState = process as typeof process & { [KEY]?: WindowState };
const state = (processState[KEY] ??= {
  start: performance.now(),
  outcomes: new Map(),
  stages: new Map(),
  drops: new Map(),
});

function record<K extends string>(counts: Map<K, Totals>, key: K, durationMs: number): void {
  const value = counts.get(key) ?? { count: 0, duration: 0 };
  value.count++;
  value.duration += Math.min(durationMs, 3_600_000);
  counts.set(key, value);
}

/** Existing ingest result denominator; stages are separate, overlapping milestones. */
export function recordLiveIngestOutcome(outcome: LiveIngestOutcome, durationMs: number): void {
  try {
    if (!OUTCOMES.includes(outcome) || !Number.isFinite(durationMs) || durationMs < 0) return;
    flushLiveIngestOutcomes();
    record(state.outcomes, outcome, durationMs);
  } catch {
    /* Observation cannot alter frame delivery. */
  }
}

/** Fixed categories only; never retain a frame, credential, source or request context. */
export function recordLiveIngestStage(stage: LiveIngestStage, durationMs = 0): void {
  try {
    if (!STAGES.includes(stage) || !Number.isFinite(durationMs) || durationMs < 0) return;
    flushLiveIngestOutcomes();
    record(state.stages, stage, durationMs);
  } catch {
    /* Observation cannot alter frame delivery. */
  }
}

/** Fixed reasons only; counts join the existing window instead of logging per frame. */
export function recordLiveDropReason(reason: LiveDropReason): void {
  try {
    if (!DROP_REASONS.includes(reason)) return;
    flushLiveIngestOutcomes();
    state.drops.set(reason, (state.drops.get(reason) ?? 0) + 1);
  } catch {
    /* Observation cannot alter frame delivery. */
  }
}

/** Called by the process sampler, including idle ticks. SIGKILL can lose the open window. */
export function flushLiveIngestOutcomes(now = performance.now()): void {
  try {
    if (!Number.isFinite(now) || now - state.start < 60_000) return;
    const durationMs = Math.round(now - state.start);
    const outcomes = [...state.outcomes];
    const stages = [...state.stages];
    const drops = [...state.drops];
    state.outcomes.clear();
    state.stages.clear();
    state.drops.clear();
    state.start = now;
    // Aggregates must not inherit whichever request installed the sampler.
    withoutObservabilityContext(() => {
      for (const [event, entries] of [
        ["mizar.live.outcome_window", outcomes],
        ["mizar.live.stage_window", stages],
      ] as const)
        for (const [outcome, value] of entries)
          logEvent({
            event,
            scope: "match",
            operation: "live.ingest",
            durationMs: value.duration / value.count,
            safeContext: { outcome, count: value.count, phase: "periodic_window", durationMs },
          });
      for (const [reason, count] of drops)
        logEvent({
          event: "mizar.live.drop_reason_window",
          scope: "match",
          operation: "live.ingest",
          safeContext: { reason, count, phase: "periodic_window", durationMs },
        });
    });
  } catch {
    /* Logging failure drops this window; never replay delivery. */
  }
}

// Register only; the shared Node instrumentation owner starts its single timer.
registerRuntimeHealthFlush("live_ingest", () => flushLiveIngestOutcomes());
