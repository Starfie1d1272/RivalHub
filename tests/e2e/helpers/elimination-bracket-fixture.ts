import { randomUUID } from "node:crypto";
import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import * as schema from "@/db/schema";
import { createMajorDefaultCapabilities } from "@/lib/competition/templates";
import { makeMajorRunSnapshotV4 } from "@/lib/major/run-snapshot";
import {
  createStageBracket,
  ensureResolvedBracketMatch,
  saveStageBracketState,
} from "@/lib/bracket";
import { assertLocalDatabaseUrl } from "../../../scripts/db/local-environment";

function makeTeamLogoDataUri(label: string, color: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="12" fill="${color}"/><text x="32" y="40" text-anchor="middle" font-family="sans-serif" font-size="24" font-weight="bold" fill="#ffffff">${label}</text></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

export interface EliminationBracketFixtures {
  major: {
    seasonId: string;
    slug: string;
    qf1MatchId: string;
    sf1MatchId: string;
  };
  rivals: {
    seasonId: string;
    slug: string;
    firstMatchId: string;
  };
}

export async function createEliminationBracketFixtures(
  userId: string,
): Promise<EliminationBracketFixtures> {
  const pool = new Pool({
    connectionString: assertLocalDatabaseUrl(process.env.DATABASE_URL),
    ssl: false,
  });
  const db = drizzle(pool, { schema });

  const majorSeasonId = randomUUID();
  const majorSlug = `e2e-major-bracket-${majorSeasonId.slice(0, 8)}`;
  const rivalsSeasonId = randomUUID();
  const rivalsSlug = `e2e-rivals-bracket-${rivalsSeasonId.slice(0, 8)}`;

  try {
    // ── 1. Major Playoff fixture (8 teams, QF 4/4 finished, SF 2/2 scheduled, Final + 3rd Place pending)
    const majorCap = createMajorDefaultCapabilities();
    await db.insert(schema.seasons).values({
      ...majorCap,
      id: majorSeasonId,
      slug: majorSlug,
      name: "E2E Major Playoff Bracket",
      kind: "Major",
      competitionTemplate: "major",
      status: "playing",
    });

    const [playoffRun] = await db
      .insert(schema.majorStageRuns)
      .values({
        seasonId: majorSeasonId,
        stageKey: "playoff",
        startedBy: "e2e-bracket-fixture",
        ruleSnapshot: makeMajorRunSnapshotV4({
          stagePlan: majorCap.stagePlan.map((s) => ({
            ...s,
            matchFormat: s.matchFormat!,
            finalFormat: s.finalFormat ?? null,
          })),
          rosterRules: { minTeamSize: 5, maxTeamSize: 9, starterCount: 5 },
          affiliationRules: [],
          competitiveProfile: null,
          frozenCompetitiveFacts: [],
          hasThirdPlaceMatch: true,
        }),
      })
      .returning();

    const majorEntryIds: string[] = [];
    const colors = ["#e67e22", "#3498db", "#2ecc71", "#9b59b6"];
    for (let seed = 1; seed <= 8; seed++) {
      const entryId = randomUUID();
      const revisionId = randomUUID();
      majorEntryIds.push(entryId);
      const logoUrl =
        seed % 2 === 1
          ? makeTeamLogoDataUri(String(seed), colors[(seed - 1) % colors.length]!)
          : null;
      await db.transaction(async (tx) => {
        await tx.insert(schema.competitionEntries).values({
          id: entryId,
          competitionId: majorSeasonId,
          source: "event_native",
          name: `Major Team 0${seed}`,
          logoUrl,
          formationOrder: seed,
          representativeUserId: userId,
          currentRosterRevisionId: revisionId,
          approvedRosterRevisionId: revisionId,
          registrationStatus: "approved",
        });
        await tx.insert(schema.competitionEntryRepresentativeChanges).values({
          entryId,
          toUserId: userId,
          changedByActorId: "e2e-bracket-fixture",
        });
        await tx.insert(schema.competitionEntryRosterRevisions).values({
          id: revisionId,
          entryId,
          revisionNumber: 1,
          status: "approved",
          approvedAt: new Date(),
          createdBy: "e2e-bracket-fixture",
        });
      });

      const [entrant] = await db
        .insert(schema.majorTournamentEntrants)
        .values({ seasonId: majorSeasonId, competitionEntryId: entryId })
        .returning();
      await db
        .insert(schema.majorTournamentSeeds)
        .values({ seasonId: majorSeasonId, tournamentEntrantId: entrant!.id, seed });
      await db.insert(schema.majorStageEntrants).values({
        seasonId: majorSeasonId,
        stageRunId: playoffRun!.id,
        tournamentEntrantId: entrant!.id,
        stageSeed: seed,
      });
    }

    const completedAt = new Date(Date.now() - 3_600_000);
    const scheduledAt = new Date(Date.now() + 3_600_000);
    const insertedMajorMatches = await db
      .insert(schema.matches)
      .values([
        {
          seasonId: majorSeasonId,
          majorStageRunId: playoffRun!.id,
          ownership: "major_stage",
          managedKey: "qf-1",
          stage: "playoff",
          entryRound: "quarterfinal",
          round: 1,
          entryAId: majorEntryIds[0]!,
          entryBId: majorEntryIds[7]!,
          format: "bo3",
          status: "finished",
          scoreA: 2,
          scoreB: 1,
          completedAt,
        },
        {
          seasonId: majorSeasonId,
          majorStageRunId: playoffRun!.id,
          ownership: "major_stage",
          managedKey: "qf-2",
          stage: "playoff",
          entryRound: "quarterfinal",
          round: 1,
          entryAId: majorEntryIds[3]!,
          entryBId: majorEntryIds[4]!,
          format: "bo3",
          status: "finished",
          scoreA: 2,
          scoreB: 0,
          completedAt,
        },
        {
          seasonId: majorSeasonId,
          majorStageRunId: playoffRun!.id,
          ownership: "major_stage",
          managedKey: "qf-3",
          stage: "playoff",
          entryRound: "quarterfinal",
          round: 1,
          entryAId: majorEntryIds[1]!,
          entryBId: majorEntryIds[6]!,
          format: "bo3",
          status: "finished",
          scoreA: 0,
          scoreB: 2,
          completedAt,
        },
        {
          seasonId: majorSeasonId,
          majorStageRunId: playoffRun!.id,
          ownership: "major_stage",
          managedKey: "qf-4",
          stage: "playoff",
          entryRound: "quarterfinal",
          round: 1,
          entryAId: majorEntryIds[2]!,
          entryBId: majorEntryIds[5]!,
          format: "bo3",
          status: "finished",
          scoreA: 2,
          scoreB: 1,
          completedAt,
        },
        {
          seasonId: majorSeasonId,
          majorStageRunId: playoffRun!.id,
          ownership: "major_stage",
          managedKey: "sf-1",
          stage: "playoff",
          entryRound: "semifinal",
          round: 2,
          entryAId: majorEntryIds[0]!,
          entryBId: majorEntryIds[3]!,
          format: "bo3",
          status: "scheduled",
          scheduledAt,
        },
        {
          seasonId: majorSeasonId,
          majorStageRunId: playoffRun!.id,
          ownership: "major_stage",
          managedKey: "sf-2",
          stage: "playoff",
          entryRound: "semifinal",
          round: 2,
          entryAId: majorEntryIds[6]!,
          entryBId: majorEntryIds[2]!,
          format: "bo3",
          status: "scheduled",
          scheduledAt,
        },
      ])
      .returning();

    const qf1MatchId = insertedMajorMatches.find((m) => m.managedKey === "qf-1")!.id;
    const sf1MatchId = insertedMajorMatches.find((m) => m.managedKey === "sf-1")!.id;

    // ── 2. Rivals Double-Elimination fixture (4 teams via real brackets-manager path)
    await db.insert(schema.seasons).values({
      id: rivalsSeasonId,
      slug: rivalsSlug,
      name: "E2E Rivals Double Elim",
      kind: "Rivals",
      competitionTemplate: "custom",
      status: "playing",
      stagePlan: [
        {
          key: "main",
          name: "Main Stage",
          type: "double_elim",
          teamCount: 4,
          advanceTiers: [],
          matchFormat: "bo3",
        },
      ],
    });

    const rivalsEntries: schema.CompetitionEntry[] = [];
    const rivalsNames = ["Rivals Alpha", "Rivals Bravo", "Rivals Charlie", "Rivals Delta"];
    for (let i = 0; i < rivalsNames.length; i++) {
      const entryId = randomUUID();
      const revisionId = randomUUID();
      const logoUrl = makeTeamLogoDataUri(`R${i + 1}`, colors[i % colors.length]!);
      const inserted = await db.transaction(async (tx) => {
        const [entry] = await tx
          .insert(schema.competitionEntries)
          .values({
            id: entryId,
            competitionId: rivalsSeasonId,
            source: "event_native",
            name: rivalsNames[i]!,
            logoUrl,
            formationOrder: i + 1,
            representativeUserId: userId,
            currentRosterRevisionId: revisionId,
            approvedRosterRevisionId: revisionId,
            registrationStatus: "approved",
          })
          .returning();
        await tx.insert(schema.competitionEntryRepresentativeChanges).values({
          entryId,
          toUserId: userId,
          changedByActorId: "e2e-bracket-fixture",
        });
        await tx.insert(schema.competitionEntryRosterRevisions).values({
          id: revisionId,
          entryId,
          revisionNumber: 1,
          status: "approved",
          approvedAt: new Date(),
          createdBy: "e2e-bracket-fixture",
        });
        return entry!;
      });
      rivalsEntries.push(inserted);
    }

    const { data: bracketState, resolvedMatches } = await createStageBracket(
      { key: "main", name: "Main Stage", type: "double_elim" },
      rivalsEntries,
    );
    await saveStageBracketState(db, rivalsSeasonId, "main", bracketState);
    for (const resolved of resolvedMatches) {
      await ensureResolvedBracketMatch(db, {
        seasonId: rivalsSeasonId,
        stageKey: "main",
        resolved,
        format: "bo3",
      });
    }
    const rivalsMatches = await db.query.matches.findMany({
      where: (m, { eq }) => eq(m.seasonId, rivalsSeasonId),
    });

    return {
      major: { seasonId: majorSeasonId, slug: majorSlug, qf1MatchId, sf1MatchId },
      rivals: { seasonId: rivalsSeasonId, slug: rivalsSlug, firstMatchId: rivalsMatches[0]!.id },
    };
  } finally {
    await pool.end();
  }
}

export async function removeEliminationBracketFixtures(
  seasonIds: readonly string[],
): Promise<void> {
  const pool = new Pool({
    connectionString: assertLocalDatabaseUrl(process.env.DATABASE_URL),
    ssl: false,
  });
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SET LOCAL session_replication_role=replica");
    for (const seasonId of seasonIds) {
      for (const table of [
        "competition_stage_bracket_states",
        "matches",
        "major_stage_entrants",
        "major_stage_runs",
        "major_tournament_seeds",
        "major_tournament_entrants",
        "major_prestart_states",
        "audit_logs",
      ]) {
        await client.query(`DELETE FROM ${table} WHERE season_id=$1`, [seasonId]);
      }
      for (const table of [
        "competition_entry_representative_changes",
        "competition_entry_roster_revisions",
      ]) {
        await client.query(
          `DELETE FROM ${table} WHERE entry_id IN (SELECT id FROM competition_entries WHERE competition_id=$1)`,
          [seasonId],
        );
      }
      await client.query("DELETE FROM competition_entries WHERE competition_id=$1", [seasonId]);
      await client.query("DELETE FROM seasons WHERE id=$1", [seasonId]);
    }
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}
