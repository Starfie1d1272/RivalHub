import { randomUUID } from "node:crypto";
import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { describe, expect, it } from "vitest";
import { localDatabaseUrl } from "./harness/database";

async function createFixture() {
  const pool = new Pool({ connectionString: localDatabaseUrl(), ssl: false });
  const schema = await import("@/db/schema");
  const database = drizzle(pool, { schema });
  const seasonId = randomUUID();
  const otherSeasonId = randomUUID();
  const adminA = randomUUID();
  const adminB = randomUUID();
  const adminC = randomUUID();
  const outsider = randomUUID();
  const otherAdmin = randomUUID();
  const superAdmin = randomUUID();
  const userIds = [adminA, adminB, adminC, outsider, otherAdmin, superAdmin];
  const entryIds: string[] = [];
  const entriesBySeason = new Map<string, [string, string]>();
  for (const [index, userId] of userIds.entries()) {
    await pool.query("INSERT INTO users (id,email,display_name,role) VALUES ($1,$2,$3,$4)", [
      userId,
      `${userId}@local.test`,
      `解说${index + 1}`,
      userId === superAdmin ? "super_admin" : "user",
    ]);
  }
  for (const eventId of [seasonId, otherSeasonId]) {
    await pool.query(
      "INSERT INTO seasons (id,slug,name,kind,status,registration_mode,has_captain_voting,has_draft) VALUES ($1,$2,'Commentary','Major','playing','team',false,false)",
      [eventId, `commentary-${eventId}`],
    );
    const entryA = randomUUID();
    const entryB = randomUUID();
    entriesBySeason.set(eventId, [entryA, entryB]);
    entryIds.push(entryA, entryB);
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      for (const [id, name] of [
        [entryA, "Alpha"],
        [entryB, "Beta"],
      ]) {
        const revision = randomUUID();
        await client.query(
          "INSERT INTO competition_entries (id,competition_id,source,name,representative_user_id,current_roster_revision_id,approved_roster_revision_id,registration_status) VALUES ($1,$2,'event_native',$3,$4,$5,$5,'approved')",
          [id, eventId, name, adminA, revision],
        );
        await client.query(
          "INSERT INTO competition_entry_representative_changes (entry_id,from_user_id,to_user_id,changed_by_actor_id) VALUES ($1,NULL,$2,'local-test')",
          [id, adminA],
        );
        await client.query(
          "INSERT INTO competition_entry_roster_revisions (id,entry_id,revision_number,status,created_by,approved_at) VALUES ($1,$2,1,'approved','local-test',now())",
          [revision, id],
        );
      }
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }
  await pool.query(
    "INSERT INTO season_admin_grants (user_id,season_id) VALUES ($1,$5),($2,$5),($3,$5),($4,$6)",
    [adminA, adminB, adminC, otherAdmin, seasonId, otherSeasonId],
  );

  return {
    pool,
    database,
    seasonId,
    otherSeasonId,
    adminA,
    adminB,
    adminC,
    outsider,
    otherAdmin,
    superAdmin,
    entryAId: entriesBySeason.get(seasonId)![0],
    entryBId: entriesBySeason.get(seasonId)![1],
    async createMatch(
      options: {
        season?: string;
        status?: "scheduled" | "in_progress" | "finished" | "cancelled";
        scheduledAt?: string | null;
      } = {},
    ) {
      const id = randomUUID();
      const eventId = options.season ?? seasonId;
      const [entryA, entryB] = entriesBySeason.get(eventId)!;
      await pool.query(
        "INSERT INTO matches (id,season_id,entry_a_id,entry_b_id,stage,format,status,scheduled_at) VALUES ($1,$2,$3,$4,'final','bo1',$5,$6)",
        [id, eventId, entryA, entryB, options.status ?? "scheduled", options.scheduledAt ?? null],
      );
      return id;
    },
    async close() {
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        await client.query("SET LOCAL session_replication_role = replica");
        await client.query("DELETE FROM audit_logs WHERE season_id = ANY($1::uuid[])", [
          [seasonId, otherSeasonId],
        ]);
        await client.query(
          "DELETE FROM post_match_reports WHERE match_id IN (SELECT id FROM matches WHERE season_id = ANY($1::uuid[]))",
          [[seasonId, otherSeasonId]],
        );
        await client.query(
          "DELETE FROM match_commentators WHERE match_id IN (SELECT id FROM matches WHERE season_id = ANY($1::uuid[]))",
          [[seasonId, otherSeasonId]],
        );
        await client.query(
          "DELETE FROM match_live_sessions WHERE match_id IN (SELECT id FROM matches WHERE season_id = ANY($1::uuid[]))",
          [[seasonId, otherSeasonId]],
        );
        await client.query(
          "DELETE FROM match_veto_sessions WHERE match_id IN (SELECT id FROM matches WHERE season_id = ANY($1::uuid[]))",
          [[seasonId, otherSeasonId]],
        );
        await client.query(
          "DELETE FROM mizar_installations WHERE competition_id = ANY($1::uuid[])",
          [[seasonId, otherSeasonId]],
        );
        await client.query(
          "DELETE FROM mizar_pairing_intents WHERE competition_id = ANY($1::uuid[])",
          [[seasonId, otherSeasonId]],
        );
        await client.query("DELETE FROM matches WHERE season_id = ANY($1::uuid[])", [
          [seasonId, otherSeasonId],
        ]);
        await client.query(
          "DELETE FROM competition_entry_roster_revisions WHERE entry_id = ANY($1::uuid[])",
          [entryIds],
        );
        await client.query(
          "DELETE FROM competition_entry_representative_changes WHERE entry_id = ANY($1::uuid[])",
          [entryIds],
        );
        await client.query("DELETE FROM competition_entries WHERE id = ANY($1::uuid[])", [
          entryIds,
        ]);
        await client.query("DELETE FROM season_admin_grants WHERE season_id = ANY($1::uuid[])", [
          [seasonId, otherSeasonId],
        ]);
        await client.query("DELETE FROM seasons WHERE id = ANY($1::uuid[])", [
          [seasonId, otherSeasonId],
        ]);
        await client.query("DELETE FROM users WHERE id = ANY($1::uuid[])", [userIds]);
        await client.query("COMMIT");
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      } finally {
        client.release();
        await pool.end();
      }
    },
  };
}

describe("match commentary PostgreSQL contract", () => {
  // Persistence evidence: mocks cannot prove isolation, rollback, freed capacity or lock ordering.
  it("releases only the caller's slot, once, and allows a replacement (schedule 2026-10-09T12:00:00Z)", async () => {
    const scheduledAt = "2026-10-09T12:00:00Z";
    const f = await createFixture();
    const { claimMatchCommentaryInTx: claim, cancelMatchCommentaryInTx: cancel } =
      await import("@/lib/postmatch/service");
    const { readAdminMatchCommentary } = await import("@/lib/admin/matches/commentary");
    try {
      const matchId = await f.createMatch({ scheduledAt });
      for (const userId of [f.adminA, f.adminB])
        await f.database.transaction((tx) => claim(tx, { matchId, userId }));
      const view = await readAdminMatchCommentary(f.database, {
        seasonId: f.seasonId,
        currentUserId: f.adminA,
      });
      expect(view.byMatchId[matchId]?.canCancel).toBe(true);
      for (const userId of [f.outsider, f.otherAdmin])
        await expect(
          f.database.transaction((tx) => cancel(tx, { matchId, userId })),
        ).rejects.toMatchObject({ code: "FORBIDDEN" });
      const results = await Promise.all(
        [0, 1].map(() => f.database.transaction((tx) => cancel(tx, { matchId, userId: f.adminA }))),
      );
      expect(results.map((r) => r.removed).sort()).toEqual([false, true]);
      expect(
        (await f.pool.query("SELECT user_id FROM match_commentators WHERE match_id=$1", [matchId]))
          .rows,
      ).toEqual([{ user_id: f.adminB }]);
      expect(
        (
          await f.pool.query(
            "SELECT actor_id,meta->>'commentatorUserId' AS commentator FROM audit_logs WHERE target_id=$1 AND action='postmatch.commentator.cancel'",
            [matchId],
          )
        ).rows,
      ).toEqual([{ actor_id: f.adminA, commentator: f.adminA }]);
      const released = await readAdminMatchCommentary(f.database, {
        seasonId: f.seasonId,
        currentUserId: f.adminC,
      });
      expect(released.byMatchId[matchId]?.canClaim).toBe(true);
      await f.database.transaction((tx) => claim(tx, { matchId, userId: f.adminC }));
      expect(
        (
          await f.pool.query(
            "SELECT user_id FROM match_commentators WHERE match_id=$1 ORDER BY user_id",
            [matchId],
          )
        ).rows.map((r) => r.user_id),
      ).toEqual([f.adminB, f.adminC].sort());
    } finally {
      await f.close();
    }
  });

  it.each(["in_progress", "bp", "production"] as const)(
    "retains assignments and audit when cancellation races with %s",
    async (boundary) => {
      const f = await createFixture();
      const { claimMatchCommentaryInTx: claim, cancelMatchCommentaryInTx: cancel } =
        await import("@/lib/postmatch/service");
      const { readAdminMatchCommentary } = await import("@/lib/admin/matches/commentary");
      const client = await f.pool.connect();
      try {
        const matchId = await f.createMatch();
        for (const userId of [f.adminA, f.adminB])
          await f.database.transaction((tx) => claim(tx, { matchId, userId }));
        await client.query("BEGIN");
        await client.query("SELECT id FROM matches WHERE id=$1 FOR UPDATE", [matchId]);
        if (boundary === "bp") {
          await client.query(
            "INSERT INTO match_veto_sessions(match_id,started_at) VALUES($1,now())",
            [matchId],
          );
        } else if (boundary === "production") {
          const pairing = randomUUID(),
            installation = randomUUID();
          await client.query(
            "INSERT INTO mizar_pairing_intents(id,poll_token_hash,status,competition_id,authorized_by_user_id,authorized_at,expires_at) VALUES($1::uuid,$1::text,'authorized',$2,$3,now(),now()+interval '1 hour')",
            [pairing, f.seasonId, f.adminA],
          );
          await client.query(
            "INSERT INTO mizar_installations(id,competition_id,pairing_intent_id,authorized_by_user_id,credential_hash) VALUES($1::uuid,$2,$3,$4,$1::text)",
            [installation, f.seasonId, pairing, f.adminA],
          );
          await client.query(
            "INSERT INTO match_live_sessions(match_id,installation_id,producer_instance_id,live_session_id,context_revision,authority_revision,program_source_generation,map_epoch) VALUES($1,$2,'producer','session','context',1,0,0)",
            [matchId, installation],
          );
        } else {
          await client.query(
            "UPDATE matches SET status=$2::match_status,score_a=1,score_b=0,completed_at=CASE WHEN $2::match_status='finished' THEN now() ELSE NULL END WHERE id=$1",
            [matchId, boundary],
          );
        }
        const {
          rows: [{ pid }],
        } = await client.query<{ pid: number }>("SELECT pg_backend_pid() AS pid");
        const cancellation = f.database.transaction((tx) =>
          cancel(tx, { matchId, userId: f.adminA }),
        );
        const rejected = expect(cancellation).rejects.toMatchObject({
          code: "MATCH_INVALID_TRANSITION",
        });
        await expect
          .poll(
            async () => {
              const result = await f.pool.query(
                "SELECT 1 FROM pg_stat_activity WHERE $1 = ANY(pg_blocking_pids(pid))",
                [pid],
              );
              return result.rowCount;
            },
            { timeout: 2000, interval: 10 },
          )
          .toBe(1);
        await client.query("COMMIT");
        await rejected;
        expect(
          (
            await f.pool.query("SELECT user_id FROM match_commentators WHERE match_id=$1", [
              matchId,
            ])
          ).rows,
        ).toHaveLength(2);
        expect(
          (
            await f.pool.query(
              "SELECT id FROM audit_logs WHERE target_id=$1 AND action='postmatch.commentator.cancel'",
              [matchId],
            )
          ).rows,
        ).toHaveLength(0);
        const view = await readAdminMatchCommentary(f.database, {
          seasonId: f.seasonId,
          currentUserId: f.adminA,
        });
        expect(view.byMatchId[matchId]?.canCancel).toBe(false);
        expect(view.byMatchId[matchId]?.cancellationBlockedReason).toBeTruthy();
        if (boundary === "production") {
          await f.pool.query(
            "UPDATE match_live_sessions SET closed_at=now(),close_reason='released' WHERE match_id=$1",
            [matchId],
          );
          await expect(
            f.database.transaction((tx) => cancel(tx, { matchId, userId: f.adminA })),
          ).resolves.toMatchObject({ removed: true });
        }
      } finally {
        await client.query("ROLLBACK");
        client.release();
        await f.close();
      }
    },
  );

  // Reproduces the reported global-admin account without a season grant through real read/write owners.
  it("shows global admins all open slots and permits their own claim/cancel without creating season grants", async () => {
    const f = await createFixture();
    const { claimMatchCommentaryInTx: claim, cancelMatchCommentaryInTx: cancel } =
      await import("@/lib/postmatch/service");
    const { readAdminMatchCommentary } = await import("@/lib/admin/matches/commentary");
    try {
      const empty = await f.createMatch();
      const partial = await f.createMatch({ scheduledAt: "2026-10-11T12:00:00Z" });
      const full = await f.createMatch();
      await f.database.transaction((tx) => claim(tx, { matchId: partial, userId: f.adminB }));
      for (const userId of [f.adminA, f.adminB])
        await f.database.transaction((tx) => claim(tx, { matchId: full, userId }));
      const read = () =>
        readAdminMatchCommentary(f.database, { seasonId: f.seasonId, currentUserId: f.superAdmin });
      const before = await read();
      expect(before.claimableMatches.map((m) => m.id)).toEqual([partial, empty]);
      for (const matchId of [empty, partial])
        await f.database.transaction((tx) => claim(tx, { matchId, userId: f.superAdmin }));
      const assigned = await read();
      expect(assigned.claimableMatches).toEqual([]);
      expect(assigned.nextMatch?.id).toBe(partial);
      expect(assigned.byMatchId[partial]).toMatchObject({
        isMine: true,
        canClaim: false,
        canCancel: true,
      });
      await f.database.transaction((tx) => cancel(tx, { matchId: partial, userId: f.superAdmin }));
      expect(
        (await f.pool.query("SELECT user_id FROM match_commentators WHERE match_id=$1", [partial]))
          .rows,
      ).toEqual([{ user_id: f.adminB }]);
      expect((await read()).claimableMatches.map((m) => m.id)).toEqual([partial]);
      expect(
        (
          await f.pool.query(
            "SELECT actor_id FROM audit_logs WHERE target_id=$1 AND action='postmatch.commentator.cancel'",
            [partial],
          )
        ).rows,
      ).toEqual([{ actor_id: f.superAdmin }]);
      expect(
        (
          await f.pool.query("SELECT season_id FROM season_admin_grants WHERE user_id=$1", [
            f.superAdmin,
          ])
        ).rows,
      ).toEqual([]);

      // Current DB authorization wins after demotion, even for an existing assignment.
      await f.pool.query("UPDATE users SET role='user' WHERE id=$1", [f.superAdmin]);
      expect((await read()).claimableMatches).toEqual([]);
      await expect(
        f.database.transaction((tx) => claim(tx, { matchId: partial, userId: f.superAdmin })),
      ).rejects.toMatchObject({ code: "FORBIDDEN" });
      await expect(
        f.database.transaction((tx) => cancel(tx, { matchId: empty, userId: f.superAdmin })),
      ).rejects.toMatchObject({ code: "FORBIDDEN" });
      expect(
        (await f.pool.query("SELECT user_id FROM match_commentators WHERE match_id=$1", [empty]))
          .rows,
      ).toEqual([{ user_id: f.superAdmin }]);
    } finally {
      await f.close();
    }
  });

  // Direct probes protect the new trigger eligibility rule independently of application checks.
  it("allows global admins in the DB constraint while retaining cross-season, capacity and submitted-roster guards", async () => {
    const f = await createFixture();
    try {
      const matchId = await f.createMatch();
      const insert = (userId: string) =>
        f.pool.query(
          "INSERT INTO match_commentators(match_id,user_id,added_by_user_id) VALUES($1,$2,$3)",
          [matchId, userId, f.superAdmin],
        );
      for (const userId of [f.outsider, f.otherAdmin])
        await expect(insert(userId)).rejects.toMatchObject({ code: "23514" });
      await insert(f.superAdmin);
      await insert(f.adminA);
      await expect(insert(f.adminB)).rejects.toMatchObject({ code: "23514" });
      await f.pool.query("UPDATE matches SET status='finished' WHERE id=$1", [matchId]);
      await f.pool.query(
        "INSERT INTO post_match_reports(match_id,submitted_by_user_id) VALUES($1,$2)",
        [matchId, f.superAdmin],
      );
      await expect(
        f.pool.query("DELETE FROM match_commentators WHERE match_id=$1 AND user_id=$2", [
          matchId,
          f.superAdmin,
        ]),
      ).rejects.toMatchObject({ code: "23514" });
      await f.pool.query("DELETE FROM post_match_reports WHERE match_id=$1", [matchId]);
      await f.pool.query("UPDATE matches SET status='cancelled' WHERE id=$1", [matchId]);
      await expect(insert(f.adminB)).rejects.toMatchObject({ code: "23514" });
    } finally {
      await f.close();
    }
  });

  it("requires the actual claimant's season authority and rejects terminal matches", async () => {
    const fixture = await createFixture();
    const { claimMatchCommentaryInTx, addMatchCommentatorInTx, revokePostMatchSubmissionInTx } =
      await import("@/lib/postmatch/service");
    const { database, adminA, adminB, outsider, otherAdmin } = fixture;
    try {
      const matchId = await fixture.createMatch();
      for (const userId of [outsider, otherAdmin]) {
        await expect(
          database.transaction((tx) => claimMatchCommentaryInTx(tx, { matchId, userId })),
        ).rejects.toMatchObject({ code: "FORBIDDEN" });
      }
      const foreignMatch = await fixture.createMatch({ season: fixture.otherSeasonId });
      await expect(
        database.transaction((tx) =>
          claimMatchCommentaryInTx(tx, { matchId: foreignMatch, userId: adminA }),
        ),
      ).rejects.toMatchObject({ code: "FORBIDDEN" });
      await expect(
        database.transaction((tx) => claimMatchCommentaryInTx(tx, { matchId, userId: adminA })),
      ).resolves.toMatchObject({ added: true });
      // Adding a second actual commentator through the existing admin command remains valid.
      await expect(
        database.transaction((tx) =>
          addMatchCommentatorInTx(tx, { matchId, userId: adminB, actorId: adminA }),
        ),
      ).resolves.toMatchObject({ added: true });
      for (const status of ["finished", "cancelled"] as const) {
        const terminalMatch = await fixture.createMatch({ status });
        await expect(
          database.transaction((tx) =>
            claimMatchCommentaryInTx(tx, { matchId: terminalMatch, userId: adminA }),
          ),
        ).rejects.toMatchObject({ code: "MATCH_INVALID_TRANSITION" });
      }
      const lateRecord = await fixture.createMatch({ status: "finished" });
      await expect(
        database.transaction((tx) =>
          addMatchCommentatorInTx(tx, { matchId: lateRecord, userId: adminA, actorId: adminB }),
        ),
      ).rejects.toMatchObject({ code: "SEASON_INVALID_STATUS" });
      await database.transaction((tx) =>
        revokePostMatchSubmissionInTx(tx, { matchId: lateRecord, actorId: adminB }),
      );
      await expect(
        database.transaction((tx) =>
          addMatchCommentatorInTx(tx, { matchId: lateRecord, userId: adminA, actorId: adminB }),
        ),
      ).resolves.toMatchObject({ added: true });
      const audit = await fixture.pool.query(
        "SELECT actor_id, meta->>'commentatorUserId' AS commentator FROM audit_logs WHERE target_id=$1 AND action='postmatch.commentator.add' ORDER BY created_at",
        [matchId],
      );
      expect(audit.rows).toEqual([
        { actor_id: adminA, commentator: adminA },
        { actor_id: adminA, commentator: adminB },
      ]);
    } finally {
      await fixture.close();
    }
  });

  it("serializes competing claims, keeps the two-person limit, and repeats a full-roster claim without a new audit", async () => {
    const fixture = await createFixture();
    const { claimMatchCommentaryInTx } = await import("@/lib/postmatch/service");
    try {
      const matchId = await fixture.createMatch();
      const claim = (userId: string) =>
        fixture.database.transaction((tx) => claimMatchCommentaryInTx(tx, { matchId, userId }));
      const outcomes = await Promise.allSettled(
        [fixture.adminA, fixture.adminB, fixture.adminC].map(claim),
      );
      expect(outcomes.filter((outcome) => outcome.status === "fulfilled")).toHaveLength(2);
      expect(
        outcomes
          .filter((outcome) => outcome.status === "rejected")
          .map((outcome) => outcome.reason.code),
      ).toEqual(["VALIDATION_FAILED"]);
      const roster = await fixture.pool.query<{ user_id: string }>(
        "SELECT user_id FROM match_commentators WHERE match_id=$1",
        [matchId],
      );
      expect(roster.rows).toHaveLength(2);
      await expect(claim(roster.rows[0]!.user_id)).resolves.toEqual({
        seasonId: fixture.seasonId,
        added: false,
      });
      const audit = await fixture.pool.query<{ count: number }>(
        "SELECT count(*)::int AS count FROM audit_logs WHERE target_id=$1 AND action='postmatch.commentator.add'",
        [matchId],
      );
      expect(audit.rows[0]?.count).toBe(2);

      const duplicateMatch = await fixture.createMatch();
      const repeats = await Promise.all(
        [0, 1].map(() =>
          fixture.database.transaction((tx) =>
            claimMatchCommentaryInTx(tx, { matchId: duplicateMatch, userId: fixture.adminA }),
          ),
        ),
      );
      expect(repeats.map((result) => result.added).sort()).toEqual([false, true]);
    } finally {
      await fixture.close();
    }
  });

  it("rechecks the latest match status after acquiring its row lock", async () => {
    const fixture = await createFixture();
    const { claimMatchCommentaryInTx } = await import("@/lib/postmatch/service");
    const client = await fixture.pool.connect();
    try {
      const matchId = await fixture.createMatch();
      await client.query("BEGIN");
      await client.query(
        "UPDATE matches SET status='finished',score_a=1,score_b=0,completed_at=now() WHERE id=$1",
        [matchId],
      );
      const claim = fixture.database.transaction((tx) =>
        claimMatchCommentaryInTx(tx, { matchId, userId: fixture.adminA }),
      );
      const assertion = expect(claim).rejects.toMatchObject({ code: "MATCH_INVALID_TRANSITION" });
      await client.query("COMMIT");
      await assertion;
      const roster = await fixture.pool.query(
        "SELECT user_id FROM match_commentators WHERE match_id=$1",
        [matchId],
      );
      expect(roster.rows).toHaveLength(0);
    } finally {
      await client.query("ROLLBACK");
      client.release();
      await fixture.close();
    }
  });

  it("projects only this season's actual assignments, sorted next match, and all matches the viewer can claim", async () => {
    const fixture = await createFixture();
    const { claimMatchCommentaryInTx, addMatchCommentatorInTx } =
      await import("@/lib/postmatch/service");
    const { readAdminMatchCommentary } = await import("@/lib/admin/matches/commentary");
    try {
      const current = await fixture.createMatch({
        status: "in_progress",
        scheduledAt: "2026-10-01T10:00:00Z",
      });
      const later = await fixture.createMatch({ scheduledAt: "2026-10-01T13:00:00Z" });
      const next = await fixture.createMatch({ scheduledAt: "2026-10-01T12:30:00Z" });
      const unscheduled = await fixture.createMatch();
      const finished = await fixture.createMatch();
      const cancelled = await fixture.createMatch({ status: "cancelled" });
      const foreign = await fixture.createMatch({
        season: fixture.otherSeasonId,
        scheduledAt: "2026-10-01T11:00:00Z",
      });
      const others = await fixture.createMatch({ scheduledAt: "2026-10-01T11:30:00Z" });
      const full = await fixture.createMatch({ scheduledAt: "2026-10-01T11:45:00Z" });
      for (const matchId of [current, next, later, unscheduled])
        await fixture.database.transaction((tx) =>
          claimMatchCommentaryInTx(tx, { matchId, userId: fixture.adminA }),
        );
      await fixture.database.transaction((tx) =>
        addMatchCommentatorInTx(tx, {
          matchId: finished,
          userId: fixture.adminA,
          actorId: fixture.adminA,
        }),
      );
      await fixture.pool.query("UPDATE matches SET status='finished' WHERE id=$1", [finished]);
      await fixture.database.transaction((tx) =>
        claimMatchCommentaryInTx(tx, { matchId: others, userId: fixture.adminB }),
      );
      for (const userId of [fixture.adminB, fixture.adminC])
        await fixture.database.transaction((tx) =>
          claimMatchCommentaryInTx(tx, { matchId: full, userId }),
        );
      await fixture.database.transaction((tx) =>
        claimMatchCommentaryInTx(tx, { matchId: foreign, userId: fixture.otherAdmin }),
      );
      const unclaimed: string[] = [];
      for (let index = 0; index < 6; index++)
        unclaimed.push(
          await fixture.createMatch({
            scheduledAt: `2026-10-02T${String(index + 10).padStart(2, "0")}:00:00Z`,
          }),
        );
      const data = await readAdminMatchCommentary(fixture.database, {
        seasonId: fixture.seasonId,
        currentUserId: fixture.adminA,
      });
      expect(data.currentMatches.map((match) => match.id)).toEqual([current]);
      expect(data.nextMatch).toEqual({
        isTest: false,
        id: next,
        entryAId: fixture.entryAId,
        entryBId: fixture.entryBId,
        teamAName: "Alpha",
        teamBName: "Beta",
        scheduledAt: new Date("2026-10-01T12:30:00Z"),
        stage: "final",
        status: "scheduled",
      });
      expect(data.claimableMatches.map((match) => match.id)).toEqual([others, ...unclaimed]);
      expect(data.claimableCount).toBe(7);
      expect(data.byMatchId[full]?.canClaim).toBe(false);
      expect(data.byMatchId[foreign]).toBeUndefined();
      expect(data.byMatchId[current]).toEqual({
        commentators: [{ userId: fixture.adminA, name: "解说1", playerUserId: null }],
        isMine: true,
        canClaim: false,
        canCancel: false,
        cancellationBlockedReason: "BP 或比赛已开始，请联系管理员调整解说安排。",
      });
      expect(data.byMatchId[others]).toEqual({
        commentators: [{ userId: fixture.adminB, name: "解说2", playerUserId: null }],
        isMine: false,
        canClaim: true,
        canCancel: false,
        cancellationBlockedReason: null,
      });
      expect(data.byMatchId[finished]?.canClaim).toBe(false);
      expect(data.byMatchId[cancelled]?.canClaim).toBe(false);
      expect(JSON.stringify(data)).not.toContain("@local.test");

      const scoped = await readAdminMatchCommentary(fixture.database, {
        seasonId: fixture.seasonId,
        currentUserId: fixture.adminA,
        historicalMatchIds: [finished, foreign],
      });
      expect(scoped.currentMatches).toEqual(data.currentMatches);
      expect(scoped.nextMatch).toEqual(data.nextMatch);
      expect(scoped.claimableMatches).toEqual(data.claimableMatches);
      expect(scoped.byMatchId[finished]).toEqual(data.byMatchId[finished]);
      expect(scoped.byMatchId[cancelled]).toBeUndefined();
      expect(scoped.byMatchId[foreign]).toBeUndefined();
      expect(Object.keys(scoped.byMatchId).length).toBe(Object.keys(data.byMatchId).length - 1);

      const excluded = await readAdminMatchCommentary(fixture.database, {
        seasonId: fixture.seasonId,
        currentUserId: fixture.adminA,
        excludeMatchId: next,
      });
      expect(excluded.nextMatch?.id).toBe(later);
      expect(excluded.byMatchId[next]?.isMine).toBe(true);
      const excludedClaimable = await readAdminMatchCommentary(fixture.database, {
        seasonId: fixture.seasonId,
        currentUserId: fixture.adminA,
        excludeMatchId: others,
      });
      expect(excludedClaimable.claimableMatches.map((match) => match.id)).toEqual(unclaimed);
      expect(excludedClaimable.byMatchId[others]?.canClaim).toBe(true);
      const superView = await readAdminMatchCommentary(fixture.database, {
        seasonId: fixture.seasonId,
        currentUserId: fixture.superAdmin,
      });
      expect(new Set(superView.claimableMatches.map((match) => match.id))).toEqual(
        new Set([current, next, later, unscheduled, others, ...unclaimed]),
      );
      expect(superView.byMatchId[full]?.canClaim).toBe(false);
      expect(superView.byMatchId[finished]?.canClaim).toBe(false);
      expect(superView.byMatchId[cancelled]?.canClaim).toBe(false);
    } finally {
      await fixture.close();
    }
  });
});
