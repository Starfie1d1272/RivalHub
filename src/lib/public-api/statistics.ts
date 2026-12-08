import "server-only";
import type { PerformancePlayerSlice, PerformanceTeamSlice, RatioSample } from "@cs2-toolkit/stats";
import { inArray } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/db/client";
import { users } from "@/db/schema";
import {
  ALL_EVENT_STATS_TAG,
  PUBLIC_STATS_PLAYER_NAMES_TAG,
  eventStatsTag,
  publicSeasonTag,
  seasonMatchesTag,
  seasonParticipantsTag,
} from "@/lib/cache/tags";
import { getTournamentStats } from "@/lib/stats/tournament-query";
import { withPublicPlayerLabels } from "@/lib/stats/public-player-labels";
import { getPublicDisplayName } from "@/lib/identity/display-name";
import { id, normalizeSteamId64, playerDemo, schemas, statsScoreboard } from "./schemas";

type Stats = Awaited<ReturnType<typeof getTournamentStats>>;
type StatsFilters = {
  stage?: string;
  format?: "bo1" | "bo3" | "bo5";
  map?: string;
  entryId?: string;
};

function scoreboard(row: Stats["leaderboard"][number] | undefined) {
  if (!row) return null;
  return statsScoreboard.parse({
    kills: row.kills,
    deaths: row.deaths,
    assists: row.assists,
    rounds: row.rounds,
    adr: row.avgAdr,
    adrRounds: row.adrRounds,
    adrWeightedSum: row.adrWeightedSum,
    hsPercent: row.avgHs,
    hsKills: row.scoreboardSamples.hsKills,
    hsPercentWeightedSum: row.hsPercentWeightedSum,
    ratingPro: row.avgRating,
    rws: row.avgRws,
    we: row.avgWe,
    ratingProSamples: row.ratingSamples,
    rwsSamples: row.rwsSamples,
    weSamples: row.weSamples,
  });
}

function playerRate(sample: RatioSample) {
  return {
    successes: sample.numerator,
    attempts: sample.denominator,
    rate: sample.value,
  };
}

function demoSlice(
  slice: Pick<PerformancePlayerSlice, "sample" | "opening" | "trade" | "clutch" | "utility">,
) {
  return {
    rounds: slice.sample.rounds,
    opening: {
      firstKills: slice.opening.firstKills,
      firstDeaths: slice.opening.firstDeaths,
      attempts: slice.opening.attempts,
      successRate: playerRate(slice.opening.successRate),
      winRateAfterWinningOpeningDuel: playerRate(slice.opening.winRateAfterWinningOpeningDuel),
      comebackRateAfterLosingOpeningDuel: playerRate(
        slice.opening.comebackRateAfterLosingOpeningDuel,
      ),
    },
    trade: {
      tradeKills: slice.trade.tradeKills,
      tradedDeaths: slice.trade.tradedDeaths,
      deaths: slice.trade.deaths,
      tradeKillsPerRound: playerRate(slice.trade.tradeKillsPerRound),
      tradedDeathsPerDeath: playerRate(slice.trade.tradedDeathsPerDeath),
    },
    clutch: {
      attempts: slice.clutch.attempts,
      wins: slice.clutch.wins,
      winRate: playerRate(slice.clutch.winRate),
      byOpponentCount: {
        "1": playerRate(slice.clutch.byOpponentCount["1"]),
        "2": playerRate(slice.clutch.byOpponentCount["2"]),
        "3": playerRate(slice.clutch.byOpponentCount["3"]),
        "4": playerRate(slice.clutch.byOpponentCount["4"]),
        "5": playerRate(slice.clutch.byOpponentCount["5"]),
      },
    },
    utility: {
      flashesThrown: slice.utility.flashesThrown,
      enemyBlindSeconds: slice.utility.enemyBlindSeconds,
      teamBlindSeconds: slice.utility.teamBlindSeconds,
      enemyBlindVictims: slice.utility.enemyBlindVictims,
      flashAssists: slice.utility.flashAssists,
      heThrows: slice.utility.heThrows,
      heDamage: slice.utility.heDamage,
      fireThrows: slice.utility.fireThrows,
      fireDamage: slice.utility.fireDamage,
      smokesThrown: slice.utility.smokesThrown,
      utilityKills: slice.utility.utilityKills,
      enemyBlindSecondsPerFlash: playerRate(slice.utility.enemyBlindSecondsPerFlash),
      utilityDamagePerRound: playerRate(slice.utility.utilityDamagePerRound),
    },
  };
}

function playerSlice(slice: PerformancePlayerSlice) {
  return {
    ...demoSlice(slice),
    kills: slice.combat.kills,
    deaths: slice.combat.deaths,
    assists: slice.combat.assists,
    damage: slice.combat.damage,
    adr: slice.combat.damagePerRound.value,
    headshots: slice.combat.headshots,
    hsPercent:
      slice.combat.headshotRate.value === null ? null : slice.combat.headshotRate.value * 100,
    kastRounds: slice.kast.numerator,
    kast: slice.kast.value,
  };
}

export function playerDemoDto(slices: Stats["performance"]["players"][number]["slices"]) {
  return playerDemo.parse({
    overall: playerSlice(slices.overall),
    t: playerSlice(slices.t),
    ct: playerSlice(slices.ct),
  });
}

function statsCacheTags(seasonId: string, slug: string) {
  cacheTag(
    publicSeasonTag(slug),
    seasonMatchesTag(seasonId),
    seasonParticipantsTag(seasonId),
    eventStatsTag(seasonId),
    ALL_EVENT_STATS_TAG,
    PUBLIC_STATS_PLAYER_NAMES_TAG,
  );
}

export async function readPlayerStats(seasonId: string, slug: string, filters: StatsFilters) {
  "use cache: remote";
  cacheLife("seconds");
  statsCacheTags(seasonId, slug);
  const data = await getTournamentStats({
    seasonId,
    publicOnly: true,
    view: "players",
    includePlayerMapIds: true,
    stage: filters.stage,
    format: filters.format,
    mapFilter: filters.map,
    teamFilter: filters.entryId,
  });
  return playerStatsDto(data);
}

export async function playerStatsDto(data: Stats) {
  const scoreboards = new Map(data.leaderboard.map((row) => [row.userId, row]));
  const demo = new Map(data.performance.players.map((row) => [row.player.entityKey, row]));
  const ids = [...new Set([...scoreboards.keys(), ...demo.keys()])].filter(
    (playerId): playerId is string => Boolean(playerId) && id.safeParse(playerId).success,
  );
  const steamRows = ids.length
    ? await db
        .select({ id: users.id, steam64: users.steam64 })
        .from(users)
        .where(inArray(users.id, ids))
    : [];
  const steamById = new Map(steamRows.map((row) => [row.id, normalizeSteamId64(row.steam64)]));
  return withPublicPlayerLabels((label) =>
    schemas.PlayerStats.parse({
      coverage: data.coverage,
      items: ids.map((playerId) => {
        const score = scoreboards.get(playerId);
        const detail = demo.get(playerId);
        const detailedMapIds = data.performanceSamples.playerMaps.get(playerId) ?? [];
        return {
          playerId,
          displayName: label(playerId, score?.perfectName ?? getPublicDisplayName({})),
          steamId64: steamById.get(playerId) ?? null,
          entryIds: [
            ...new Set([
              ...(score?.teamIds ?? []).filter((entryId) => entryId !== null),
              ...(detail?.teamEntityKeys ?? []),
            ]),
          ].sort(),
          scoreboard: scoreboard(score),
          demo: detail ? playerDemoDto(detail.slices) : null,
          coverage: {
            completedMaps: new Set([...(score?.mapIds ?? []), ...detailedMapIds]).size,
            detailedMaps: detailedMapIds.length,
          },
        };
      }),
    }),
  );
}

export async function readTeamStats(seasonId: string, slug: string, filters: StatsFilters) {
  "use cache: remote";
  cacheLife("seconds");
  statsCacheTags(seasonId, slug);
  const data = await getTournamentStats({
    seasonId,
    publicOnly: true,
    view: "teams",
    includeEntryScoreboards: true,
    stage: filters.stage,
    format: filters.format,
    mapFilter: filters.map,
    teamFilter: filters.entryId,
  });
  return teamStatsDto(data, filters);
}

export function teamStatsDto(data: Stats, filters: StatsFilters = {}) {
  const teamsById = new Map(data.entryIdentities.map(({ entryId, teamId }) => [entryId, teamId]));
  const scoreboards = new Map(data.entryScoreboards.map((row) => [row.teamId, row]));
  const demo = new Map(data.performance.teams.map((row) => [row.team.entityKey, row]));
  return schemas.TeamStats.parse({
    coverage: data.coverage,
    items: data.results.teams
      .filter(({ entryId }) => !filters.entryId || entryId === filters.entryId)
      .map(({ entryId, name, ...record }) => {
        const score = scoreboards.get(entryId);
        const detail = demo.get(entryId);
        const slices = detail?.slices;
        const totals = data.performanceSamples.entryTotals.get(entryId);
        const toSlice = (side: "overall" | "t" | "ct") => {
          const slice = slices![side];
          const sample = totals![side];
          return {
            ...demoSlice(slice as PerformanceTeamSlice),
            playerCombat: {
              ...sample,
              adr: sample.rounds ? sample.damage / sample.rounds : null,
              hsPercent: sample.kills ? (sample.headshots / sample.kills) * 100 : null,
              kast: sample.rounds ? sample.kastRounds / sample.rounds : null,
            },
          };
        };
        return {
          entryId,
          name,
          teamId: teamsById.get(entryId) ?? null,
          scoreboard: scoreboard(score),
          demo:
            slices && totals
              ? { overall: toSlice("overall"), t: toSlice("t"), ct: toSlice("ct") }
              : null,
          record,
          coverage: { completedMaps: record.maps, detailedMaps: detail?.mapCount ?? 0 },
        };
      }),
  });
}
