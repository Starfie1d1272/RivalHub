import { reviewCompetitionEntryWorkflowInTx as reviewCompetitionEntryInTx } from "../../../src/lib/registration/review-entry";
import { loadSeasonWorkspaceOverview } from "@/lib/admin/season-workspace/overview";
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool, type PoolClient } from "pg";
import { describe, expect, it } from "vitest";
import * as schema from "../../../src/db/schema";
import {
  selectMajorEntrantsAndSyncRostersInTx,
  lockMajorPrestartEntrantsInTx,
} from "../../../src/lib/major/prestart-entrants";
import { requestCompetitionEntryRosterChangeInTx } from "../../../src/lib/competition-entries/roster-change";
import { rollbackMajorPrestartEntrantsInTx } from "../../../src/lib/major/prestart-rollback";
import { loadMajorPrestartPageData } from "../../../src/lib/admin/season-workspace/major-prestart";
import { submitCompetitionEntryInTx } from "../../../src/lib/competition-entries/commands";
import {
  getTeamRegistrationProgress,
  getTeamRegistrationReview,
  normalizeTeamRegistrationReviewQuery,
} from "../../../src/lib/registrations/admin-review";
import { AppError, ErrorCode } from "../../../src/lib/errors";
import { checkStandardMajorCapabilities } from "../../../src/lib/competition/definition";
import { createMajorDefaultCapabilities } from "../../../src/lib/competition/templates";
import { createPerfectWorldRankOrder } from "../../../src/lib/config/perfect-world";
import { localDatabaseUrl, testSteam64 } from "./harness/database";

const databaseUrl = localDatabaseUrl();
const ACTOR = "issue-368-3b-local-admin";
const NJU_CODE = "4132010284";
const COMPETITIVE_PROFILE = {
  platform: "perfect_world",
  currentSeasonKey: "issue-368-3b-current",
  previousSeasonKey: "issue-368-3b-previous",
  rankOrder: createPerfectWorldRankOrder(),
} as const;

type Database = ReturnType<typeof drizzle<typeof schema>>;

interface EntryFixture {
  entryId: string;
  revisionId: string;
  userIds: string[];
}

interface SelectionFixture {
  seasonId: string;
  entryA: EntryFixture;
  entryB: EntryFixture;
  entryC: EntryFixture;
  allUserIds: string[];
}

interface FullFreezeFixture {
  seasonId: string;
  entries: EntryFixture[];
  allUserIds: string[];
}

async function insertApprovedRevision(
  client: PoolClient,
  entry: EntryFixture,
  revisionId: string,
  revisionNumber: number,
  memberUserIds: readonly string[],
): Promise<void> {
  await client.query(
    `INSERT INTO competition_entry_roster_revisions (id, entry_id, revision_number, status, created_by, approved_at)
     VALUES ($1, $2, $3, 'approved', $4, now())`,
    [revisionId, entry.entryId, revisionNumber, ACTOR],
  );
  for (const [index, userId] of memberUserIds.entries()) {
    const participant = await client.query<{ id: string }>(
      "SELECT id FROM competition_entry_participants WHERE entry_id = $1 AND user_id = $2",
      [entry.entryId, userId],
    );
    if (!participant.rows[0])
      throw new Error(`fixture participant missing for ${entry.entryId}/${userId}`);
    await client.query(
      `INSERT INTO competition_entry_roster_members (revision_id, participant_id, user_id, is_primary_starter)
       VALUES ($1, $2, $3, $4)`,
      [revisionId, participant.rows[0].id, userId, index < 5],
    );
  }
}

async function insertApprovedEntry(
  client: PoolClient,
  seasonId: string,
  entry: EntryFixture,
  name: string,
  memberUserIds: readonly string[],
): Promise<void> {
  await client.query(
    `INSERT INTO competition_entries (
       id, competition_id, source, name, logo_url, representative_user_id, perfect_team_id,
       current_roster_revision_id, approved_roster_revision_id, registration_status,
       submitted_at, reviewed_at
     ) VALUES ($1, $2, 'event_native', $3, $4, $5, $6, $7, $7, 'approved', now(), now())`,
    [
      entry.entryId,
      seasonId,
      name,
      `https://local.test/${entry.entryId}.png`,
      memberUserIds[0],
      `fixture-${entry.entryId}`,
      entry.revisionId,
    ],
  );
  await client.query(
    "INSERT INTO competition_entry_representative_changes (entry_id, from_user_id, to_user_id, changed_by_actor_id) VALUES ($1, NULL, $2, $3)",
    [entry.entryId, memberUserIds[0], ACTOR],
  );
  for (const userId of entry.userIds) {
    await client.query(
      `INSERT INTO competition_entry_participants (entry_id, user_id, status, confirmed_at, invited_by_user_id)
       VALUES ($1, $2, 'confirmed', now(), $3)`,
      [entry.entryId, userId, memberUserIds[0]],
    );
  }
  await insertApprovedRevision(client, entry, entry.revisionId, 1, memberUserIds);
}

async function prepareFixture(pool: Pool): Promise<SelectionFixture> {
  const client = await pool.connect();
  const seasonId = randomUUID();
  const entryA: EntryFixture = {
    entryId: randomUUID(),
    revisionId: randomUUID(),
    userIds: Array.from({ length: 7 }, () => randomUUID()),
  };
  const entryB: EntryFixture = {
    entryId: randomUUID(),
    revisionId: randomUUID(),
    userIds: Array.from({ length: 6 }, () => randomUUID()),
  };
  const entryC: EntryFixture = {
    entryId: randomUUID(),
    revisionId: randomUUID(),
    userIds: [entryA.userIds[0]!, ...Array.from({ length: 4 }, () => randomUUID())],
  };
  const allUserIds = [...new Set([...entryA.userIds, ...entryB.userIds, ...entryC.userIds])];
  const capabilities = createMajorDefaultCapabilities();
  capabilities.teamRegistrationConfig.competitiveProfile = {
    ...COMPETITIVE_PROFILE,
    rankOrder: [...COMPETITIVE_PROFILE.rankOrder],
  };

  try {
    await client.query("BEGIN");
    await client.query(
      `INSERT INTO seasons (
        id, slug, name, kind, competition_template, status, registration_mode, has_captain_voting, has_draft,
        stage_plan, registration_config, team_registration_config, affiliation_rules,
        min_team_size, max_team_size, starter_count, positions,
        registration_opens_at, registration_opened_at, registration_closes_at
      ) VALUES ($1, $2, 'Issue 368 3B Selection', 'Major', 'major', 'registration', $3, $4, $5, $6::json, $7::json, $8::json, $9::json, $10, $11, $12, $13::text[], $14, $15, $16)`,
      [
        seasonId,
        `local-issue-368-3b-${seasonId}`,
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
        new Date(Date.now() - 60 * 60 * 1000),
        new Date(Date.now() - 60 * 60 * 1000),
        new Date(Date.now() + 24 * 60 * 60 * 1000),
      ],
    );
    for (const [index, userId] of allUserIds.entries()) {
      await client.query(
        `INSERT INTO users (
           id, email, email_verified_at, display_name, perfect_name, steam64, qq
         ) VALUES ($1, $2, now(), $3, $4, $5, $6)`,
        [
          userId,
          `issue-368-3b-${index}-${seasonId}@local.test`,
          `3B Player ${index}`,
          `3B Perfect ${index}`,
          testSteam64(userId),
          String(10000000 + index),
        ],
      );
      await client.query(
        `INSERT INTO competitive_rank_facts (user_id, platform, kind, platform_season_key, rank, rating)
         VALUES
           ($1, $2, 'historical_peak', NULL, 'A', 1000),
           ($1, $2, 'season_peak', $3, 'A', 1000),
           ($1, $2, 'season_peak', $4, 'A', 1000)`,
        [
          userId,
          COMPETITIVE_PROFILE.platform,
          COMPETITIVE_PROFILE.previousSeasonKey,
          COMPETITIVE_PROFILE.currentSeasonKey,
        ],
      );
      await client.query(
        `INSERT INTO education_verifications (user_id, institution_id, academic_status, evidence_type, status, reviewed_by, reviewed_at)
         SELECT $1, i.id, 'enrolled', 'manual_other', 'approved', $2, now()
         FROM institutions i WHERE i.moe_institution_code = $3`,
        [userId, ACTOR, NJU_CODE],
      );
    }
    const educationCount = await client.query<{ count: string }>(
      "SELECT count(*)::text AS count FROM education_verifications WHERE user_id = ANY($1::uuid[])",
      [allUserIds],
    );
    if (Number(educationCount.rows[0]?.count) !== allUserIds.length) {
      throw new Error("fixture requires the seeded NJU institution directory");
    }
    await insertApprovedEntry(client, seasonId, entryA, "Entry Alpha", entryA.userIds.slice(0, 5));
    await insertApprovedEntry(client, seasonId, entryB, "Entry Beta", entryB.userIds.slice(0, 5));
    await insertApprovedEntry(client, seasonId, entryC, "Entry Duplicate", entryC.userIds);
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
  return { seasonId, entryA, entryB, entryC, allUserIds };
}

async function prepareFullFreezeFixture(pool: Pool): Promise<FullFreezeFixture> {
  const client = await pool.connect();
  const seasonId = randomUUID();
  const capabilities = createMajorDefaultCapabilities();
  capabilities.teamRegistrationConfig.competitiveProfile = {
    ...COMPETITIVE_PROFILE,
    rankOrder: [...COMPETITIVE_PROFILE.rankOrder],
  };
  const entrantCapacity = checkStandardMajorCapabilities(capabilities).entrantCapacity;
  const entries = Array.from({ length: entrantCapacity }, () => ({
    entryId: randomUUID(),
    revisionId: randomUUID(),
    userIds: Array.from({ length: capabilities.minTeamSize }, () => randomUUID()),
  }));
  const allUserIds = entries.flatMap((entry) => entry.userIds);

  try {
    await client.query("BEGIN");
    await client.query(
      `INSERT INTO seasons (
        id, slug, name, kind, competition_template, status, registration_mode, has_captain_voting, has_draft,
        stage_plan, registration_config, team_registration_config, affiliation_rules,
        min_team_size, max_team_size, starter_count, positions
      ) VALUES ($1, $2, 'Issue 368 3B Full Freeze', 'Major', 'major', 'registration', $3, $4, $5, $6::json, $7::json, $8::json, $9::json, $10, $11, $12, $13::text[])`,
      [
        seasonId,
        `local-issue-368-3b-freeze-${seasonId}`,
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
    for (const [index, userId] of allUserIds.entries()) {
      await client.query(
        `INSERT INTO users (
           id, email, email_verified_at, display_name, perfect_name, steam64, qq
         ) VALUES ($1, $2, now(), $3, $4, $5, $6)`,
        [
          userId,
          `issue-368-3b-freeze-${index}-${seasonId}@local.test`,
          `3B Freeze Player ${index}`,
          `3B Freeze Perfect ${index}`,
          testSteam64(userId),
          String(20000000 + index),
        ],
      );
      await client.query(
        `INSERT INTO competitive_rank_facts (user_id, platform, kind, platform_season_key, rank, rating)
         VALUES
           ($1, $2, 'historical_peak', NULL, 'A', 1000),
           ($1, $2, 'season_peak', $3, 'A', 1000),
           ($1, $2, 'season_peak', $4, 'A', 1000)`,
        [
          userId,
          COMPETITIVE_PROFILE.platform,
          COMPETITIVE_PROFILE.previousSeasonKey,
          COMPETITIVE_PROFILE.currentSeasonKey,
        ],
      );
      await client.query(
        `INSERT INTO education_verifications (user_id, institution_id, academic_status, evidence_type, status, reviewed_by, reviewed_at)
         SELECT $1, i.id, 'enrolled', 'manual_other', 'approved', $2, now()
         FROM institutions i WHERE i.moe_institution_code = $3`,
        [userId, ACTOR, NJU_CODE],
      );
    }
    const educationCount = await client.query<{ count: string }>(
      "SELECT count(*)::text AS count FROM education_verifications WHERE user_id = ANY($1::uuid[])",
      [allUserIds],
    );
    if (Number(educationCount.rows[0]?.count) !== allUserIds.length) {
      throw new Error("fixture requires the seeded NJU institution directory");
    }
    for (const [index, entry] of entries.entries()) {
      await insertApprovedEntry(client, seasonId, entry, `Freeze Entry ${index}`, entry.userIds);
    }
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
  return { seasonId, entries, allUserIds };
}

async function readRoster(
  pool: Pool,
  entryId: string,
): Promise<{
  status: string;
  source: string | null;
  members: number;
  primary: number;
  missingEducation: number;
} | null> {
  const result = await pool.query<{
    status: string;
    source: string | null;
    members: number;
    primary: number;
    missingEducation: number;
  }>(
    `SELECT er.status, er.source_roster_revision_id AS source,
            count(erm.id)::int AS members,
            count(erm.id) FILTER (WHERE erm.is_primary_starter)::int AS primary,
            count(erm.id) FILTER (WHERE erm.education_verification_id IS NULL)::int AS "missingEducation"
     FROM event_rosters er
     LEFT JOIN event_roster_members erm ON erm.event_roster_id = er.id
     WHERE er.entry_id = $1
     GROUP BY er.id`,
    [entryId],
  );
  return result.rows[0] ?? null;
}

async function readRosterMembers(
  pool: Pool,
  entryId: string,
): Promise<Array<{ userId: string; primary: boolean; educationVerificationId: string | null }>> {
  const result = await pool.query<{
    userId: string;
    primary: boolean;
    educationVerificationId: string | null;
  }>(
    `SELECT user_id AS "userId", is_primary_starter AS primary, education_verification_id AS "educationVerificationId"
     FROM event_roster_members
     WHERE event_roster_id = (SELECT id FROM event_rosters WHERE entry_id = $1)
     ORDER BY user_id`,
    [entryId],
  );
  return result.rows;
}

async function readCounts(
  pool: Pool,
  fixture: SelectionFixture,
): Promise<{ entrants: number; cRosters: number; auditSelection: number; auditReconcile: number }> {
  const result = await pool.query<{
    entrants: string;
    cRosters: string;
    auditSelection: string;
    auditReconcile: string;
  }>(
    `SELECT
       (SELECT count(*)::text FROM major_tournament_entrants WHERE season_id = $1) AS entrants,
       (SELECT count(*)::text FROM event_rosters WHERE entry_id = $2) AS "cRosters",
       (SELECT count(*)::text FROM audit_logs WHERE season_id = $1 AND action = 'major_prestart.select_entrants') AS "auditSelection",
       (SELECT count(*)::text FROM audit_logs WHERE season_id = $1 AND action = 'major_prestart.reconcile_roster') AS "auditReconcile"`,
    [fixture.seasonId, fixture.entryC.entryId],
  );
  const row = result.rows[0]!;
  return {
    entrants: Number(row.entrants),
    cRosters: Number(row.cRosters),
    auditSelection: Number(row.auditSelection),
    auditReconcile: Number(row.auditReconcile),
  };
}

async function prepareSubmittedRosterChange(
  database: Database,
  entry: EntryFixture,
  memberUserIds: readonly string[],
  primaryStarterUserIds: readonly string[] = memberUserIds,
): Promise<string> {
  return database.transaction(async (tx) => {
    await requestCompetitionEntryRosterChangeInTx(tx, {
      entryId: entry.entryId,
      representativeUserId: entry.userIds[0]!,
      actorId: ACTOR,
    });
    const [currentEntry] = await tx
      .select({ currentRosterRevisionId: schema.competitionEntries.currentRosterRevisionId })
      .from(schema.competitionEntries)
      .where(eq(schema.competitionEntries.id, entry.entryId));
    if (!currentEntry)
      throw new Error(`fixture entry missing after roster change request: ${entry.entryId}`);
    const revisionId = currentEntry.currentRosterRevisionId;
    const participants = await tx
      .select({
        id: schema.competitionEntryParticipants.id,
        userId: schema.competitionEntryParticipants.userId,
      })
      .from(schema.competitionEntryParticipants)
      .where(eq(schema.competitionEntryParticipants.entryId, entry.entryId));
    const participantByUserId = new Map(
      participants.map((participant) => [participant.userId, participant.id]),
    );
    await tx
      .delete(schema.competitionEntryRosterMembers)
      .where(eq(schema.competitionEntryRosterMembers.revisionId, revisionId));
    await tx.insert(schema.competitionEntryRosterMembers).values(
      memberUserIds.map((userId) => {
        const participantId = participantByUserId.get(userId);
        if (!participantId)
          throw new Error(`fixture participant missing for ${entry.entryId}/${userId}`);
        return {
          revisionId,
          participantId,
          userId,
          isPrimaryStarter: primaryStarterUserIds.includes(userId),
        };
      }),
    );
    await submitCompetitionEntryInTx(tx, {
      entryId: entry.entryId,
      userId: entry.userIds[0]!,
      actorId: ACTOR,
    });
    return revisionId;
  });
}

async function approveSubmittedRosterChange(database: Database, entryId: string): Promise<void> {
  await database.transaction((tx) =>
    reviewCompetitionEntryInTx(tx, {
      entryId,
      decision: "approved",
      actorId: ACTOR,
    }),
  );
}

async function cleanup(pool: Pool, fixture: SelectionFixture): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SET LOCAL session_replication_role = replica");
    await client.query("DELETE FROM audit_logs WHERE season_id = $1", [fixture.seasonId]);
    await client.query("DELETE FROM major_seed_recommendation_snapshots WHERE season_id = $1", [
      fixture.seasonId,
    ]);
    await client.query("DELETE FROM major_tournament_seeds WHERE season_id = $1", [
      fixture.seasonId,
    ]);
    await client.query("DELETE FROM major_tournament_entrants WHERE season_id = $1", [
      fixture.seasonId,
    ]);
    await client.query("DELETE FROM major_prestart_states WHERE season_id = $1", [
      fixture.seasonId,
    ]);
    await client.query(
      "DELETE FROM event_roster_members WHERE event_roster_id IN (SELECT id FROM event_rosters WHERE entry_id IN ($1,$2,$3))",
      [fixture.entryA.entryId, fixture.entryB.entryId, fixture.entryC.entryId],
    );
    await client.query("DELETE FROM event_rosters WHERE entry_id IN ($1,$2,$3)", [
      fixture.entryA.entryId,
      fixture.entryB.entryId,
      fixture.entryC.entryId,
    ]);
    await client.query("DELETE FROM competition_entry_submissions WHERE entry_id IN ($1,$2,$3)", [
      fixture.entryA.entryId,
      fixture.entryB.entryId,
      fixture.entryC.entryId,
    ]);
    await client.query(
      "DELETE FROM competition_entry_roster_members WHERE revision_id IN (SELECT id FROM competition_entry_roster_revisions WHERE entry_id IN ($1,$2,$3))",
      [fixture.entryA.entryId, fixture.entryB.entryId, fixture.entryC.entryId],
    );
    await client.query(
      "DELETE FROM competition_entry_roster_revisions WHERE entry_id IN ($1,$2,$3)",
      [fixture.entryA.entryId, fixture.entryB.entryId, fixture.entryC.entryId],
    );
    await client.query(
      "DELETE FROM competition_entry_representative_changes WHERE entry_id IN ($1,$2,$3)",
      [fixture.entryA.entryId, fixture.entryB.entryId, fixture.entryC.entryId],
    );
    await client.query("DELETE FROM competition_entry_participants WHERE entry_id IN ($1,$2,$3)", [
      fixture.entryA.entryId,
      fixture.entryB.entryId,
      fixture.entryC.entryId,
    ]);
    await client.query("DELETE FROM competition_entries WHERE id IN ($1,$2,$3)", [
      fixture.entryA.entryId,
      fixture.entryB.entryId,
      fixture.entryC.entryId,
    ]);
    await client.query("DELETE FROM competitive_rank_facts WHERE user_id = ANY($1::uuid[])", [
      fixture.allUserIds,
    ]);
    await client.query("DELETE FROM education_verifications WHERE user_id = ANY($1::uuid[])", [
      fixture.allUserIds,
    ]);
    await client.query("DELETE FROM users WHERE id = ANY($1::uuid[])", [fixture.allUserIds]);
    await client.query("DELETE FROM seasons WHERE id = $1", [fixture.seasonId]);
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}

async function cleanupFullFreeze(pool: Pool, fixture: FullFreezeFixture): Promise<void> {
  const client = await pool.connect();
  const entryIds = fixture.entries.map((entry) => entry.entryId);
  try {
    await client.query("BEGIN");
    await client.query("SET LOCAL session_replication_role = replica");
    await client.query("DELETE FROM audit_logs WHERE season_id = $1", [fixture.seasonId]);
    await client.query("DELETE FROM major_seed_recommendation_snapshots WHERE season_id = $1", [
      fixture.seasonId,
    ]);
    await client.query("DELETE FROM major_tournament_seeds WHERE season_id = $1", [
      fixture.seasonId,
    ]);
    await client.query("DELETE FROM major_tournament_entrants WHERE season_id = $1", [
      fixture.seasonId,
    ]);
    await client.query("DELETE FROM major_prestart_states WHERE season_id = $1", [
      fixture.seasonId,
    ]);
    await client.query(
      "DELETE FROM event_roster_members WHERE event_roster_id IN (SELECT id FROM event_rosters WHERE entry_id = ANY($1::uuid[]))",
      [entryIds],
    );
    await client.query("DELETE FROM event_rosters WHERE entry_id = ANY($1::uuid[])", [entryIds]);
    await client.query(
      "DELETE FROM competition_entry_submissions WHERE entry_id = ANY($1::uuid[])",
      [entryIds],
    );
    await client.query(
      "DELETE FROM competition_entry_roster_members WHERE revision_id IN (SELECT id FROM competition_entry_roster_revisions WHERE entry_id = ANY($1::uuid[]))",
      [entryIds],
    );
    await client.query(
      "DELETE FROM competition_entry_roster_revisions WHERE entry_id = ANY($1::uuid[])",
      [entryIds],
    );
    await client.query(
      "DELETE FROM competition_entry_representative_changes WHERE entry_id = ANY($1::uuid[])",
      [entryIds],
    );
    await client.query(
      "DELETE FROM competition_entry_participants WHERE entry_id = ANY($1::uuid[])",
      [entryIds],
    );
    await client.query("DELETE FROM competition_entries WHERE id = ANY($1::uuid[])", [entryIds]);
    await client.query("DELETE FROM competitive_rank_facts WHERE user_id = ANY($1::uuid[])", [
      fixture.allUserIds,
    ]);
    await client.query("DELETE FROM education_verifications WHERE user_id = ANY($1::uuid[])", [
      fixture.allUserIds,
    ]);
    await client.query("DELETE FROM users WHERE id = ANY($1::uuid[])", [fixture.allUserIds]);
    await client.query("DELETE FROM seasons WHERE id = $1", [fixture.seasonId]);
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}

async function exerciseSelectionWorkflow(): Promise<void> {
  const pool = new Pool({ connectionString: databaseUrl, ssl: false, max: 4 });
  const database = drizzle(pool, { schema });
  let fixture: SelectionFixture | undefined;
  try {
    fixture = await prepareFixture(pool);

    const first = await database.transaction((tx) =>
      selectMajorEntrantsAndSyncRostersInTx(tx, {
        seasonId: fixture!.seasonId,
        competitionEntryIds: [fixture!.entryA.entryId],
        actorId: ACTOR,
      }),
    );
    expect(first).toMatchObject({ selectedCount: 1, synchronizedRosterCount: 1, changed: true });
    const firstRoster = await readRoster(pool, fixture.entryA.entryId);
    expect(firstRoster).toMatchObject({
      status: "confirmed",
      source: fixture.entryA.revisionId,
      members: 5,
      primary: 5,
      missingEducation: 0,
    });

    const retry = await database.transaction((tx) =>
      selectMajorEntrantsAndSyncRostersInTx(tx, {
        seasonId: fixture!.seasonId,
        competitionEntryIds: [fixture!.entryA.entryId],
        actorId: ACTOR,
      }),
    );
    expect(retry).toMatchObject({ selectedCount: 1, synchronizedRosterCount: 0, changed: false });

    const atomicError = await database
      .transaction((tx) =>
        selectMajorEntrantsAndSyncRostersInTx(tx, {
          seasonId: fixture!.seasonId,
          competitionEntryIds: [fixture!.entryA.entryId, fixture!.entryC.entryId],
          actorId: ACTOR,
        }),
      )
      .catch((error: unknown) => error);
    expect(atomicError).toMatchObject({ code: ErrorCode.VALIDATION_FAILED });
    expect((atomicError as AppError).message).toContain("重复选手");
    expect(await readCounts(pool, fixture)).toMatchObject({ entrants: 1, cRosters: 0 });

    const expanded = await database.transaction((tx) =>
      selectMajorEntrantsAndSyncRostersInTx(tx, {
        seasonId: fixture!.seasonId,
        competitionEntryIds: [fixture!.entryA.entryId, fixture!.entryB.entryId],
        actorId: ACTOR,
      }),
    );
    expect(expanded).toMatchObject({ selectedCount: 2, synchronizedRosterCount: 1, changed: true });
    expect(await readRoster(pool, fixture.entryB.entryId)).toMatchObject({
      status: "confirmed",
      source: fixture.entryB.revisionId,
      members: 5,
      primary: 5,
      missingEducation: 0,
    });

    const approvedA2Members = [
      fixture.entryA.userIds[0]!,
      fixture.entryA.userIds[1]!,
      fixture.entryA.userIds[2]!,
      fixture.entryA.userIds[3]!,
      fixture.entryA.userIds[5]!,
      fixture.entryA.userIds[6]!,
    ];
    const revisionA2 = await prepareSubmittedRosterChange(
      database,
      fixture.entryA,
      approvedA2Members,
      approvedA2Members.slice(0, 5),
    );
    await approveSubmittedRosterChange(database, fixture.entryA.entryId);
    expect(await readRoster(pool, fixture.entryA.entryId)).toMatchObject({
      status: "confirmed",
      source: revisionA2,
      members: 6,
      primary: 5,
      missingEducation: 0,
    });
    const rosterA2Members = await readRosterMembers(pool, fixture.entryA.entryId);
    expect(rosterA2Members.map((member) => member.userId)).toEqual([...approvedA2Members].sort());
    expect(
      rosterA2Members.filter((member) => member.primary).map((member) => member.userId),
    ).toEqual([...approvedA2Members.slice(0, 5)].sort());
    expect(rosterA2Members.every((member) => member.educationVerificationId !== null)).toBe(true);
    expect(rosterA2Members.some((member) => member.userId === fixture!.entryA.userIds[4])).toBe(
      false,
    );

    const lockError = await database
      .transaction((tx) =>
        lockMajorPrestartEntrantsInTx(tx, {
          seasonId: fixture!.seasonId,
          actorId: ACTOR,
        }),
      )
      .catch((error: unknown) => error);
    expect(lockError).toMatchObject({ code: ErrorCode.VALIDATION_FAILED });
    expect(await readRoster(pool, fixture.entryA.entryId)).toMatchObject({ status: "confirmed" });
    expect(await readRoster(pool, fixture.entryB.entryId)).toMatchObject({ status: "confirmed" });

    const finalSet = await database.transaction((tx) =>
      selectMajorEntrantsAndSyncRostersInTx(tx, {
        seasonId: fixture!.seasonId,
        competitionEntryIds: [fixture!.entryB.entryId],
        actorId: ACTOR,
      }),
    );
    expect(finalSet).toMatchObject({ selectedCount: 1, synchronizedRosterCount: 0, changed: true });

    const submittedB2Members = [
      fixture.entryB.userIds[0]!,
      fixture.entryB.userIds[1]!,
      fixture.entryB.userIds[2]!,
      fixture.entryB.userIds[3]!,
      fixture.entryB.userIds[5]!,
    ];
    const revisionB2 = await prepareSubmittedRosterChange(
      database,
      fixture.entryB,
      submittedB2Members,
    );
    const freezeClient = await pool.connect();
    try {
      await freezeClient.query(
        `UPDATE event_rosters SET status = 'frozen', confirmed_at = now(), confirmed_by = $2,
         frozen_at = now(), frozen_by = $2 WHERE entry_id = $1`,
        [fixture.entryB.entryId, ACTOR],
      );
    } finally {
      freezeClient.release();
    }
    const frozenError = await database
      .transaction((tx) =>
        reviewCompetitionEntryInTx(tx, {
          entryId: fixture!.entryB.entryId,
          decision: "approved",
          actorId: ACTOR,
        }),
      )
      .catch((error: unknown) => error);
    expect(frozenError).toMatchObject({ code: ErrorCode.SEASON_INVALID_STATUS });
    expect((frozenError as AppError).message).toContain("已冻结");
    expect(await readRoster(pool, fixture.entryB.entryId)).toMatchObject({
      status: "frozen",
      source: fixture.entryB.revisionId,
      members: 5,
      primary: 5,
      missingEducation: 0,
    });
    expect(
      (await readRosterMembers(pool, fixture.entryB.entryId)).map((member) => member.userId),
    ).toEqual([...fixture.entryB.userIds.slice(0, 5)].sort());
    expect(await readCounts(pool, fixture)).toMatchObject({
      entrants: 1,
      cRosters: 0,
      auditSelection: 3,
      auditReconcile: 1,
    });
    expect(revisionB2).not.toBe(fixture.entryB.revisionId);
    const rolledBackEntry = await pool.query<{
      registrationStatus: string;
      currentRosterRevisionId: string;
      approvedRosterRevisionId: string;
    }>(
      'SELECT registration_status AS "registrationStatus", current_roster_revision_id AS "currentRosterRevisionId", approved_roster_revision_id AS "approvedRosterRevisionId" FROM competition_entries WHERE id = $1',
      [fixture.entryB.entryId],
    );
    expect(rolledBackEntry.rows[0]).toMatchObject({
      registrationStatus: "submitted",
      currentRosterRevisionId: revisionB2,
      approvedRosterRevisionId: fixture.entryB.revisionId,
    });
    const rolledBackRevision = await pool.query<{ status: string; decision: string }>(
      `SELECT r.status, s.decision
       FROM competition_entry_roster_revisions r
       INNER JOIN competition_entry_submissions s ON s.roster_revision_id = r.id
       WHERE r.id = $1`,
      [revisionB2],
    );
    expect(rolledBackRevision.rows[0]).toEqual({ status: "submitted", decision: "submitted" });

    const removeFrozenError = await database
      .transaction((tx) =>
        selectMajorEntrantsAndSyncRostersInTx(tx, {
          seasonId: fixture!.seasonId,
          competitionEntryIds: [],
          actorId: ACTOR,
        }),
      )
      .catch((error: unknown) => error);
    expect(removeFrozenError).toMatchObject({ code: ErrorCode.SEASON_INVALID_STATUS });
    expect((removeFrozenError as AppError).message).toContain("冻结");
    expect(await readCounts(pool, fixture)).toMatchObject({
      entrants: 1,
      cRosters: 0,
      auditSelection: 3,
      auditReconcile: 1,
    });
  } finally {
    if (fixture) await cleanup(pool, fixture);
    await pool.end();
  }
}

async function exerciseSuccessfulFreezeWorkflow(): Promise<void> {
  const pool = new Pool({ connectionString: databaseUrl, ssl: false, max: 4 });
  const database = drizzle(pool, { schema });
  let fixture: FullFreezeFixture | undefined;
  try {
    fixture = await prepareFullFreezeFixture(pool);
    const entryIds = fixture.entries.map((entry) => entry.entryId);

    const [season] = await database
      .select()
      .from(schema.seasons)
      .where(eq(schema.seasons.id, fixture.seasonId));
    if (!season) throw new Error("full freeze fixture season missing");
    const preview = await loadMajorPrestartPageData(season);
    expect(preview.management.approvedCandidates).toHaveLength(fixture.entries.length);
    expect(preview.management.strengthPreview.status).toBe("ready");
    expect(preview.management.strengthPreview.teams).toHaveLength(fixture.entries.length);
    expect(
      preview.management.strengthPreview.teams.every(
        (team) => team.available && team.starters.length === 5,
      ),
    ).toBe(true);
    expect(
      await pool.query(
        "SELECT count(*)::text AS count FROM major_seed_recommendation_snapshots WHERE season_id = $1",
        [fixture.seasonId],
      ),
    ).toMatchObject({ rows: [{ count: "0" }] });

    const selected = await database.transaction((tx) =>
      selectMajorEntrantsAndSyncRostersInTx(tx, {
        seasonId: fixture!.seasonId,
        competitionEntryIds: entryIds,
        actorId: ACTOR,
      }),
    );
    expect(selected).toMatchObject({
      selectedCount: fixture.entries.length,
      synchronizedRosterCount: fixture.entries.length,
      changed: true,
    });

    const beforeLock = await pool.query<{ total: string; confirmed: string }>(
      `SELECT count(*)::text AS total,
              count(*) FILTER (WHERE status = 'confirmed')::text AS confirmed
       FROM event_rosters WHERE entry_id = ANY($1::uuid[])`,
      [entryIds],
    );
    expect(beforeLock.rows[0]).toEqual({
      total: String(fixture.entries.length),
      confirmed: String(fixture.entries.length),
    });

    await pool.query(
      "UPDATE seasons SET roster_change_closes_at = now() + interval '1 day' WHERE id = $1",
      [fixture.seasonId],
    );
    await expect(
      database.transaction((tx) =>
        lockMajorPrestartEntrantsInTx(tx, {
          seasonId: fixture!.seasonId,
          actorId: ACTOR,
        }),
      ),
    ).rejects.toThrow("最终名单调整截止时间尚未到达");
    await pool.query(
      "UPDATE seasons SET roster_change_closes_at = now() - interval '1 second' WHERE id = $1",
      [fixture.seasonId],
    );

    const locked = await database.transaction((tx) =>
      lockMajorPrestartEntrantsInTx(tx, {
        seasonId: fixture!.seasonId,
        actorId: ACTOR,
      }),
    );
    expect(locked).toMatchObject({ entrantCount: fixture.entries.length, alreadyLocked: false });

    // Non-empty canonical freeze, then exercise only the started-event read branch.
    await pool.query("UPDATE seasons SET status='playing' WHERE id=$1", [fixture.seasonId]);
    try {
      const overview = await loadSeasonWorkspaceOverview(season.slug);
      expect(fixture.entries.length).toBeGreaterThan(0);
      expect(overview?.summary).toMatchObject({
        entrantCount: fixture.entries.length,
        frozenEntrantCount: fixture.entries.length,
      });
      expect(overview?.readiness).toBeNull();
      expect(overview?.prestartPhase).toBeNull();
      if (!overview) throw new Error("started frozen overview missing");
      const serialized = JSON.stringify(overview);
      expect(serialized).not.toContain(fixture.entries[0]!.userIds[0]);
      const frozenMembers = await pool.query<{ count: string }>(
        "select count(*)::text as count from event_roster_members m join event_rosters r on r.id=m.event_roster_id where r.entry_id=any($1::uuid[]) and r.status='frozen'",
        [entryIds],
      );
      expect(Number(frozenMembers.rows[0]!.count)).toBe(
        fixture.entries.reduce((n, entry) => n + entry.userIds.length, 0),
      );
      console.info(
        "ADMIN_FROZEN_OVERVIEW",
        JSON.stringify({
          entrants: fixture.entries.length,
          frozenEntrants: fixture.entries.length,
          members: Number(frozenMembers.rows[0]!.count),
          readiness: null,
          projectedBytes: Buffer.byteLength(serialized),
        }),
      );
    } finally {
      await pool.query("UPDATE seasons SET status=$2 WHERE id=$1", [
        fixture.seasonId,
        season.status,
      ]);
    }

    const state = await pool.query<{ lockedAt: Date | null; lockedBy: string | null }>(
      `SELECT entrants_locked_at AS "lockedAt", entrants_locked_by AS "lockedBy"
       FROM major_prestart_states WHERE season_id = $1`,
      [fixture.seasonId],
    );
    expect(state.rows[0]?.lockedAt).toBeInstanceOf(Date);
    expect(state.rows[0]?.lockedBy).toBe(ACTOR);
    const rosterState = await pool.query<{ total: string; frozen: string; complete: string }>(
      `SELECT count(*)::text AS total,
              count(*) FILTER (WHERE status = 'frozen')::text AS frozen,
              count(*) FILTER (WHERE status = 'frozen' AND confirmed_at IS NOT NULL AND confirmed_by IS NOT NULL AND frozen_at IS NOT NULL AND frozen_by IS NOT NULL)::text AS complete
       FROM event_rosters WHERE entry_id = ANY($1::uuid[])`,
      [entryIds],
    );
    expect(rosterState.rows[0]).toEqual({
      total: String(fixture.entries.length),
      frozen: String(fixture.entries.length),
      complete: String(fixture.entries.length),
    });
    const audit = await pool.query<{ count: string }>(
      "SELECT count(*)::text AS count FROM audit_logs WHERE season_id = $1 AND action = 'major_prestart.lock_entrants'",
      [fixture.seasonId],
    );
    expect(audit.rows[0]?.count).toBe("1");
    const snapshot = await pool.query<{
      version: string;
      frozenTeams: string;
      recommendations: string;
      starters: string;
      fingerprint: string;
    }>(
      `SELECT context->>'version' AS version,
              jsonb_array_length(context->'frozenTeams')::text AS "frozenTeams",
              jsonb_array_length(recommendations)::text AS recommendations,
              jsonb_array_length(recommendations->0->'starters')::text AS starters,
              entrant_set_fingerprint AS fingerprint
       FROM major_seed_recommendation_snapshots WHERE season_id = $1`,
      [fixture.seasonId],
    );
    expect(snapshot.rows).toHaveLength(1);
    expect(snapshot.rows[0]).toMatchObject({
      version: "1",
      frozenTeams: String(fixture.entries.length),
      recommendations: String(fixture.entries.length),
      starters: "5",
    });
    expect(snapshot.rows[0]?.fingerprint).toMatch(/^[a-f0-9]{64}$/);

    const retry = await database.transaction((tx) =>
      lockMajorPrestartEntrantsInTx(tx, {
        seasonId: fixture!.seasonId,
        actorId: ACTOR,
      }),
    );
    expect(retry).toMatchObject({ entrantCount: fixture.entries.length, alreadyLocked: true });
    const retryAudit = await pool.query<{ count: string }>(
      "SELECT count(*)::text AS count FROM audit_logs WHERE season_id = $1 AND action = 'major_prestart.lock_entrants'",
      [fixture.seasonId],
    );
    expect(retryAudit.rows[0]?.count).toBe("1");

    await pool.query(
      "UPDATE major_seed_recommendation_snapshots SET entrant_set_fingerprint = repeat('0', 64) WHERE season_id = $1",
      [fixture.seasonId],
    );
    const mismatch = await database
      .transaction((tx) =>
        lockMajorPrestartEntrantsInTx(tx, {
          seasonId: fixture!.seasonId,
          actorId: ACTOR,
        }),
      )
      .catch((caught: unknown) => caught);
    expect(mismatch).toMatchObject({ code: ErrorCode.INTERNAL_ERROR });
    const snapshotCount = await pool.query<{ count: string }>(
      "SELECT count(*)::text AS count FROM major_seed_recommendation_snapshots WHERE season_id = $1",
      [fixture.seasonId],
    );
    expect(snapshotCount.rows[0]?.count).toBe("1");
  } finally {
    if (fixture) await cleanupFullFreeze(pool, fixture);
    await pool.end();
  }
}

describe("Major prestart final Entry selection", () => {
  it("classifies the current self-change draft separately from remediation in the review and progress read models", async () => {
    const pool = new Pool({ connectionString: databaseUrl, ssl: false, max: 4 });
    let fixture: SelectionFixture | undefined;
    try {
      fixture = await prepareFixture(pool);
      const client = await pool.connect();
      const revisionId = randomUUID();
      try {
        await client.query("BEGIN");
        await client.query(
          `INSERT INTO competition_entry_roster_revisions (id, entry_id, revision_number, status, origin, created_by) VALUES ($1, $2, 2, 'draft', 'self_roster_change', $3)`,
          [revisionId, fixture.entryA.entryId, ACTOR],
        );
        await client.query(
          `INSERT INTO competition_entry_roster_members (revision_id, participant_id, user_id, is_primary_starter) SELECT $1, participant_id, user_id, is_primary_starter FROM competition_entry_roster_members WHERE revision_id = $2`,
          [revisionId, fixture.entryA.revisionId],
        );
        await client.query(
          `UPDATE competition_entries SET current_roster_revision_id = $1, registration_status = 'changes_requested' WHERE id = $2`,
          [revisionId, fixture.entryA.entryId],
        );
        const remediationId = randomUUID();
        await client.query(
          `INSERT INTO competition_entry_roster_revisions (id, entry_id, revision_number, status, origin, created_by) VALUES ($1, $2, 2, 'draft', 'admin_remediation', $3)`,
          [remediationId, fixture.entryB.entryId, ACTOR],
        );
        await client.query(
          `UPDATE competition_entries SET current_roster_revision_id = $1, registration_status = 'changes_requested', review_reason = '补充材料' WHERE id = $2`,
          [remediationId, fixture.entryB.entryId],
        );
        await client.query("COMMIT");
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      } finally {
        client.release();
      }
      const [season] = await drizzle(pool, { schema })
        .select()
        .from(schema.seasons)
        .where(eq(schema.seasons.id, fixture.seasonId));
      const attention = await getTeamRegistrationReview(
        season!,
        normalizeTeamRegistrationReviewQuery({}),
      );
      expect(attention.rows.find((row) => row.id === fixture!.entryA.entryId)).toMatchObject({
        revisionOrigin: "self_roster_change",
        revisionStatus: "draft",
        status: "changes_requested",
      });
      const drafts = await getTeamRegistrationReview(
        season!,
        normalizeTeamRegistrationReviewQuery({ status: "self_change_draft" }),
      );
      expect(drafts.rows.map((row) => row.id)).toEqual([fixture.entryA.entryId]);
      const remediation = await getTeamRegistrationReview(
        season!,
        normalizeTeamRegistrationReviewQuery({ status: "changes_requested" }),
      );
      expect(remediation.rows.map((row) => row.id)).toEqual([fixture.entryB.entryId]);
      expect(remediation.rows[0]).toMatchObject({
        revisionOrigin: "admin_remediation",
        reviewReason: "补充材料",
      });
      const phaseClosed = await getTeamRegistrationReview(
        {
          ...season!,
          registrationClosesAt: new Date(0),
          rosterChangeClosesAt: new Date(Date.now() + 86400000),
        },
        normalizeTeamRegistrationReviewQuery({ status: "self_change_draft" }),
      );
      expect(phaseClosed.rows[0]).toMatchObject({
        rosterChangeWindowOpen: false,
        rosterChangeDeadlinePassed: false,
      });
      const expired = await getTeamRegistrationReview(
        { ...season!, rosterChangeClosesAt: new Date(0) },
        normalizeTeamRegistrationReviewQuery({ status: "self_change_draft" }),
      );
      expect(expired.rows[0]).toMatchObject({
        rosterChangeWindowOpen: false,
        rosterChangeDeadlinePassed: true,
      });
      const progress = await getTeamRegistrationProgress(season!);
      expect(progress.summary).toMatchObject({ selfChangeDraft: 1, changesRequested: 1 });
      await pool.query(
        `UPDATE competition_entry_roster_revisions SET status = 'submitted' WHERE id = $1`,
        [revisionId],
      );
      await pool.query(
        `UPDATE competition_entries SET registration_status = 'submitted' WHERE id = $1`,
        [fixture.entryA.entryId],
      );
      const submitted = await getTeamRegistrationReview(
        season!,
        normalizeTeamRegistrationReviewQuery({ status: "submitted" }),
      );
      expect(submitted.rows.map((row) => row.id)).toEqual([fixture.entryA.entryId]);
      expect((await getTeamRegistrationProgress(season!)).summary).toMatchObject({
        selfChangeDraft: 0,
        submitted: 1,
      });
    } finally {
      if (fixture) await cleanup(pool, fixture);
      await pool.end();
    }
  });

  it("ranks the current entrant roster during correction and includes it in the default attention queue", async () => {
    const pool = new Pool({ connectionString: databaseUrl, ssl: false, max: 4 });
    const database = drizzle(pool, { schema });
    let fixture: SelectionFixture | undefined;
    try {
      fixture = await prepareFixture(pool);
      await database.transaction((tx) =>
        selectMajorEntrantsAndSyncRostersInTx(tx, {
          seasonId: fixture!.seasonId,
          competitionEntryIds: [fixture!.entryB.entryId],
          actorId: ACTOR,
        }),
      );
      const members = [...fixture.entryB.userIds.slice(0, 4), fixture.entryB.userIds[5]!];
      await prepareSubmittedRosterChange(database, fixture.entryB, members);
      await database.transaction((tx) =>
        reviewCompetitionEntryInTx(tx, {
          entryId: fixture!.entryB.entryId,
          decision: "changes_requested",
          reason: "补充资料",
          actorId: ACTOR,
        }),
      );
      const [season] = await database
        .select()
        .from(schema.seasons)
        .where(eq(schema.seasons.id, fixture.seasonId));
      const preview = await loadMajorPrestartPageData(season!);
      expect(preview.management.mainEventStrengthPreview.teams).toHaveLength(1);
      expect(preview.management.mainEventStrengthPreview.teams[0]).toMatchObject({
        teamId: fixture.entryB.entryId,
        recommendationRank: 1,
        available: true,
      });
      expect(
        preview.management.mainEventStrengthPreview.teams[0]!.starters.map(
          (member) => member.userId,
        ).sort(),
      ).toEqual([...members].sort());
      expect(
        preview.management.rankingRoster
          .findLast((row) => row.entryId === fixture!.entryB.entryId)!
          .members.map((member) => member.userId)
          .sort(),
      ).toEqual([...members].sort());
      const attention = await getTeamRegistrationReview(
        season!,
        normalizeTeamRegistrationReviewQuery({}),
      );
      expect(
        attention.rows.some(
          (row) => row.id === fixture!.entryB.entryId && row.status === "changes_requested",
        ),
      ).toBe(true);
      const submitted = await getTeamRegistrationReview(
        season!,
        normalizeTeamRegistrationReviewQuery({ status: "submitted" }),
      );
      expect(submitted.rows).toEqual([]);
      expect(await readRoster(pool, fixture.entryB.entryId)).toMatchObject({
        source: fixture.entryB.revisionId,
      });
    } finally {
      if (fixture) await cleanup(pool, fixture);
      await pool.end();
    }
  });

  it("materializes the approved roster, keeps selection atomic, reconciles new approvals, and fails closed after freeze", async () => {
    await exerciseSelectionWorkflow();
  });

  it("locks exactly the canonical capacity in PostgreSQL and is idempotent", async () => {
    await exerciseSuccessfulFreezeWorkflow();
  });

  it("undoes a pre-seed freeze atomically, reopens the change window and rebuilds the next snapshot", async () => {
    const pool = new Pool({ connectionString: databaseUrl, ssl: false, max: 4 });
    const database = drizzle(pool, { schema });
    let fixture: FullFreezeFixture | undefined;
    try {
      fixture = await prepareFullFreezeFixture(pool);
      const entryIds = fixture.entries.map((entry) => entry.entryId);
      await database.transaction((tx) =>
        selectMajorEntrantsAndSyncRostersInTx(tx, {
          seasonId: fixture!.seasonId,
          competitionEntryIds: entryIds,
          actorId: ACTOR,
        }),
      );
      await pool.query(
        "UPDATE seasons SET roster_change_closes_at = now() - interval '1 second' WHERE id = $1",
        [fixture.seasonId],
      );
      await database.transaction((tx) =>
        lockMajorPrestartEntrantsInTx(tx, {
          seasonId: fixture!.seasonId,
          actorId: ACTOR,
        }),
      );
      const firstSnapshot = await pool.query<{ id: string }>(
        "SELECT id FROM major_seed_recommendation_snapshots WHERE season_id = $1",
        [fixture.seasonId],
      );
      expect(firstSnapshot.rows).toHaveLength(1);

      // DB immutability is preserved outside the guarded admin transaction.
      await expect(
        pool.query(
          "UPDATE event_rosters SET status = 'confirmed', frozen_at = NULL, frozen_by = NULL WHERE entry_id = $1",
          [entryIds[0]],
        ),
      ).rejects.toThrow(/frozen event roster/);

      const reopenUntil = new Date(Date.now() + 60 * 60 * 1000);
      const restored = await database.transaction((tx) =>
        rollbackMajorPrestartEntrantsInTx(tx, {
          seasonId: fixture!.seasonId,
          actorId: ACTOR,
          reason: "管理员修正遗漏参赛成员",
          reopenUntil,
        }),
      );
      expect(restored.reopenedRosterCount).toBe(entryIds.length);
      const afterRollback = await pool.query<{
        locked: Date | null;
        newDeadline: Date;
        confirmed: string;
        frozen: string;
        snapshots: string;
        audits: string;
      }>(
        `SELECT (SELECT entrants_locked_at FROM major_prestart_states WHERE season_id=$1) AS locked,
                (SELECT roster_change_closes_at FROM seasons WHERE id=$1) AS "newDeadline",
                (SELECT count(*)::text FROM event_rosters WHERE entry_id = ANY($2::uuid[]) AND status='confirmed') AS confirmed,
                (SELECT count(*)::text FROM event_rosters WHERE entry_id = ANY($2::uuid[]) AND status='frozen') AS frozen,
                (SELECT count(*)::text FROM major_seed_recommendation_snapshots WHERE season_id=$1) AS snapshots,
                (SELECT count(*)::text FROM audit_logs WHERE season_id=$1 AND action='major_prestart.unlock_entrants') AS audits`,
        [fixture.seasonId, entryIds],
      );
      expect(afterRollback.rows[0]).toMatchObject({
        locked: null,
        newDeadline: reopenUntil,
        confirmed: String(entryIds.length),
        frozen: "0",
        snapshots: "0",
        audits: "1",
      });

      // Same official entrant set can be frozen again, but from a new snapshot.
      await pool.query(
        "UPDATE seasons SET roster_change_closes_at = now() - interval '1 second' WHERE id = $1",
        [fixture.seasonId],
      );
      const relocked = await database.transaction((tx) =>
        lockMajorPrestartEntrantsInTx(tx, {
          seasonId: fixture!.seasonId,
          actorId: ACTOR,
        }),
      );
      expect(relocked).toMatchObject({ alreadyLocked: false, entrantCount: entryIds.length });
      const nextSnapshot = await pool.query<{ id: string }>(
        "SELECT id FROM major_seed_recommendation_snapshots WHERE season_id = $1",
        [fixture.seasonId],
      );
      expect(nextSnapshot.rows).toHaveLength(1);
      expect(nextSnapshot.rows[0]?.id).not.toBe(firstSnapshot.rows[0]?.id);

      // Saved ranking makes this operation irrevocably unavailable.
      await pool.query(
        `INSERT INTO major_tournament_seeds (season_id, tournament_entrant_id, seed)
         SELECT $1, id, 1 FROM major_tournament_entrants
          WHERE season_id=$1 ORDER BY id LIMIT 1`,
        [fixture.seasonId],
      );
      const refused = await database
        .transaction((tx) =>
          rollbackMajorPrestartEntrantsInTx(tx, {
            seasonId: fixture!.seasonId,
            actorId: ACTOR,
            reason: "不应放行",
            reopenUntil: new Date(Date.now() + 60 * 60 * 1000),
          }),
        )
        .catch((error: unknown) => error);
      expect(refused).toMatchObject({ code: ErrorCode.SEASON_INVALID_STATUS });
    } finally {
      if (fixture) await cleanupFullFreeze(pool, fixture);
      await pool.end();
    }
  });

  it.each([
    ["missing strength evidence", "missing-evidence"],
    ["invalid rank mapping", "invalid-rank"],
    ["not exactly five primary starters", "primary-count"],
  ])("rolls back the entire unified freeze when there is %s", async (_label, variant) => {
    const pool = new Pool({ connectionString: databaseUrl, ssl: false, max: 4 });
    const database = drizzle(pool, { schema });
    let fixture: FullFreezeFixture | undefined;
    try {
      fixture = await prepareFullFreezeFixture(pool);
      const entryIds = fixture.entries.map((entry) => entry.entryId);
      await database.transaction((tx) =>
        selectMajorEntrantsAndSyncRostersInTx(tx, {
          seasonId: fixture!.seasonId,
          competitionEntryIds: entryIds,
          actorId: ACTOR,
        }),
      );
      const firstUserId = fixture.entries[0]!.userIds[0]!;
      if (variant === "missing-evidence") {
        await pool.query(
          "DELETE FROM competitive_rank_facts WHERE user_id = $1 AND kind = 'historical_peak'",
          [firstUserId],
        );
      } else if (variant === "invalid-rank") {
        await pool.query(
          "UPDATE competitive_rank_facts SET rank = 'not-in-policy' WHERE user_id = $1 AND kind = 'historical_peak'",
          [firstUserId],
        );
      } else {
        await pool.query(
          "UPDATE event_roster_members SET is_primary_starter = false WHERE event_roster_id = (SELECT id FROM event_rosters WHERE entry_id = $1) AND user_id = $2",
          [fixture.entries[0]!.entryId, firstUserId],
        );
      }

      const error = await database
        .transaction((tx) =>
          lockMajorPrestartEntrantsInTx(tx, {
            seasonId: fixture!.seasonId,
            actorId: ACTOR,
          }),
        )
        .catch((caught: unknown) => caught);
      expect(error).toMatchObject({ code: ErrorCode.VALIDATION_FAILED });

      const state = await pool.query<{ entrantsLockedAt: Date | null }>(
        'SELECT entrants_locked_at AS "entrantsLockedAt" FROM major_prestart_states WHERE season_id = $1',
        [fixture.seasonId],
      );
      expect(state.rows[0]?.entrantsLockedAt).toBeNull();
      const frozen = await pool.query<{ count: string }>(
        "SELECT count(*)::text AS count FROM event_rosters WHERE entry_id = ANY($1::uuid[]) AND status = 'frozen'",
        [entryIds],
      );
      expect(frozen.rows[0]?.count).toBe("0");
      const snapshots = await pool.query<{ count: string }>(
        "SELECT count(*)::text AS count FROM major_seed_recommendation_snapshots WHERE season_id = $1",
        [fixture.seasonId],
      );
      expect(snapshots.rows[0]?.count).toBe("0");
    } finally {
      if (fixture) await cleanupFullFreeze(pool, fixture);
      await pool.end();
    }
  });
});
