import { randomUUID } from "node:crypto";
import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { describe, expect, it } from "vitest";
import type { TxDb } from "@/db/client";
import { localDatabaseUrl } from "./harness/database";

describe("postmatch PostgreSQL invariants", () => {
  it("limits commentators, freezes a submitted roster, and derives completion from video", async () => {
    const databaseUrl = localDatabaseUrl();
    process.env.DATABASE_URL = process.env.DATABASE_URL ?? databaseUrl;
    const schema = await import("../../../src/db/schema");
    const {
      mutateMatchRecordingInTx,
      addMatchCommentatorInTx,
      removeMatchCommentatorInTx,
      revokePostMatchSubmissionInTx,
      submitPostMatchReportInTx,
      setMatchVideoUrlInTx,
      getPostMatchCompletion,
    } = await import("../../../src/lib/postmatch/service");
    const { applyMatchStatusTransitionInTx } = await import("../../../src/lib/matches/lifecycle");
    const {
      addCommunityAwardEvidenceInTx,
      requestCommunityAwardSupplementInTx,
      resolveCommunityAwardInTx,
      reviewCommunityAwardInTx,
      reviseCommunityAwardInTx,
      submitCommunityAwardInTx,
      withdrawCommunityAwardInTx,
    } = await import("../../../src/lib/community-awards/service");
    const { isPublicCommunityAward } = await import("../../../src/lib/community-awards/read-model");
    const pool = new Pool({ connectionString: databaseUrl, ssl: false });
    const db = drizzle(pool, { schema });
    const seasonId = randomUUID(),
      adminA = randomUUID(),
      adminB = randomUUID(),
      adminC = randomUUID(),
      outsider = randomUUID(),
      representative = randomUUID(),
      entryA = randomUUID(),
      entryB = randomUUID(),
      revisionA = randomUUID(),
      revisionB = randomUUID(),
      matchId = randomUUID(),
      cancelledMatchId = randomUUID(),
      eventRosterId = randomUUID(),
      statsMapId = randomUUID();
    try {
      const rls = await pool.query<{
        table_name: string;
        rls: boolean;
        public_can_select: boolean;
      }>(
        `SELECT c.relname AS table_name, c.relrowsecurity AS rls,
                EXISTS (SELECT 1 FROM aclexplode(coalesce(c.relacl, acldefault('r', c.relowner)))
                        WHERE grantee = 0 AND privilege_type = 'SELECT') AS public_can_select
         FROM pg_class c WHERE c.relname IN ('community_awards', 'community_award_evidence', 'match_commentators', 'post_match_reports') ORDER BY c.relname`,
      );
      expect(
        rls.rows.length === 4 && rls.rows.every((row) => row.rls && !row.public_can_select),
        "社区奖与赛后事实必须由 server-only owner 读写。",
      ).toBe(true);
      await pool.query(
        "INSERT INTO seasons (id,slug,name,kind,status,registration_mode,has_captain_voting,has_draft) VALUES ($1,$2,'Postmatch','Major','playing','team',false,false)",
        [seasonId, `postmatch-${randomUUID()}`],
      );
      const defaultCapability = await pool.query<{ has_community_awards: boolean }>(
        "SELECT has_community_awards FROM seasons WHERE id=$1",
        [seasonId],
      );
      expect(defaultCapability.rows[0]?.has_community_awards).toBe(true);
      for (const [id, name] of [
        [adminA, "解说甲"],
        [adminB, "解说乙"],
        [adminC, "解说丙"],
        [outsider, "非管理员"],
        [representative, "代表"],
      ])
        await pool.query("INSERT INTO users (id,email,display_name) VALUES ($1,$2,$3)", [
          id,
          `${id}@local.test`,
          name,
        ]);
      await pool.query(
        "INSERT INTO season_admin_grants (user_id,season_id) VALUES ($1,$4),($2,$4),($3,$4)",
        [adminA, adminB, adminC, seasonId],
      );
      const entryClient = await pool.connect();
      try {
        await entryClient.query("BEGIN");
        for (const [id, revision, name] of [
          [entryA, revisionA, "A 队"],
          [entryB, revisionB, "B 队"],
        ]) {
          await entryClient.query(
            "INSERT INTO competition_entries (id,competition_id,source,name,representative_user_id,current_roster_revision_id,approved_roster_revision_id,registration_status) VALUES ($1,$2,'event_native',$3,$4,$5,$5,'approved')",
            [id, seasonId, name, representative, revision],
          );
          await entryClient.query(
            "INSERT INTO competition_entry_representative_changes (entry_id,from_user_id,to_user_id,changed_by_actor_id) VALUES ($1,NULL,$2,'local-test')",
            [id, representative],
          );
          await entryClient.query(
            "INSERT INTO competition_entry_roster_revisions (id,entry_id,revision_number,status,created_by,approved_at) VALUES ($1,$2,1,'approved','local-test',now())",
            [revision, id],
          );
        }
        await entryClient.query("COMMIT");
      } catch (error) {
        await entryClient.query("ROLLBACK");
        throw error;
      } finally {
        entryClient.release();
      }
      await pool.query(
        "INSERT INTO matches (id,season_id,entry_a_id,entry_b_id,stage,format,status) VALUES ($1,$2,$3,$4,'final','bo1','scheduled')",
        [matchId, seasonId, entryA, entryB],
      );
      await pool.query(
        "INSERT INTO matches (id,season_id,entry_a_id,entry_b_id,stage,format,status) VALUES ($1,$2,$3,$4,'third_place','bo1','scheduled')",
        [cancelledMatchId, seasonId, entryA, entryB],
      );
      await db.transaction((tx) =>
        addMatchCommentatorInTx(tx, { matchId, userId: adminA, actorId: adminA }),
      );
      const prematureSubmission = await pool
        .query("INSERT INTO post_match_reports (match_id,submitted_by_user_id) VALUES ($1,$2)", [
          matchId,
          adminA,
        ])
        .then(
          () => undefined,
          (error: { code?: string }) => error,
        );
      expect(prematureSubmission?.code).toBe("23514");
      await db.transaction((tx) =>
        addMatchCommentatorInTx(tx, { matchId: cancelledMatchId, userId: adminA, actorId: adminA }),
      );
      await db.transaction((tx) =>
        applyMatchStatusTransitionInTx(tx, {
          matchId: cancelledMatchId,
          nextStatus: "cancelled",
          expectedStatus: "scheduled",
          actorId: adminA,
        }),
      );
      const cancelledCommentators = await pool.query<{ count: string }>(
        "SELECT count(*)::text FROM match_commentators WHERE match_id=$1",
        [cancelledMatchId],
      );
      expect(cancelledCommentators.rows[0]?.count).toBe("0");
      const nonAdmin = await pool
        .query(
          "INSERT INTO match_commentators (match_id,user_id,added_by_user_id) VALUES ($1,$2,$3)",
          [matchId, outsider, adminA],
        )
        .then(
          () => undefined,
          (error: { code?: string }) => error,
        );
      expect(nonAdmin?.code).toBe("23514");
      await db.transaction((tx) =>
        addMatchCommentatorInTx(tx, { matchId, userId: adminB, actorId: adminA }),
      );
      await pool.query("UPDATE matches SET status='in_progress' WHERE id=$1", [matchId]);
      await expect(
        db.transaction((tx) =>
          applyMatchStatusTransitionInTx(tx, {
            matchId,
            nextStatus: "cancelled",
            expectedStatus: "scheduled",
            actorId: adminA,
          }),
        ),
      ).rejects.toMatchObject({ code: "MATCH_INVALID_TRANSITION" });
      const afterStaleCancel = await pool.query(
        `SELECT status,
          (SELECT count(*)::int FROM match_commentators WHERE match_id = $1) AS claim_count,
          (SELECT count(*)::int FROM audit_logs WHERE target_id = $1::uuid::text AND action = 'match.status_update') AS cancel_audit_count
         FROM matches WHERE id = $1`,
        [matchId],
      );
      expect(afterStaleCancel.rows).toEqual([
        { status: "in_progress", claim_count: 2, cancel_audit_count: 0 },
      ]);
      const third = await pool
        .query(
          "INSERT INTO match_commentators (match_id,user_id,added_by_user_id) VALUES ($1,$2,$3)",
          [matchId, adminC, adminA],
        )
        .then(
          () => undefined,
          (error: { code?: string }) => error,
        );
      expect(third?.code).toBe("23514");
      await pool.query(
        "UPDATE matches SET status='finished', score_a=1, score_b=0, completed_at=now() WHERE id=$1",
        [matchId],
      );
      await expect(
        db.transaction((tx) => submitPostMatchReportInTx(tx, { matchId, actorId: outsider })),
      ).rejects.toMatchObject({ code: "FORBIDDEN" });
      await db.transaction((tx) => submitPostMatchReportInTx(tx, { matchId, actorId: adminB }));
      expect(getPostMatchCompletion(new Date(), null)).toBe("waiting_video");
      await pool.query("UPDATE matches SET status='scheduled' WHERE id=$1", [matchId]);
      const prematureSubmissionUpdate = await pool
        .query("UPDATE post_match_reports SET submitted_at=now() WHERE match_id=$1", [matchId])
        .then(
          () => undefined,
          (error: { code?: string }) => error,
        );
      expect(prematureSubmissionUpdate?.code).toBe("23514");
      await pool.query("UPDATE matches SET status='finished' WHERE id=$1", [matchId]);
      const frozen = await pool
        .query("DELETE FROM match_commentators WHERE match_id=$1 AND user_id=$2", [matchId, adminA])
        .then(
          () => undefined,
          (error: { code?: string }) => error,
        );
      expect(frozen?.code).toBe("23514");
      await db.transaction((tx) =>
        setMatchVideoUrlInTx(tx, {
          matchId,
          videoUrl: "https://video.example/match",
          actorId: adminA,
        }),
      );
      expect(getPostMatchCompletion(new Date(), "https://video.example/match")).toBe("completed");
      // More than five recordings per commentator, serialized edits, legacy retention and permissions.
      const records = Array.from({ length: 12 }, (_, i) => ({
        id: randomUUID(),
        commentatorUserId: i < 6 ? adminA : adminB,
        title: `片段 ${i + 1}`,
        url: `https://video.example/part-${i}`,
      }));
      await Promise.all(
        records.map((recording) =>
          db.transaction((tx) =>
            mutateMatchRecordingInTx(tx, {
              matchId,
              actorId: adminA,
              command: { kind: "save", recording },
            }),
          ),
        ),
      );
      const readRecordings = async () =>
        (
          await db
            .select({ recordings: schema.matches.recordings, videoUrl: schema.matches.videoUrl })
            .from(schema.matches)
            .where((await import("drizzle-orm")).eq(schema.matches.id, matchId))
        )[0]!;
      expect((await readRecordings()).recordings).toHaveLength(12);
      expect((await readRecordings()).videoUrl).toBe("https://video.example/match");
      await expect(
        db.transaction((tx) =>
          mutateMatchRecordingInTx(tx, {
            matchId,
            actorId: outsider,
            command: { kind: "save", recording: records[0]! },
          }),
        ),
      ).rejects.toMatchObject({ code: "FORBIDDEN" });
      await expect(
        db.transaction((tx) =>
          mutateMatchRecordingInTx(tx, {
            matchId,
            actorId: adminA,
            command: { kind: "save", recording: { ...records[0]!, commentatorUserId: adminC } },
          }),
        ),
      ).rejects.toMatchObject({ code: "VALIDATION_FAILED" });
      await db.transaction((tx) =>
        mutateMatchRecordingInTx(tx, {
          matchId,
          actorId: adminB,
          command: { kind: "save", recording: { ...records[0]!, title: "修改后的标题" } },
        }),
      );
      expect(
        (await readRecordings()).recordings.find((row) => row.id === records[0]!.id)?.title,
      ).toBe("修改后的标题");
      const beforeMove = (await readRecordings()).recordings.filter(
        (row) => row.commentatorUserId === adminA,
      );
      await db.transaction((tx) =>
        mutateMatchRecordingInTx(tx, {
          matchId,
          actorId: adminA,
          command: { kind: "move", id: beforeMove[1]!.id, direction: "up" },
        }),
      );
      expect(
        (await readRecordings()).recordings.filter((row) => row.commentatorUserId === adminA)[0]!
          .id,
      ).toBe(beforeMove[1]!.id);
      await pool.query("UPDATE matches SET video_url=NULL WHERE id=$1", [matchId]);
      const { hasMatchRecordingCondition } =
        await import("../../../src/lib/postmatch/recording-query");
      const { and, eq } = await import("drizzle-orm");
      const withMaterial = () =>
        db
          .select({ id: schema.matches.id })
          .from(schema.matches)
          .where(and(eq(schema.matches.id, matchId), hasMatchRecordingCondition()));
      expect(await withMaterial()).toHaveLength(1);
      for (const recording of records)
        await db.transaction((tx) =>
          mutateMatchRecordingInTx(tx, {
            matchId,
            actorId: adminA,
            command: { kind: "remove", id: recording.id },
          }),
        );
      expect((await readRecordings()).recordings).toEqual([]);
      expect(await withMaterial()).toHaveLength(0);
      await pool.query("UPDATE matches SET video_url='https://video.example/match' WHERE id=$1", [
        matchId,
      ]);
      await pool.query(
        "INSERT INTO match_maps (id,match_id,map_order,map_name,score_a,score_b) VALUES ($1,$2,1,'de_inferno',13,10)",
        [statsMapId, matchId],
      );
      await pool.query(
        "INSERT INTO match_player_stats (match_id,map_id,perfect_name,user_id,kills,deaths,adr,rating_pro,verified_by_admin,verified_at) VALUES ($1,$2,'解说甲',$3,20,10,80,1.2,$4,now())",
        [matchId, statsMapId, adminA, adminA],
      );
      const { readReopenedPostMatchIds } = await import("../../../src/lib/postmatch/read");
      const defaultMatchId = randomUUID();
      await pool.query(
        "INSERT INTO matches (id,season_id,entry_a_id,entry_b_id,stage,format,status,score_a,score_b,video_url) VALUES ($1,$2,$3,$4,'final','bo1','finished',1,0,'https://video.example/default')",
        [defaultMatchId, seasonId, entryA, entryB],
      );
      await pool.query(
        "INSERT INTO match_commentators (match_id,user_id,added_by_user_id) VALUES ($1,$2,$2)",
        [defaultMatchId, adminA],
      );
      expect(await readReopenedPostMatchIds(db, [defaultMatchId])).toEqual(new Set());
      expect(getPostMatchCompletion(null, "https://video.example/default")).toBe("completed");
      expect(
        (await pool.query("SELECT * FROM post_match_reports WHERE match_id=$1", [defaultMatchId]))
          .rows,
      ).toEqual([]);
      await expect(
        db.transaction((tx) =>
          removeMatchCommentatorInTx(tx, {
            matchId: defaultMatchId,
            userId: adminA,
            actorId: adminA,
          }),
        ),
      ).rejects.toMatchObject({ code: "SEASON_INVALID_STATUS" });
      await db.transaction((tx) =>
        revokePostMatchSubmissionInTx(tx, { matchId: defaultMatchId, actorId: adminA }),
      );
      expect((await readReopenedPostMatchIds(db, [defaultMatchId])).has(defaultMatchId)).toBe(true);
      await db.transaction((tx) =>
        setMatchVideoUrlInTx(tx, {
          matchId: defaultMatchId,
          videoUrl: "https://video.example/default",
          actorId: adminA,
        }),
      );
      expect((await readReopenedPostMatchIds(db, [defaultMatchId])).has(defaultMatchId)).toBe(true);
      await db.transaction((tx) =>
        submitPostMatchReportInTx(tx, { matchId: defaultMatchId, actorId: adminA }),
      );
      expect((await readReopenedPostMatchIds(db, [defaultMatchId])).has(defaultMatchId)).toBe(
        false,
      );
      const originalSubmission = (
        await pool.query(
          "SELECT submitted_by_user_id, submitted_at FROM post_match_reports WHERE match_id=$1",
          [matchId],
        )
      ).rows[0];
      const originalSubmitAudit = (
        await pool.query(
          "SELECT id, meta FROM audit_logs WHERE target_id=$1 AND action='postmatch.report.submit'",
          [matchId],
        )
      ).rows;
      expect(originalSubmitAudit[0].meta).toMatchObject({
        before: { submitted: false, hasVideoUrl: false },
        after: { submitted: true, hasVideoUrl: false },
      });
      await expect(
        db.transaction(async (tx) => {
          await revokePostMatchSubmissionInTx(tx, { matchId, actorId: adminA });
          throw new Error("rollback revoke");
        }),
      ).rejects.toThrow("rollback revoke");
      expect(
        (
          await pool.query(
            "SELECT submitted_by_user_id, submitted_at FROM post_match_reports WHERE match_id=$1",
            [matchId],
          )
        ).rows,
      ).toEqual([originalSubmission]);
      expect(
        (
          await pool.query(
            "SELECT id FROM audit_logs WHERE target_id=$1 AND action='postmatch.report.revoke'",
            [matchId],
          )
        ).rows,
      ).toHaveLength(0);
      await db.transaction((tx) =>
        revokePostMatchSubmissionInTx(tx, { matchId, actorId: adminA, reason: "核对名单" }),
      );
      expect(
        (await pool.query("SELECT * FROM post_match_reports WHERE match_id=$1", [matchId])).rows,
      ).toHaveLength(0);
      expect(
        (await pool.query("SELECT score_a,score_b,video_url FROM matches WHERE id=$1", [matchId]))
          .rows[0],
      ).toEqual({ score_a: 1, score_b: 0, video_url: "https://video.example/match" });
      expect(
        (await pool.query("SELECT user_id FROM match_commentators WHERE match_id=$1", [matchId]))
          .rows,
      ).toHaveLength(2);
      expect(
        (await pool.query("SELECT id FROM match_maps WHERE id=$1", [statsMapId])).rows,
      ).toHaveLength(1);
      expect(
        (await pool.query("SELECT user_id FROM match_player_stats WHERE map_id=$1", [statsMapId]))
          .rows,
      ).toHaveLength(1);
      expect(getPostMatchCompletion(null, "https://video.example/match", true)).toBe(
        "pending_collection",
      );
      const revokeAudit = (
        await pool.query(
          "SELECT meta FROM audit_logs WHERE target_id=$1 AND action='postmatch.report.revoke'",
          [matchId],
        )
      ).rows[0].meta;
      expect(revokeAudit).toEqual({
        submittedByUserId: adminB,
        originalSubmittedAt: originalSubmission.submitted_at.toISOString(),
        before: { submitted: true, hasVideoUrl: true },
        after: { submitted: false, hasVideoUrl: true },
        reason: "核对名单",
      });
      expect(
        (
          await pool.query(
            "SELECT id, meta FROM audit_logs WHERE target_id=$1 AND action='postmatch.report.submit'",
            [matchId],
          )
        ).rows,
      ).toEqual(originalSubmitAudit);
      await db.transaction((tx) =>
        removeMatchCommentatorInTx(tx, { matchId, userId: adminB, actorId: adminA }),
      );
      await db.transaction((tx) => submitPostMatchReportInTx(tx, { matchId, actorId: adminA }));
      await db.transaction((tx) => revokePostMatchSubmissionInTx(tx, { matchId, actorId: adminA }));
      for (const [videoUrl, videoChange] of [
        ["https://video.example/match", "unchanged"],
        ["https://video.example/replacement?token=private", "replaced"],
        [null, "cleared"],
        ["https://video.example/match", "added"],
      ] as const) {
        await db.transaction((tx) =>
          setMatchVideoUrlInTx(tx, { matchId, videoUrl, actorId: adminA }),
        );
        const videoAudit = (
          await pool.query(
            "SELECT meta FROM audit_logs WHERE target_id=$1 AND action='postmatch.video.update' ORDER BY created_at DESC LIMIT 1",
            [matchId],
          )
        ).rows[0].meta;
        expect(videoAudit.videoChange).toBe(videoChange);
        expect(JSON.stringify(videoAudit)).not.toContain("https://");
      }
      const { getVerifiedPlayerStatsBySeason } =
        await import("../../../src/lib/stats/public-query");
      expect((await getVerifiedPlayerStatsBySeason(seasonId, [adminA])).has(adminA)).toBe(false);
      await pool.query("UPDATE match_maps SET completed_at=now() WHERE id=$1", [statsMapId]);
      expect((await getVerifiedPlayerStatsBySeason(seasonId, [adminA])).get(adminA)?.maps).toBe(1);
      await pool.query("UPDATE matches SET status='scheduled' WHERE id=$1", [matchId]);
      expect((await getVerifiedPlayerStatsBySeason(seasonId, [adminA])).has(adminA)).toBe(false);
      await pool.query("UPDATE matches SET status='finished' WHERE id=$1", [matchId]);
      const columns = await pool.query(
        "SELECT column_name FROM information_schema.columns WHERE table_name='match_commentators' AND column_name IN ('confirmed_fee_cents','settled_at')",
      );
      expect(columns.rows).toHaveLength(0);
      await pool.query(
        "INSERT INTO event_rosters (id,entry_id,source_roster_revision_id) VALUES ($1,$2,$3)",
        [eventRosterId, entryA, revisionA],
      );
      await pool.query(
        "INSERT INTO event_roster_members (event_roster_id,user_id) VALUES ($1,$2)",
        [eventRosterId, adminA],
      );
      const award = await db.transaction((tx) =>
        submitCommunityAwardInTx(tx, {
          seasonId,
          submitterId: outsider,
          name: "最佳解说",
          condition: "以实际解说记录为准",
          prize: "纪念奖品",
        }),
      );
      await db.transaction((tx) =>
        reviewCommunityAwardInTx(tx, {
          awardId: award.awardId,
          status: "approved",
          reviewNote: null,
          actorId: adminA,
        }),
      );
      await expect(
        db.transaction((tx) =>
          addCommunityAwardEvidenceInTx(tx, {
            awardId: award.awardId,
            submitterId: outsider,
            candidateUserId: outsider,
            matchId,
            explanation: "不在赛事范围",
          }),
        ),
      ).rejects.toMatchObject({ code: "VALIDATION_FAILED" });
      await db.transaction((tx) =>
        addCommunityAwardEvidenceInTx(tx, {
          awardId: award.awardId,
          submitterId: outsider,
          candidateUserId: adminA,
          matchId,
          explanation: "赛事相关人员的证据",
          videoUrl: "https://video.example/evidence",
        }),
      );
      await pool.query("UPDATE seasons SET status='finished' WHERE id=$1", [seasonId]);
      await db.transaction(async (tx) =>
        resolveCommunityAwardInTx(tx, {
          awardId: award.awardId,
          status: "awarded",
          recipientUserIds: [adminA],
          outcomeNote: "确认获奖",
          expectedVersion: 1,
          actorId: adminB,
        }),
      );
      const { getPublicCommunityAwardBoardData, getAdminCommunityAwardBoardData } =
        await import("../../../src/lib/community-awards/data");
      const { awards: publicAwards } = await getPublicCommunityAwardBoardData(db, {
        seasonId,
        currentUserId: null,
        stagePlan: [],
      });
      expect(publicAwards.find((item) => item.id === award.awardId)).toMatchObject({
        recipientUserId: adminA,
        recipientName: "解说甲",
        recipientTarget: null,
      });
      const adminBoardBefore = await getAdminCommunityAwardBoardData(db, {
        seasonId,
        stagePlan: [],
      });
      expect(adminBoardBefore.awards.find((item) => item.id === award.awardId)).toMatchObject({
        recipientTarget: null,
        submitterPlayerUserId: null,
        evidence: [
          expect.objectContaining({ candidatePlayerUserId: null, submitterPlayerUserId: null }),
        ],
      });
      expect(
        adminBoardBefore.candidates.find((item) => item.id === adminA)?.playerUserId,
      ).toBeNull();
      await pool.query(
        "UPDATE event_rosters SET status='confirmed',confirmed_at=now(),confirmed_by='local-test' WHERE id=$1",
        [eventRosterId],
      );
      const { awards: confirmedRosterAwards } = await getPublicCommunityAwardBoardData(db, {
        seasonId,
        currentUserId: null,
        stagePlan: [],
      });
      expect(confirmedRosterAwards.find((item) => item.id === award.awardId)).toMatchObject({
        recipientTarget: `/players/${adminA}`,
      });
      const { getPublicPlayerIdentityIds } =
        await import("../../../src/lib/players/public-identity");
      expect(await getPublicPlayerIdentityIds(db, [adminA, adminB, outsider])).toEqual(
        new Set([adminA]),
      );
      await pool.query("UPDATE seasons SET status='archived' WHERE id=$1", [seasonId]);
      expect(await getPublicPlayerIdentityIds(db, [adminA])).toEqual(new Set([adminA]));
      await pool.query("UPDATE seasons SET status='playing' WHERE id=$1", [seasonId]);
      for (const field of ["steam64", "perfect_name", "gameplay_style", "competition_history"]) {
        await pool.query(`UPDATE users SET ${field}=$1 WHERE id=$2`, [
          field === "steam64" ? "76561198000000001" : "选手自述",
          adminB,
        ]);
        const board = await getAdminCommunityAwardBoardData(db, { seasonId, stagePlan: [] });
        expect(board.candidates.find((item) => item.id === adminB)?.playerUserId).toBe(adminB);
        await pool.query(`UPDATE users SET ${field}=NULL WHERE id=$1`, [adminB]);
      }
      await pool.query(
        "UPDATE users SET live_stream_url='https://live.example/room',qq='123456',perfect_name='  ' WHERE id=$1",
        [adminB],
      );
      expect(await getPublicPlayerIdentityIds(db, [adminB])).toEqual(new Set());
      const adminBoardAfter = await getAdminCommunityAwardBoardData(db, {
        seasonId,
        stagePlan: [],
      });
      expect(adminBoardAfter.awards.find((item) => item.id === award.awardId)).toMatchObject({
        recipientTarget: `/players/${adminA}`,
        evidence: [
          expect.objectContaining({ candidatePlayerUserId: adminA, submitterPlayerUserId: null }),
        ],
      });
      await pool.query("UPDATE seasons SET status='finished' WHERE id=$1", [seasonId]);
      await db.transaction(async (tx) =>
        resolveCommunityAwardInTx(tx, {
          awardId: award.awardId,
          status: "not_awarded",
          recipientUserIds: [],
          outcomeNote: "更正结果",
          expectedVersion: 2,
          actorId: adminB,
        }),
      );

      const supplementWithdraw = await db.transaction((tx) =>
        submitCommunityAwardInTx(tx, {
          seasonId,
          submitterId: outsider,
          name: "待补充撤回奖",
          condition: "原条件",
          prize: "原奖品",
        }),
      );
      await db.transaction((tx) =>
        requestCommunityAwardSupplementInTx(tx, {
          awardId: supplementWithdraw.awardId,
          note: "请补充可判断条件",
          actorId: adminA,
        }),
      );
      const supplementRequested = await pool.query<{
        status: string;
        reviewed_at: Date | null;
        review_note: string | null;
      }>("SELECT status::text, reviewed_at, review_note FROM community_awards WHERE id=$1", [
        supplementWithdraw.awardId,
      ]);
      expect(supplementRequested.rows[0]).toEqual({
        status: "pending_review",
        reviewed_at: null,
        review_note: "请补充可判断条件",
      });
      await db.transaction((tx) =>
        withdrawCommunityAwardInTx(tx, {
          awardId: supplementWithdraw.awardId,
          submitterId: outsider,
        }),
      );
      const preReviewWithdrawn = await pool.query<{ status: string; reviewed_at: Date | null }>(
        "SELECT status::text, reviewed_at FROM community_awards WHERE id=$1",
        [supplementWithdraw.awardId],
      );
      expect(preReviewWithdrawn.rows[0]?.status).toBe("withdrawn");
      expect(
        isPublicCommunityAward(
          preReviewWithdrawn.rows[0]!.status,
          preReviewWithdrawn.rows[0]!.reviewed_at,
        ),
      ).toBe(false);

      const publishedWithdraw = await db.transaction((tx) =>
        submitCommunityAwardInTx(tx, {
          seasonId,
          submitterId: outsider,
          name: "公开后撤回奖",
          condition: "公开条件",
          prize: "公开奖品",
        }),
      );
      await db.transaction((tx) =>
        reviewCommunityAwardInTx(tx, {
          awardId: publishedWithdraw.awardId,
          status: "approved",
          reviewNote: null,
          actorId: adminA,
        }),
      );
      await db.transaction((tx) =>
        withdrawCommunityAwardInTx(tx, {
          awardId: publishedWithdraw.awardId,
          submitterId: outsider,
        }),
      );
      const postReviewWithdrawn = await pool.query<{ status: string; reviewed_at: Date | null }>(
        "SELECT status::text, reviewed_at FROM community_awards WHERE id=$1",
        [publishedWithdraw.awardId],
      );
      expect(postReviewWithdrawn.rows[0]?.status).toBe("withdrawn");
      expect(
        isPublicCommunityAward(
          postReviewWithdrawn.rows[0]!.status,
          postReviewWithdrawn.rows[0]!.reviewed_at,
        ),
      ).toBe(true);

      const supplement = await db.transaction((tx) =>
        submitCommunityAwardInTx(tx, {
          seasonId,
          submitterId: outsider,
          name: "补充奖",
          condition: "原条件",
          prize: "原奖品",
        }),
      );
      await db.transaction((tx) =>
        requestCommunityAwardSupplementInTx(tx, {
          awardId: supplement.awardId,
          note: "请补充可判断条件",
          actorId: adminA,
        }),
      );
      await db.transaction((tx) =>
        reviseCommunityAwardInTx(tx, {
          awardId: supplement.awardId,
          submitterId: outsider,
          name: "补充奖",
          condition: "修订条件",
          prize: "修订奖品",
        }),
      );
      const revised = await pool.query<{ status: string; review_note: string | null }>(
        "SELECT status::text, review_note FROM community_awards WHERE id=$1",
        [supplement.awardId],
      );
      expect(revised.rows[0]).toEqual({ status: "pending_review", review_note: null });
    } finally {
      const cleanupClient = await pool.connect();
      try {
        await cleanupClient.query("BEGIN");
        await cleanupClient.query("SET LOCAL session_replication_role = replica");
        await cleanupClient.query(
          "DELETE FROM community_award_evidence WHERE award_id IN (SELECT id FROM community_awards WHERE season_id = $1)",
          [seasonId],
        );
        await cleanupClient.query("DELETE FROM community_awards WHERE season_id = $1", [seasonId]);
        await cleanupClient.query("DELETE FROM post_match_reports WHERE match_id IN ($1, $2)", [
          matchId,
          cancelledMatchId,
        ]);
        await cleanupClient.query("DELETE FROM match_commentators WHERE match_id IN ($1, $2)", [
          matchId,
          cancelledMatchId,
        ]);
        await cleanupClient.query("DELETE FROM match_player_stats WHERE map_id=$1", [statsMapId]);
        await cleanupClient.query("DELETE FROM match_maps WHERE id=$1", [statsMapId]);
        await cleanupClient.query("DELETE FROM event_roster_members WHERE event_roster_id=$1", [
          eventRosterId,
        ]);
        await cleanupClient.query("DELETE FROM event_rosters WHERE id=$1", [eventRosterId]);
        await cleanupClient.query("DELETE FROM matches WHERE id IN ($1, $2)", [
          matchId,
          cancelledMatchId,
        ]);
        await cleanupClient.query(
          "DELETE FROM competition_entry_roster_revisions WHERE entry_id IN ($1, $2)",
          [entryA, entryB],
        );
        await cleanupClient.query(
          "DELETE FROM competition_entry_representative_changes WHERE entry_id IN ($1, $2)",
          [entryA, entryB],
        );
        await cleanupClient.query("DELETE FROM competition_entries WHERE id IN ($1, $2)", [
          entryA,
          entryB,
        ]);
        await cleanupClient.query("DELETE FROM season_admin_grants WHERE season_id = $1", [
          seasonId,
        ]);
        await cleanupClient.query("DELETE FROM seasons WHERE id = $1", [seasonId]);
        await cleanupClient.query("DELETE FROM users WHERE id IN ($1, $2, $3, $4, $5)", [
          adminA,
          adminB,
          adminC,
          outsider,
          representative,
        ]);
        await cleanupClient.query("COMMIT");
      } catch {
        await cleanupClient.query("ROLLBACK").catch(() => undefined);
      } finally {
        cleanupClient.release();
        await pool.end();
      }
    }
  });

  it("fails closed for every community-awards mutation when the season capability is disabled", async () => {
    const databaseUrl = localDatabaseUrl();
    process.env.DATABASE_URL = process.env.DATABASE_URL ?? databaseUrl;
    const schema = await import("../../../src/db/schema");
    const {
      addCommunityAwardEvidenceInTx,
      requestCommunityAwardSupplementInTx,
      resolveCommunityAwardInTx,
      reviewCommunityAwardInTx,
      reviseCommunityAwardInTx,
      submitCommunityAwardInTx,
      withdrawCommunityAwardInTx,
    } = await import("../../../src/lib/community-awards/service");
    const pool = new Pool({ connectionString: databaseUrl, ssl: false });
    const db = drizzle(pool, { schema });
    const seasonId = randomUUID();
    const submitterId = randomUUID();
    try {
      await pool.query(
        "INSERT INTO seasons (id,slug,name,kind,status) VALUES ($1,$2,'Disabled awards','custom','playing')",
        [seasonId, `disabled-community-awards-${seasonId}`],
      );
      await pool.query(
        "INSERT INTO users (id,email,display_name) VALUES ($1,$2,'Award submitter')",
        [submitterId, `${submitterId}@local.test`],
      );
      const award = await db.transaction((tx) =>
        submitCommunityAwardInTx(tx, {
          seasonId,
          submitterId,
          name: "Disabled award",
          condition: "Condition",
          prize: "Prize",
        }),
      );
      await pool.query("UPDATE seasons SET has_community_awards = false WHERE id = $1", [seasonId]);

      const guardedMutations: Array<(tx: TxDb) => Promise<unknown>> = [
        (tx: TxDb) =>
          submitCommunityAwardInTx(tx, {
            seasonId,
            submitterId,
            name: "Blocked submit",
            condition: "Condition",
            prize: "Prize",
          }),
        (tx: TxDb) =>
          reviseCommunityAwardInTx(tx, {
            awardId: award.awardId,
            submitterId,
            name: "Updated",
            condition: "Condition",
            prize: "Prize",
          }),
        (tx: TxDb) =>
          reviewCommunityAwardInTx(tx, {
            awardId: award.awardId,
            status: "approved",
            reviewNote: null,
            actorId: submitterId,
          }),
        (tx: TxDb) =>
          requestCommunityAwardSupplementInTx(tx, {
            awardId: award.awardId,
            note: "Please supplement",
            actorId: submitterId,
          }),
        (tx: TxDb) => withdrawCommunityAwardInTx(tx, { awardId: award.awardId, submitterId }),
        (tx: TxDb) =>
          addCommunityAwardEvidenceInTx(tx, {
            awardId: award.awardId,
            submitterId,
            explanation: "Blocked evidence",
          }),
        (tx: TxDb) =>
          resolveCommunityAwardInTx(tx, {
            awardId: award.awardId,
            status: "awarded",
            recipientUserIds: [submitterId],
            outcomeNote: "Blocked result",
            expectedVersion: 0,
            actorId: submitterId,
          }),
      ];

      for (const mutation of guardedMutations) {
        await expect(db.transaction((tx) => mutation(tx))).rejects.toMatchObject({
          code: "SEASON_CAPABILITY_DISABLED",
        });
      }
    } finally {
      await pool
        .query("DELETE FROM audit_logs WHERE season_id = $1", [seasonId])
        .catch(() => undefined);
      await pool
        .query("DELETE FROM community_awards WHERE season_id = $1", [seasonId])
        .catch(() => undefined);
      await pool.query("DELETE FROM seasons WHERE id = $1", [seasonId]).catch(() => undefined);
      await pool.query("DELETE FROM users WHERE id = $1", [submitterId]).catch(() => undefined);
      await pool.end();
    }
  });
});
