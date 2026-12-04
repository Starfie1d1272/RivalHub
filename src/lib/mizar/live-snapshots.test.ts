import { expect, it } from "vitest";
import { readLiveSnapshot, storeLiveSnapshot, invalidateSeasonLiveSnapshots } from "@/lib/runtime/live-snapshots";
import { projectPublicLive } from "./live-projection";
import { parseLiveSnapshotV1 } from "./protocol";
import fixture from "../../../tests/fixtures/contracts/mizar-live-real-derived.json";

it("fences delayed authority and epoch frames, expires at receipt time, and revokes a season", () => {
  const now = Date.parse(fixture.snapshot.producedAt);
  const frame = projectPublicLive(parseLiveSnapshotV1(fixture.snapshot), 2, fixture.snapshot.producedAt);
  const scope = { seasonId: fixture.snapshot.competitionId, installationId: "device", leaseExpiresAt: now + 15_000 };
  expect(storeLiveSnapshot(frame, scope, now)).toBe(true);
  expect(storeLiveSnapshot({ ...frame, delivery: { ...frame.delivery, authorityRevision: 1, sequence: 999 } }, scope, now)).toBe(false);
  expect(storeLiveSnapshot({ ...frame, delivery: { ...frame.delivery, epoch: frame.delivery.epoch - 1, sequence: 999 } }, scope, now)).toBe(false);
  expect(storeLiveSnapshot(frame, scope, now + 1000)).toBe(false);
  expect(readLiveSnapshot(frame.matchId, now + 1000)?.ageMs).toBe(1000);
  expect(readLiveSnapshot(frame.matchId, now + 9999)?.ageMs).toBe(9999);
  expect(readLiveSnapshot(frame.matchId, now + 10_000)).toBeNull();
  invalidateSeasonLiveSnapshots(scope.seasonId);
  expect(readLiveSnapshot(frame.matchId, now + 1000)).toBeNull();
});
