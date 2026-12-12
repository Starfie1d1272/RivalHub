/**
 * The retired cache watermark table was also the source of the deferred triggers
 * guarding lineup population history. That guard now lives on the fact tables.
 */
import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { expect, it } from "vitest";
import { db } from "@/db/client";
import * as schema from "@/db/schema";
import { seedFixture } from "./harness/mizar";

async function revision(): Promise<string> {
  const [state] = await db.select().from(schema.lineupPopulationState);
  return state!.revision;
}

it("keeps the revision for a same-value demo import rewrite and advances it for a real change", async () => {
  const f = await seedFixture();
  await db
    .update(schema.matches)
    .set({ status: "finished", scoreA: 2, scoreB: 0, completedAt: new Date() })
    .where(eq(schema.matches.id, f.matchId));
  const actorId = randomUUID();
  await db.insert(schema.users).values({ id: actorId, email: `${actorId}@fixture.test` });
  const [intent] = await db
    .insert(schema.dakPairingIntents)
    .values({ pollTokenHash: randomUUID(), expiresAt: new Date(Date.now() + 60_000) })
    .returning();
  const [pairing] = await db
    .insert(schema.dakPairings)
    .values({
      pairingIntentId: intent!.id,
      userId: actorId,
      tokenHash: randomUUID(),
      scopes: ["demo:submit"],
      seasonIds: [f.seasonId],
    })
    .returning();
  await db.insert(schema.matchDemoImports).values({
    seasonId: f.seasonId,
    matchId: f.matchId,
    matchMapId: f.mapOneId,
    stageKey: "fixture-stage",
    demoSha256: "a".repeat(64),
    payloadSha256: "b".repeat(64),
    contractVersion: "rivalhub-demo-evidence/1",
    semanticProfile: "dak-stable/2",
    analysisVersion: "fixture",
    evidenceRevision: "fixture",
    status: "needs_attention",
    payload: {},
    submittedByPairingId: pairing!.id,
  });
  const inserted = await revision();
  await db
    .update(schema.matchDemoImports)
    .set({ status: "needs_attention" })
    .where(eq(schema.matchDemoImports.matchMapId, f.mapOneId));
  expect(await revision()).toBe(inserted);
  await db
    .update(schema.matchDemoImports)
    .set({ status: "confirmed" })
    .where(eq(schema.matchDemoImports.matchMapId, f.mapOneId));
  expect(await revision()).not.toBe(inserted);
});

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
