import { deliverFixtureInvalidation } from "./harness/veto-delivery";
import { eq } from "drizzle-orm";
import { beforeEach, expect, it, vi } from "vitest";
const cache = vi.hoisted(() => ({
  revalidateTag: vi.fn(),
  revalidatePath: vi.fn(),
  updateTag: vi.fn(),
}));
vi.mock("next/cache", () => cache);
import { db } from "@/db/client";
import * as schema from "@/db/schema";
import { finishVetoInteraction } from "@/lib/matches/veto-room/interaction";
import { rewindVetoRoom } from "@/lib/matches/veto-room/service";
import { deliverMatchProjectionInvalidations } from "@/lib/matches/projection-invalidation/delivery";
import { PUBLIC_STATS_TAG, publicBetTag } from "@/lib/cache/tags";
import { seedFixture } from "./harness/mizar";

beforeEach(() => {
  vi.resetAllMocks();
});

it("hard-invalidates statistics and the map catalog after a committed rewind", async () => {
  const f = await seedFixture();
  const actor = (await db.query.competitionEntries.findFirst({
    where: eq(schema.competitionEntries.id, f.entryAId),
  }))!.representativeUserId;
  await rewindVetoRoom({
    matchId: f.matchId,
    actorId: actor,
    targetTurnKey: "choose-veto-team-a",
    reason: "fixture map plan rewind",
  });
  await expect(deliverFixtureInvalidation(f.matchId)).resolves.toEqual({ processed: 1 });
  expect(cache.revalidateTag.mock.calls.map((call) => call[0])).toEqual(
    expect.arrayContaining([PUBLIC_STATS_TAG, publicBetTag(f.seasonId)]),
  );
});

it("reports a failed fan-out to its caller and delivers it on the next attempt", async () => {
  const f = await seedFixture();
  cache.revalidateTag.mockImplementation((tag: string) => {
    if (tag === publicBetTag(f.seasonId)) throw new Error("cache dependency unavailable");
  });
  await expect(deliverFixtureInvalidation(f.matchId)).rejects.toThrow(
    "cache dependency unavailable",
  );
  cache.revalidateTag.mockReset();
  await expect(deliverFixtureInvalidation(f.matchId)).resolves.toEqual({ processed: 1 });
  await expect(
    deliverMatchProjectionInvalidations("route", ["00000000-0000-4000-8000-000000000000"]),
  ).resolves.toEqual({ processed: 0 });
});

it("keeps a committed reconciliation readable when invalidation fails, and skips it for a no-op", async () => {
  const f = await seedFixture();
  cache.revalidateTag.mockImplementation((tag: string) => {
    if (tag === publicBetTag(f.seasonId)) throw new Error("cache dependency unavailable");
  });
  const failed = await finishVetoInteraction(
    f.matchId,
    "applied",
    { changed: true, affectedFacts: ["map_plan"] },
    "route",
    null,
  );
  expect(failed).toMatchObject({
    outcome: "applied",
    room: { match: { id: f.matchId } },
    refreshFailed: false,
    postCommit: { projection: "complete" },
  });
  cache.revalidateTag.mockClear();
  cache.revalidatePath.mockClear();
  const untouched = await finishVetoInteraction(
    f.matchId,
    "idempotent",
    { changed: false },
    "route",
    null,
  );
  expect(untouched).toMatchObject({
    room: { match: { id: f.matchId } },
    postCommit: { projection: "complete" },
  });
  expect(cache.revalidateTag).not.toHaveBeenCalled();
  expect(cache.revalidatePath).not.toHaveBeenCalled();
  expect(cache.updateTag).not.toHaveBeenCalled();
});
