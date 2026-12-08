import type { RatioSample } from "@cs2-toolkit/stats";
import type { TournamentStats } from "./tournament-query";
import { getDynamicRankingFloor, isRankingEligible, partitionRankingPopulation } from "./ranking";
import { STATS_METRICS, type StatsMetricKey } from "./metrics";
import { sortStatsRows } from "./sorting";
import {
  economyVsFullRows as rowsForEconomyVsFull,
  type EconomyVsFullRow,
} from "./tournament-aggregate";
interface MapLandscapeRow {
  mapName: string;
  played: number;
  rounds: number;
  ct: RatioSample | null;
  t: RatioSample | null;
  detailed: number;
  completed: number;
}

type TeamAnalyticsRow = TournamentStats["analytics"]["teams"][number];

type SituationHighlight = {
  key: string;
  label: string;
  metric: StatsMetricKey;
  team: TeamAnalyticsRow["team"] | null;
  value: RatioSample | null;
};

const FULL_BUY_ORDER = ["eco", "semi", "force"] as const;

function economyVsFullRows(data: TournamentStats) {
  const rows = rowsForEconomyVsFull(data.analytics.totals.economyVsFullWinRates);
  return FULL_BUY_ORDER.flatMap((lowEconomy) => {
    const row = rows.find((candidate) => candidate.lowEconomy === lowEconomy);
    return row ? [row] : [];
  });
}

function selectTeamRate<T extends { team: TeamAnalyticsRow["team"] }>(
  teams: readonly T[],
  valueFor: (team: T) => RatioSample,
  direction: "asc" | "desc" = "desc",
): { team: TeamAnalyticsRow["team"]; value: RatioSample } | null {
  const population = teams.map((row) => ({ team: row.team, value: valueFor(row) }));
  const { ranked } = partitionRankingPopulation(
    population,
    (row) => row.value.value,
    (row) => row.value.denominator,
  );
  return (
    ranked.sort(
      (left, right) =>
        (direction === "asc" ? 1 : -1) * ((left.value.value ?? 0) - (right.value.value ?? 0)) ||
        right.value.denominator - left.value.denominator ||
        left.team.displayName.localeCompare(right.team.displayName),
    )[0] ?? null
  );
}

function situationHighlight<T extends { team: TeamAnalyticsRow["team"] }>(
  teams: readonly T[],
  key: string,
  label: string,
  metric: StatsMetricKey,
  valueFor: (team: T) => RatioSample,
  direction: "asc" | "desc" = "desc",
): SituationHighlight {
  const selected = selectTeamRate(teams, valueFor, direction);
  return { key, label, metric, team: selected?.team ?? null, value: selected?.value ?? null };
}

function situationHighlights(data: TournamentStats): SituationHighlight[] {
  const teams = data.analytics.teams;
  const performanceTeams = data.performance.teams;
  return [
    situationHighlight(teams, "round-win", "Round Win", "roundWin", (team) => team.roundWinRate),
    situationHighlight(
      teams,
      "r2-conv",
      STATS_METRICS.conversion.label,
      "conversion",
      (team) => team.round2.conversionRate,
    ),
    situationHighlight(teams, "r2-break", "R2 Break", "break", (team) => team.round2.breakRate),
    situationHighlight(teams, "pistol", "Pistol Win", "pistol", (team) => team.pistolWinRate),
    situationHighlight(
      teams,
      "5v4",
      "5v4 Conversion · Lowest",
      "fiveVFour",
      (team) => team.manAdvantageWinRates["5v4"],
      "asc",
    ),
    situationHighlight(
      teams,
      "4v5",
      "4v5 Comeback",
      "fourVFive",
      (team) => team.manAdvantageWinRates["4v5"],
    ),
    situationHighlight(
      performanceTeams,
      "opening",
      "Opening Success",
      "openingWin",
      (team) => team.slices.overall.opening.successRate,
    ),
    situationHighlight(
      teams,
      "5v3",
      "5v3 Conversion · Lowest",
      "fiveVThree",
      (team) => team.manAdvantageWinRates["5v3"],
      "asc",
    ),
    situationHighlight(
      teams,
      "3v5",
      "3v5 Comeback",
      "threeVFive",
      (team) => team.manAdvantageWinRates["3v5"],
    ),
  ];
}

function economyOverall(rows: readonly EconomyVsFullRow[]): {
  rounds: number;
  wins: number;
  rate: number | null;
} {
  const rounds = rows.reduce((sum, row) => sum + row.sample.denominator, 0);
  const wins = rows.reduce((sum, row) => sum + row.sample.numerator, 0);
  return { rounds, wins, rate: rounds > 0 ? wins / rounds : null };
}

function landscapeRows(data: TournamentStats): MapLandscapeRow[] {
  const resultByName = new Map(data.results.maps.map((row) => [row.mapName, row]));
  const analyticsByName = new Map(data.analytics.maps.map((row) => [row.mapName, row]));
  const coverageByName = new Map(data.coverage.maps.map((row) => [row.mapName, row]));
  const names = new Set([
    ...resultByName.keys(),
    ...data.selection.map((row) => row.mapName),
    ...analyticsByName.keys(),
    ...coverageByName.keys(),
  ]);
  return [...names].map((mapName) => {
    const result = resultByName.get(mapName);
    const coverage = coverageByName.get(mapName);
    return {
      mapName,
      played: result?.played ?? 0,
      rounds: result?.rounds ?? 0,
      ct: analyticsByName.get(mapName)?.sideWinRates.ct ?? null,
      t: analyticsByName.get(mapName)?.sideWinRates.t ?? null,
      detailed: coverage?.detailedMaps ?? 0,
      completed: coverage?.completedMaps ?? result?.played ?? 0,
    };
  });
}

export function buildOverviewReadModel(data: TournamentStats) {
  const economyRows = economyVsFullRows(data);
  const ratingFloor = getDynamicRankingFloor(
    data.leaderboard.map((row) => (row.avgRating !== null ? row.rounds : null)),
  );
  const rankedPlayers = data.leaderboard.filter(
    (row) =>
      row.avgRating !== null && (!ratingFloor || isRankingEligible(row.rounds, ratingFloor.floor)),
  );
  const topPlayers = sortStatsRows(
    rankedPlayers,
    { getValue: (row) => row.avgRating, direction: "desc" },
    [
      { getValue: (row) => row.perfectName, direction: "asc" },
      { getValue: (row) => row.userId, direction: "asc" },
    ],
  ).slice(0, 5);
  const teamRatingByEntry = new Map(data.teamRatings.map((row) => [row.entryId, row.rating]));
  const teamRows = data.results.teams.map((row) => ({
    ...row,
    rating: teamRatingByEntry.get(row.entryId) ?? null,
  }));
  const topTeams = sortStatsRows(teamRows, { getValue: (row) => row.rating, direction: "desc" }, [
    { getValue: (row) => row.matchWins, direction: "desc" },
    { getValue: (row) => row.matchLosses, direction: "asc" },
    { getValue: (row) => row.name, direction: "asc" },
  ]).slice(0, 5);
  const topWeapons = sortStatsRows(
    data.performance.weapons,
    { getValue: (row) => row.kills, direction: "desc" },
    [{ getValue: (row) => row.weapon, direction: "asc" }],
  ).slice(0, 5);
  return {
    totals: data.results.totals,
    sideSplit: {
      ct: data.analytics.totals.sideWinRates.ct,
      t: data.analytics.totals.sideWinRates.t,
    },
    round2Conversion: data.analytics.totals.round2.conversionRate,
    coverage: {
      completedMaps: data.coverage.completedMaps,
      detailedMaps: data.coverage.detailedMaps,
    },
    teamLinks: data.teamLinks,
    insights: data.insights ?? [],
    topPlayers: topPlayers.map(({ userId, perfectName, avgRating, maps, rounds }) => ({
      userId,
      perfectName,
      avgRating,
      maps,
      rounds,
    })),
    topTeams: topTeams.map(({ entryId, name, rating, matchWins, matchLosses, maps }) => ({
      entryId,
      name,
      rating,
      matchWins,
      matchLosses,
      maps,
    })),
    topWeapons: topWeapons.map(({ weapon, kills, killShare }) => ({ weapon, kills, killShare })),
    maps: landscapeRows(data),
    economyRows,
    overallEconomy: economyOverall(economyRows),
    highlights: situationHighlights(data),
  };
}
export type OverviewReadModel = ReturnType<typeof buildOverviewReadModel>;
