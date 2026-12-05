import { afterEach, expect, it, vi } from "vitest";
import { createLiveViewerSubscriptions } from "./live-viewer-subscriptions";
import {
  liveFreshness,
  parsePublicLiveProjection,
  type LiveViewerState,
} from "./live-viewer-state";
import { projectPublicLive } from "./live-projection";
import { parseLiveSnapshotV1 } from "./protocol";
import fixture from "../../../tests/fixtures/contracts/mizar-live-real-derived.json";
import radarSnapshot from "../../../tests/fixtures/contracts/mizar-live-snapshot-v1.radar.json";

afterEach(() => vi.useRealTimers());

it("shares one poll, pauses while hidden, and clears the view when the server revokes it", async () => {
  vi.useFakeTimers();
  const snapshot = projectPublicLive(
    parseLiveSnapshotV1(fixture.snapshot),
    1,
    fixture.snapshot.producedAt,
  );
  const frame = { snapshot, ageMs: 2800 };
  let visible = true;
  let updateVisibility = () => {};
  const read = vi.fn(async () => Response.json(frame));
  const subscribe = createLiveViewerSubscriptions({
    fetch: read,
    now: Date.now,
    visible: () => visible,
    onResume(callback) {
      updateVisibility = callback;
      return () => {};
    },
  });
  const observe = vi.fn<(state: LiveViewerState) => void>();
  const stop = subscribe(snapshot.matchId, observe);
  const stopSecond = subscribe(snapshot.matchId, () => {});
  await vi.advanceTimersByTimeAsync(0);
  expect(read).toHaveBeenCalledTimes(1);
  await vi.advanceTimersByTimeAsync(750);
  expect(read).toHaveBeenCalledTimes(2);
  expect(liveFreshness(observe.mock.lastCall![0], Date.now())).toBe("stale");
  visible = false;
  updateVisibility();
  await vi.advanceTimersByTimeAsync(2000);
  expect(read).toHaveBeenCalledTimes(2);
  read.mockResolvedValueOnce(new Response(null, { status: 204 }));
  visible = true;
  updateVisibility();
  await vi.advanceTimersByTimeAsync(0);
  expect(observe.mock.lastCall![0].snapshot).toBeNull();
  stop();
  stopSecond();
});
const projection = () =>
  projectPublicLive(parseLiveSnapshotV1(radarSnapshot), 1, new Date().toISOString());

it("accepts a confirmed lineup with a missing player and ignores client clock skew", () => {
  const base = projection();
  expect(base.capability.lineupComplete).toBe(false);
  const received = Date.parse(base.receivedAt);
  expect(parsePublicLiveProjection(base, base.matchId)).not.toBeNull();
  expect(
    parsePublicLiveProjection(
      {
        ...base,
        producedAt: new Date(received + 60_000).toISOString(),
      },
      base.matchId,
    ),
  ).not.toBeNull();
  expect(
    parsePublicLiveProjection(
      {
        ...base,
        producedAt: new Date(received - 120_000).toISOString(),
      },
      base.matchId,
    ),
  ).not.toBeNull();
});

it("degrades only stale radar and mismatched round history", () => {
  const base = projection();
  const staleRadar = parsePublicLiveProjection(
    {
      ...base,
      capability: { ...base.capability, radarCurrent: false },
    },
    base.matchId,
  );
  expect(staleRadar?.radar).toBeNull();
  expect(staleRadar?.players).toEqual(base.players);

  const wrongMapRadar = parsePublicLiveProjection(
    {
      ...base,
      radar: { ...base.radar!, mapName: "de_mirage" },
    },
    base.matchId,
  );
  expect(wrongMapRadar?.radar).toBeNull();
  expect(wrongMapRadar?.map.name).toBe("de_nuke");

  const staleHistory = parsePublicLiveProjection(
    {
      ...base,
      series: { ...base.series, currentMapOrder: 2 },
      roundHistory: { ...base.roundHistory!, mapOrder: 1 },
    },
    base.matchId,
  );
  expect(staleHistory?.roundHistory).toBeNull();
  expect(staleHistory?.radar).not.toBeNull();
  expect(staleHistory?.map.name).toBe("de_nuke");
});
