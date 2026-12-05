vi.mock("@/lib/matches/projection-invalidation/delivery", () => ({
  deliverMatchProjectionInvalidations: vi.fn(async () => ({ processed: 0 })),
}));
/**
 * PR G1 — Major 阵容安全真实 PostgreSQL 集成测试。
 *
 * 覆盖场景：
 *  1. 无 roster start → fail（且不产生任何静默补名单）
 *  2. 4 名首发 → fail
 *  3. 6 名首发 → fail
 *  4. 队外选手 / 冻结名单外人 → fail
 *  5. 重复选择队员 → fail
 *  6. 合法 5 人但 NJU 首发 <3 → fail
 *  7. 合法且 NJU 首发 ≥3 → confirm → start 通过
 *  8. mutable season 规则改变不影响 frozen StageRun 快照
 *  9. participant/admin_select 提交后在开赛边界自动确认；显式确认仍幂等
 * 10. repeated submit 幂等/确定性
 * 11. repeated confirm 幂等且不重复写 audit
 * 12. 并发 start 只产生一次状态推进、一次 match.start audit，无双 roster
 *
 * 只允许 loopback Local Supabase。
 */
import { randomUUID } from "node:crypto";
import { createPerfectWorldRankOrder } from "../../../src/lib/config/perfect-world";
import { drizzle } from "drizzle-orm/node-postgres";
import { eq } from "drizzle-orm";
import { Pool, type PoolClient } from "pg";
import { describe, expect, it, vi } from "vitest";
import * as schema from "../../../src/db/schema";
import { competitionEntries } from "../../../src/db/schema";
import { confirmMatchRosterInTx } from "../../../src/lib/match-rosters/service";
import {
  applyMatchStatusTransitionInTx,
  type MatchTransitionOutcome,
} from "../../../src/lib/matches/lifecycle";
import { AppError, ErrorCode } from "../../../src/lib/errors";
import { createMajorDefaultCapabilities } from "../../../src/lib/competition/templates";
import { capturePostgresError, localDatabaseUrl } from "./harness/database";

const databaseUrl = localDatabaseUrl();

const ACTOR = randomUUID();
const ACTOR_A = randomUUID();
const ACTOR_B = randomUUID();

async function expectAppError(
  work: () => Promise<unknown>,
  code: ErrorCode,
  hint?: string,
): Promise<AppError> {
  try {
    await work();
  } catch (error) {
    if (error instanceof AppError && error.code === code) return error;
    throw new Error(`${hint ?? "操作"}：预期 AppError(${code})，实际 ${String(error)}`);
  }
  throw new Error(`${hint ?? "操作"}：预期失败（${code}），但操作成功。`);
}

async function countAudit(client: PoolClient, matchId: string, action: string): Promise<number> {
  const result = await client.query<{ count: string }>(
    `SELECT COUNT(*)::text AS count FROM audit_logs WHERE target_id = $1 AND target_type = 'match' AND action = $2`,
    [matchId, action],
  );
  return Number(result.rows[0]?.count ?? "0");
}

type Database = ReturnType<typeof drizzle<typeof schema>>;

const auth = vi.hoisted(() => ({ requireAuth: vi.fn(), requireSeasonAdmin: vi.fn() }));
vi.mock("@/lib/auth/session", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/auth/session")>()),
  ...auth,
  auditActorId: (session: { userId: string }) => session.userId,
}));
vi.mock("@/lib/revalidation", () => ({ revalidateMatchPaths: vi.fn() }));
import {
  adminSelectMatchRoster,
  submitMatchRoster,
  confirmMatchRoster,
} from "../../../src/actions/matches/roster";
import type { ActionResult } from "../../../src/types/action";

function unwrap<T>(result: ActionResult<T>): T {
  if (!result.success) throw new AppError(result.error.code as ErrorCode, result.error.message);
  return result.data;
}

async function submitLineup(
  database: Database,
  args: {
    matchId: string;
    entryId: string;
    starterIds: string[];
    substituteIds?: string[];
    source: "participant" | "admin_select";
    submittedBy: string | null;
  },
): Promise<{ rosterId: string }> {
  auth.requireSeasonAdmin.mockResolvedValue({ userId: ACTOR });
  if (args.source === "admin_select") {
    return unwrap(await adminSelectMatchRoster(args.matchId, args.entryId, args));
  }
  const [entry] = await database
    .select({ userId: competitionEntries.representativeUserId })
    .from(competitionEntries)
    .where(eq(competitionEntries.id, args.entryId));
  auth.requireAuth.mockResolvedValue({ userId: args.submittedBy ?? entry!.userId });
  return unwrap(
    await submitMatchRoster(args.matchId, {
      ...args,
      vetoRepresentativeEventRosterMemberId: args.starterIds[0]!,
    }),
  );
}

async function confirmRoster(rosterId: string): Promise<{ alreadyConfirmed: boolean }> {
  auth.requireSeasonAdmin.mockResolvedValue({ userId: ACTOR });
  return unwrap(await confirmMatchRoster(rosterId));
}

// ── Fixture ────────────────────────────────────────────────────────────────

interface RosterSafetyFixture {
  seasonId: string;
  runId: string;
  entryAId: string;
  entryBId: string;
  /** Member id lookup by logical position: a0..a5 on team A, b0..b5 on B, plus outsider members aOut/bOut. */
  memberA: Record<string, string>;
  memberB: Record<string, string>;
}

const NJU_CODE = "4132010284";
const OTHER_CODE = "4111010001";
const COMPETITIVE_PROFILE = {
  platform: "perfect_world",
  currentSeasonKey: "major-current",
  previousSeasonKey: "major-previous",
  rankOrder: createPerfectWorldRankOrder(),
} as const;

/** A-team user layout: 0,1,2 NJU enrolled; 3,4 other-graduated; 5 other-enrolled; 6 NJU but excluded from frozen roster. */
function teamUserLayout(offset: number): {
  userIdIndex: number;
  institutionCode: string | null;
  academicStatus: "enrolled" | "graduated";
  frozen: boolean;
}[] {
  return [
    {
      userIdIndex: offset + 0,
      institutionCode: NJU_CODE,
      academicStatus: "enrolled",
      frozen: true,
    },
    {
      userIdIndex: offset + 1,
      institutionCode: NJU_CODE,
      academicStatus: "enrolled",
      frozen: true,
    },
    {
      userIdIndex: offset + 2,
      institutionCode: NJU_CODE,
      academicStatus: "graduated",
      frozen: true,
    },
    {
      userIdIndex: offset + 3,
      institutionCode: OTHER_CODE,
      academicStatus: "graduated",
      frozen: true,
    },
    {
      userIdIndex: offset + 4,
      institutionCode: OTHER_CODE,
      academicStatus: "enrolled",
      frozen: true,
    },
    {
      userIdIndex: offset + 5,
      institutionCode: OTHER_CODE,
      academicStatus: "enrolled",
      frozen: true,
    },
    // Canonical team member who is deliberately absent from the tournament roster.
    {
      userIdIndex: offset + 6,
      institutionCode: NJU_CODE,
      academicStatus: "enrolled",
      frozen: false,
    },
  ];
}

async function prepareFixture(
  pool: Pool,
  label: string,
  options: { primaryStarters?: boolean; includeActors?: boolean } = {},
): Promise<RosterSafetyFixture> {
  const client = await pool.connect();
  const seasonId = randomUUID();
  const capabilities = createMajorDefaultCapabilities();
  capabilities.teamRegistrationConfig.competitiveProfile = {
    ...COMPETITIVE_PROFILE,
    rankOrder: [...COMPETITIVE_PROFILE.rankOrder],
  };
  try {
    await client.query("BEGIN");

    await client.query(
      `INSERT INTO seasons (
        id, slug, name, kind, status, registration_mode, has_captain_voting, has_draft,
        stage_plan, registration_config, team_registration_config, affiliation_rules, min_team_size, max_team_size, starter_count, positions
      ) VALUES ($1, $2, 'Local Major Roster Safety', 'Major', 'playing', $3, $4, $5, $6::json, $7::json, $8::json, $9::json, $10, $11, $12, $13::text[])`,
      [
        seasonId,
        `local-major-roster-safety-${label}-${seasonId}`,
        capabilities.registrationMode,
        capabilities.hasCaptainVoting,
        capabilities.hasDraft,
        JSON.stringify(capabilities.stagePlan),
        JSON.stringify(capabilities.registrationConfig),
        JSON.stringify(capabilities.teamRegistrationConfig),
        JSON.stringify(capabilities.affiliationRules),
        capabilities.minTeamSize,
        capabilities.maxTeamSize,
        capabilities.starterCount,
        capabilities.positions,
      ],
    );

    const allLayouts = [...teamUserLayout(0), ...teamUserLayout(100)];
    const userIds = [
      ...allLayouts.map(() => randomUUID()),
      ...(options.includeActors === false ? [] : [ACTOR, ACTOR_A, ACTOR_B]),
    ];
    for (let i = 0; i < userIds.length; i += 1) {
      await client.query(
        `INSERT INTO users (id, email, email_verified_at) VALUES ($1, $2, now())`,
        [userIds[i], `g1-${i}-${seasonId}@local.test`],
      );
      await client.query(
        `INSERT INTO competitive_rank_facts (user_id, platform, kind, platform_season_key, rank, rating)
         VALUES
           ($1, $2, 'historical_peak', NULL, 'A', 1000),
           ($1, $2, 'season_peak', $3, 'A', 1000),
           ($1, $2, 'season_peak', $4, 'A', 1000)`,
        [
          userIds[i],
          COMPETITIVE_PROFILE.platform,
          COMPETITIVE_PROFILE.previousSeasonKey,
          COMPETITIVE_PROFILE.currentSeasonKey,
        ],
      );
    }

    // Education verifications must exist before event_roster_members reference them.
    for (let i = 0; i < allLayouts.length; i += 1) {
      const layout = allLayouts[i];
      if (!layout.institutionCode) continue;
      await client.query(
        `INSERT INTO education_verifications (user_id, institution_id, academic_status, evidence_type, status, reviewed_by, reviewed_at)
         SELECT $1, i.id, $2, 'manual_other', 'approved', 'local-admin', now()
         FROM institutions i WHERE i.moe_institution_code = $3`,
        [userIds[i], layout.academicStatus, layout.institutionCode],
      );
    }

    const entryIds = [randomUUID(), randomUUID()];
    const eventRosterIds = [randomUUID(), randomUUID()];
    /** event_roster_member id lookup by logical slot (a0..a5 + aOut / b0..b5 + bOut). */
    const rosterMemberIds: string[][] = [[], []];
    const revisionMemberIdsBySide: string[][] = [[], []];

    for (const side of [0, 1] as const) {
      const layouts = teamUserLayout(side === 0 ? 0 : 100);
      const sideUsers = userIds.filter(
        (_, index) => index >= (side === 0 ? 0 : 7) && index < (side === 0 ? 7 : 14),
      );
      const entryId = entryIds[side];
      const revisionId = randomUUID();
      await client.query(
        `INSERT INTO competition_entries (id, competition_id, source, name, representative_user_id, current_roster_revision_id, approved_roster_revision_id, registration_status)
         VALUES ($1, $2, 'event_native', $3, $4, $5, $5, 'approved')`,
        [entryId, seasonId, side === 0 ? "Entry Alpha" : "Entry Beta", sideUsers[0], revisionId],
      );
      await client.query(
        "INSERT INTO competition_entry_representative_changes (entry_id, from_user_id, to_user_id, changed_by_actor_id) VALUES ($1, NULL, $2, 'local-test')",
        [entryId, sideUsers[0]],
      );
      const participantIds: string[] = [];
      for (let offset = 0; offset < layouts.length; offset += 1) {
        const participantId = randomUUID();
        participantIds.push(participantId);
        await client.query(
          `INSERT INTO competition_entry_participants (id, entry_id, user_id, status, confirmed_at, invited_by_user_id)
           VALUES ($1, $2, $3, 'confirmed', now(), $4)`,
          [participantId, entryId, sideUsers[offset], sideUsers[0]],
        );
      }
      await client.query(
        `INSERT INTO competition_entry_roster_revisions (id, entry_id, revision_number, status, created_by, approved_at)
         VALUES ($1, $2, 1, 'approved', 'local-test', now())`,
        [revisionId, entryId],
      );
      const revisionMemberIds: string[] = [];
      for (let offset = 0; offset < layouts.length; offset += 1) {
        const revisionMemberId = randomUUID();
        revisionMemberIds.push(revisionMemberId);
        await client.query(
          `INSERT INTO competition_entry_roster_members (revision_id, participant_id, user_id, is_primary_starter)
           VALUES ($1, $2, $3, $4)`,
          [revisionId, participantIds[offset], sideUsers[offset], offset === 0],
        );
      }
      await client.query(
        `INSERT INTO event_rosters (id, entry_id, source_roster_revision_id, status)
         VALUES ($1, $2, $3, 'preparing')`,
        [eventRosterIds[side], entryId, revisionId],
      );
      // Frozen event roster membership is defined by event_roster_members itself;
      // only the frozen layout slots (0–5) are on the tournament roster. Slot 6
      // remains a canonical participant + approved revision member with NO
      // event_roster_member row, i.e. not fieldable.
      for (let offset = 0; offset < layouts.length; offset += 1) {
        if (!layouts[offset].frozen) continue;
        const memberId = randomUUID();
        rosterMemberIds[side].push(memberId);
        const verificationId = (
          await client.query<{ id: string }>(
            `SELECT v.id FROM education_verifications v
           INNER JOIN institutions i ON i.id = v.institution_id
           WHERE v.user_id = $1 AND i.moe_institution_code = $2`,
            [sideUsers[offset], layouts[offset].institutionCode],
          )
        ).rows[0]!.id;
        await client.query(
          `INSERT INTO event_roster_members (id, event_roster_id, participant_id, user_id, education_verification_id, is_primary_starter)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [
            memberId,
            eventRosterIds[side],
            participantIds[offset],
            sideUsers[offset],
            verificationId,
            options.primaryStarters === true && offset < 5,
          ],
        );
      }
      revisionMemberIdsBySide.push(revisionMemberIds);
      await client.query(
        `UPDATE event_rosters SET status = 'confirmed', confirmed_at = now(), confirmed_by = 'local-admin' WHERE id = $1`,
        [eventRosterIds[side]],
      );
      await client.query(
        `UPDATE event_rosters SET status = 'frozen', confirmed_at = now(), confirmed_by = 'local-admin', frozen_at = now(), frozen_by = 'local-admin' WHERE id = $1`,
        [eventRosterIds[side]],
      );
    }

    await client.query(
      `INSERT INTO major_prestart_states (season_id, entrants_locked_at, entrants_locked_by, seeds_confirmed_at, seeds_confirmed_by)
       VALUES ($1, now(), 'local-admin', now(), 'local-admin')`,
      [seasonId],
    );

    for (const side of [0, 1] as const) {
      await client.query(
        `INSERT INTO major_tournament_entrants (season_id, competition_entry_id)
         VALUES ($1, $2)`,
        [seasonId, entryIds[side]],
      );
    }

    const frozenCompetitiveFacts = allLayouts.flatMap((layout, index) =>
      layout.frozen
        ? [
            {
              userId: userIds[index]!,
              historicalPeak: { rank: "A", rating: 1000 },
              previousSeasonPeak: { rank: "A", rating: 1000 },
              currentSeasonPeak: { rank: "A", rating: 1000 },
            },
          ]
        : [],
    );
    // Frozen StageRun carrying the affiliation rules and competitive facts
    // accepted at launch.
    const ruleSnapshot = {
      version: 4,
      stagePlan: capabilities.stagePlan.map((stage) => ({
        key: stage.key,
        name: stage.name,
        type: stage.type,
        teamCount: stage.teamCount,
        matchFormat: stage.matchFormat!,
        finalFormat: stage.finalFormat ?? null,
        advanceTiers: stage.advanceTiers,
        entrySeeds: stage.entrySeeds ?? null,
        seeds: stage.seeds ?? null,
      })),
      rosterRules: {
        minTeamSize: capabilities.minTeamSize,
        maxTeamSize: capabilities.maxTeamSize,
        starterCount: capabilities.starterCount,
      },
      affiliationRules: [
        {
          institutionCode: NJU_CODE,
          eligibleAcademicStatuses: ["enrolled", "graduated"],
          minRosterMembers: 3,
          minStartingMembers: 3,
        },
      ],
      competitiveProfile: { ...COMPETITIVE_PROFILE, rankOrder: [...COMPETITIVE_PROFILE.rankOrder] },
      frozenCompetitiveFacts,
      runOptions: {},
    };
    const runResult = await client.query<{ id: string }>(
      `INSERT INTO major_stage_runs (season_id, stage_key, rule_snapshot, started_by)
       VALUES ($1, 'stage1', $2::jsonb, 'local-admin') RETURNING id`,
      [seasonId, JSON.stringify(ruleSnapshot)],
    );
    const runId = runResult.rows[0]!.id;

    await client.query("COMMIT");

    const buildMemberMap = (side: 0 | 1): Record<string, string> => {
      const map: Record<string, string> = {};
      for (let logical = 0; logical <= 5; logical += 1) {
        map[String(logical)] = rosterMemberIds[side][logical]!;
      }
      // The canonical-but-unfielded member has no event_roster_member row; its
      // approved roster-revision member id is not a valid lineup identifier.
      map["out"] = revisionMemberIdsBySide[side][6]!;
      return map;
    };

    const memberA = buildMemberMap(0);
    const memberB = buildMemberMap(1);

    return { seasonId, runId, entryAId: entryIds[0], entryBId: entryIds[1], memberA, memberB };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

async function createManagedMatch(
  pool: Pool,
  fixture: RosterSafetyFixture,
  managedKey: string,
): Promise<string> {
  const client = await pool.connect();
  try {
    const result = await client.query<{ id: string }>(
      `INSERT INTO matches (
         season_id, entry_a_id, entry_b_id, stage, round, format, status,
         ownership, major_stage_run_id, managed_key
       ) VALUES ($1, $2, $3, 'stage1', 1, 'bo1', 'scheduled', 'major_stage', $4, $5)
       RETURNING id`,
      [fixture.seasonId, fixture.entryAId, fixture.entryBId, fixture.runId, managedKey],
    );
    return result.rows[0]!.id;
  } finally {
    client.release();
  }
}

async function cleanupFixture(pool: Pool, fixture: RosterSafetyFixture): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("DELETE FROM audit_logs WHERE season_id = $1", [fixture.seasonId]);
    await client.query(
      `DELETE FROM match_roster_players p USING match_rosters r
      WHERE p.roster_id = r.id AND r.match_id IN (SELECT id FROM matches WHERE season_id = $1)`,
      [fixture.seasonId],
    );
    await client.query(
      `DELETE FROM match_rosters WHERE match_id IN (SELECT id FROM matches WHERE season_id = $1)`,
      [fixture.seasonId],
    );
    await client.query(
      "DELETE FROM match_lineup_incidents WHERE match_id IN (SELECT id FROM matches WHERE season_id = $1)",
      [fixture.seasonId],
    );
    await client.query("DELETE FROM matches WHERE season_id = $1", [fixture.seasonId]);
    await client.query("DELETE FROM major_stage_runs WHERE season_id = $1", [fixture.seasonId]);
    // Frozen-roster immutability and append-only provenance are intentional in
    // normal operation; local teardown bypasses row triggers for its own rows.
    await client.query("SET LOCAL session_replication_role = replica");
    await client.query(
      `DELETE FROM event_roster_members WHERE event_roster_id IN (
      SELECT id FROM event_rosters WHERE entry_id IN (SELECT competition_entry_id FROM major_tournament_entrants WHERE season_id = $1)
    )`,
      [fixture.seasonId],
    );
    await client.query("DELETE FROM major_tournament_entrants WHERE season_id = $1", [
      fixture.seasonId,
    ]);
    await client.query(
      `DELETE FROM event_rosters WHERE entry_id IN (
      SELECT id FROM competition_entries WHERE competition_id = $1
    )`,
      [fixture.seasonId],
    );
    await client.query(
      `DELETE FROM competition_entry_roster_members WHERE revision_id IN (
      SELECT id FROM competition_entry_roster_revisions WHERE entry_id IN (
        SELECT id FROM competition_entries WHERE competition_id = $1
      )
    )`,
      [fixture.seasonId],
    );
    await client.query(
      `DELETE FROM competition_entry_roster_revisions WHERE entry_id IN (
      SELECT id FROM competition_entries WHERE competition_id = $1
    )`,
      [fixture.seasonId],
    );
    await client.query(
      `DELETE FROM competition_entry_participants WHERE entry_id IN (
      SELECT id FROM competition_entries WHERE competition_id = $1
    )`,
      [fixture.seasonId],
    );
    await client.query(
      `DELETE FROM competition_entry_representative_changes WHERE entry_id IN (
      SELECT id FROM competition_entries WHERE competition_id = $1
    )`,
      [fixture.seasonId],
    );
    await client.query("DELETE FROM major_prestart_states WHERE season_id = $1", [
      fixture.seasonId,
    ]);
    await client.query("DELETE FROM competition_entries WHERE competition_id = $1", [
      fixture.seasonId,
    ]);
    await client.query(
      `DELETE FROM education_verifications WHERE user_id IN (
      SELECT id FROM users WHERE email LIKE '%' || $1 || '%'
    )`,
      [fixture.seasonId],
    );
    await client.query("DELETE FROM users WHERE email LIKE '%' || $1 || '%'", [fixture.seasonId]);
    await client.query("DELETE FROM seasons WHERE id = $1", [fixture.seasonId]);
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

async function countRosters(client: PoolClient, matchId: string): Promise<number> {
  const result = await client.query<{ count: string }>(
    `SELECT COUNT(*)::text AS count FROM match_rosters WHERE match_id = $1`,
    [matchId],
  );
  return Number(result.rows[0]?.count ?? "0");
}

async function main(): Promise<void> {
  const pool = new Pool({ connectionString: databaseUrl, ssl: false, max: 6 });
  const database = drizzle(pool, { schema });
  let fixture: RosterSafetyFixture | null = null;
  let defaultFixture: RosterSafetyFixture | null = null;

  try {
    fixture = await prepareFixture(pool, "g1");
    const { seasonId, entryAId, entryBId, memberA, memberB } = fixture;

    const lineupA = {
      starters: [memberA["0"], memberA["1"], memberA["2"], memberA["3"], memberA["4"]],
    };
    const lineupB = {
      starters: [memberB["0"], memberB["1"], memberB["2"], memberB["3"], memberB["4"]],
    };
    /** Exactly two NJU starters (positions 3–5 are non-NJU roster members). */
    const twoNjuStartersA = [memberA["0"], memberA["1"], memberA["3"], memberA["4"], memberA["5"]];

    // Direct SQL cannot attach a player from the opposing EventRoster even if
    // it bypasses every Server Action. The constraint trigger is deferred so
    // exercise it explicitly at the transaction boundary.
    {
      const triggerMatch = await createManagedMatch(pool, fixture, "r1-trigger-scope");
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        const rejected = await capturePostgresError(client, async () => {
          const roster = await client.query<{ id: string }>(
            `INSERT INTO match_rosters (match_id, entry_id, source, status)
             VALUES ($1, $2, 'admin_select', 'submitted') RETURNING id`,
            [triggerMatch, entryAId],
          );
          await client.query(
            "INSERT INTO match_roster_players (roster_id, event_roster_member_id, is_starter) VALUES ($1, $2, true)",
            [roster.rows[0]!.id, memberB["0"]],
          );
          await client.query("SET CONSTRAINTS ALL IMMEDIATE");
        });
        expect(rejected).toMatchObject({ code: "23514" });
      } finally {
        await client.query("ROLLBACK");
        client.release();
      }
    }

    // ── MG：主场景比赛 ────────────────────────────────────────────────
    const mgMatch = await createManagedMatch(pool, fixture, "r1-mg");

    // S1 无 roster start → fail 且无任何静默补名单。
    {
      const client = await pool.connect();
      try {
        await expectAppError(
          () =>
            database.transaction((tx) =>
              applyMatchStatusTransitionInTx(tx, {
                matchId: mgMatch,
                nextStatus: "in_progress",
                actorId: ACTOR,
              }),
            ),
          ErrorCode.VALIDATION_FAILED,
          "S1 未提交名单时开始比赛",
        );
        expect((await countRosters(client, mgMatch)) === 0, "S1 失败后不得产生任何隐式补名单").toBe(
          true,
        );
        expect(
          (await countAudit(client, mgMatch, "match.start")) === 0,
          "S1 不得写入 match.start 审计",
        ).toBe(true);
      } finally {
        client.release();
      }
    }

    // S2/S3/S4/S5/S6/S7 结构与资格校验全部 fail-closed。
    {
      await expectAppError(
        () =>
          submitLineup(database, {
            matchId: mgMatch,
            entryId: entryAId,
            source: "participant",
            submittedBy: null,
            starterIds: lineupA.starters.slice(0, 4),
            substituteIds: [],
          }),
        ErrorCode.VALIDATION_FAILED,
        "S2 4 人首发",
      );
      await expectAppError(
        () =>
          submitLineup(database, {
            matchId: mgMatch,
            entryId: entryAId,
            source: "participant",
            submittedBy: null,
            starterIds: lineupA.starters,
            substituteIds: [memberA["5"]!],
          }),
        ErrorCode.VALIDATION_FAILED,
        "S2 Major 不接受替补名单",
      );
      await expectAppError(
        () =>
          submitLineup(database, {
            matchId: mgMatch,
            entryId: entryAId,
            source: "participant",
            submittedBy: null,
            starterIds: [...lineupA.starters, memberA["out"]!],
            substituteIds: [],
          }),
        ErrorCode.VALIDATION_FAILED,
        "S3 6 人首发",
      );
      await expectAppError(
        () =>
          submitLineup(database, {
            matchId: mgMatch,
            entryId: entryAId,
            source: "participant",
            submittedBy: null,
            starterIds: [
              lineupA.starters[0]!,
              lineupA.starters[1]!,
              lineupA.starters[2]!,
              lineupA.starters[3]!,
              randomUUID(),
            ],
            substituteIds: [],
          }),
        ErrorCode.VALIDATION_FAILED,
        "S4 非本场 Entry 冻结名单成员的选手",
      );
      // Canonical roster member (participant + approved revision member) without
      // an event_roster_member row is not a valid lineup identifier.
      const outsiderLineup = [
        ...twoNjuStartersA.slice(2),
        memberA["out"]!,
        memberA["0"]!,
        memberA["1"]!,
      ];
      const outsiderFailure = await expectAppError(
        () =>
          submitLineup(database, {
            matchId: mgMatch,
            entryId: entryAId,
            source: "participant",
            submittedBy: null,
            starterIds: outsiderLineup,
            substituteIds: [],
          }),
        ErrorCode.VALIDATION_FAILED,
        "S5 冻结名单外选手",
      );
      expect(
        outsiderFailure.message.includes("不属于本队"),
        "S5 需要明确指出非本场名单 blocker",
      ).toBe(true);
      const duplicateFailure = await expectAppError(
        () =>
          submitLineup(database, {
            matchId: mgMatch,
            entryId: entryAId,
            source: "participant",
            submittedBy: null,
            starterIds: [memberA["0"]!, memberA["0"]!, memberA["1"]!, memberA["2"]!, memberA["3"]!],
            substituteIds: [],
          }),
        ErrorCode.VALIDATION_FAILED,
        "S6 重复选择队员",
      );
      expect(duplicateFailure.message.includes("重复选择"), "S6 需要明确指出重复 blocker").toBe(
        true,
      );
      const njuShortfall = await expectAppError(
        () =>
          submitLineup(database, {
            matchId: mgMatch,
            entryId: entryAId,
            source: "participant",
            submittedBy: null,
            starterIds: twoNjuStartersA,
            substituteIds: [],
          }),
        ErrorCode.VALIDATION_FAILED,
        "S7 NJU 首发不足 3 人",
      );
      expect(njuShortfall.message.includes("南京大学"), "S7 需要给出 NJU 归属 shortfall 文案").toBe(
        true,
      );
    }

    // S8 admin 选择首发后保留 submitted，开赛边界再重新校验并确认。
    const adminSelectARoster = (
      await submitLineup(database, {
        matchId: mgMatch,
        entryId: entryAId,
        source: "admin_select",
        submittedBy: null,
        starterIds: lineupA.starters,
        substituteIds: [],
      })
    ).rosterId;
    const adminSelectBRoster = (
      await submitLineup(database, {
        matchId: mgMatch,
        entryId: entryBId,
        source: "admin_select",
        submittedBy: null,
        starterIds: lineupB.starters,
        substituteIds: [],
      })
    ).rosterId;
    const submittedRows = await pool.query<{ status: string }>(
      `SELECT status FROM match_rosters WHERE match_id = $1`,
      [mgMatch],
    );
    expect(submittedRows.rows.every((row) => row.status === "submitted")).toBe(true);

    // S9 repeated submit 是幂等覆写（同一 roster 行、无重复行）。
    {
      const resubmitted = await submitLineup(database, {
        matchId: mgMatch,
        entryId: entryAId,
        source: "participant",
        submittedBy: null,
        starterIds: lineupA.starters,
        substituteIds: [],
      });
      expect(resubmitted.rosterId === adminSelectARoster, "S9 重复提交必须复用同一 roster 行").toBe(
        true,
      );
      const client = await pool.connect();
      try {
        const players = await client.query<{ count: string }>(
          `SELECT COUNT(*)::text AS count FROM match_roster_players WHERE roster_id = $1`,
          [resubmitted.rosterId],
        );
        expect(
          Number(players.rows[0]!.count) === 5,
          "S9 重提交后替补应被替换为空，保留恰好 5 行",
        ).toBe(true);
        const sources = await client.query<{ source: string }>(
          `SELECT source FROM match_rosters WHERE id = $1`,
          [resubmitted.rosterId],
        );
        expect(
          sources.rows[0]!.source === "participant",
          "S9 参赛方重提交必须把 source 改回 participant",
        ).toBe(true);
      } finally {
        client.release();
      }
    }

    // S10 显式确认 → pass；重复确认幂等且不新增审计。
    {
      const first = await confirmRoster(adminSelectARoster);
      expect(!first.alreadyConfirmed, "S10 首次确认应返回 alreadyConfirmed=false").toBe(true);
      const second = await confirmRoster(adminSelectARoster);
      expect(second.alreadyConfirmed, "S10 重复确认应为幂等 alreadyConfirmed=true").toBe(true);
      const client = await pool.connect();
      try {
        expect(
          (await countAuditById(client, adminSelectARoster)) === 1,
          "S10 重复确认不得产生第二条 match.roster.confirm 审计",
        ).toBe(true);
      } finally {
        client.release();
      }
      await confirmRoster(adminSelectBRoster);
    }

    // S11 合法且 NJU≥3 → start 成功并持久化 canonical roster fact。
    {
      await database.transaction((tx) =>
        applyMatchStatusTransitionInTx(tx, {
          matchId: mgMatch,
          nextStatus: "in_progress",
          actorId: ACTOR,
        }),
      );
      const client = await pool.connect();
      try {
        const statusRow = await client.query<{ status: string }>(
          `SELECT status FROM matches WHERE id = $1`,
          [mgMatch],
        );
        expect(statusRow.rows[0]!.status === "in_progress", "S11 比赛应进入 in_progress").toBe(
          true,
        );
        expect(
          (await countAudit(client, mgMatch, "match.start")) === 1,
          "S11 应恰好一条 match.start 审计",
        ).toBe(true);
        const auditMeta = await client.query<{ meta: { lineups?: unknown[] } }>(
          `SELECT meta FROM audit_logs WHERE target_id = $1 AND action = 'match.start' LIMIT 1`,
          [mgMatch],
        );
        expect(
          Array.isArray(auditMeta.rows[0]!.meta?.lineups) &&
            auditMeta.rows[0]!.meta!.lineups!.length === 2,
          "S11 match.start 审计应包含两队首发摘要",
        ).toBe(true);
        const confirmedRows = await client.query<{
          confirmed_by: string | null;
          confirmed_at: Date | null;
        }>(`SELECT confirmed_by, confirmed_at FROM match_rosters WHERE match_id = $1`, [mgMatch]);
        expect(confirmedRows.rows.length === 2, "S11 两队各一条 canonical roster fact").toBe(true);
        for (const row of confirmedRows.rows) {
          expect(
            row.confirmed_by === ACTOR && row.confirmed_at !== null,
            "S11 确认事实必须持久化 confirmed_by/at",
          ).toBe(true);
        }
      } finally {
        client.release();
      }
      // 开赛后所有阵容修改路径必须关闭。
      await expectAppError(
        () =>
          submitLineup(database, {
            matchId: mgMatch,
            entryId: entryAId,
            source: "participant",
            submittedBy: null,
            starterIds: lineupA.starters,
            substituteIds: [],
          }),
        ErrorCode.VALIDATION_FAILED,
        "S11 开赛后禁止再改阵容",
      );
    }

    // Submitted participant/admin lineups become frozen historical facts at start.
    {
      const autoMatch = await createManagedMatch(pool, fixture, "r1-auto-confirm");
      await submitLineup(database, {
        matchId: autoMatch,
        entryId: entryAId,
        source: "participant",
        submittedBy: null,
        starterIds: lineupA.starters,
      });
      await submitLineup(database, {
        matchId: autoMatch,
        entryId: entryBId,
        source: "admin_select",
        submittedBy: null,
        starterIds: lineupB.starters,
      });
      await database.transaction((tx) =>
        applyMatchStatusTransitionInTx(tx, {
          matchId: autoMatch,
          nextStatus: "in_progress",
          actorId: ACTOR,
        }),
      );
      const rows = await pool.query<{ source: string; status: string; confirmed_by: string }>(
        `SELECT source, status, confirmed_by FROM match_rosters WHERE match_id = $1 ORDER BY source`,
        [autoMatch],
      );
      expect(rows.rows.map((row) => row.source)).toEqual(["participant", "admin_select"]);
      expect(
        rows.rows.every((row) => row.status === "confirmed" && row.confirmed_by === ACTOR),
      ).toBe(true);
      expect(
        (
          await pool.query(
            `SELECT count(*)::int AS count FROM audit_logs WHERE action = 'match.roster.confirm' AND meta->>'atStart' = 'true' AND meta->>'matchId' = $1`,
            [autoMatch],
          )
        ).rows[0]?.count,
      ).toBe(2);
    }

    // An eligibility change after submission must fail at the fresh start gate.
    {
      const staleMatch = await createManagedMatch(pool, fixture, "r1-stale-lineup");
      await submitLineup(database, {
        matchId: staleMatch,
        entryId: entryAId,
        source: "participant",
        submittedBy: null,
        starterIds: lineupA.starters,
      });
      await submitLineup(database, {
        matchId: staleMatch,
        entryId: entryBId,
        source: "admin_select",
        submittedBy: null,
        starterIds: lineupB.starters,
      });
      const verification = await pool.query<{ id: string | null }>(
        `SELECT education_verification_id AS id FROM event_roster_members WHERE id = $1`,
        [lineupA.starters[0]],
      );
      const verificationId = verification.rows[0]?.id;
      if (!verificationId) throw new Error("首发缺少冻结赛事名单采用的学籍核验事实。");
      await pool.query(`UPDATE education_verifications SET status = 'rejected' WHERE id = $1`, [
        verificationId,
      ]);
      try {
        await expectAppError(
          () =>
            database.transaction((tx) =>
              applyMatchStatusTransitionInTx(tx, {
                matchId: staleMatch,
                nextStatus: "in_progress",
                actorId: ACTOR,
              }),
            ),
          ErrorCode.VALIDATION_FAILED,
        );
        const rows = await pool.query<{ status: string }>(
          `SELECT status FROM match_rosters WHERE match_id = $1`,
          [staleMatch],
        );
        expect(rows.rows.every((row) => row.status === "submitted")).toBe(true);
      } finally {
        await pool.query(`UPDATE education_verifications SET status = 'approved' WHERE id = $1`, [
          verificationId,
        ]);
      }
    }

    // A late admin correction retains admin_select metadata and the real actor.
    {
      const lateMatch = await createManagedMatch(pool, fixture, "r1-late-admin");
      await submitLineup(database, {
        matchId: lateMatch,
        entryId: entryAId,
        source: "admin_select",
        submittedBy: null,
        starterIds: lineupA.starters,
      });
      await pool.query(`UPDATE matches SET scheduled_at = now() WHERE id = $1`, [lateMatch]);
      await submitLineup(database, {
        matchId: lateMatch,
        entryId: entryAId,
        source: "admin_select",
        submittedBy: null,
        starterIds: lineupA.starters,
      });
      const incident = await pool.query<{ actor_id: string }>(
        `SELECT actor_id FROM match_lineup_incidents WHERE match_id = $1`,
        [lateMatch],
      );
      expect(incident.rows.map((row) => row.actor_id)).toEqual([ACTOR]);
      const roster = await pool.query<{ source: string; submitted_by: string | null }>(
        `SELECT source, submitted_by FROM match_rosters WHERE match_id = $1`,
        [lateMatch],
      );
      expect(roster.rows).toEqual([{ source: "admin_select", submitted_by: null }]);
    }

    // System default retains its own provenance and needs no participant action.
    {
      defaultFixture = await prepareFixture(pool, "g1-default", {
        primaryStarters: true,
        includeActors: false,
      });
      const defaultMatch = await createManagedMatch(pool, defaultFixture, "r1-default-lineup");
      await database.transaction((tx) =>
        applyMatchStatusTransitionInTx(tx, {
          matchId: defaultMatch,
          nextStatus: "in_progress",
          actorId: ACTOR,
        }),
      );
      const rows = await pool.query<{ source: string; status: string }>(
        `SELECT source, status FROM match_rosters WHERE match_id = $1`,
        [defaultMatch],
      );
      expect(rows.rows).toHaveLength(2);
      expect(
        rows.rows.every((row) => row.source === "system_default" && row.status === "confirmed"),
      ).toBe(true);
    }

    // S12 mutable season 规则被清空、live competitive profile 被篡改后，
    // frozen StageRun 规则与竞技事实仍然生效。
    {
      const mbMatch = await createManagedMatch(pool, fixture, "r1-mb");
      const client = await pool.connect();
      try {
        // Simulate a legitimate operator mutating the mutable season config.
        await client.query(`UPDATE seasons SET affiliation_rules = '[]'::json WHERE id = $1`, [
          seasonId,
        ]);
        await client.query(
          `UPDATE competitive_rank_facts SET rank = 'live-mutated' WHERE user_id IN (
            SELECT m.user_id FROM event_roster_members m
            INNER JOIN event_rosters r ON r.id = m.event_roster_id
            INNER JOIN competition_entries e ON e.id = r.entry_id
            WHERE e.competition_id = $1
          )`,
          [seasonId],
        );
        // A lineup that only satisfies the mutated season row must still be
        // rejected against the frozen StageRun snapshot.
        const failure = await expectAppError(
          () =>
            submitLineup(database, {
              matchId: mbMatch,
              entryId: entryAId,
              source: "participant",
              submittedBy: null,
              starterIds: twoNjuStartersA,
              substituteIds: [],
            }),
          ErrorCode.VALIDATION_FAILED,
          "S12 mutable 规则清空后冻结规则应继续生效",
        );
        expect(
          failure.message.includes("南京大学"),
          "S12 必须按冻结快照给出 NJU shortfall 文案",
        ).toBe(true);

        const frozenFactsMatch = await createManagedMatch(pool, fixture, "r1-frozen-facts");
        await submitLineup(database, {
          matchId: frozenFactsMatch,
          entryId: entryAId,
          source: "participant",
          submittedBy: null,
          starterIds: lineupA.starters,
          substituteIds: [],
        });
      } finally {
        client.release();
      }
    }

    // S13 并发 start：行锁串行化，恰好一个事务成功、一个确定性失败。
    {
      const mcMatch = await createManagedMatch(pool, fixture, "r1-mc");
      const mcRosterA = (
        await submitLineup(database, {
          matchId: mcMatch,
          entryId: entryAId,
          source: "participant",
          submittedBy: null,
          starterIds: lineupA.starters,
          substituteIds: [],
        })
      ).rosterId;
      const mcRosterB = (
        await submitLineup(database, {
          matchId: mcMatch,
          entryId: entryBId,
          source: "participant",
          submittedBy: null,
          starterIds: lineupB.starters,
          substituteIds: [],
        })
      ).rosterId;
      await database.transaction((tx) =>
        confirmMatchRosterInTx(tx, { rosterId: mcRosterA, actorId: ACTOR }),
      );
      await database.transaction((tx) =>
        confirmMatchRosterInTx(tx, { rosterId: mcRosterB, actorId: ACTOR }),
      );

      const results = await Promise.allSettled([
        database.transaction((tx) =>
          applyMatchStatusTransitionInTx(tx, {
            matchId: mcMatch,
            nextStatus: "in_progress",
            actorId: ACTOR_A,
          }),
        ),
        database.transaction((tx) =>
          applyMatchStatusTransitionInTx(tx, {
            matchId: mcMatch,
            nextStatus: "in_progress",
            actorId: ACTOR_B,
          }),
        ),
      ]);
      const fulfilled = results.filter(
        (r): r is PromiseFulfilledResult<MatchTransitionOutcome> => r.status === "fulfilled",
      );
      expect(fulfilled.length === 1, "S13 并发 start 必须恰好一个成功").toBe(true);
      const rejectedReason = results.find(
        (r): r is PromiseRejectedResult => r.status === "rejected",
      )!.reason;
      expect(
        rejectedReason instanceof AppError &&
          rejectedReason.code === ErrorCode.MATCH_INVALID_TRANSITION,
        `S13 失败方必须是确定性的状态机拒绝，实际 ${String(rejectedReason)}`,
      ).toBe(true);

      const client = await pool.connect();
      try {
        expect(
          (await countAudit(client, mcMatch, "match.start")) === 1,
          "S13 只能产生一条 match.start 审计",
        ).toBe(true);
        expect((await countRosters(client, mcMatch)) === 2, "S13 不得产生重复 roster 行").toBe(
          true,
        );
        const statusRow = await client.query<{ status: string }>(
          `SELECT status FROM matches WHERE id = $1`,
          [mcMatch],
        );
        expect(statusRow.rows[0]!.status === "in_progress", "S13 比赛应处于 in_progress").toBe(
          true,
        );
      } finally {
        client.release();
      }
    }

    console.log("G1 roster safety integration suite passed.");
  } finally {
    if (defaultFixture) await cleanupFixture(pool, defaultFixture);
    if (fixture) await cleanupFixture(pool, fixture);
    await pool.end();
  }
}

async function countAuditById(client: PoolClient, rosterId: string): Promise<number> {
  const result = await client.query<{ count: string }>(
    `SELECT COUNT(*)::text AS count FROM audit_logs WHERE target_id = $1 AND target_type = 'match_roster' AND action = 'match.roster.confirm'`,
    [rosterId],
  );
  return Number(result.rows[0]?.count ?? "0");
}

describe("Major roster safety PostgreSQL invariants", () => {
  it("keeps starting lineups canonical, confirmed, and idempotent", async () => {
    await main();
  });
});
