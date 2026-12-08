import {
  aggregateMapStats,
  aggregatePerformanceProjections as buildPerformanceAnalytics,
  scopePerformanceProjectionToTeam,
} from "@cs2-toolkit/stats";
import type {
  EconomyVsFull,
  ManAdvantage,
  MapRoundFacts,
  MapStatsAnalytics,
  RatioSample,
} from "@cs2-toolkit/stats";
import { buildTournamentResults } from "./results";
import type { loadStatsContext } from "./tournament-scope";
import type { loadStatsEvidence, loadStatsDetailEvidence } from "./tournament-projections";
import { statsRateValueFromSample, type StatsRateValue } from "./presentation";
import type { StatsLabels } from "./types";

type PerformanceEvidenceFacts = Awaited<
  ReturnType<typeof loadStatsEvidence>
>["selected"][number]["facts"]["performance"];

const ECONOMY_TYPES: readonly EconomyVsFull[] = ["eco", "semi", "force"];

export interface EconomyVsFullRow {
  lowEconomy: EconomyVsFull;
  highEconomy: "full";
  rounds: number;
  lowEconomyWins: number;
  lowWinRate: number | null;
}

export interface TournamentStatsTeamAnalytics {
  team: MapStatsAnalytics["teams"][number]["team"];
  mapCount: number;
  rounds: number;
  roundWins: number;
  roundWinRate: number | null;
  ct: StatsRateValue;
  t: StatsRateValue;
  pistol: StatsRateValue;
  round2: { conversion: StatsRateValue; break: StatsRateValue };
  economyVsFull: Record<EconomyVsFull, StatsRateValue>;
  ecoSemiUpset: StatsRateValue;
  manAdvantage: Record<ManAdvantage, StatsRateValue>;
}

export interface TournamentStatsAnalytics {
  totals: {
    ct: StatsRateValue;
    t: StatsRateValue;
    pistolCt: StatsRateValue;
    pistolT: StatsRateValue;
    round2Conversion: StatsRateValue;
    round2Break: StatsRateValue;
    ecoSemiUpset: StatsRateValue;
    manAdvantage: Record<ManAdvantage, StatsRateValue>;
    economyVsFull: Record<EconomyVsFull, StatsRateValue>;
  };
  maps: Array<{
    mapName: string;
    mapCount: number;
    roundCount: number;
    ct: StatsRateValue;
    t: StatsRateValue;
    pistolCt: StatsRateValue;
    pistolT: StatsRateValue;
  }>;
  teams: TournamentStatsTeamAnalytics[];
  economyMatrix: EconomyVsFullRow[];
}

function adaptRates<TKey extends string>(
  rates: Record<TKey, RatioSample>,
): Record<TKey, StatsRateValue> {
  return Object.fromEntries(
    Object.entries(rates).map(([key, sample]) => [
      key,
      statsRateValueFromSample(sample as RatioSample),
    ]),
  ) as Record<TKey, StatsRateValue>;
}

export function economyVsFullRows(
  rates: Record<EconomyVsFull, StatsRateValue>,
): EconomyVsFullRow[] {
  return ECONOMY_TYPES.flatMap((lowEconomy) => {
    const value = rates[lowEconomy];
    const rounds = value.opportunities ?? 0;
    return rounds > 0
      ? [
          {
            lowEconomy,
            highEconomy: "full" as const,
            rounds,
            lowEconomyWins: value.wins ?? 0,
            lowWinRate: value.rate,
          },
        ]
      : [];
  });
}

function teamAnalyticsFromToolkit(
  row: MapStatsAnalytics["teams"][number],
): TournamentStatsTeamAnalytics {
  return {
    team: row.team,
    mapCount: row.mapCount,
    rounds: row.rounds,
    roundWins: row.roundWins,
    roundWinRate: row.roundWinRate.value,
    ct: statsRateValueFromSample(row.sideWinRates.ct),
    t: statsRateValueFromSample(row.sideWinRates.t),
    pistol: statsRateValueFromSample(row.pistolWinRate),
    round2: {
      conversion: statsRateValueFromSample(row.round2.conversionRate),
      break: statsRateValueFromSample(row.round2.breakRate),
    },
    economyVsFull: adaptRates(row.economyVsFullWinRates),
    ecoSemiUpset: statsRateValueFromSample(row.ecoSemiUpsetWinRate),
    manAdvantage: adaptRates(row.manAdvantageWinRates),
  };
}

/** Product-facing shape adapter; all counts and rates come from the toolkit aggregate. */
export function aggregateTournamentRoundStats(
  facts: readonly MapRoundFacts[],
  labels: StatsLabels,
): TournamentStatsAnalytics {
  const analytics = aggregateMapStats(facts, { labels });
  return {
    totals: {
      ct: statsRateValueFromSample(analytics.totals.sideWinRates.ct),
      t: statsRateValueFromSample(analytics.totals.sideWinRates.t),
      pistolCt: statsRateValueFromSample(analytics.totals.pistolSideWinRates.ct),
      pistolT: statsRateValueFromSample(analytics.totals.pistolSideWinRates.t),
      round2Conversion: statsRateValueFromSample(analytics.totals.round2.conversionRate),
      round2Break: statsRateValueFromSample(analytics.totals.round2.breakRate),
      ecoSemiUpset: statsRateValueFromSample(analytics.totals.ecoSemiUpsetWinRate),
      manAdvantage: adaptRates(analytics.totals.manAdvantageWinRates),
      economyVsFull: adaptRates(analytics.totals.economyVsFullWinRates),
    },
    maps: analytics.maps.map((row) => ({
      mapName: row.mapName,
      mapCount: row.mapCount,
      roundCount: row.roundCount,
      ct: statsRateValueFromSample(row.sideWinRates.ct),
      t: statsRateValueFromSample(row.sideWinRates.t),
      pistolCt: statsRateValueFromSample(row.pistolSideWinRates.ct),
      pistolT: statsRateValueFromSample(row.pistolSideWinRates.t),
    })),
    teams: analytics.teams.map(teamAnalyticsFromToolkit),
    economyMatrix: economyVsFullRows(adaptRates(analytics.totals.economyVsFullWinRates)),
  };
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
    const analytics = aggregateTournamentRoundStats(
      rows.map((row) => row.facts.tournament),
      labels,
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
