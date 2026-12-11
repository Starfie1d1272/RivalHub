/**
 * The retired cache watermark table was also the source of the deferred triggers
 * guarding lineup population history. That guard now lives on the fact tables.
 */
import { and, eq } from "drizzle-orm";
import { expect, it } from "vitest";
import { db } from "@/db/client";
import * as schema from "@/db/schema";
import { seedFixture } from "./harness/mizar";

async function revision(): Promise<string> {
  const [state] = await db.select().from(schema.lineupPopulationState);
  return state!.revision;
}

it("advances the lineup population revision for facts of a finished match only", async () => {
  const f = await seedFixture();
  const before = await revision();
  await db
    .insert(schema.matchMaps)
    .values({ matchId: f.matchId, mapOrder: 3, mapName: "de_mirage" });
  expect(await revision()).toBe(before);
  await db
    .update(schema.matches)
    .set({ status: "finished", scoreA: 2, scoreB: 0, completedAt: new Date() })
    .where(eq(schema.matches.id, f.matchId));
  const settled = await revision();
  expect(settled).not.toBe(before);
  await db
    .update(schema.matchVetoSessions)
    .set({ revision: 1 })
    .where(eq(schema.matchVetoSessions.matchId, f.matchId));
  expect(await revision()).toBe(settled);
  await db.insert(schema.matchMaps).values({ matchId: f.matchId, mapOrder: 4, mapName: "de_nuke" });
  const planned = await revision();
  expect(planned).not.toBe(settled);
  await db
    .update(schema.matchMaps)
    .set({ mapName: "de_ancient" })
    .where(and(eq(schema.matchMaps.matchId, f.matchId), eq(schema.matchMaps.mapOrder, 4)));
  expect(await revision()).not.toBe(planned);
});
