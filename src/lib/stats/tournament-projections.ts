import "server-only";
import { and, eq, inArray, sql, type SQL } from "drizzle-orm";
import type { TxDb } from "@/db/client";
import { matchDemoStatProjections, steamProfiles, users } from "@/db/schema";
import { getPublicDisplayName } from "@/lib/identity/display-name";
import { STATISTICS_PROJECTION_VERSION } from "./projection-version";
import { loadStatsContext, loadCurrentProjectionRefs } from "./tournament-scope";
import type { PlatformStatsScope as StatsEvidenceScope, StatsLabels } from "./types";

export async function loadStatsEvidence(
  tx: TxDb,
  scope: StatsEvidenceScope,
  options: {
    mapName?: string;
    teamId?: string;
    matchIds?: readonly string[];
    includeTestMatch?: boolean;
    reuseVetoMatches?: boolean;
  } = {},
) {
  if (!scope.view)
    return loadStatsEvidenceSelection(
      tx,
      scope,
      options,
      sql<typeof matchDemoStatProjections.$inferSelect.facts>`jsonb_build_object(
      'records', (${matchDemoStatProjections.facts}->'records') - 'events')`,
      true,
      true,
    );
  const needsTournament = ["overview", "teams", "maps"].includes(scope.view);
  const needsPerformance = scope.view !== "records" && (scope.view !== "maps" || scope.mapDetail);
  // DAK owns its opaque performance accumulator. Select it verbatim whenever
  // consumed; never reconstruct or trim inside its private `data` field.
  const tournament = needsTournament
    ? sql`'{}'::jsonb`
    : sql`jsonb_build_object('tournament', jsonb_build_object(
    'mapKey', ${matchDemoStatProjections.facts}->'tournament'->'mapKey',
    'matchKey', ${matchDemoStatProjections.facts}->'tournament'->'matchKey',
    'mapName', ${matchDemoStatProjections.facts}->'tournament'->'mapName'))`;
  const performance = needsPerformance
    ? sql`'{}'::jsonb`
    : sql`jsonb_build_object('performance', jsonb_build_object(
    'mapKey', ${matchDemoStatProjections.facts}->'performance'->'mapKey',
    'matchKey', ${matchDemoStatProjections.facts}->'performance'->'matchKey'))`;
  return loadStatsEvidenceSelection(
    tx,
    scope,
    options,
    sql<typeof matchDemoStatProjections.$inferSelect.facts>`jsonb_build_object(
    'records', ${scope.view === "records" ? sql`(${matchDemoStatProjections.facts}->'records') - 'events'` : sql`NULL`}) || ${tournament} || ${performance}`,
    needsPerformance,
    needsTournament,
  );
}

/** Team/map details consume both analytics owners, but never record candidates. */
export async function loadStatsDetailEvidence(
  tx: TxDb,
  scope: StatsEvidenceScope,
  options: Parameters<typeof loadStatsContext>[2] = {},
) {
  return loadStatsEvidenceSelection(
    tx,
    scope,
    options,
    sql<
      Pick<
        typeof matchDemoStatProjections.$inferSelect.facts,
        "tournament" | "performance" | "prism"
      >
    >`${options.teamIds ? sql`jsonb_build_object('prism', ${matchDemoStatProjections.facts}->'prism')` : sql`'{}'::jsonb`}`,
    true,
    true,
  );
}

export type PlayerDetailFacts = {
  prism?: typeof matchDemoStatProjections.$inferSelect.facts.prism;
  tournament: Pick<
    typeof matchDemoStatProjections.$inferSelect.facts.tournament,
    "mapKey" | "matchKey" | "mapName"
  >;
  performance: typeof matchDemoStatProjections.$inferSelect.facts.performance;
};

export type ProjectionTargets = {
  tournament: { mapKey: string; matchKey: string };
  performance: { mapKey: string; matchKey: string };
};

export async function loadStatsEvidenceSelection<T extends ProjectionTargets>(
  tx: TxDb,
  scope: StatsEvidenceScope,
  options: Parameters<typeof loadStatsContext>[2],
  factsSelection: SQL<T>,
  includePerformance = false,
  includeTournament = false,
  /** Reuse only a context loaded within this same transaction and scope. */
  existingContext?: Awaited<ReturnType<typeof loadStatsContext>>,
) {
  const context = existingContext ?? (await loadStatsContext(tx, scope, options));
  const refs = await loadCurrentProjectionRefs(tx, context);
  const importIds = refs.map(({ current }) => current.id);
  const selectedFacts = sql<T>`(${factsSelection})${
    includeTournament
      ? sql` || jsonb_build_object('tournament', ${matchDemoStatProjections.facts}->'tournament')`
      : sql``
  }${
    includePerformance
      ? sql` || jsonb_build_object('performance', ${matchDemoStatProjections.facts}->'performance')`
      : sql``
  }`;
  const rows = importIds.length
    ? await tx
        .select({ importId: matchDemoStatProjections.importId, facts: selectedFacts })
        .from(matchDemoStatProjections)
        .where(
          and(
            inArray(matchDemoStatProjections.importId, importIds),
            eq(matchDemoStatProjections.projectionVersion, STATISTICS_PROJECTION_VERSION),
          ),
        )
    : [];
  const factsByImport = new Map(rows.map((row) => [row.importId, row.facts]));
  const selected: Array<{
    importId: string;
    facts: T;
    identityBindings: (typeof refs)[number]["projection"]["identityBindings"];
  }> = [];
  for (const { current, map, match, projection } of refs) {
    const facts = factsByImport.get(current.id);
    if (
      !facts ||
      facts.tournament.mapKey !== map.id ||
      facts.performance.mapKey !== map.id ||
      facts.tournament.matchKey !== match.id ||
      facts.performance.matchKey !== match.id
    ) {
      throw new Error("Statistics projection target mismatch");
    }
    selected.push({ importId: current.id, facts, identityBindings: projection.identityBindings });
  }
  const userIds = [
    ...new Set(
      refs.flatMap(({ projection }) =>
        projection.identityBindings.map((binding) => binding.userId),
      ),
    ),
  ];
  const identities = userIds.length
    ? await tx
        .select({
          id: users.id,
          displayName: users.displayName,
          perfectName: users.perfectName,
          personaName: steamProfiles.personaName,
        })
        .from(users)
        .leftJoin(steamProfiles, eq(steamProfiles.steam64, users.steam64))
        .where(inArray(users.id, userIds))
    : [];
  const labels: StatsLabels = {
    teams: Object.fromEntries(context.entries.map((entry) => [entry.id, entry.name])),
    players: Object.fromEntries(identities.map((user) => [user.id, getPublicDisplayName(user)])),
  };
  return {
    ...context,
    selected,
    labels,
    playerIdsByImport: new Map(
      refs.map(({ current, projection }) => [
        current.id,
        projection.identityBindings.map((binding) => binding.userId),
      ]),
    ),
  };
}
