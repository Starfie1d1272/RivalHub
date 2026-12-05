import { getPublicTeamMapProfile } from "@/lib/teams/map-profile";
import { getPublicPlayerMapExperienceContext } from "@/lib/stats/public-query";
import { loadAdminMatchPanels } from "@/lib/admin/matches/panels";
import { randomUUID } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { createLocalPool } from "./harness/database";

vi.mock("next/cache", () => ({ cacheLife: vi.fn(), cacheTag: vi.fn() }));

const requireSeasonAdminMock = vi.hoisted(() => vi.fn());

vi.mock("@/lib/auth/session", () => ({
  requireSeasonAdmin: requireSeasonAdminMock,
}));

import {
  loadAdminPostMatchTasks,
  loadAdminPostMatchTaskPage,
} from "@/lib/admin/matches/postmatch-tasks";
import { loadAdminMatchOperations } from "@/lib/admin/matches/operations";
import { loadAdminMatchCommentary } from "@/lib/admin/matches/commentary";
import { loadSeasonWorkspaceOverview } from "@/lib/admin/season-workspace/overview";
import {
  loadAdminMatchOverview,
  loadAdminCommentaryEffectiveness,
} from "@/lib/admin/matches/overview";
import { loadAdminMatchWorkbench } from "@/lib/admin/matches/workbench";

describe("admin match read models PostgreSQL integration", () => {
  it("keeps match detail season-scoped and preserves lightweight overview facts", async () => {
    const pool = createLocalPool({ max: 2 });
    const ids = {
      admin: randomUUID(),
      playerA: randomUUID(),
      playerB: randomUUID(),
      seasonA: randomUUID(),
      seasonB: randomUUID(),
      entryA: randomUUID(),
      entryB: randomUUID(),
      entryC: randomUUID(),
      entryD: randomUUID(),
      revisionA: randomUUID(),
      revisionB: randomUUID(),
      revisionC: randomUUID(),
      revisionD: randomUUID(),
      eventRosterA: randomUUID(),
      eventRosterB: randomUUID(),
      memberA: randomUUID(),
      memberB: randomUUID(),
      matchA: randomUUID(),
      matchB: randomUUID(),
      operationMatch: randomUUID(),
      testMatch: randomUUID(),
      rosterA: randomUUID(),
      rosterB: randomUUID(),
      mapA: randomUUID(),
    };
    const scaleMatchIds: string[] = [];
    const seasonASlug = `admin-read-model-a-${ids.seasonA}`;
    const seasonBSlug = `admin-read-model-b-${ids.seasonB}`;
    const stagePlan = JSON.stringify([
      {
        key: "round_robin",
        name: "循环赛",
        type: "round_robin",
        teamCount: 2,
        advanceTiers: [],
      },
    ]);
    const registrationConfig = JSON.stringify({ mapPool: ["de_inferno", "de_mirage", "de_nuke"] });

    try {
      await pool.query(
        `INSERT INTO users (id, email, display_name, live_stream_url)
         VALUES ($1, $2, '赛事管理员', 'https://live.example/admin'),
                ($3, $4, 'Alpha 首发', NULL),
                ($5, $6, 'Beta 首发', NULL)`,
        [
          ids.admin,
          `${ids.admin}@local.test`,
          ids.playerA,
          `${ids.playerA}@local.test`,
          ids.playerB,
          `${ids.playerB}@local.test`,
        ],
      );
      await pool.query(
        `INSERT INTO seasons (
           id, slug, name, kind, competition_template, status, registration_mode,
           has_captain_voting, has_draft, stage_plan, registration_config,
           team_registration_config, min_team_size, max_team_size, starter_count
         ) VALUES
           ($1, $2, 'Read model A', 'Rivals', 'rivals', 'playing', 'team', false, false, $3::json, $4::json, '{}'::json, 1, 1, 1),
           ($5, $6, 'Read model B', 'Rivals', 'rivals', 'playing', 'team', false, false, $3::json, $4::json, '{}'::json, 1, 1, 1)`,
        [ids.seasonA, seasonASlug, stagePlan, registrationConfig, ids.seasonB, seasonBSlug],
      );
      await pool.query(
        `INSERT INTO season_admin_grants (user_id, season_id)
         VALUES ($1, $2)`,
        [ids.admin, ids.seasonA],
      );

      const entryClient = await pool.connect();
      try {
        await entryClient.query("BEGIN");
        await entryClient.query("SET CONSTRAINTS ALL DEFERRED");
        await entryClient.query(
          `INSERT INTO competition_entries (
             id, competition_id, source, name, representative_user_id,
             formation_order, current_roster_revision_id, approved_roster_revision_id, registration_status
           ) VALUES
             ($1, $2, 'event_native', 'Alpha', $3, 1, $4, $4, 'approved'),
             ($5, $2, 'event_native', 'Beta', $3, 2, $6, $6, 'approved'),
             ($7, $8, 'event_native', 'Other C', $3, 1, $9, $9, 'approved'),
             ($10, $8, 'event_native', 'Other D', $3, 2, $11, $11, 'approved')`,
          [
            ids.entryA,
            ids.seasonA,
            ids.admin,
            ids.revisionA,
            ids.entryB,
            ids.revisionB,
            ids.entryC,
            ids.seasonB,
            ids.revisionC,
            ids.entryD,
            ids.revisionD,
          ],
        );
        await entryClient.query(
          `INSERT INTO competition_entry_representative_changes (entry_id, from_user_id, to_user_id, changed_by_actor_id)
           VALUES ($1, NULL, $2, 'admin-read-model-test'), ($3, NULL, $2, 'admin-read-model-test'),
                  ($4, NULL, $2, 'admin-read-model-test'), ($5, NULL, $2, 'admin-read-model-test')`,
          [ids.entryA, ids.admin, ids.entryB, ids.entryC, ids.entryD],
        );
        await entryClient.query(
          `INSERT INTO competition_entry_roster_revisions (id, entry_id, revision_number, status, created_by, approved_at)
           VALUES ($1, $2, 1, 'approved', 'admin-read-model-test', now()),
                  ($3, $4, 1, 'approved', 'admin-read-model-test', now()),
                  ($5, $6, 1, 'approved', 'admin-read-model-test', now()),
                  ($7, $8, 1, 'approved', 'admin-read-model-test', now())`,
          [
            ids.revisionA,
            ids.entryA,
            ids.revisionB,
            ids.entryB,
            ids.revisionC,
            ids.entryC,
            ids.revisionD,
            ids.entryD,
          ],
        );
        await entryClient.query("COMMIT");
      } catch (error) {
        await entryClient.query("ROLLBACK");
        throw error;
      } finally {
        entryClient.release();
      }

      await pool.query(
        `INSERT INTO event_rosters (
           id, entry_id, source_roster_revision_id, status,
           confirmed_at, confirmed_by, frozen_at, frozen_by
         ) VALUES
           ($1, $2, $3, 'preparing', NULL, NULL, NULL, NULL),
           ($4, $5, $6, 'preparing', NULL, NULL, NULL, NULL)`,
        [ids.eventRosterA, ids.entryA, ids.revisionA, ids.eventRosterB, ids.entryB, ids.revisionB],
      );
      await pool.query(
        `INSERT INTO event_roster_members (id, event_roster_id, user_id, is_primary_starter)
         VALUES ($1, $2, $3, true), ($4, $5, $6, true)`,
        [ids.memberA, ids.eventRosterA, ids.playerA, ids.memberB, ids.eventRosterB, ids.playerB],
      );
      await pool.query(
        `UPDATE event_rosters
         SET status = 'confirmed', confirmed_at = now(), confirmed_by = 'admin-read-model-test'
         WHERE id IN ($1, $2)`,
        [ids.eventRosterA, ids.eventRosterB],
      );
      await pool.query(
        `UPDATE event_rosters
         SET status = 'frozen', frozen_at = now(), frozen_by = 'admin-read-model-test'
         WHERE id IN ($1, $2)`,
        [ids.eventRosterA, ids.eventRosterB],
      );
      await pool.query(
        `INSERT INTO matches (
           id, season_id, entry_a_id, entry_b_id, stage, format, status,
           score_a, score_b, completed_at, video_url
         ) VALUES ($1, $2, $3, $4, 'round_robin', 'bo1', 'finished', 1, 0, now(), 'https://video.example/read-model')`,
        [ids.matchA, ids.seasonA, ids.entryA, ids.entryB],
      );
      await pool.query(
        `INSERT INTO matches (id, season_id, entry_a_id, entry_b_id, stage, format, status)
         VALUES ($1, $2, $3, $4, 'round_robin', 'bo1', 'scheduled')`,
        [ids.matchB, ids.seasonB, ids.entryC, ids.entryD],
      );
      await pool.query(
        `INSERT INTO match_rosters (
           id, match_id, entry_id, source, status, locked_at, confirmed_at, confirmed_by
         ) VALUES
           ($1, $2, $3, 'admin_select', 'confirmed', now(), now(), 'admin-read-model-test'),
           ($4, $2, $5, 'admin_select', 'confirmed', now(), now(), 'admin-read-model-test')`,
        [ids.rosterA, ids.matchA, ids.entryA, ids.rosterB, ids.entryB],
      );
      await pool.query(
        `INSERT INTO match_roster_players (roster_id, event_roster_member_id, is_starter)
         VALUES ($1, $2, true), ($3, $4, true)`,
        [ids.rosterA, ids.memberA, ids.rosterB, ids.memberB],
      );
      await pool.query(
        `INSERT INTO match_maps (id, match_id, map_order, map_name, score_a, score_b, completed_at)
         VALUES ($1, $2, 1, 'de_inferno', 13, 8, now())`,
        [ids.mapA, ids.matchA],
      );
      await pool.query(
        `INSERT INTO match_commentators (match_id, user_id, added_by_user_id)
         VALUES ($1, $2, $2)`,
        [ids.matchA, ids.admin],
      );
      await pool.query(
        `INSERT INTO post_match_reports (match_id, submitted_by_user_id)
         VALUES ($1, $2)`,
        [ids.matchA, ids.admin],
      );

      await pool.query(
        `INSERT INTO match_player_stats (match_id, map_id, user_id, perfect_name, rating_pro, adr, verified_by_admin)
         VALUES ($1, $2, $3, 'Alpha', 0, 0, $5), ($1, $2, $4, 'Beta', 9, 999, NULL)`,
        [ids.matchA, ids.mapA, ids.playerA, ids.playerB, ids.admin],
      );
      await pool.query(
        "INSERT INTO user_map_preferences (user_id,map_preferences) VALUES ($1,'[]'::jsonb),($2,'[]'::jsonb)",
        [ids.playerA, ids.playerB],
      );
      await pool.query(
        "INSERT INTO competitive_rank_facts (user_id,platform,kind,rank,rating) VALUES ($1,'perfect_world','historical_peak','A',1.25),($2,'perfect_world','historical_peak','A',1.50)",
        [ids.playerA, ids.playerB],
      );
      const ownProfile = await getPublicTeamMapProfile([ids.entryA], [ids.playerA, ids.playerB]);
      expect(
        ownProfile.preferences.find((row) => row.userId === ids.playerA)?.historicalPeak,
      ).toBeNull();
      expect(
        ownProfile.preferences.find((row) => row.userId === ids.playerB)?.historicalPeak,
      ).toMatchObject({ rankLabel: "A", rating: "1.50" });
      expect(ownProfile.own).toEqual([{ mapName: "de_inferno", wins: 1, played: 1 }]);
      expect(ownProfile.experience).toEqual([
        { mapName: "de_inferno", samples: 1, players: 1, rating: 0, adr: 0, kd: null },
      ]);
      const coldStart = await getPublicTeamMapProfile([ids.entryC], [ids.playerA]);
      expect(coldStart.own).toEqual([]);
      expect(coldStart.experience).toEqual(ownProfile.experience);
      await pool.query("UPDATE seasons SET status = 'draft' WHERE id = $1", [ids.seasonA]);
      expect(await getPublicPlayerMapExperienceContext([ids.playerA])).toEqual({
        experience: [],
        experiencedMemberIds: [],
      });
      expect((await getPublicTeamMapProfile([ids.entryA], [])).own).toEqual([]);
      await pool.query("UPDATE seasons SET status = 'playing' WHERE id = $1", [ids.seasonA]);

      requireSeasonAdminMock.mockResolvedValue({ userId: ids.admin });

      const workbench = await loadAdminMatchWorkbench({
        seasonSlug: seasonASlug,
        matchId: ids.matchA,
      });
      expect(workbench).toMatchObject({
        season: { id: ids.seasonA, slug: seasonASlug },
        match: {
          id: ids.matchA,
          seasonId: ids.seasonA,
          videoUrl: "https://video.example/read-model",
        },
        teamAName: "Alpha",
        teamBName: "Beta",
        teamARoster: { rosterId: ids.rosterA, starters: [ids.memberA], status: "confirmed" },
        completedMaps: [{ mapOrder: 1, mapName: "de_inferno", scoreA: 13, scoreB: 8 }],
        operator: {
          roomGuide: null,
          workflow: {
            isPostMatch: true,
            roomMapId: null,
            focusMapId: ids.mapA,
            completedMaps: [{ id: ids.mapA, scoreboardComplete: false, demoLabel: "待上传" }],
          },
        },
        commentary: {
          currentMatches: [],
          nextMatch: null,
          byMatchId: { [ids.matchA]: { isMine: true, canClaim: false } },
        },
        postMatch: {
          submittedByUserId: ids.admin,
          videoUrl: "https://video.example/read-model",
          commentators: [expect.objectContaining({ userId: ids.admin, name: "赛事管理员" })],
        },
      });
      expect(workbench?.teamAMembers).toEqual([
        expect.objectContaining({
          id: ids.memberA,
          entryId: ids.entryA,
          displayName: "Alpha 首发",
        }),
      ]);

      await expect(
        loadAdminMatchWorkbench({ seasonSlug: seasonASlug, matchId: ids.matchB }),
      ).resolves.toBeNull();

      const overview = await loadAdminMatchOverview({ seasonSlug: seasonASlug });
      expect(overview).not.toBeNull();
      expect(overview?.matches).toHaveLength(1);
      // The real batch reader exposes rounds only as a presentation DTO;
      // official series facts stay 1:0 for rankings and settlements.
      expect(overview?.matches[0]).toMatchObject({
        id: ids.matchA,
        status: "finished",
        scoreA: 1,
        scoreB: 0,
        displayScore: { scoreA: 13, scoreB: 8, kind: "rounds" },
      });
      expect(
        (await pool.query("SELECT score_a, score_b FROM matches WHERE id=$1", [ids.matchA]))
          .rows[0],
      ).toEqual({ score_a: 1, score_b: 0 });
      expect(overview?.matches[0]).not.toHaveProperty("videoUrl");
      expect(overview).not.toHaveProperty("mapPool");
      expect(overview?.swissRuntime).toBeNull();
      expect(overview?.playoffRuntime).toBeNull();
      const scheduledOverview = await loadAdminMatchOverview({
        seasonSlug: seasonASlug,
        view: "schedule",
      });
      expect(scheduledOverview?.standingsByStage.get("round_robin")).toEqual([
        expect.objectContaining({
          teamId: ids.entryA,
          wins: 1,
          losses: 0,
          netRounds: 5,
          totalRoundsWon: 13,
        }),
        expect.objectContaining({
          teamId: ids.entryB,
          wins: 0,
          losses: 1,
          netRounds: -5,
          totalRoundsWon: 8,
        }),
      ]);

      const workspace = await loadSeasonWorkspaceOverview(seasonASlug);
      expect(workspace?.summary).toMatchObject({
        approvedEntries: 2,
        entrantCount: 0,
        frozenEntrantCount: 0,
      });
      expect(await loadAdminCommentaryEffectiveness(ids.seasonA)).toEqual([
        expect.objectContaining({
          admin: expect.objectContaining({ userId: ids.admin, name: "赛事管理员" }),
          matches: [expect.objectContaining({ id: ids.matchA })],
        }),
      ]);

      // Real scoped query + shared projection: claimed first; no claim never hides map gaps.
      let postTasks = await loadAdminPostMatchTasks(ids.seasonA);
      expect(postTasks).toEqual([
        expect.objectContaining({
          id: ids.matchA,
          isMine: true,
          tasks: [
            { label: "Map 1 · 补齐计分板", anchor: `scoreboard-${ids.mapA}` },
            { label: "Map 1 · Demo 待上传", anchor: `scoreboard-${ids.mapA}` },
          ],
        }),
      ]);
      expect(await loadAdminPostMatchTasks(ids.seasonB)).toEqual([]);
      await pool.query("UPDATE matches SET video_url=NULL WHERE id=$1", [ids.matchA]);
      postTasks = await loadAdminPostMatchTasks(ids.seasonA);
      expect(postTasks[0]?.tasks).toContainEqual({
        label: "登记解说回放",
        anchor: "match-workbench-finished-postmatch",
      });
      await pool.query("DELETE FROM post_match_reports WHERE match_id=$1", [ids.matchA]);
      await pool.query("DELETE FROM match_commentators WHERE match_id=$1", [ids.matchA]);
      expect((await loadAdminPostMatchTasks(ids.seasonA))[0]).toMatchObject({
        isMine: false,
        tasks: [
          { label: "Map 1 · 补齐计分板", anchor: `scoreboard-${ids.mapA}` },
          { label: "Map 1 · Demo 待上传", anchor: `scoreboard-${ids.mapA}` },
        ],
      });
      requireSeasonAdminMock.mockRejectedValueOnce(new Error("forbidden"));
      await expect(loadAdminPostMatchTasks(ids.seasonB)).rejects.toThrow("forbidden");
      await pool.query(
        "INSERT INTO match_commentators (match_id,user_id,added_by_user_id) VALUES ($1,$2,$2)",
        [ids.matchA, ids.admin],
      );
      await pool.query(
        "INSERT INTO post_match_reports (match_id,submitted_by_user_id) VALUES ($1,$2)",
        [ids.matchA, ids.admin],
      );
      await pool.query(
        "UPDATE matches SET video_url='https://video.example/read-model' WHERE id=$1",
        [ids.matchA],
      );

      // Global-admin caster candidates and their completed commentary stay visible without a season grant.
      await pool.query("UPDATE users SET role='super_admin' WHERE id=$1", [ids.admin]);
      await pool.query("DELETE FROM season_admin_grants WHERE user_id=$1", [ids.admin]);
      const globalWorkbench = await loadAdminMatchWorkbench({
        seasonSlug: seasonASlug,
        matchId: ids.matchA,
      });
      expect(globalWorkbench?.postMatch?.seasonAdmins).toContainEqual(
        expect.objectContaining({ userId: ids.admin, name: "赛事管理员" }),
      );
      expect(await loadAdminCommentaryEffectiveness(ids.seasonA)).toEqual([
        expect.objectContaining({
          admin: expect.objectContaining({ userId: ids.admin }),
          matches: [expect.objectContaining({ id: ids.matchA })],
        }),
      ]);

      // Operations use the current entry representative, omit formal test counts,
      // and reuse persisted scheduling semantics instead of lifecycle labels.
      await pool.query("UPDATE users SET qq='998877' WHERE id=$1", [ids.admin]);
      await pool.query(
        `INSERT INTO matches (id, season_id, entry_a_id, entry_b_id, stage, format, status)
        VALUES ($1,$2,$3,$4,'play-in','bo1','scheduled')`,
        [ids.operationMatch, ids.seasonA, ids.entryA, ids.entryB],
      );
      const start = new Date(Date.now() + 30 * 60 * 60_000);
      let ops = await loadAdminMatchOperations(
        ids.seasonA,
        await loadAdminMatchCommentary(ids.seasonA),
      );
      expect(ops).toHaveLength(1);
      expect(ops[0]).toMatchObject({
        id: ids.operationMatch,
        scheduling: { state: "unproposed" },
        awaitingEntryIds: [ids.entryA, ids.entryB],
      });
      expect(ops[0]?.teams[0]?.representative).toMatchObject({ userId: ids.admin, qq: "998877" });
      expect(ops[0]).not.toHaveProperty("email");
      await pool.query(
        `INSERT INTO match_time_proposals (match_id,proposed_by,proposed_time,created_at)
        VALUES ($1,$2,$3,now()-interval '25 hours')`,
        [ids.operationMatch, ids.admin, start],
      );
      ops = await loadAdminMatchOperations(
        ids.seasonA,
        await loadAdminMatchCommentary(ids.seasonA),
      );
      expect(ops[0]?.scheduling.state).toBe("pending");
      expect(ops[0]?.scheduling.autoAcceptAt).not.toBeNull();
      await pool.query("UPDATE matches SET scheduled_at=$2 WHERE id=$1", [
        ids.operationMatch,
        start,
      ]);
      await pool.query(
        `INSERT INTO matches (id,season_id,entry_a_id,entry_b_id,stage,format,status,scheduled_at,test_config)
        VALUES ($1,$2,$3,$4,'test','bo1','scheduled',$5,$6::json)`,
        [
          ids.testMatch,
          ids.seasonA,
          ids.entryA,
          ids.entryB,
          start,
          JSON.stringify({
            mapPool: [
              "de_inferno",
              "de_mirage",
              "de_nuke",
              "de_ancient",
              "de_anubis",
              "de_dust2",
              "de_train",
            ],
            operatorAId: ids.playerA,
            operatorBId: ids.playerB,
          }),
        ],
      );
      await pool.query("UPDATE matches SET scheduled_at=$2 WHERE id=$1", [ids.matchB, start]);
      await pool.query(
        "INSERT INTO match_commentators (match_id,user_id,added_by_user_id) VALUES ($1,$3,$3),($2,$3,$3)",
        [ids.operationMatch, ids.testMatch, ids.admin],
      );
      ops = await loadAdminMatchOperations(
        ids.seasonA,
        await loadAdminMatchCommentary(ids.seasonA),
      );
      expect(ops).toHaveLength(1);
      expect(ops[0]?.scheduling).toMatchObject({ state: "reschedule_pending", autoAcceptAt: null });
      expect(ops[0]?.conflicts).toEqual([
        expect.objectContaining({ userId: ids.admin, matchId: ids.testMatch, isTest: true }),
      ]);
      const commentary = await loadAdminMatchCommentary(ids.seasonA, {
        historicalMatchIds: [ids.matchA],
      });
      const independent = {
        commentary,
        operations: await loadAdminMatchOperations(ids.seasonA, commentary),
      };
      const coordinated = await loadAdminMatchPanels(ids.seasonA, [ids.matchA]);
      expect(coordinated).toEqual(independent);
      expect(coordinated.operations[0]?.conflicts).toEqual([
        expect.objectContaining({ userId: ids.admin, matchId: ids.testMatch, isTest: true }),
      ]);
      await pool.query(
        "UPDATE matches SET scheduled_at=scheduled_at+interval '1 minute' WHERE id=$1",
        [ids.testMatch],
      );
      expect(
        (
          await loadAdminMatchOperations(ids.seasonA, await loadAdminMatchCommentary(ids.seasonA))
        )[0]?.conflicts,
      ).toEqual([]);
      const authorizedCommentary = await loadAdminMatchCommentary(ids.seasonA);
      requireSeasonAdminMock.mockRejectedValueOnce(new Error("forbidden"));
      await expect(loadAdminMatchOperations(ids.seasonA, authorizedCommentary)).rejects.toThrow(
        "forbidden",
      );
      await pool.query("DELETE FROM match_time_proposals WHERE match_id=$1", [ids.operationMatch]);
      expect(
        (
          await loadAdminMatchOperations(ids.seasonA, await loadAdminMatchCommentary(ids.seasonA))
        )[0]?.scheduling.state,
      ).toBe("confirmed");

      // A historical score without a canonical completion time cannot open OCR.
      await pool.query(
        "UPDATE matches SET status='finished',score_a=1,score_b=0,completed_at=now() WHERE id=$1",
        [ids.testMatch],
      );
      expect((await loadAdminPostMatchTasks(ids.seasonA)).map((row) => row.id)).not.toContain(
        ids.testMatch,
      );
      await pool.query(
        "UPDATE matches SET status='finished',is_forfeit=true,score_a=1,score_b=0,completed_at=now() WHERE id=$1",
        [ids.operationMatch],
      );
      expect(
        (await loadAdminPostMatchTasks(ids.seasonA))
          .find((row) => row.id === ids.operationMatch)
          ?.tasks.every((task) => !task.label.includes("地图记录")),
      ).not.toBe(false);
      await pool.query("UPDATE matches SET status='cancelled' WHERE id=$1", [ids.matchA]);
      expect((await loadAdminPostMatchTasks(ids.seasonA)).map((row) => row.id)).not.toContain(
        ids.matchA,
      );

      await pool.query("UPDATE match_maps SET completed_at = NULL WHERE id = $1", [ids.mapA]);
      const missingCompletion = await loadAdminMatchWorkbench({
        seasonSlug: seasonASlug,
        matchId: ids.matchA,
      });
      expect(missingCompletion?.operator.workflow.completedMaps).toEqual([]);
      expect(missingCompletion?.operator.workflow.focusMapId).toBeNull();

      // Actual paginated match fixtures: the selected execution stage is bounded
      // independently of global counts and unconfigured-stage diagnostics.
      const globalBefore = (await loadAdminMatchOverview({
        seasonSlug: seasonASlug,
        view: "schedule",
      }))!.matchCount;
      await pool.query("UPDATE seasons SET stage_plan=$2::json WHERE id=$1", [
        ids.seasonA,
        JSON.stringify([
          {
            key: "round_robin",
            name: "循环赛",
            type: "round_robin",
            teamCount: 2,
            advanceTiers: [],
          },
          { key: "later", name: "后续阶段", type: "single_elim", teamCount: 2, advanceTiers: [] },
        ]),
      ]);
      for (const size of [100]) {
        const extra = Array.from({ length: size - scaleMatchIds.length }, () => randomUUID());
        scaleMatchIds.push(...extra);
        await pool.query(
          `INSERT INTO matches (id,season_id,entry_a_id,entry_b_id,stage,format,status)
          SELECT id,$2,$3,$4,CASE WHEN n % 2 = 0 THEN 'later' ELSE 'round_robin' END,'bo3','scheduled'
          FROM unnest($1::uuid[]) WITH ORDINALITY AS rows(id,n)`,
          [extra, ids.seasonA, ids.entryA, ids.entryB],
        );
        await pool.query("UPDATE matches SET status='finished',completed_at=now() WHERE id=$1", [
          scaleMatchIds[0],
        ]);
        const first = await loadAdminMatchOverview({
          seasonSlug: seasonASlug,
          stage: "round_robin",
        });
        expect(first?.matchCount).toBe(globalBefore + size);
        expect(first?.matches.filter((match) => match.stage === "round_robin")).toHaveLength(25);
        expect(first?.pagination).toMatchObject({ total: size / 2 + 1, page: 1, pageSize: 25 });
        expect(first?.matches.filter((match) => match.stage === "later")).toHaveLength(0);
        expect(first?.unconfiguredMatches.map((match) => match.id)).toContain(ids.operationMatch);
        const later = await loadAdminMatchOverview({ seasonSlug: seasonASlug, stage: "later" });
        expect(later?.matches.filter((match) => match.stage === "later")).toHaveLength(25);
        expect(later?.pagination?.total).toBe(size / 2);
        expect(later?.matches.filter((match) => match.stage === "round_robin")).toHaveLength(0);
        expect(later?.matchCount).toBe(first?.matchCount);
        const schedule = await loadAdminMatchOverview({
          seasonSlug: seasonASlug,
          view: "schedule",
          stage: "round_robin",
        });
        expect(schedule?.pagination?.total).toBe(size / 2 + 1);
        expect(
          schedule?.stageViews.find((view) => view.stage.key === "round_robin")?.matches,
        ).toHaveLength(25);
        expect(schedule?.matchCount).toBe(first?.matchCount);
        const pagedIds: string[] = [];
        for (let page = 1; page <= first!.pagination!.totalPages; page++) {
          const result = await loadAdminMatchOverview({
            seasonSlug: seasonASlug,
            stage: "round_robin",
            page: String(page),
          });
          expect(result?.matches.length).toBeLessThanOrEqual(25);
          pagedIds.push(...result!.matches.map((match) => match.id));
        }
        expect(new Set(pagedIds).size).toBe(size / 2 + 1);
        expect(pagedIds).toHaveLength(size / 2 + 1);
        expect(pagedIds).toContain(ids.matchA);
        const clamped = await loadAdminMatchOverview({
          seasonSlug: seasonASlug,
          stage: "round_robin",
          page: "999",
        });
        expect(clamped?.pagination?.page).toBe(first?.pagination?.totalPages);
        const finishedOnly = await loadAdminMatchOverview({
          seasonSlug: seasonASlug,
          stage: "round_robin",
          status: "finished",
        });
        expect(finishedOnly?.pagination?.total).toBe(1);
        expect(finishedOnly?.matches.map((match) => match.id)).toEqual([scaleMatchIds[0]]);
      }

      await pool.query(
        "UPDATE matches SET status='finished',completed_at=now() WHERE id=ANY($1::uuid[])",
        [scaleMatchIds.slice(0, 100)],
      );
      const allTasks = await loadAdminPostMatchTasks(ids.seasonA);
      for (const stage of ["round_robin", "later"]) {
        const scopedTasks = allTasks.filter((row) => row.stage === stage);
        const pages: string[] = [];
        const firstPage = await loadAdminPostMatchTaskPage(ids.seasonA, {
          stage,
          team: ids.entryA,
        });
        expect(firstPage.total).toBe(scopedTasks.length);
        expect(firstPage.rows.length).toBeLessThanOrEqual(25);
        for (let page = 1; page <= firstPage.totalPages; page++) {
          const result = await loadAdminPostMatchTaskPage(ids.seasonA, {
            stage,
            team: ids.entryA,
            page: String(page),
          });
          expect(result.total).toBe(scopedTasks.length);
          pages.push(...result.rows.map((row) => row.id));
        }
        expect(pages).toEqual(scopedTasks.map((row) => row.id));
        expect(new Set(pages).size).toBe(pages.length);
        const last = await loadAdminPostMatchTaskPage(ids.seasonA, { stage, page: "999" });
        expect(last.page).toBe(firstPage.totalPages);
      }
      expect(await loadAdminPostMatchTaskPage(ids.seasonA, { team: "invalid-team" })).toMatchObject(
        { rows: [], total: 0, page: 1 },
      );
      // Custom tournaments may legitimately name an ordinary configured stage
      // "play-in" without owning a qualification run.
      await pool.query("UPDATE seasons SET stage_plan=$2::json WHERE id=$1", [
        ids.seasonA,
        JSON.stringify([
          {
            key: "play-in",
            name: "Custom play-in",
            type: "round_robin",
            teamCount: 2,
            advanceTiers: [],
          },
        ]),
      ]);
      await pool.query("UPDATE matches SET stage='play-in' WHERE id=$1", [scaleMatchIds[0]]);
      const customPlayIn = await loadAdminMatchOverview({
        seasonSlug: seasonASlug,
        stage: "play-in",
      });
      expect(customPlayIn?.pagination?.total).toBe(2);
      expect(new Set(customPlayIn?.stageViews[0]?.matches.map((row) => row.id))).toEqual(
        new Set([scaleMatchIds[0], ids.operationMatch]),
      );
    } finally {
      const cleanupClient = await pool.connect();
      try {
        await cleanupClient.query("BEGIN");
        await cleanupClient.query("SET LOCAL session_replication_role = replica");
        await cleanupClient.query("DELETE FROM post_match_reports WHERE match_id IN ($1, $2)", [
          ids.matchA,
          ids.matchB,
        ]);
        await cleanupClient.query("DELETE FROM match_commentators WHERE match_id IN ($1, $2)", [
          ids.matchA,
          ids.matchB,
        ]);
        await cleanupClient.query("DELETE FROM match_roster_players WHERE roster_id IN ($1, $2)", [
          ids.rosterA,
          ids.rosterB,
        ]);
        await cleanupClient.query("DELETE FROM match_rosters WHERE id IN ($1, $2)", [
          ids.rosterA,
          ids.rosterB,
        ]);
        await cleanupClient.query("DELETE FROM match_player_stats WHERE match_id IN ($1, $2)", [
          ids.matchA,
          ids.matchB,
        ]);
        await cleanupClient.query("DELETE FROM match_maps WHERE id = $1", [ids.mapA]);
        await cleanupClient.query("DELETE FROM match_time_proposals WHERE match_id=$1", [
          ids.operationMatch,
        ]);
        await cleanupClient.query("DELETE FROM match_commentators WHERE match_id IN ($1,$2)", [
          ids.operationMatch,
          ids.testMatch,
        ]);
        await cleanupClient.query("DELETE FROM matches WHERE id=ANY($1::uuid[])", [scaleMatchIds]);
        await cleanupClient.query("DELETE FROM matches WHERE id IN ($1, $2, $3, $4)", [
          ids.matchA,
          ids.matchB,
          ids.operationMatch,
          ids.testMatch,
        ]);
        await cleanupClient.query("DELETE FROM event_roster_members WHERE id IN ($1, $2)", [
          ids.memberA,
          ids.memberB,
        ]);
        await cleanupClient.query("DELETE FROM event_rosters WHERE id IN ($1, $2)", [
          ids.eventRosterA,
          ids.eventRosterB,
        ]);
        await cleanupClient.query(
          "DELETE FROM competition_entry_representative_changes WHERE entry_id IN ($1, $2, $3, $4)",
          [ids.entryA, ids.entryB, ids.entryC, ids.entryD],
        );
        await cleanupClient.query(
          "DELETE FROM competition_entry_roster_revisions WHERE id IN ($1, $2, $3, $4)",
          [ids.revisionA, ids.revisionB, ids.revisionC, ids.revisionD],
        );
        await cleanupClient.query("DELETE FROM competition_entries WHERE id IN ($1, $2, $3, $4)", [
          ids.entryA,
          ids.entryB,
          ids.entryC,
          ids.entryD,
        ]);
        await cleanupClient.query("DELETE FROM season_admin_grants WHERE season_id IN ($1, $2)", [
          ids.seasonA,
          ids.seasonB,
        ]);
        await cleanupClient.query("DELETE FROM seasons WHERE id IN ($1, $2)", [
          ids.seasonA,
          ids.seasonB,
        ]);
        await cleanupClient.query("DELETE FROM users WHERE id IN ($1, $2, $3)", [
          ids.admin,
          ids.playerA,
          ids.playerB,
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
});
