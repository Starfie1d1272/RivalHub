import type { MapRoundFacts, ManAdvantageCounts, PerformanceMapFacts } from "@cs2-toolkit/stats";
import type { RivalHubDemoEvidenceV1 } from "@/lib/demo-evidence/contract";
import { isCurrentDakSemanticProfile } from "@/lib/demo-integration/semantic-profile";

/** Identity bindings come from RivalHub's gameplay resolver and effective MatchRoster. */
export interface StatsPlayerBinding {
  userId: string;
  entryId: string;
}

export function adaptStatsEvidence(
  evidence: RivalHubDemoEvidenceV1,
  bindings: ReadonlyMap<string, StatsPlayerBinding>,
): {
  tournament: MapRoundFacts;
  performance: PerformanceMapFacts;
} {
  if (!isCurrentDakSemanticProfile(evidence.contract.semanticProfile))
    throw new Error("Unsupported stats semantic profile");
  const teamEntityKeys = { teamA: evidence.target.entryAId, teamB: evidence.target.entryBId };
  const seen = new Set<string>();
  for (const participant of evidence.participants) {
    const binding = bindings.get(participant.steamId64);
    if (
      !binding ||
      binding.entryId !== teamEntityKeys[participant.observedTeamKey] ||
      seen.has(binding.userId)
    ) {
      throw new Error("Ambiguous stats participant identity");
    }
    seen.add(binding.userId);
  }
  const player = (steam: string) => {
    const binding = bindings.get(steam);
    if (!binding || !seen.has(binding.userId))
      throw new Error("Missing stats participant identity");
    return binding;
  };
  const common = {
    semanticProfile: evidence.contract.semanticProfile,
    analysisVersion: evidence.contract.analysisVersion,
    mapKey: evidence.target.matchMapId,
    matchKey: evidence.target.matchId,
    mapName: evidence.source.mapName,
    teamEntityKeys,
  };
  const roundFacts: MapRoundFacts["rounds"] = evidence.sourceFacts.rounds.map((round) => ({
    roundNumber: round.sourceRoundNumber,
    teamAEconomy: round.teamAEconomy,
    teamBEconomy: round.teamBEconomy,
    winnerTeamKey: round.winnerTeamKey,
    winnerSide: round.winnerSide,
  }));
  const manAdvantage = Object.fromEntries(
    evidence.semanticFacts.teamConversions.map(({ teamKey, manAdvantage }) => [
      teamKey,
      Object.fromEntries(
        manAdvantage.map(({ advantage, ...count }) => [advantage, count]),
      ) as ManAdvantageCounts,
    ]),
  ) as NonNullable<MapRoundFacts["manAdvantage"]>;
  const playerWeapons = evidence.summaries.playerWeapons.map(({ steamId64, ...facts }) => ({
    ...facts,
    playerEntityKey: player(steamId64).userId,
    teamEntityKey: player(steamId64).entryId,
  }));
  const sourceRoundsBySeq = new Map(
    evidence.sourceFacts.rounds.map((round) => [round.roundSeq, round]),
  );
  const playerRounds: PerformanceMapFacts["playerRounds"] = evidence.semanticFacts.playerRounds.map(
    ({ steamId64, teamKey, utility, clutch, ...facts }) => ({
      roundSeq: facts.roundSeq,
      side: facts.side,
      survived: facts.survived,
      kills: facts.kills,
      deaths: facts.deaths,
      assists: facts.assists,
      damage: facts.damage,
      headshots: facts.headshots,
      tradeKills: facts.tradeKills,
      tradedDeaths: facts.tradedDeaths,
      openingDuel: facts.openingDuel,
      kast: facts.kast,
      playerEntityKey: player(steamId64).userId,
      teamEntityKey: player(steamId64).entryId,
      teamWonRound: sourceRoundsBySeq.get(facts.roundSeq)!.winnerTeamKey === teamKey,
      clutch: clutch
        ? { ...clutch, opponentCount: clutch.opponentCount as 1 | 2 | 3 | 4 | 5 }
        : null,
      utility: { ...utility, utilityDamage: utility.heDamage + utility.fireDamage },
    }),
  );
  const objectives: PerformanceMapFacts["objectives"] = evidence.sourceFacts.objectives.flatMap(
    (fact) => {
      if (fact.type !== "planted" && fact.type !== "defused") return [];
      const binding = fact.actorSteamId64 ? player(fact.actorSteamId64) : null;
      const round = sourceRoundsBySeq.get(fact.roundSeq)!;
      const teamKey = binding
        ? binding.entryId === teamEntityKeys.teamA
          ? "teamA"
          : "teamB"
        : null;
      return [
        {
          roundSeq: fact.roundSeq,
          type: fact.type,
          playerEntityKey: binding?.userId ?? null,
          teamEntityKey: binding?.entryId ?? null,
          side:
            teamKey === "teamA" ? round.teamASide : teamKey === "teamB" ? round.teamBSide : null,
          teamWonRound: teamKey ? round.winnerTeamKey === teamKey : null,
        },
      ];
    },
  );
  return {
    tournament: {
      ...common,
      rounds: roundFacts,
      manAdvantage,
    },
    performance: { ...common, playerRounds, objectives, playerWeapons },
  };
}
