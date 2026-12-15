import { beforeEach, expect, it, vi } from "vitest";
import extended from "../../../tests/fixtures/contracts/rivalhub-provider-stats-v1-extended.json";

const mock = vi.hoisted(() => ({
  detail: vi.fn(),
  document: vi.fn(),
  support: vi.fn(),
  opponents: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/db/client", () => ({
  db: {
    transaction: (fn: (tx: unknown) => unknown) =>
      fn({ select: () => ({ from: () => ({ where: mock.opponents }) }) }),
  },
}));
vi.mock("@/lib/stats/tournament-query", () => ({ getTournamentTeamDetailsInTx: mock.detail }));
vi.mock("@/lib/bet/match-support", () => ({ readMatchSupport: mock.support }));
vi.mock("./context", () => ({
  loadMizarMatchDocumentInTx: mock.document,
  documentRevision: () => "revision",
}));
import { loadBroadcastStats } from "./stats";

beforeEach(() => {
  vi.clearAllMocks();
});
it("shares one team detail per side and preserves canonical samples, missing data, and series order", async () => {
  const sides = extended.entrants;
  const entry = (i: number) => ({
    entryId: sides[i].entryId,
    name: sides[i].name,
    logoUrl: null,
    roster: {
      players: sides[i].starters.map((s) => ({
        playerId: s.userId,
        displayName: s.nickname,
        avatarUrl: null,
        isStarter: true,
      })),
    },
  });
  mock.document.mockResolvedValue({
    match: { mapPool: ["de_dust2", "de_nuke"] },
    entrants: { a: entry(0), b: entry(1) },
  });
  mock.opponents.mockResolvedValue(
    sides.map((side) => ({ id: side.entryId, name: side.name, logoUrl: null })),
  );

  mock.support.mockResolvedValue([
    { entryId: sides[0].entryId, amount: "2" },
    { entryId: sides[1].entryId, amount: "0" },
  ]);
  const value = { successes: 3, attempts: 10, rate: 0.3 };
  const sample = { numerator: value.successes, denominator: value.attempts, value: value.rate };
  const winSample = { numerator: 6, denominator: 10, value: 0.6 };
  const analytics = {
    rounds: 10,
    roundWins: 6,
    roundWinRate: winSample,
    sideWinRates: { ct: winSample, t: winSample },
    pistolWinRate: winSample,
    round2: { conversionRate: winSample, breakRate: winSample },
    ecoSemiUpsetWinRate: winSample,
    manAdvantageWinRates: {
      "5v4": winSample,
      "4v5": winSample,
      "5v3": winSample,
      "3v5": winSample,
    },
  };
  const slice = {
    sample: { rounds: 10 },
    opening: {
      successRate: sample,
      winRateAfterWinningOpeningDuel: sample,
      firstDeaths: 10,
      comebackRateAfterLosingOpeningDuel: sample,
    },
    trade: { tradeKillsPerRound: sample, tradedOpeningDeaths: 3 },
    objective: { plantConversions: sample },
    utility: {
      flashesThrown: 10,
      utilityDamagePerRound: sample,
      flashAssistsPerRound: sample,
      utilityKillsPerRound: sample,
      enemyBlindSecondsPerFlash: sample,
      enemyBlindSecondsPerRound: sample,
      teamBlindSecondsPerRound: sample,
    },
  };
  const maps = [
    {
      mapName: "de_dust2",
      results: { played: 1, wins: 1, losses: 0 },
      analytics,
      selection: { picks: 1, bans: 0 },
      coverage: { completedMaps: 1, detailedMaps: 1 },
    },
  ];
  const match = {
    id: "historical",
    stage: "swiss",
    round: 2,
    entryAId: sides[0].entryId,
    entryBId: sides[1].entryId,
    scoreA: 2,
    scoreB: 0,
    status: "finished",
    completedAt: new Date("2026-01-02T00:00:00Z"),
  };
  const common = {
    results: { matches: 1, matchWins: 1, matchLosses: 0, maps: 1, mapWins: 1, mapLosses: 0 },
    official: {
      matches: [
        match,
        ...Array.from({ length: 50 }, (_, i) => ({
          ...match,
          id: `older-${i}`,
          completedAt: new Date("2025-01-01T00:00:00Z"),
        })),
      ],
      maps: [
        {
          matchId: "historical",
          mapName: "de_dust2",
          completedAt: new Date("2026-01-01T00:00:00Z"),
          scoreA: 13,
          scoreB: 8,
        },
      ],
    },
    maps,
    selection: [
      {
        mapName: "de_dust2",
        deciders: 2,
        teams: [{ entryId: sides[0].entryId, picks: 1, bans: 0 }],
      },
    ],
    teamRating: { rating: 1.2, ratingSamples: 3 },
    analytics,
    performance: {
      slices: { overall: slice },
      weapons: [{ weapon: "awp", kills: 3, killShare: sample, killsPerRound: sample }],
    },
    scoreboard: [
      {
        userId: sides[0].starters[0].userId,
        maps: 1,
        rounds: 10,
        ratingSamples: 1,
        adrRounds: null,
        avgRating: 1.2,
        avgAdr: null,
        kdRatio: 1.1,
        kpr: 0.5,
        fkpr: null,
        mkpr: 0.1,
        cpr: null,
        fdpr: null,
        tradeKpr: 0.15,
        kast: 0.5,
        avgHs: 50,
        scoreboardSamples: {
          kprRounds: 40,
          fkprRounds: null,
          mkprRounds: 20,
          cprRounds: null,
          fdprRounds: null,
          tradeKprRounds: 20,
          kastRounds: 20,
          hsKills: 10,
          kdDeaths: 16,
        },
      },
    ],
    prismByUser: {
      [sides[0].starters[0].userId]: {
        maps: 1,
        rounds: 10,
        sniperKills: 0,
        sniperFirstKills: 0,
        sniperMultiRounds: 0,
      },
    },
    detailedPlayers: [
      {
        player: { entityKey: sides[0].starters[0].userId },
        slices: {
          overall: {
            sample: { rounds: 10 },
            kast: sample,
            combat: {
              killsPerRound: sample,
              headshotRate: sample,
              twoKillRounds: 2,
              threeKillRounds: 1,
              fourKillRounds: 0,
              fiveKillRounds: 0,
            },
            opening: { successRate: sample },
            trade: { tradeKillsPerRound: sample },
            clutch: {
              attempts: 10,
              wins: 3,
              winRate: sample,
              byOpponentCount: {
                "1": sample,
                "2": sample,
                "3": sample,
                "4": sample,
                "5": sample,
              },
            },
          },
        },
      },
    ],
    coverage: { completedMaps: 1, detailedMaps: 1 },
  };
  mock.detail.mockResolvedValueOnce([
    common,
    {
      ...common,
      maps: [],
      selection: [],
      scoreboard: [],
      detailedPlayers: [],
      analytics: null,
      performance: null,
      results: null,
      teamRating: null,
    },
  ]);
  const bundle = await loadBroadcastStats("match", "competition");
  expect(mock.detail).toHaveBeenCalledTimes(1);
  expect(mock.detail.mock.calls[0][1]).toEqual(sides.map((side) => side.entryId));
  expect(bundle.mapPool).toEqual(["de_dust2", "de_nuke"]);
  expect(bundle.support?.sides.map((side) => side.ratio)).toEqual([1, 0]);
  const [a, b] = bundle.entrants;
  expect(a.facts).toMatchObject({
    coverage: { completedMaps: 1, detailedMaps: 1 },
    maps: [{ rounds: { wins: 6, rounds: 10 }, selection: { picks: 1, deciders: 2 } }],
    opening: { openingDeathTraded: value },
    utility: { utilityKillsPerRound: value },
    plantConversions: value,
    weapons: [{ weapon: "awp", kills: 3 }],
    weaponsCoverage: {
      completeness: "unknown",
      completedMaps: 1,
      detailedMaps: 1,
      totalKills: 10,
      rounds: 10,
    },
    series: { total: 51, truncated: true },
  });
  expect(a.facts?.opening?.successRate).toEqual(value);
  expect(a.facts?.utility?.utilityDamagePerRound).toEqual(value);
  expect(a.facts?.plantConversions).toEqual(value);
  expect(a.facts?.weapons?.[0]?.killShare).toEqual(value);
  expect(a.facts?.series.matches).toHaveLength(50);
  expect(a.facts?.series.matches[0]).toMatchObject({
    matchId: "historical",
    round: 2,
    maps: [{ score: 13, opponentScore: 8 }],
  });
  expect(a.playerPerformance.players[0]).toMatchObject({
    rating: 1.2,
    adr: null,
    sample: { ratingMaps: 1, adrRounds: null },
  });
  expect(b.facts).toMatchObject({
    rounds: null,
    opening: null,
    utility: null,
    weapons: null,
    weaponsCoverage: null,
    teamRating: null,
    maps: [],
  });
  expect(
    b.facts?.players.every((player) => player.detailed === null && player.rating === null),
  ).toBe(true);
  expect(a.facts?.players[0].scoreboard).toMatchObject({
    source: "confirmed-scoreboard",
    kpr: { value: 0.5, rounds: 40 },
    mkpr: { value: 0.1, rounds: 20 },
    tradeKpr: { value: 0.15, rounds: 20 },
    kast: { value: 0.5, rounds: 20 },
    avgHs: { value: 50, kills: 10 },
    kd: { value: 1.1, deaths: 16 },
    fkpr: { value: null, rounds: null },
  });
  expect(a.facts?.players[0].detailed).toMatchObject({
    kast: value,
    killsPerRound: value,
    headshotRate: value,
    twoKillRounds: 2,
    clutch: { attempts: 10, wins: 3, byOpponentCount: { "5": value } },
  });
  const attributes = a.playerPerformance.players[0].attributes;
  expect(attributes.available).toBe(false);
  expect(attributes.values.map((value) => value.key)).toEqual([
    "firepower",
    "entrying",
    "trading",
    "opening",
    "clutching",
    "sniping",
    "utility",
  ]);
  expect(attributes.values).toContainEqual({ key: "sniping", score: 0, status: "limited" });
  mock.detail.mockResolvedValueOnce([
    { ...common, performance: { ...common.performance, weapons: [] } },
    { ...common, performance: null },
  ]);
  const empty = await loadBroadcastStats("match", "competition");
  expect(empty.entrants[0].facts?.weapons).toEqual([]);
  expect(empty.entrants[0].facts?.weaponsCoverage).toEqual({
    completeness: "unknown",
    completedMaps: 1,
    detailedMaps: 1,
    totalKills: null,
    rounds: 10,
  });
  expect(empty.entrants[1].facts?.weaponsCoverage).toBeNull();
});
