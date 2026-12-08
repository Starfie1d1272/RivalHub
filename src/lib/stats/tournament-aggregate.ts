import {
  aggregateMapStats,
  aggregatePerformanceProjections as buildPerformanceAnalytics,
  scopePerformanceProjectionToTeam,
} from "@cs2-toolkit/stats";
import type { EconomyVsFull, RatioSample } from "@cs2-toolkit/stats";
import { buildTournamentResults } from "./results";
import type { loadStatsContext } from "./tournament-scope";
import type { loadStatsEvidence, loadStatsDetailEvidence } from "./tournament-projections";
import type { StatsLabels } from "./types";

type PerformanceEvidenceFacts = Awaited<
  ReturnType<typeof loadStatsEvidence>
>["selected"][number]["facts"]["performance"];

const ECONOMY_TYPES: readonly EconomyVsFull[] = ["eco", "semi", "force"];

export interface EconomyVsFullRow {
  lowEconomy: EconomyVsFull;
  highEconomy: "full";
  sample: RatioSample;
}

export function economyVsFullRows(rates: Record<EconomyVsFull, RatioSample>): EconomyVsFullRow[] {
  return ECONOMY_TYPES.flatMap((lowEconomy) => {
    const sample = rates[lowEconomy];
    return sample.denominator > 0 ? [{ lowEconomy, highEconomy: "full" as const, sample }] : [];
  });
}

export function scopePerformanceFactsToTeam(
  facts: PerformanceEvidenceFacts,
  teamId: string,
): PerformanceEvidenceFacts {
  return scopePerformanceProjectionToTeam(facts, teamId);
}

export function performanceFactsForScope(
  loaded: Awaited<ReturnType<typeof loadStatsEvidence>>,
  teamId?: string,
) {
  return loaded.selected.map((row) =>
    teamId ? scopePerformanceFactsToTeam(row.facts.performance, teamId) : row.facts.performance,
  );
}

type DemoPlayerTotals = {
  rounds: number;
  kills: number;
  deaths: number;
  assists: number;
  headshots: number;
  damage: number;
  kastRounds: number;
};

/** The DAK team slices use team-round denominators. Player-derived rates use player-rounds. */
export function collectPerformanceSamples(
  facts: readonly PerformanceEvidenceFacts[],
  includePlayerMapIds: boolean,
  includeEntryTotals: boolean,
) {
  const playerMaps = new Map<string, string[]>();
  const entryTotals = new Map<string, Record<"overall" | "t" | "ct", DemoPlayerTotals>>();
  const empty = (): DemoPlayerTotals => ({
    rounds: 0,
    kills: 0,
    deaths: 0,
    assists: 0,
    headshots: 0,
    damage: 0,
    kastRounds: 0,
  });
  if (!includePlayerMapIds && !includeEntryTotals) return { playerMaps, entryTotals };
  for (const fact of facts) {
    const { players } = buildPerformanceAnalytics([fact]);
    for (const player of players) {
      if (includePlayerMapIds) {
        const maps = playerMaps.get(player.player.entityKey) ?? [];
        maps.push(fact.mapKey);
        playerMaps.set(player.player.entityKey, maps);
      }
      if (!includeEntryTotals) continue;
      for (const entryId of player.teamEntityKeys) {
        const totals = entryTotals.get(entryId) ?? { overall: empty(), t: empty(), ct: empty() };
        for (const side of ["overall", "t", "ct"] as const) {
          const { sample, combat, kast } = player.slices[side];
          totals[side].rounds += sample.rounds;
          totals[side].kills += combat.kills;
          totals[side].deaths += combat.deaths;
          totals[side].assists += combat.assists;
          totals[side].headshots += combat.headshots;
          totals[side].damage += combat.damage;
          totals[side].kastRounds += kast.numerator;
        }
        entryTotals.set(entryId, totals);
      }
    }
  }
  return { playerMaps, entryTotals };
}

export function indexStatsRows<T>(rows: readonly T[], key: (row: T) => string) {
  const index = new Map<string, T>();
  for (const row of rows) index.set(key(row), row);
  return index;
}

export function groupEvidenceByMap<T extends { facts: { tournament: { mapName: string } } }>(
  selected: T[],
) {
  const grouped = new Map<string, T[]>();
  for (const row of selected) {
    const mapName = row.facts.tournament.mapName;
    const rows = grouped.get(mapName) ?? [];
    rows.push(row);
    grouped.set(mapName, rows);
  }
  return [...grouped];
}

export function aggregateEvidenceByMap(
  selected: Awaited<ReturnType<typeof loadStatsDetailEvidence>>["selected"],
  labels: StatsLabels,
  options: { indexPlayers?: boolean } = {},
) {
  return groupEvidenceByMap(selected).map(([mapName, rows]) => {
    const analytics = aggregateMapStats(
      rows.map((row) => row.facts.tournament),
      { labels },
    );
    const performance = buildPerformanceAnalytics(
      rows.map((row) => row.facts.performance),
      { labels },
    );
    return {
      mapName,
      analytics,
      performance,
      analyticsTeams: indexStatsRows(analytics.teams, (row) => row.team.entityKey),
      performanceTeams: indexStatsRows(performance.teams, (row) => row.team.entityKey),
      performancePlayers: options.indexPlayers
        ? indexStatsRows(performance.players, (row) => row.player.entityKey)
        : undefined,
    };
  });
}

export function resultMatchesForMapScope<T extends { id: string }>(
  matches: readonly T[],
  scopedMaps: readonly { matchId: string }[],
  mapFilter?: string,
): T[] {
  if (!mapFilter) return [...matches];
  const scopedMatchIds = new Set(scopedMaps.map((map) => map.matchId));
  return matches.filter((match) => scopedMatchIds.has(match.id));
}

export function buildCoverage(
  loaded: Pick<
    Awaited<ReturnType<typeof loadStatsContext>>,
    "matches" | "scopedMaps" | "entries"
  > & {
    selected: Array<{ facts: { tournament: { mapName: string } } }>;
  },
  results = buildTournamentResults(loaded.matches, loaded.scopedMaps, loaded.entries),
) {
  const detailedByMapName = new Map<string, number>();
  for (const row of loaded.selected)
    detailedByMapName.set(
      row.facts.tournament.mapName,
      (detailedByMapName.get(row.facts.tournament.mapName) ?? 0) + 1,
    );
  return {
    detailedMaps: loaded.selected.length,
    completedMaps: results.totals.completedMaps,
    maps: results.maps.map((row) => ({
      mapName: row.mapName,
      completedMaps: row.played,
      detailedMaps: detailedByMapName.get(row.mapName) ?? 0,
    })),
  };
}
