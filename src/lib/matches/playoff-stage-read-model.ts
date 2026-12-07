import "server-only";
import { and, eq } from "drizzle-orm";
import { db } from "@/db/client";
import {
  competitionEntries,
  majorStageEntrants,
  majorStageRuns,
  majorTournamentEntrants,
} from "@/db/schema";
import { parseMajorRunSnapshot } from "@/lib/major/run-snapshot";
import { generateMajorPlayoffQuarterfinals, seedMajorPlayoffEntrants } from "@/lib/major/playoff";
import type { CompetitionMatch } from "./competition-context";
import type { PublicScheduleMatch } from "./schedule-read";
import type { DisplayScore } from "./display-score";

type Match = CompetitionMatch<PublicScheduleMatch> & { displayScore: DisplayScore };
type Entrant = { entryId: string; seed: number; teamName: string };
export type PlayoffSlot = {
  key: string;
  format: string;
  match: Match | null;
  teamAName: string;
  teamBName: string;
};
export type PlayoffStageReadModel = { rounds: { label: string; slots: PlayoffSlot[] }[] };

export function projectPlayoffStage(input: {
  entrants: Entrant[];
  matches: readonly Match[];
  hasThirdPlaceMatch: boolean;
  matchFormat: string;
  finalFormat: string;
}): PlayoffStageReadModel {
  const seeded = seedMajorPlayoffEntrants(
    input.entrants.map((entrant) => ({ teamId: entrant.entryId, finalStageSeed: entrant.seed })),
  );
  const qfs = generateMajorPlayoffQuarterfinals(seeded);
  const names = new Map(input.entrants.map((entrant) => [entrant.entryId, entrant.teamName]));
  const matches = new Map(input.matches.map((match) => [match.managedKey, match]));
  const slot = (key: string, format: string): PlayoffSlot => {
    const match = matches.get(key) ?? null;
    const pairing = key.startsWith("qf-")
      ? qfs.find((pair) => `qf-${pair.slot}` === key)
      : undefined;
    return {
      key,
      format,
      match,
      teamAName: names.get(match?.entryAId ?? pairing?.higherSeedTeamId ?? "") ?? "待定",
      teamBName: names.get(match?.entryBId ?? pairing?.lowerSeedTeamId ?? "") ?? "待定",
    };
  };
  return {
    rounds: [
      { label: "八强", slots: [1, 2, 3, 4].map((n) => slot(`qf-${n}`, input.matchFormat)) },
      { label: "半决赛", slots: [1, 2].map((n) => slot(`sf-${n}`, input.matchFormat)) },
      { label: "决赛", slots: [slot("final-1", input.finalFormat)] },
      ...(input.hasThirdPlaceMatch
        ? [{ label: "季军赛", slots: [slot("third-1", input.matchFormat)] }]
        : []),
    ],
  };
}

export async function loadMajorPlayoffStageReadModel(
  seasonId: string,
  stageKey: string,
  displayedMatches: readonly Match[],
): Promise<PlayoffStageReadModel | null> {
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
    return projectPlayoffStage({
      entrants,
      matches: displayedMatches.filter(
        (match) =>
          match.seasonId === seasonId &&
          match.stage === stageKey &&
          match.majorStageRunId === run.id &&
          match.ownership === "major_stage",
      ),
      hasThirdPlaceMatch: frozen.hasThirdPlaceMatch === true,
      matchFormat: frozen.stage.matchFormat,
      finalFormat: frozen.stage.finalFormat ?? frozen.stage.matchFormat,
    });
  } catch {
    return null;
  }
}
