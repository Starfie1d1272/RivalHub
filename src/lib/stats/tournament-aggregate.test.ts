import { readFileSync } from "node:fs";
import { aggregateMapStats, collectRoundStats, type MapRoundFacts } from "@cs2-toolkit/stats";
import { describe, expect, it } from "vitest";
import type { RivalHubDemoEvidenceV1 } from "@/lib/demo-evidence/contract";
import { adaptStatsEvidence } from "./evidence-adapter";

describe("statistics toolkit adapter", () => {
  it("uses frozen source round numbers and passes through historical man-advantage counts", () => {
    const evidence = JSON.parse(
      readFileSync("tests/fixtures/demo-evidence/normal-map-v1.json", "utf8"),
    ) as RivalHubDemoEvidenceV1;
    const sourceRound = evidence.sourceFacts.rounds[0]!;
    sourceRound.sourceRoundNumber = 73;
    const bindings = new Map(
      evidence.participants.map((participant, index) => [
        participant.steamId64,
        {
          userId: `player-${index}`,
          entryId:
            participant.observedTeamKey === "teamA"
              ? evidence.target.entryAId
              : evidence.target.entryBId,
        },
      ]),
    );

    const { tournament } = adaptStatsEvidence(evidence, bindings);

    expect(tournament.rounds[0]).toMatchObject({
      roundNumber: 73,
      teamAEconomy: sourceRound.teamAEconomy,
      teamBEconomy: sourceRound.teamBEconomy,
      winnerTeamKey: sourceRound.winnerTeamKey,
      winnerSide: sourceRound.winnerSide,
    });
    for (const team of evidence.semanticFacts.teamConversions) {
      for (const { advantage, opportunities, wins } of team.manAdvantage) {
        expect(tournament.manAdvantage?.[team.teamKey][advantage]).toEqual({
          opportunities,
          wins,
        });
      }
    }
  });

  it("aggregates team economy, side, man-advantage, pistol and round-two samples", () => {
    const facts: MapRoundFacts = {
      semanticProfile: "dak-stable/3",
      analysisVersion: "fixture/1",
      mapKey: "map-1",
      matchKey: "match-1",
      mapName: "de_mirage",
      teamEntityKeys: { teamA: "entry-a", teamB: "entry-b" },
      rounds: [
        {
          roundNumber: 1,
          teamAEconomy: "pistol",
          teamBEconomy: "pistol",
          winnerTeamKey: "teamA",
          winnerSide: "t",
        },
        {
          roundNumber: 2,
          teamAEconomy: "full",
          teamBEconomy: "full",
          winnerTeamKey: "teamA",
          winnerSide: "t",
        },
        {
          roundNumber: 3,
          teamAEconomy: "eco",
          teamBEconomy: "full",
          winnerTeamKey: "teamA",
          winnerSide: "t",
        },
        {
          roundNumber: 4,
          teamAEconomy: "semi",
          teamBEconomy: "full",
          winnerTeamKey: "teamB",
          winnerSide: "ct",
        },
        {
          roundNumber: 5,
          teamAEconomy: "force",
          teamBEconomy: "full",
          winnerTeamKey: "teamA",
          winnerSide: "ct",
        },
        {
          roundNumber: 6,
          teamAEconomy: "full",
          teamBEconomy: "eco",
          winnerTeamKey: "teamB",
          winnerSide: "ct",
        },
      ],
      manAdvantage: {
        teamA: {
          "5v4": { opportunities: 2, wins: 2 },
          "4v5": { opportunities: 1, wins: 0 },
          "5v3": { opportunities: 1, wins: 1 },
          "3v5": { opportunities: 1, wins: 0 },
        },
        teamB: {
          "5v4": { opportunities: 1, wins: 1 },
          "4v5": { opportunities: 2, wins: 0 },
          "5v3": { opportunities: 1, wins: 1 },
          "3v5": { opportunities: 1, wins: 0 },
        },
      },
    };
    const roundStats = collectRoundStats(facts.rounds);
    const analytics = aggregateMapStats([facts], {
      labels: { teams: { "entry-a": "Alpha", "entry-b": "Bravo" }, players: {} },
    });
    const alpha = analytics.teams.find((team) => team.team.entityKey === "entry-a")!;
    const bravo = analytics.teams.find((team) => team.team.entityKey === "entry-b")!;

    expect(roundStats.teams.teamA.sideWinRates.t).toEqual({
      numerator: 3,
      denominator: 5,
      value: 0.6,
    });
    expect(alpha.sideWinRates.t).toEqual({ numerator: 3, denominator: 5, value: 0.6 });
    expect(alpha.sideWinRates.ct).toEqual({ numerator: 1, denominator: 1, value: 1 });
    expect(alpha.pistolWinRate).toEqual({ numerator: 1, denominator: 1, value: 1 });
    expect(alpha.round2.conversionRate).toEqual({ numerator: 1, denominator: 1, value: 1 });
    expect(bravo.round2.breakRate).toEqual({ numerator: 0, denominator: 1, value: 0 });
    expect(alpha.economyVsFullWinRates).toMatchObject({
      eco: { numerator: 1, denominator: 1, value: 1 },
      semi: { numerator: 0, denominator: 1, value: 0 },
      force: { numerator: 1, denominator: 1, value: 1 },
    });
    expect(bravo.economyVsFullWinRates.eco).toEqual({ numerator: 1, denominator: 1, value: 1 });
    expect(alpha.manAdvantageWinRates["5v4"]).toEqual({ numerator: 2, denominator: 2, value: 1 });
    expect(bravo.manAdvantageWinRates["4v5"]).toEqual({ numerator: 0, denominator: 2, value: 0 });
  });
});
