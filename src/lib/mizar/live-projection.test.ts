import { expect, it } from "vitest";
import { isNewerLiveProjection, projectPublicLive } from "./live-projection";
import { parseLiveSnapshotV1 } from "./protocol";
import fixture from "../../../tests/fixtures/contracts/mizar-live-real-derived.json";

it("orders equal-sequence heartbeats by server receipt only", () => {
  const t0 = "2026-05-17T10:00:00.000Z";
  const base = projectPublicLive(parseLiveSnapshotV1(fixture.snapshot), 1, t0);
  const heartbeat = (receivedAt: string, producedAt: string) => ({
    ...base,
    receivedAt,
    producedAt,
  });
  const previous = heartbeat(t0, t0);

  // Producer clocks may lead, lag, or roll back across machines.
  expect(
    isNewerLiveProjection(
      heartbeat("2026-05-17T10:00:01.000Z", "2026-05-17T09:59:00.000Z"),
      previous,
    ),
  ).toBe(true);
  expect(
    isNewerLiveProjection(
      heartbeat("2026-05-17T10:00:01.000Z", "2026-05-17T10:01:00.000Z"),
      previous,
    ),
  ).toBe(true);

  // Receipt is still strictly increasing and cannot be replayed.
  expect(isNewerLiveProjection(heartbeat(t0, "2026-05-17T10:01:00.000Z"), previous)).toBe(false);
  expect(
    isNewerLiveProjection(
      heartbeat("2026-05-17T09:59:59.000Z", "2026-05-17T10:05:00.000Z"),
      previous,
    ),
  ).toBe(false);
});
