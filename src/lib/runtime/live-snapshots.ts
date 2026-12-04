import "server-only";
import type { ReliableEventV1 } from "../mizar/protocol";
import { isNewerLiveProjection, type PublicLiveMatchProjection } from "../mizar/live-projection";

const key = Symbol.for("rivalhub.mizar-live-snapshots");
type Frame = {
  snapshot: PublicLiveMatchProjection;
  seasonId: string;
  installationId: string;
  expiresAt: number;
  invalidated?: boolean;
  boundary?: { generation: number; epoch: number; throughSequence?: number };
};
type Slot = Map<string, Frame>;
const globals = globalThis as typeof globalThis & { [key]?: Slot };
const nodeProcess = process as NodeJS.Process & { [key]?: Slot };
const frames = (globals[key] ??= nodeProcess[key] ??= new Map());

/** Called with the installation, publication and match/source fences held. */
export function storeLiveSnapshot(
  snapshot: PublicLiveMatchProjection,
  scope: { seasonId: string; installationId: string; leaseExpiresAt: number },
  now = Date.now(),
): boolean {
  const receivedAt = Date.parse(snapshot.receivedAt);
  const expiresAt = Math.min(scope.leaseExpiresAt, receivedAt + 10_000);
  if (expiresAt <= now || receivedAt - Date.parse(snapshot.producedAt) > 10_000) return false;
  const old = frames.get(snapshot.matchId);
  if (old && !isNewerLiveProjection(snapshot, old.snapshot)) return false;
  if (
    old?.boundary &&
    snapshot.delivery.authorityRevision === old.snapshot.delivery.authorityRevision &&
    isBeforeBoundary(snapshot.delivery, old.boundary)
  ) return false;
  for (const [id, frame] of frames) {
    if (frame.expiresAt + 10_000 <= now) frames.delete(id);
  }
  frames.set(snapshot.matchId, { snapshot, ...scope, expiresAt });
  return true;
}

export function readLiveSnapshot(matchId: string, now = Date.now()) {
  const frame = frames.get(matchId);
  if (!frame || frame.invalidated || frame.expiresAt <= now) return null;
  return { snapshot: frame.snapshot, ageMs: Math.max(0, now - Date.parse(frame.snapshot.receivedAt)) };
}

/** Keep the ordering watermark until it expires even when the frame stops being visible. */
export function invalidateLiveSnapshot(matchId: string, exceptMapId?: string) {
  const frame = frames.get(matchId);
  if (frame && frame.snapshot.map.mapId !== exceptMapId) frame.invalidated = true;
}

export function invalidateSeasonLiveSnapshots(seasonId: string) {
  for (const frame of frames.values()) {
    if (frame.seasonId === seasonId) frame.invalidated = true;
  }
}

export function invalidateInstallationLiveSnapshots(installationId: string) {
  for (const frame of frames.values()) {
    if (frame.installationId === installationId) frame.invalidated = true;
  }
}

function isBeforeBoundary(
  delivery: PublicLiveMatchProjection["delivery"],
  boundary: NonNullable<Frame["boundary"]>,
) {
  if (delivery.generation !== boundary.generation) return delivery.generation < boundary.generation;
  if (delivery.epoch !== boundary.epoch) return delivery.epoch < boundary.epoch;
  return delivery.sequence <= (boundary.throughSequence ?? -1);
}

/** Reliable V1 owns its receipts. Its HTTP boundary retires display-only frames too. */
export function invalidateLiveBeforeBoundary(event: ReliableEventV1, revision: number, outcome: string) {
  const frame = frames.get(event.matchId);
  if (!frame || frame.snapshot.delivery.authorityRevision !== revision) return;
  const boundary = { generation: event.cursor.programSourceGeneration, epoch: event.cursor.mapEpoch };
  if (event.kind === "map_epoch_changed" && isBeforeBoundary(frame.snapshot.delivery, boundary)) {
    frame.boundary = boundary;
    frame.invalidated = true;
  }
  if (
    (event.kind === "map_started" && (outcome === "armed" || outcome === "needs_attention") &&
      event.mapId && frame.snapshot.map.mapId !== event.mapId) ||
    ((event.kind === "map_ended" || event.kind === "series_ended") &&
      frame.snapshot.map.mapId === event.mapId)
  ) {
    const through = { ...boundary, throughSequence: event.cursor.runtimeSeq };
    if (isBeforeBoundary(frame.snapshot.delivery, through)) {
      frame.boundary = through;
      frame.invalidated = true;
    }
  }
}
