import { z } from "zod";
import { matchFormatEnum, matchStatusEnum } from "@/db/schema/matches";
import { competitionTemplateEnum, seasonStatusEnum } from "@/db/schema/seasons";

export const id = z.guid();
export const slug = z.string().min(1).max(128);
const text = z.string();
const steamId64Value = z
  .string()
  .regex(/^\d{17}$/)
  .describe("17-digit SteamID64 string.");
const steamId64 = steamId64Value
  .nullable()
  .describe("17-digit SteamID64 string, or null when unavailable.");

export function normalizeSteamId64(value: string | null | undefined): string | null {
  return value && /^\d{17}$/.test(value) ? value : null;
}
const date = z.iso.datetime();
const count = z.number().int().nonnegative();
const number = z.number();
const metric = number.nullable();
const side = z.enum(["t", "ct"]);
const format = z.enum(matchFormatEnum.enumValues);
const status = z.enum(matchStatusEnum.enumValues);
const stage = z.string().min(1).max(128).describe("Official stage key from the season detail.");
const entryId = id.toLowerCase().describe("Single season entry UUID.");
const map = z.string().min(1).max(128).describe("Exact map name, such as de_mirage.");
const limit = z
  .number({ error: "Expected a whole number from 1 to 100." })
  .int()
  .min(1)
  .max(100)
  .default(50)
  .describe("Page size from 1 to 100. Defaults to 50.");
const offset = z
  .number({ error: "Expected a non-negative whole number." })
  .int()
  .min(0)
  .max(Number.MAX_SAFE_INTEGER)
  .default(0)
  .describe("Number of matches to skip. Defaults to 0.");

export const matchQuery = z.strictObject({
  limit,
  offset,
  stage: stage.optional(),
  status: status.optional(),
  entryId: entryId.optional(),
  include: z
    .literal("maps")
    .optional()
    .describe("Include ordered, lightweight map summaries for this page."),
});
const statsQueryFields = {
  stage: stage.optional(),
  format: format.optional(),
  map: map.optional(),
  entryId: entryId.optional(),
};
export const teamStatsQuery = z.strictObject(statsQueryFields);
export const playerStatsQuery = z.strictObject(statsQueryFields);

const items = <T extends z.ZodType>(schema: T) => z.object({ items: z.array(schema) });
export const apiRoot = z.object({
  name: z.literal("RivalHub Public Data API"),
  apiVersion: z.literal("v1"),
  links: z.object({
    meta: z.literal("/api/public/v1/meta"),
    seasons: z.literal("/api/public/v1/seasons"),
    openapi: z.literal("/api/public/v1/openapi.json"),
    guide: z.literal("/llms.txt"),
    catalog: z.literal("/.well-known/api-catalog"),
  }),
});
export const meta = z.object({
  organizationName: text,
  organizationShortName: text,
  rivalHubVersion: text,
  apiVersion: z.literal("v1"),
  capabilities: z.tuple([
    z.literal("directory"),
    z.literal("stats"),
    z.literal("mapEvidence"),
    z.literal("mapArchive"),
  ]),
});
export const season = z.object({
  seasonId: id,
  seasonSlug: slug,
  name: text,
  kind: text.describe(
    "Organizer-defined display text. Use competitionTemplate for programmatic classification.",
  ),
  status: z.enum(seasonStatusEnum.enumValues.filter((value) => value !== "draft")),
  statusLabel: text,
  competitionTemplate: z
    .enum(competitionTemplateEnum.enumValues)
    .describe("Stable competition template enum."),
  logoUrl: text.nullable(),
  registrationOpensAt: date.nullable(),
  registrationClosesAt: date.nullable(),
  endAt: date.nullable(),
});
const seasonDetail = season.extend({
  stages: z.array(
    z.object({
      key: text,
      name: text,
      source: z.enum(["main", "qualification", "historical"]),
    }),
  ),
});
const identity = z.object({ playerId: id, displayName: text, steamId64 });
const team = z.object({
  entryId: id,
  teamId: id.nullable(),
  name: text,
  roster: z.array(identity),
});
export const matchSummary = z.object({
  matchId: id,
  seasonId: id,
  seasonSlug: slug,
  entryAId: id,
  entryBId: id,
  entryAName: text,
  entryBName: text,
  stage: text,
  round: count.nullable(),
  format,
  status,
  scoreA: count.nullable(),
  scoreB: count.nullable(),
  scheduledAt: date.nullable(),
  completedAt: date.nullable(),
  resultDisposition: z.enum(["pending", "recorded", "omitted"]).nullable(),
  isForfeit: z.boolean(),
});
const matchMapSummary = z.object({
  mapId: id,
  mapName: text,
  mapOrder: count,
  scoreA: count.nullable(),
  scoreB: count.nullable(),
  completedAt: date.nullable(),
  hasArchive: z.boolean(),
});
const matchListItem = matchSummary.extend({ maps: z.array(matchMapSummary).optional() });
const matchPage = items(matchListItem).extend({
  pagination: z.object({ limit: count, offset: count, total: count, hasMore: z.boolean() }),
});

const coverage = z.object({
  completedMaps: count,
  detailedMaps: count.describe(
    "Completed maps with confirmed Demo coverage. Check map capabilities and OCR sample counts separately.",
  ),
});
const rate = z.object({
  successes: number.describe("Numerator, in the units of the metric."),
  attempts: count.describe("Sample count used as the denominator."),
  rate: metric.describe(
    "Ratio from 0 to 1 for probabilities. Per-round and per-throw averages can exceed 1. Null when unavailable.",
  ),
});
const utility = z.object({
  flashesThrown: count,
  enemyBlindSeconds: number,
  teamBlindSeconds: number,
  enemyBlindVictims: count,
  flashAssists: count,
  heThrows: count,
  heDamage: count,
  fireThrows: count,
  fireDamage: count,
  smokesThrown: count,
  utilityKills: count,
});
const demoSlice = z.object({
  rounds: count.describe("Actual match rounds in this team and side slice."),
  opening: z.object({
    firstKills: count,
    firstDeaths: count,
    attempts: count,
    successRate: rate,
    winRateAfterWinningOpeningDuel: rate,
    comebackRateAfterLosingOpeningDuel: rate,
  }),
  trade: z.object({
    tradeKills: count,
    tradedDeaths: count,
    deaths: count,
    tradeKillsPerRound: rate,
    tradedDeathsPerDeath: rate,
  }),
  clutch: z.object({
    attempts: count,
    wins: count,
    winRate: rate,
    byOpponentCount: z.object({
      "1": rate,
      "2": rate,
      "3": rate,
      "4": rate,
      "5": rate,
    }),
  }),
  utility: utility.extend({
    enemyBlindSecondsPerFlash: rate,
    utilityDamagePerRound: rate,
  }),
});
const combat = z.object({
  rounds: count.describe(
    "Player-rounds in this slice, summed across players for team.playerCombat.",
  ),
  kills: count,
  deaths: count,
  assists: count,
  damage: count,
  adr: metric.describe("Average damage per round."),
  headshots: count,
  hsPercent: metric.describe("Headshot percentage, from 0 to 100."),
  kastRounds: count,
  kast: metric.describe(
    "Ratio of rounds with a kill, assist, survival or traded death, from 0 to 1.",
  ),
});
const playerSlice = demoSlice.extend(combat.shape);
const sideSlices = <T extends z.ZodType>(slice: T) =>
  z.object({ overall: slice, t: slice, ct: slice });
export const playerDemo = sideSlices(playerSlice);
const teamDemo = sideSlices(demoSlice.extend({ playerCombat: combat }));
const scoreboardMetrics = z.object({
  kills: metric,
  deaths: metric,
  assists: metric,
  adr: metric.describe("Average damage per round."),
  hsPercent: metric.describe("Headshot percentage, from 0 to 100."),
  ratingPro: metric.describe("OCR scoreboard metric. Null when unavailable."),
  rws: metric.describe("OCR scoreboard metric. Null when unavailable."),
  we: metric.describe("OCR scoreboard metric. Null when unavailable."),
});
export const statsScoreboard = scoreboardMetrics.extend({
  rounds: metric,
  adrRounds: metric,
  hsKills: metric,
  adrWeightedSum: metric.describe("Sum of ADR weighted by its round sample counts."),
  hsPercentWeightedSum: metric.describe(
    "Sum of headshot percentages weighted by their kill sample counts.",
  ),
  ratingProSamples: count,
  rwsSamples: count,
  weSamples: count,
});
const playerStat = identity.extend({
  entryIds: z.array(id),
  scoreboard: statsScoreboard.nullable(),
  demo: playerDemo.nullable(),
  coverage,
});
const teamStat = team.pick({ entryId: true, teamId: true, name: true }).extend({
  scoreboard: statsScoreboard.nullable(),
  demo: teamDemo.nullable(),
  record: z
    .object({
      matches: count,
      matchWins: count,
      matchLosses: count,
      maps: count,
      mapWins: count,
      mapLosses: count,
    })
    .describe(
      "Completed series and map results. With a map filter, map counts cover that map and series counts cover series containing it.",
    ),
  coverage,
});

const matchScoreboardPlayer = identity.extend({ entryId: id, scoreboard: scoreboardMetrics });
const matchDemoPlayer = identity.extend({ entryIds: z.array(id), demo: playerDemo });
const matchMap = z.object({
  mapId: id,
  mapName: text,
  mapOrder: count,
  pickedByEntryId: id.nullable(),
  teamAStartSide: side.nullable(),
  scoreA: count.nullable(),
  scoreB: count.nullable(),
  completedAt: date.nullable(),
  hasDemo: z.boolean(),
  hasArchive: z.boolean(),
  hasOcrRating: z.boolean(),
});
export const matchDetail = matchSummary.extend({
  maps: z.array(matchMap.extend({ scoreboard: z.array(matchScoreboardPlayer) })),
  veto: z.array(
    z.object({
      stepOrder: count,
      actionType: z.enum(["ban", "pick", "decider", "side_pick"]),
      mapName: text,
      entryId: id.nullable(),
      side: side.nullable(),
    }),
  ),
  scoreboard: z.array(matchScoreboardPlayer),
  demo: z.array(matchDemoPlayer),
  coverage,
});

const availability = z.enum(["available", "partial", "missing"]);
const teamKey = z.enum(["teamA", "teamB"]);
const economy = z.enum(["pistol", "eco", "semi", "force", "full"]);
const winLoss = z.object({ opportunities: count, wins: count });
const mapArchive = z.object({
  schemaVersion: text,
  byteSize: count,
  sha256: z.string().regex(/^[a-f0-9]{64}$/),
  downloadUrl: text,
});
const demoFacts = z.object({
  participants: z.array(
    z.object({
      playerId: id.nullable(),
      steamId64: steamId64Value,
      teamKey,
    }),
  ),
  rounds: z.array(
    z.object({
      roundSeq: count,
      sourceRoundNumber: count,
      phase: z.enum(["regulation", "overtime"]),
      startTick: count,
      freezeEndTick: count,
      endTick: count,
      teamASide: side,
      teamBSide: side,
      teamAScoreBefore: count,
      teamBScoreBefore: count,
      teamAEconomy: economy,
      teamBEconomy: economy,
      winnerTeamKey: teamKey,
      winnerSide: side,
      endReason: text,
    }),
  ),
  kills: z.array(
    z.object({
      roundSeq: count,
      tick: count,
      killerPlayerId: id.nullable(),
      killerSteamId64: steamId64,
      victimPlayerId: id.nullable(),
      victimSteamId64: steamId64,
      weapon: text,
      headshot: z.boolean(),
    }),
  ),
  objectives: z.array(
    z.object({
      roundSeq: count,
      tick: count,
      type: z.enum([
        "plant_begin",
        "planted",
        "defuse_begin",
        "defused",
        "exploded",
        "dropped",
        "picked_up",
      ]),
      site: z.enum(["a", "b"]).nullable(),
      actorPlayerId: id.nullable(),
      actorSteamId64: steamId64,
    }),
  ),
  playerRounds: z.array(
    z.object({
      playerId: id.nullable(),
      steamId64,
      roundSeq: count,
      teamKey,
      side,
      survived: z.boolean(),
      kills: count,
      deaths: count,
      assists: count,
      damage: count,
      headshots: count,
      tradeKills: count,
      tradedDeaths: count,
      openingDuel: z.enum(["none", "won", "lost"]),
      kast: z.boolean(),
      economyType: economy.nullable(),
      equipmentValue: count.nullable(),
      clutch: z.object({ opponentCount: count, won: z.boolean() }).nullable(),
      utility,
    }),
  ),
  economyMatrix: z.array(
    z.object({
      lowEconomy: economy,
      highEconomy: economy,
      rounds: count,
      lowEconomyWins: count,
    }),
  ),
  teamConversions: z.array(
    z.object({
      teamKey,
      pistol: winLoss,
      round2: z.object({ conversion: winLoss, break: winLoss }),
      ecoSemiUpset: winLoss,
      manAdvantage: z.array(winLoss.extend({ advantage: z.enum(["5v4", "4v5", "5v3", "3v5"]) })),
    }),
  ),
  playerWeapons: z.array(
    z.object({
      playerId: id.nullable(),
      steamId64,
      weapon: text,
      kills: count,
      headshotKills: count,
    }),
  ),
});
export const mapData = z.object({
  mapId: id,
  matchId: id,
  seasonId: id,
  seasonSlug: slug,
  entryAId: id,
  entryBId: id,
  entryAName: text,
  entryBName: text,
  mapName: text,
  meta: z.object({
    sourceSchemaVersion: text.nullable(),
    semanticProfile: text.nullable(),
    tickRateHz: count.nullable(),
    equipmentSampling: z.enum(["freezeEnd", "unverified"]).nullable(),
    hasDemo: z.boolean(),
    hasArchive: z.boolean(),
    hasOcrRating: z.boolean(),
    coverage: z.enum(["demo", "scoreboard_only", "none"]),
    capabilities: z
      .object({
        playerStats: availability,
        rounds: availability,
        economy: availability,
        richKills: availability,
        damages: availability,
        bombs: availability,
        utility: availability,
        clutches: availability,
      })
      .nullable(),
  }),
  archive: mapArchive.nullable(),
  demoFacts: demoFacts.nullable(),
});

export const schemas = {
  ApiRoot: apiRoot,
  Meta: meta,
  Seasons: items(season),
  Season: seasonDetail,
  Teams: items(team),
  Matches: matchPage,
  Match: matchDetail,
  PlayerStats: items(playerStat).extend({ coverage }),
  TeamStats: items(teamStat).extend({ coverage }),
  MapData: mapData,
  Dataset: z.object({
    manifest: z.object({
      schemaVersion: z.literal(1),
      seasonSlug: slug,
      generatedAt: date,
      dataUpdatedAt: date,
      source: z.literal("RivalHub"),
      scope: z.literal("published-season-data"),
    }),
    season: seasonDetail,
    teams: z.array(team),
    matches: z.array(matchSummary),
    playerStats: z.array(playerStat),
    teamStats: z.array(teamStat),
    coverage,
  }),
  Problem: z.object({
    type: text,
    title: text,
    status: z.union([
      z.literal(400),
      z.literal(404),
      z.literal(405),
      z.literal(429),
      z.literal(500),
      z.literal(503),
    ]),
    detail: text,
  }),
};

// These schemas are reused as-is across operations or repeated slices.
export const sharedSchemas = {
  ResourceId: id,
  SteamId64: steamId64,
  Timestamp: date,
  NonNegativeInteger: count,
  OpeningDuels: demoSlice.shape.opening,
  Trades: demoSlice.shape.trade,
  Clutches: demoSlice.shape.clutch,
  DemoUtility: demoSlice.shape.utility,
  Coverage: coverage,
  Rate: rate,
  Utility: utility,
  PlayerSlice: playerSlice,
  PlayerDemo: playerDemo,
  TeamSlice: teamDemo.shape.overall,
  StatsScoreboard: statsScoreboard,
  MatchScoreboardPlayer: matchScoreboardPlayer,
  MapArchive: mapArchive,
  PlayerStat: playerStat,
  TeamStat: teamStat,
  Team: team,
};
