import "server-only";
import { and, eq } from "drizzle-orm";
import { Status } from "brackets-model";
import { db } from "@/db/client";
import {
  competitionEntries,
  majorStageEntrants,
  majorStageRuns,
  majorTournamentEntrants,
} from "@/db/schema";
import type { BracketData, BracketMatch, BracketParticipantRef } from "@/lib/bracket";
import { parseMajorRunSnapshot } from "@/lib/major/run-snapshot";
import { generateMajorPlayoffQuarterfinals, seedMajorPlayoffEntrants } from "@/lib/major/playoff";
import type { CompetitionMatch } from "./competition-context";
import type { PublicScheduleMatch } from "./schedule-read";
import type { DisplayScore } from "./display-score";

type Match = CompetitionMatch<PublicScheduleMatch> & { displayScore: DisplayScore };
type Entrant = {
  entryId: string;
  seed: number;
  teamName: string;
  logoUrl?: string | null;
};

export interface ParticipantImageInput {
  participantId: number;
  imageUrl: string;
}

export interface MajorPlayoffBracketModel {
  data: BracketData;
  matchNodeMap: Map<string, string>;
  participantImages: ParticipantImageInput[];
}

function resolveMatchStatus(
  match: Match | null,
  hasOpponent1: boolean,
  hasOpponent2: boolean,
): number {
  if (match) {
    if (match.status === "finished") return Status.Completed;
    if (match.status === "in_progress") return Status.Running;
    if (hasOpponent1 && hasOpponent2) return Status.Ready;
    return Status.Waiting;
  }
  return hasOpponent1 && hasOpponent2 ? Status.Ready : Status.Locked;
}

function buildOpponent(
  participantId: number | null,
  score: number | null | undefined,
  otherScore: number | null | undefined,
  finished: boolean,
): NonNullable<BracketMatch["opponent1"]> {
  const opponent: NonNullable<BracketMatch["opponent1"]> = { id: participantId };
  if (score != null) opponent.score = score;
  if (finished && score != null && otherScore != null && score !== otherScore) {
    opponent.result = score > otherScore ? "win" : "loss";
  }
  return opponent;
}

/**
 * Pure read-only projection from Major's frozen Playoff StageRun and formal
 * matches into the upstream brackets-viewer contract (single_elimination +
 * optional native consolation_final). Never mutates or creates DB records.
 */
export function projectMajorPlayoffBracket(input: {
  stageName?: string;
  entrants: readonly Entrant[];
  matches: readonly Match[];
  hasThirdPlaceMatch: boolean;
}): MajorPlayoffBracketModel {
  const seeded = seedMajorPlayoffEntrants(
    input.entrants.map((entrant) => ({ teamId: entrant.entryId, finalStageSeed: entrant.seed })),
  );
  const qfs = generateMajorPlayoffQuarterfinals(seeded);
  const entrantById = new Map(input.entrants.map((entrant) => [entrant.entryId, entrant]));

  const participants: BracketParticipantRef[] = seeded.map((item, index) => {
    const entrant = entrantById.get(item.teamId);
    return {
      id: index + 1,
      name: entrant?.teamName ?? "TBD",
      rivalhubEntryId: item.teamId,
    };
  });
  const participantIdByEntryId = new Map(
    participants.map((participant) => [participant.rivalhubEntryId, participant.id]),
  );
  const participantImages: ParticipantImageInput[] = participants.flatMap((participant) => {
    const logoUrl = entrantById.get(participant.rivalhubEntryId)?.logoUrl?.trim();
    return logoUrl ? [{ participantId: participant.id, imageUrl: logoUrl }] : [];
  });

  const matchByManagedKey = new Map(
    input.matches
      .filter((match): match is Match & { managedKey: string } => Boolean(match.managedKey))
      .map((match) => [match.managedKey, match]),
  );

  const matchNodeMap = new Map<string, string>();
  const stageId = 0;
  const groups = [
    { id: 1, stage_id: stageId, number: 1 },
    ...(input.hasThirdPlaceMatch ? [{ id: 2, stage_id: stageId, number: 2 }] : []),
  ];
  const rounds = [
    { id: 1, stage_id: stageId, group_id: 1, number: 1 },
    { id: 2, stage_id: stageId, group_id: 1, number: 2 },
    { id: 3, stage_id: stageId, group_id: 1, number: 3 },
    ...(input.hasThirdPlaceMatch ? [{ id: 4, stage_id: stageId, group_id: 2, number: 1 }] : []),
  ];

  const makeNode = (params: {
    id: number;
    groupId: number;
    roundId: number;
    number: number;
    managedKey: string;
    fallbackEntryAId?: string | null;
    fallbackEntryBId?: string | null;
  }): BracketMatch => {
    const match = matchByManagedKey.get(params.managedKey) ?? null;
    if (match) {
      matchNodeMap.set(String(params.id), match.id);
    }

    const entryAId = match?.entryAId ?? params.fallbackEntryAId ?? null;
    const entryBId = match?.entryBId ?? params.fallbackEntryBId ?? null;
    const opponent1Id = entryAId ? (participantIdByEntryId.get(entryAId) ?? null) : null;
    const opponent2Id = entryBId ? (participantIdByEntryId.get(entryBId) ?? null) : null;
    const scoreA = match ? (match.displayScore?.scoreA ?? match.scoreA) : null;
    const scoreB = match ? (match.displayScore?.scoreB ?? match.scoreB) : null;
    const finished = match?.status === "finished";

    return {
      id: params.id,
      stage_id: stageId,
      group_id: params.groupId,
      round_id: params.roundId,
      number: params.number,
      status: resolveMatchStatus(match, opponent1Id !== null, opponent2Id !== null),
      child_count: 0,
      opponent1: buildOpponent(opponent1Id, scoreA, scoreB, finished),
      opponent2: buildOpponent(opponent2Id, scoreB, scoreA, finished),
    };
  };

  const bracketMatches: BracketMatch[] = [
    ...[1, 2, 3, 4].map((slotNumber) => {
      const pairing = qfs.find((pair) => pair.slot === slotNumber);
      return makeNode({
        id: slotNumber,
        groupId: 1,
        roundId: 1,
        number: slotNumber,
        managedKey: `qf-${slotNumber}`,
        fallbackEntryAId: pairing?.higherSeedTeamId ?? null,
        fallbackEntryBId: pairing?.lowerSeedTeamId ?? null,
      });
    }),
    makeNode({ id: 5, groupId: 1, roundId: 2, number: 1, managedKey: "sf-1" }),
    makeNode({ id: 6, groupId: 1, roundId: 2, number: 2, managedKey: "sf-2" }),
    makeNode({ id: 7, groupId: 1, roundId: 3, number: 1, managedKey: "final-1" }),
    ...(input.hasThirdPlaceMatch
      ? [makeNode({ id: 8, groupId: 2, roundId: 4, number: 1, managedKey: "third-1" })]
      : []),
  ];

  const data: BracketData = {
    stage: [
      {
        id: stageId,
        tournament_id: 0,
        name: input.stageName ?? "Playoffs",
        number: 1,
        type: "single_elimination",
        settings: {
          size: 8,
          seedOrdering: ["inner_outer"],
          consolationFinal: input.hasThirdPlaceMatch,
        },
      },
    ],
    group: groups,
    round: rounds,
    match: bracketMatches,
    match_game: [],
    participant: participants,
  };

  return { data, matchNodeMap, participantImages };
}

export async function loadMajorPlayoffStageReadModel(
  seasonId: string,
  stageKey: string,
  displayedMatches: readonly Match[],
  stageName?: string,
): Promise<MajorPlayoffBracketModel | null> {
  const [run] = await db
    .select({ id: majorStageRuns.id, ruleSnapshot: majorStageRuns.ruleSnapshot })
    .from(majorStageRuns)
    .where(and(eq(majorStageRuns.seasonId, seasonId), eq(majorStageRuns.stageKey, stageKey)))
    .limit(1);
  if (!run) return null;
  const frozen = parseMajorRunSnapshot(run.ruleSnapshot, stageKey);
  if (frozen.stage.type !== "single_elim") return null;
  const entrants = await db
    .select({
      entryId: majorTournamentEntrants.competitionEntryId,
      seed: majorStageEntrants.stageSeed,
      teamName: competitionEntries.name,
      logoUrl: competitionEntries.logoUrl,
    })
    .from(majorStageEntrants)
    .innerJoin(
      majorTournamentEntrants,
      eq(majorTournamentEntrants.id, majorStageEntrants.tournamentEntrantId),
    )
    .innerJoin(
      competitionEntries,
      eq(competitionEntries.id, majorTournamentEntrants.competitionEntryId),
    )
    .where(eq(majorStageEntrants.stageRunId, run.id));
  try {
    return projectMajorPlayoffBracket({
      stageName: stageName ?? frozen.stage.name ?? "Playoffs",
      entrants,
      matches: displayedMatches.filter(
        (match) =>
          match.seasonId === seasonId &&
          match.stage === stageKey &&
          match.majorStageRunId === run.id &&
          match.ownership === "major_stage",
      ),
      hasThirdPlaceMatch: frozen.hasThirdPlaceMatch === true,
    });
  } catch {
    return null;
  }
}
