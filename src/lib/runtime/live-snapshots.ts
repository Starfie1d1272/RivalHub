import "server-only";
import type { ReliableEventV1 } from "../mizar/protocol";
import { isNewerLiveProjection, type PublicLiveMatchProjection } from "../mizar/live-projection";

const snapshotTtlMs = 10_000;
const boundaryTtlMs = 60_000;
const maxMatches = 512;
const key = Symbol.for("rivalhub.mizar-live-snapshots");
type Frame = {
  snapshot: PublicLiveMatchProjection;
  seasonId: string;
  installationId: string;
  expiresAt: number;
  invalidated?: boolean;
};
type Boundary = PublicLiveMatchProjection["delivery"] & { expiresAt: number };
type MatchSlot = { frame?: Frame; boundary?: Boundary };
type State = { matches: Map<string, MatchSlot>; sweepAt: number; rejectNewUntil: number };
const globals = globalThis as typeof globalThis & { [key]?: State };
const nodeProcess = process as NodeJS.Process & { [key]?: State };
const state =
  (globals[key] ??=
  nodeProcess[key] ??=
    {
      matches: new Map(),
      sweepAt: 0,
      rejectNewUntil: 0,
    });

function sweepExpired(now: number) {
  if (now < state.sweepAt) return;
  state.sweepAt = now + 1000;
  for (const [id, slot] of state.matches) {
    if (slot.frame && slot.frame.expiresAt + snapshotTtlMs <= now) delete slot.frame;
    if (slot.boundary && slot.boundary.expiresAt <= now) delete slot.boundary;
    if (!slot.frame && !slot.boundary) state.matches.delete(id);
  }
}

function compareDelivery(a: PublicLiveMatchProjection["delivery"], b: Boundary) {
  return (
    a.authorityRevision - b.authorityRevision ||
    a.generation - b.generation ||
    a.epoch - b.epoch ||
    a.sequence - b.sequence
  );
}

/** Called with the installation, publication and match/source fences held. */
export function storeLiveSnapshot(
  snapshot: PublicLiveMatchProjection,
  scope: { seasonId: string; installationId: string; leaseExpiresAt: number },
  now = Date.now(),
): boolean {
  const receivedAt = Date.parse(snapshot.receivedAt);
  const expiresAt = Math.min(scope.leaseExpiresAt, receivedAt + snapshotTtlMs);
  if (expiresAt <= now) return false;
  sweepExpired(now);
  const slot = state.matches.get(snapshot.matchId);
  if (!slot && (state.matches.size >= maxMatches || now < state.rejectNewUntil)) return false;
  const { frame, boundary } = slot ?? {};
  if (
    frame &&
    frame.expiresAt + snapshotTtlMs > now &&
    !isNewerLiveProjection(snapshot, frame.snapshot)
  )
    return false;
  if (boundary && boundary.expiresAt > now && compareDelivery(snapshot.delivery, boundary) <= 0)
    return false;

  if (
    boundary &&
    boundary.expiresAt > now &&
    snapshot.delivery.authorityRevision === boundary.authorityRevision
  )
    boundary.expiresAt = Math.max(boundary.expiresAt, now + boundaryTtlMs);
  state.matches.set(snapshot.matchId, { boundary, frame: { snapshot, ...scope, expiresAt } });
  return true;
}

export function readLiveSnapshot(matchId: string, now = Date.now()) {
  const frame = state.matches.get(matchId)?.frame;
  if (!frame || frame.invalidated || frame.expiresAt <= now) return null;
  return {
    snapshot: frame.snapshot,
    ageMs: Math.max(0, now - Date.parse(frame.snapshot.receivedAt)),
  };
}

/** Keep the ordering watermark until it expires even when the frame stops being visible. */
export function invalidateLiveSnapshot(matchId: string, exceptMapId?: string) {
  const frame = state.matches.get(matchId)?.frame;
  if (frame && frame.snapshot.map.mapId !== exceptMapId) frame.invalidated = true;
}

export function invalidateSeasonLiveSnapshots(seasonId: string) {
  for (const { frame } of state.matches.values()) {
    if (frame?.seasonId === seasonId) frame.invalidated = true;
  }
}

export function invalidateInstallationLiveSnapshots(installationId: string) {
  for (const { frame } of state.matches.values()) {
    if (frame?.installationId === installationId) frame.invalidated = true;
  }
}

/** Record an ordering boundary even before the first display-only frame arrives. */
export function invalidateLiveBeforeBoundary(
  event: ReliableEventV1,
  revision: number,
  outcome: string,
  now = Date.now(),
) {
  const epochChanged = event.kind === "map_epoch_changed";
  const mapStarted =
    event.kind === "map_started" &&
    event.mapId &&
    (outcome === "armed" || outcome === "needs_attention");
  const ended = event.kind === "map_ended" || event.kind === "series_ended";
  if (!epochChanged && !mapStarted && !ended) return;

  sweepExpired(now);
  const slot = state.matches.get(event.matchId);
  const boundary: Boundary = {
    authorityRevision: revision,
    generation: event.cursor.programSourceGeneration,
    epoch: event.cursor.mapEpoch,
    sequence: epochChanged ? -1 : event.cursor.runtimeSeq,
    expiresAt: now + boundaryTtlMs,
  };
  if (!slot && (state.matches.size >= maxMatches || now < state.rejectNewUntil)) {
    // An untracked match may now have a boundary. Fence new slots until it expires.
    state.rejectNewUntil = boundary.expiresAt;
    return;
  }

  const { frame, boundary: previous } = slot ?? {};
  if (previous && previous.expiresAt > now && compareDelivery(boundary, previous) < 0) return;
  if (
    frame?.snapshot.delivery.authorityRevision === revision &&
    compareDelivery(frame.snapshot.delivery, boundary) <= 0 &&
    (epochChanged ||
      (mapStarted && frame.snapshot.map.mapId !== event.mapId) ||
      (ended && frame.snapshot.map.mapId === event.mapId))
  )
    frame.invalidated = true;
  state.matches.set(event.matchId, { frame, boundary });
}
