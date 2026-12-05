import { expect, it } from "vitest";
import {
  readLiveSnapshot,
  storeLiveSnapshot,
  invalidateSeasonLiveSnapshots,
  invalidateLiveBeforeBoundary,
} from "@/lib/runtime/live-snapshots";
import { projectPublicLive } from "./live-projection";
import { parseLiveSnapshotV1, reliableEventV1Schema } from "./protocol";
import fixture from "../../../tests/fixtures/contracts/mizar-live-real-derived.json";

import reliableCorpus from "../../../tests/fixtures/contracts/mizar-reliable-event-v1.corpus.json";

it("fences delayed authority and epoch frames, expires at receipt time, and revokes a season", () => {
  const now = Date.parse(fixture.snapshot.producedAt);
  const frame = projectPublicLive(
    parseLiveSnapshotV1(fixture.snapshot),
    2,
    fixture.snapshot.producedAt,
  );
  const scope = {
    seasonId: fixture.snapshot.competitionId,
    installationId: "device",
    leaseExpiresAt: now + 15_000,
  };
  expect(storeLiveSnapshot(frame, scope, now)).toBe(true);
  expect(
    storeLiveSnapshot(
      { ...frame, delivery: { ...frame.delivery, authorityRevision: 1, sequence: 999 } },
      scope,
      now,
    ),
  ).toBe(false);
  expect(
    storeLiveSnapshot(
      { ...frame, delivery: { ...frame.delivery, epoch: frame.delivery.epoch - 1, sequence: 999 } },
      scope,
      now,
    ),
  ).toBe(false);
  expect(storeLiveSnapshot(frame, scope, now + 1000)).toBe(false);
  expect(readLiveSnapshot(frame.matchId, now + 1000)?.ageMs).toBe(1000);
  expect(readLiveSnapshot(frame.matchId, now + 9999)?.ageMs).toBe(9999);
  expect(readLiveSnapshot(frame.matchId, now + 10_000)).toBeNull();
  invalidateSeasonLiveSnapshots(scope.seasonId);
  expect(readLiveSnapshot(frame.matchId, now + 1000)).toBeNull();
});

it("records a Reliable boundary before any frame and carries it beyond snapshot expiry", () => {
  const now = Date.parse(fixture.snapshot.producedAt) + 120_000;
  const event = reliableEventV1Schema.parse(
    reliableCorpus.events.find((event) => event.kind === "map_ended"),
  );
  const scope = {
    seasonId: event.competitionId,
    installationId: "device",
    leaseExpiresAt: now + 120_000,
  };
  const revision = 2;
  const frameAt = (time: number, sequence: number, authorityRevision = revision) => ({
    ...projectPublicLive(
      parseLiveSnapshotV1(fixture.snapshot),
      authorityRevision,
      new Date(time).toISOString(),
    ),
    matchId: event.matchId,
    producedAt: new Date(time).toISOString(),
    delivery: {
      authorityRevision,
      sequence,
      generation: event.cursor.programSourceGeneration,
      epoch: event.cursor.mapEpoch,
    },
  });

  expect(readLiveSnapshot(event.matchId, now)).toBeNull();
  invalidateLiveBeforeBoundary(event, revision, "canonicalized", now);
  const sequence = event.cursor.runtimeSeq;
  expect(storeLiveSnapshot(frameAt(now, sequence), scope, now)).toBe(false);
  expect(storeLiveSnapshot(frameAt(now, sequence + 1, revision - 1), scope, now)).toBe(false);
  expect(storeLiveSnapshot(frameAt(now, sequence + 1), scope, now)).toBe(true);

  const later = now + 21_000;
  expect(readLiveSnapshot(event.matchId, later)).toBeNull();
  expect(storeLiveSnapshot(frameAt(later, sequence), scope, later)).toBe(false);
  expect(storeLiveSnapshot(frameAt(later, sequence + 2), scope, later)).toBe(true);
});

it("keeps active boundaries under capacity pressure and admits new matches again after expiry", () => {
  const now = Date.parse(fixture.snapshot.producedAt) + 240_000;
  const event = reliableEventV1Schema.parse(
    reliableCorpus.events.find((event) => event.kind === "map_epoch_changed"),
  );
  const scope = {
    seasonId: event.competitionId,
    installationId: "device",
    leaseExpiresAt: now + 180_000,
  };
  const frame = projectPublicLive(
    parseLiveSnapshotV1(fixture.snapshot),
    1,
    new Date(now).toISOString(),
  );
  const frameAt = (matchId: string, time: number) => ({
    ...frame,
    matchId,
    producedAt: new Date(time).toISOString(),
    receivedAt: new Date(time).toISOString(),
  });
  // Fill with boundaries rather than frames so only their own expiry frees slots.
  for (let i = 0; i < 512; i++)
    invalidateLiveBeforeBoundary({ ...event, matchId: `capacity-${i}` }, 2, "observed", now);
  const overflow = { ...event, matchId: "capacity-overflow" };
  invalidateLiveBeforeBoundary(overflow, 2, "observed", now + 5000);

  expect(storeLiveSnapshot(frameAt("capacity-0", now + 11_000), scope, now + 11_000)).toBe(false);
  expect(storeLiveSnapshot(frameAt(overflow.matchId, now + 60_001), scope, now + 60_001)).toBe(
    false,
  );
  expect(storeLiveSnapshot(frameAt(overflow.matchId, now + 65_001), scope, now + 65_001)).toBe(
    true,
  );
});
it("expires only on the server receipt window and accepts producer clock skew", () => {
  // Run after the capacity test's slots expire so this test owns fresh keys.
  const now = Date.parse(fixture.snapshot.producedAt) + 400_000;
  const base = projectPublicLive(
    parseLiveSnapshotV1(fixture.snapshot),
    2,
    new Date(now).toISOString(),
  );
  const scope = {
    seasonId: fixture.snapshot.competitionId,
    installationId: "device",
    leaseExpiresAt: now + 15_000,
  };
  const frameWith = (matchId: string, producedAt: number, receivedAt: number) => ({
    ...base,
    matchId,
    producedAt: new Date(producedAt).toISOString(),
    receivedAt: new Date(receivedAt).toISOString(),
  });

  expect(storeLiveSnapshot(frameWith("clock-ahead", now + 600_000, now), scope, now)).toBe(true);
  expect(storeLiveSnapshot(frameWith("clock-behind", now - 600_000, now), scope, now)).toBe(true);
  expect(storeLiveSnapshot(frameWith("clock-rollback", now, now), scope, now)).toBe(true);
  expect(
    storeLiveSnapshot(
      frameWith("clock-rollback", now - 3_600_000, now + 1_000),
      scope,
      now + 1_000,
    ),
  ).toBe(true);
  expect(
    storeLiveSnapshot(frameWith("clock-expired", now + 600_000, now - 10_001), scope, now),
  ).toBe(false);
});
