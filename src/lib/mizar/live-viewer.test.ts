import { afterEach, expect, it, vi } from "vitest";
import { createLiveViewerSubscriptions } from "./live-viewer-subscriptions";
import { liveFreshness, type LiveViewerState } from "./live-viewer-state";
import { projectPublicLive } from "./live-projection";
import { parseLiveSnapshotV1 } from "./protocol";
import fixture from "../../../tests/fixtures/contracts/mizar-live-real-derived.json";

afterEach(() => vi.useRealTimers());

it("shares one poll, pauses while hidden, and clears the view when the server revokes it", async () => {
  vi.useFakeTimers();
  const snapshot = projectPublicLive(parseLiveSnapshotV1(fixture.snapshot), 1, fixture.snapshot.producedAt);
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
