import { beforeEach, expect, it, vi } from "vitest";
import { revalidateMatchProjectionPaths } from "@/lib/matches/projection-invalidation/plan";
import {
  ALL_EVENT_STATS_TAG,
  PUBLIC_STATS_TAG,
  eventStatsTag,
  matchStatsTag,
  publicBetTag,
} from "@/lib/cache/tags";

const cache = vi.hoisted(() => ({
  updateTag: vi.fn(),
  revalidateTag: vi.fn(),
  revalidatePath: vi.fn(),
}));
vi.mock("next/cache", () => cache);
const context = {
  slug: "fixture-season",
  seasonId: "fixture-season-id",
  matchId: "fixture-match",
  matchStatus: "in_progress",
};
beforeEach(() => {
  vi.clearAllMocks();
});
it("does nothing for a receipt without committed changes", () => {
  revalidateMatchProjectionPaths(context, { changed: false, affectedFacts: ["veto"] });
  expect(cache.updateTag).not.toHaveBeenCalled();
  expect(cache.revalidateTag).not.toHaveBeenCalled();
  expect(cache.revalidatePath).not.toHaveBeenCalled();
});
it.each([
  ["scheduled", ["veto"]],
  ["scheduled", ["map_plan"]],
  ["scheduled", ["veto_step", "map_plan"]],
  ["in_progress", ["veto"]],
  ["in_progress", ["map_plan"]],
  ["in_progress", ["veto_step", "map_plan"]],
  ["finished", ["statistics"]],
])(
  "expires the event and platform results of a %s match changed by %j",
  (matchStatus, affectedFacts) => {
    revalidateMatchProjectionPaths(
      { ...context, matchStatus },
      { changed: true, affectedFacts },
      { mode: "route" },
    );
    expect(cache.revalidateTag).toHaveBeenCalledWith(PUBLIC_STATS_TAG, { expire: 0 });
    expect(cache.revalidateTag).toHaveBeenCalledWith(eventStatsTag(context.seasonId), {
      expire: 0,
    });
    expect(cache.revalidateTag).toHaveBeenCalledWith(matchStatsTag(context.matchId), { expire: 0 });
    expect(cache.revalidateTag).not.toHaveBeenCalledWith(ALL_EVENT_STATS_TAG, expect.anything());
    expect(cache.revalidateTag).not.toHaveBeenCalledWith(
      eventStatsTag("different-season"),
      expect.anything(),
    );
    expect(cache.revalidateTag).toHaveBeenCalledWith(publicBetTag(context.seasonId), { expire: 0 });
    expect(cache.revalidatePath).toHaveBeenCalledWith(
      `/${context.slug}/matches/${context.matchId}`,
    );
  },
);
it("preserves historical statistics when a live lineup or BP turn changes", () => {
  revalidateMatchProjectionPaths(
    context,
    { changed: true, affectedFacts: ["lineups", "veto_step"] },
    { mode: "route" },
  );
  expect(cache.revalidateTag).not.toHaveBeenCalledWith(PUBLIC_STATS_TAG, expect.anything());
  expect(cache.revalidateTag).toHaveBeenCalledWith(publicBetTag(context.seasonId), { expire: 0 });
});
it("keeps action read-your-writes for the event and platform", () => {
  revalidateMatchProjectionPaths(
    context,
    { changed: true, affectedFacts: ["veto"] },
    { statistics: true },
  );
  expect(cache.updateTag).toHaveBeenCalledWith(PUBLIC_STATS_TAG);
  expect(cache.updateTag).toHaveBeenCalledWith(publicBetTag(context.seasonId));
  expect(cache.revalidateTag).not.toHaveBeenCalled();
});
