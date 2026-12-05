import { eq, sql } from "drizzle-orm";
import { expect, it } from "vitest";
import * as schema from "@/db/schema";
import { fixture } from "./harness/bet-fixture";

// Real triggers must keep the financial fence and outbox even when the market
// timestamp was already permanent. Transaction statistics count actual rewrites.
it("preserves permanent fences and dirty without rewriting locked markets", async () =>
  fixture(async (f) => {
    await f.db.transaction(async (tx) => {
      await tx
        .insert(schema.matchVetoSessions)
        .values({ matchId: f.matchId, startedAt: sql`clock_timestamp()` });
      await tx
        .update(schema.matches)
        .set({ gameplayStartedAt: sql`clock_timestamp()` })
        .where(eq(schema.matches.id, f.matchId));
      const locked = async () =>
        (
          await tx.execute(
            sql`select id, locked_at::text as locked_at from bet_markets where season_id=${f.seasonId} and locked_at is not null order by id`,
          )
        ).rows;
      const before = await locked();
      expect(before.length).toBeGreaterThan(0);
      const rewrites = async () =>
        Number(
          (
            await tx.execute(
              sql`select coalesce(sum(n_tup_upd),0)::text as n from pg_stat_xact_user_tables where relname='bet_markets'`,
            )
          ).rows[0]!.n,
        );
      const count = await rewrites();
      await tx
        .update(schema.betPrograms)
        .set({ dirty: false })
        .where(eq(schema.betPrograms.seasonId, f.seasonId));
      await tx
        .update(schema.matchVetoSessions)
        .set({ revision: 1 })
        .where(eq(schema.matchVetoSessions.matchId, f.matchId));
      await tx
        .update(schema.matches)
        .set({ updatedAt: sql`clock_timestamp()` })
        .where(eq(schema.matches.id, f.matchId));
      expect(await rewrites()).toBe(count);
      expect(await locked()).toEqual(before);
      expect(
        await tx.query.betPrograms.findFirst({
          where: eq(schema.betPrograms.seasonId, f.seasonId),
        }),
      ).toMatchObject({ dirty: true });
    });
  }));
