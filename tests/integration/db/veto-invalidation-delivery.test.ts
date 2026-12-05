import {
  deliverExistingFixtureVetoInvalidations,
  deliverFixtureInvalidation,
  flushProjectionAcknowledgements,
} from "./harness/veto-delivery";
import { and, eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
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
import {
  reconcileVetoRoomReceipt,
  readVetoRoomSnapshot,
  rewindVetoRoom,
} from "@/lib/matches/veto-room/service";
import { deliverMatchProjectionInvalidations } from "@/lib/matches/projection-invalidation/delivery";
import { runMatchVetoScheduledJob } from "@/lib/scheduler/runners";
import { PUBLIC_STATS_TAG, publicBetTag } from "@/lib/cache/tags";
import { seedFixture } from "./harness/mizar";
import { createLocalPool } from "./harness/database";

beforeEach(() => {
  vi.resetAllMocks();
});
const watermark = (matchId: string) =>
  db.query.matchVetoInvalidations.findFirst({
    where: eq(schema.matchVetoInvalidations.matchId, matchId),
  });

it("persists failed invalidation across a response and recovers on a no-change reconcile", async () => {
  const f = await seedFixture();
  await deliverFixtureInvalidation(f.matchId);
  cache.revalidateTag.mockClear();
  await db
    .update(schema.matchVetoSessions)
    .set({ revision: 1 })
    .where(eq(schema.matchVetoSessions.matchId, f.matchId));
  const before = await watermark(f.matchId);
  expect(before!.generation).toBeGreaterThan(before!.publishedGeneration);
  let fail = true;
  cache.revalidateTag.mockImplementation((tag) => {
    if (tag === publicBetTag(f.seasonId) && fail) {
      fail = false;
      throw new Error("cache dependency unavailable");
    }
  });
  const first = await finishVetoInteraction(f.matchId, "applied", true, "route", null);
  expect(first.postCommit).toEqual({ invalidation: "pending", projection: "complete" });
  expect(first.room!.pendingInvalidation).toBe(true);
  expect(cache.revalidateTag.mock.calls.some((call) => call[0] === PUBLIC_STATS_TAG)).toBe(false);
  expect((await watermark(f.matchId))!.publishedGeneration).toBe(before!.publishedGeneration);
  const receipt = await reconcileVetoRoomReceipt(f.matchId);
  expect(receipt.changed).toBe(false);
  const recovered = await finishVetoInteraction(f.matchId, receipt.outcome, false, "route", null);
  expect(recovered.postCommit).toEqual({ invalidation: "complete", projection: "complete" });
  await flushProjectionAcknowledgements();
  const after = (await watermark(f.matchId))!;
  expect(after.publishedGeneration).toBe(after.generation);
  expect(
    cache.revalidateTag.mock.calls.filter((call) => call[0] === publicBetTag(f.seasonId)),
  ).toHaveLength(2);
});

it("does not acknowledge a generation committed while cache invalidation was in flight", async () => {
  const f = await seedFixture();
  const initial = (await watermark(f.matchId))!;
  const pool = createLocalPool({ max: 1 });
  const client = await pool.connect();
  const original = client.query;
  let injected = false;
  client.query = ((...args: unknown[]) => {
    const text = typeof args[0] === "string" ? args[0] : (args[0] as { text?: string })?.text;
    if (!injected && text?.startsWith('update "match_veto_invalidations"')) {
      injected = true;
      return db
        .update(schema.matchVetoSessions)
        .set({ revision: sql`${schema.matchVetoSessions.revision}+1` })
        .where(eq(schema.matchVetoSessions.matchId, f.matchId))
        .then(() => Reflect.apply(original, client, args));
    }
    return Reflect.apply(original, client, args);
  }) as typeof client.query;
  try {
    const measured = drizzle(client, { schema });
    await deliverMatchProjectionInvalidations("route", [f.matchId], measured);
    expect((await watermark(f.matchId))!.publishedGeneration).toBe(initial.publishedGeneration);
    await flushProjectionAcknowledgements();
    const raced = (await watermark(f.matchId))!;
    expect(raced.generation).toBeGreaterThan(initial.generation);
    expect(raced.publishedGeneration).toBe(initial.publishedGeneration);
    await deliverFixtureInvalidation(f.matchId, measured);
    expect((await watermark(f.matchId))!.publishedGeneration).toBe(raced.generation);
  } finally {
    client.release();
    await pool.end();
  }
});

it("coalesces BP facts once per transaction and rolls the delivery obligation back with facts", async () => {
  const f = await seedFixture();
  // An old worker/backfill left an unpublished conservative category.
  await db
    .update(schema.matchVetoInvalidations)
    .set({ affectedFacts: ["veto"] })
    .where(eq(schema.matchVetoInvalidations.matchId, f.matchId));
  const initial = (await watermark(f.matchId))!;
  await db.transaction(async (tx) => {
    await tx
      .update(schema.matchVetoSessions)
      .set({ revision: 1 })
      .where(eq(schema.matchVetoSessions.matchId, f.matchId));
    await tx
      .update(schema.matchVetoSessions)
      .set({ revision: 2 })
      .where(eq(schema.matchVetoSessions.matchId, f.matchId));
  });
  const committed = (await watermark(f.matchId))!;
  expect(committed.generation).toBe(initial.generation + BigInt(1));
  expect(committed.affectedFacts).toEqual(expect.arrayContaining(["veto", "veto_step"]));
  cache.revalidateTag.mockClear();
  await deliverFixtureInvalidation(f.matchId);
  expect(cache.revalidateTag.mock.calls.some((call) => call[0] === PUBLIC_STATS_TAG)).toBe(true);
  const delivered = (await watermark(f.matchId))!;
  await expect(
    db.transaction(async (tx) => {
      await tx
        .update(schema.matchVetoSessions)
        .set({ revision: 3 })
        .where(eq(schema.matchVetoSessions.matchId, f.matchId));
      throw new Error("rollback fixture");
    }),
  ).rejects.toThrow("rollback fixture");
  expect(await watermark(f.matchId)).toEqual(delivered);
});

it("retries committed match statistics invalidation through the scheduler for archived events", async () => {
  await deliverExistingFixtureVetoInvalidations();
  const f = await seedFixture();
  await deliverFixtureInvalidation(f.matchId);
  await db
    .update(schema.matches)
    .set({ status: "finished", scoreA: 2, scoreB: 0, completedAt: new Date() })
    .where(eq(schema.matches.id, f.matchId));
  expect((await watermark(f.matchId))?.affectedFacts).toEqual(["statistics"]);
  await db
    .update(schema.seasons)
    .set({ status: "archived" })
    .where(eq(schema.seasons.id, f.seasonId));
  const before = (await readVetoRoomSnapshot(f.matchId)).session;
  cache.revalidateTag.mockImplementation((tag) => {
    if (tag === PUBLIC_STATS_TAG) throw new Error("cache delivery unavailable");
  });
  await expect(runMatchVetoScheduledJob()).rejects.toThrow("cache delivery unavailable");
  expect((await watermark(f.matchId))!.generation).toBeGreaterThan(
    (await watermark(f.matchId))!.publishedGeneration,
  );
  cache.revalidateTag.mockReset();
  await db
    .update(schema.matchVetoInvalidations)
    .set({ updatedAt: new Date(0) })
    .where(eq(schema.matchVetoInvalidations.matchId, f.matchId));
  expect(await runMatchVetoScheduledJob()).toMatchObject({
    businessTransitions: 0,
    result: { changed: 0, deliveryProcessed: 1 },
  });
  const unconfirmed = (await watermark(f.matchId))!;
  await flushProjectionAcknowledgements(false);
  const rotated = (await watermark(f.matchId))!;
  expect(rotated.publishedGeneration).toBe(unconfirmed.publishedGeneration);
  expect(rotated.updatedAt.getTime()).toBeGreaterThan(unconfirmed.updatedAt.getTime());
  expect(await runMatchVetoScheduledJob()).toMatchObject({
    businessTransitions: 0,
    result: { changed: 0, deliveryProcessed: 1 },
  });
  await flushProjectionAcknowledgements();
  expect((await watermark(f.matchId))!.generation).toBe(
    (await watermark(f.matchId))!.publishedGeneration,
  );
  expect((await readVetoRoomSnapshot(f.matchId)).session).toEqual(before);
  expect(
    await db
      .select()
      .from(schema.auditLogs)
      .where(
        and(
          eq(schema.auditLogs.targetId, f.matchId),
          eq(schema.auditLogs.action, "match.veto.timeout"),
        ),
      ),
  ).toHaveLength(0);
});

it("hard-invalidates map catalog consumers when a BP plan is rewound or maps are replaced before finish", async () => {
  const f = await seedFixture();
  await deliverFixtureInvalidation(f.matchId);
  cache.revalidateTag.mockClear();
  const actor = (await db.query.competitionEntries.findFirst({
    where: eq(schema.competitionEntries.id, f.entryAId),
  }))!.representativeUserId;
  await rewindVetoRoom({
    matchId: f.matchId,
    actorId: actor,
    targetTurnKey: "choose-veto-team-a",
    reason: "fixture map plan rewind",
  });
  expect((await watermark(f.matchId))!.affectedFacts).toContain("map_plan");
  await deliverFixtureInvalidation(f.matchId);
  expect(cache.revalidateTag.mock.calls.some((call) => call[0] === PUBLIC_STATS_TAG)).toBe(true);
  expect(cache.revalidateTag.mock.calls.some((call) => call[0] === publicBetTag(f.seasonId))).toBe(
    true,
  );
  cache.revalidateTag.mockClear();
  await db.transaction(async (tx) => {
    await tx
      .insert(schema.matchMaps)
      .values({ matchId: f.matchId, mapOrder: 1, mapName: "de_vertigo" });
    await tx
      .update(schema.matchVetoSessions)
      .set({ revision: sql`${schema.matchVetoSessions.revision}+1` })
      .where(eq(schema.matchVetoSessions.matchId, f.matchId));
  });
  expect((await watermark(f.matchId))!.affectedFacts).toEqual(
    expect.arrayContaining(["map_plan", "veto_step"]),
  );
  await deliverFixtureInvalidation(f.matchId);
  expect(cache.revalidateTag.mock.calls.some((call) => call[0] === PUBLIC_STATS_TAG)).toBe(true);
});

it("delivers pending obligations when an archived room has a rejected lifecycle transition", async () => {
  await deliverExistingFixtureVetoInvalidations();
  const f = await seedFixture();
  const entry = (await db.query.competitionEntries.findFirst({
    where: eq(schema.competitionEntries.id, f.entryAId),
  }))!;
  await db
    .update(schema.matches)
    .set({ status: "in_progress" })
    .where(eq(schema.matches.id, f.matchId));
  await db
    .update(schema.matchVetoSessions)
    .set({
      completedAt: null,
      pausedAt: null,
      startedAt: new Date(),
      entryAStartRequestedAt: new Date(),
      entryAStartRequestedBy: entry.representativeUserId,
      turnDeadlineAt: sql`clock_timestamp() - interval '10 seconds'`,
    })
    .where(eq(schema.matchVetoSessions.matchId, f.matchId));
  await db
    .update(schema.seasons)
    .set({ status: "archived" })
    .where(eq(schema.seasons.id, f.seasonId));
  const session = (await readVetoRoomSnapshot(f.matchId)).session;
  const before = (await watermark(f.matchId))!;
  expect(before.generation).toBeGreaterThan(before.publishedGeneration);
  cache.revalidateTag.mockClear();
  await expect(runMatchVetoScheduledJob()).rejects.toThrow("赛季已归档");
  await flushProjectionAcknowledgements();
  const after = (await watermark(f.matchId))!;
  expect(after.publishedGeneration).toBe(after.generation);
  expect(cache.revalidateTag.mock.calls.some((call) => call[0] === publicBetTag(f.seasonId))).toBe(
    true,
  );
  expect((await readVetoRoomSnapshot(f.matchId)).session).toEqual(session);
  // This intentionally due archived fixture must not remain a global domain
  // candidate for another spec reusing this worker database.
  await db
    .update(schema.matchVetoSessions)
    .set({ completedAt: new Date(), entryAStartRequestedAt: null, entryAStartRequestedBy: null })
    .where(eq(schema.matchVetoSessions.matchId, f.matchId));
  await deliverFixtureInvalidation(f.matchId);
});

it("restores the watermark cascade skipped by another fixture's replica teardown", async () => {
  const f = await seedFixture();
  await deliverExistingFixtureVetoInvalidations();
  const [match] = await db.select().from(schema.matches).where(eq(schema.matches.id, f.matchId));
  const { randomUUID } = await import("node:crypto");
  const id = randomUUID();
  await db.insert(schema.matches).values({ ...match!, id });
  await db.insert(schema.matchVetoSessions).values({ matchId: id });
  expect(await watermark(id)).toBeDefined();
  await db.transaction(async (tx) => {
    await tx.execute(sql`SET LOCAL session_replication_role = replica`);
    await tx.delete(schema.matchVetoSessions).where(eq(schema.matchVetoSessions.matchId, id));
    await tx.delete(schema.matches).where(eq(schema.matches.id, id));
  });
  // FK cascade triggers were disabled by teardown; ordinary delivery cannot
  // project a deleted parent and must not fabricate a cache context for it.
  expect(await watermark(id)).toBeDefined();
  await deliverExistingFixtureVetoInvalidations();
  expect(await watermark(id)).toBeUndefined();
  const retained = (await watermark(f.matchId))!;
  expect(retained).toBeDefined();
  expect(retained.publishedGeneration).toBe(retained.generation);
});
