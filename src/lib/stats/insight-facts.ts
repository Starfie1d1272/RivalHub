import type { MapStatsAnalytics, PerformanceAnalytics, RatioSample } from "@cs2-toolkit/stats";
import { friendlyBlindPerFlash, openingDeathTraded } from "./derived-metrics";
import { buildInsights, type InsightEntity, type InsightFact } from "./insights";

export function buildScopeInsights(
  analytics: MapStatsAnalytics,
  performance: PerformanceAnalytics,
  perMap: { mapKey: string; performance: PerformanceAnalytics }[],
  teamLinks: Record<string, string>,
  scope: string,
) {
  const fact = (
    sample: RatioSample,
    coverage: string,
    kind: InsightFact["kind"] = "probability",
  ): InsightFact => ({
    kind,
    x: sample.numerator,
    n: sample.denominator,
    value: sample.value,
    coverage,
  });
  const teamMaps = (key: string) =>
    perMap
      .filter((m) => m.performance.teams.some((t) => t.team.entityKey === key))
      .map((m) => m.mapKey)
      .sort()
      .join(",");
  const entities: InsightEntity[] = analytics.teams.map((row) => {
    const coverage = teamMaps(row.team.entityKey);
    return {
      key: `team:${row.team.entityKey}`,
      name: row.team.displayName,
      href: teamLinks[row.team.entityKey] ?? "/teams",
      type: "team",
      metrics: {
        fourVFive: fact(row.manAdvantageWinRates["4v5"], coverage),
        fiveVFour: fact(row.manAdvantageWinRates["5v4"], coverage),
        pistol: fact(row.pistolWinRate, coverage),
        conversion: fact(row.round2.conversionRate, coverage),
        break: fact(row.round2.breakRate, coverage),
      },
    };
  });
  for (const row of performance.players) {
    const maps = perMap.flatMap((m) => {
      const player = m.performance.players.find((p) => p.player.entityKey === row.player.entityKey);
      return player
        ? [
            {
              mapKey: m.mapKey,
              enemy: player.slices.overall.utility.enemyBlindSeconds,
              friendly: player.slices.overall.utility.teamBlindSeconds,
              flashes: player.slices.overall.utility.flashesThrown,
            },
          ]
        : [];
    });
    const coverage = maps
        .map((m) => m.mapKey)
        .sort()
        .join(","),
      slice = row.slices.overall;
    entities.push({
      key: `player:${row.player.entityKey}`,
      name: row.player.displayName,
      href: `/players/${row.player.entityKey}`,
      type: "player",
      flashMaps: maps,
      metrics: {
        winAfterOpeningLoss: fact(slice.opening.comebackRateAfterLosingOpeningDuel, coverage),
        openingDeathTradedRate: fact(openingDeathTraded(slice), coverage),
        blindPerFlash: fact(slice.utility.enemyBlindSecondsPerFlash, coverage, "amountPerUnit"),
        netBlindPerFlash: fact(slice.utility.netBlindSecondsPerFlash, coverage, "amountPerUnit"),
        friendlyBlindPerFlash: fact(friendlyBlindPerFlash(slice), coverage, "amountPerUnit"),
      },
    });
  }
  return buildInsights(entities, scope);
}
