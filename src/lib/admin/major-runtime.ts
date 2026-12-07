import { parseMajorRunSnapshot } from "@/lib/major/run-snapshot";

export interface MajorSwissRuntimeData {
  seasonId: string;
  stageRunId: string;
  stageKey: string;
  stageName: string;
  finalizedRound: 0 | 1 | 2 | 3 | 4 | 5;
  currentRound: 1 | 2 | 3 | 4 | 5;
  currentMatchCount: number;
  completedMatchCount: number;
  stageComplete: boolean;
  nextStageName: string | null;
  nextStageType: "swiss" | "playoff" | null;
}

export interface MajorPlayoffRuntimeData {
  seasonId: string;
  stageRunId: string;
  currentRound: "quarterfinal" | "semifinal" | "final" | null;
  currentMatchCount: number;
  completedMatchCount: number;
  resultPendingConfirmation: boolean;
}

interface RuntimeMatch {
  majorStageRunId: string | null;
  ownership: string;
  round: number | null;
  entryRound: string | null;
  managedKey: string | null;
  status: string;
}

interface RuntimeStageRun {
  id: string;
  stageKey: string;
  finalizedRound: number;
  ruleSnapshot: unknown;
}

export function buildMajorRuntimeData({
  seasonId,
  stageRuns,
  matches,
  finalResultStatus,
}: {
  seasonId: string;
  stageRuns: RuntimeStageRun[];
  matches: RuntimeMatch[];
  finalResultStatus: string | null | undefined;
}): {
  swissRuntime: MajorSwissRuntimeData | null;
  playoffRuntime: MajorPlayoffRuntimeData | null;
} {
  const runsWithSnapshots = stageRuns.map((run) => {
    const snapshot = parseMajorRunSnapshot(run.ruleSnapshot, run.stageKey);
    return {
      run,
      snapshot,
      order: snapshot.stagePlan.findIndex((stage) => stage.key === run.stageKey),
    };
  });
  const activeRun = [...runsWithSnapshots].sort((a, b) => b.order - a.order).at(0) ?? null;
  const stageRun = activeRun?.run ?? null;
  const frozenSnapshot = activeRun?.snapshot ?? null;
  const configuredStage = frozenSnapshot?.stage ?? null;
  const frozenStagePlan = frozenSnapshot?.stagePlan ?? [];
  let swissRuntime: MajorSwissRuntimeData | null = null;
  let playoffRuntime: MajorPlayoffRuntimeData | null = null;

  if (
    stageRun &&
    configuredStage?.type === "swiss" &&
    isMajorSwissFinalizedRound(stageRun.finalizedRound)
  ) {
    const finalizedRound = stageRun.finalizedRound;
    const currentRound = (finalizedRound === 5 ? 5 : finalizedRound + 1) as 1 | 2 | 3 | 4 | 5;
    const currentMatches = matches.filter(
      (match) =>
        match.majorStageRunId === stageRun.id &&
        match.ownership === "major_stage" &&
        match.round === currentRound,
    );
    const nextStage =
      finalizedRound === 5
        ? (frozenStagePlan[
            frozenStagePlan.findIndex((stage) => stage.key === stageRun.stageKey) + 1
          ] ?? null)
        : null;
    swissRuntime = {
      seasonId,
      stageRunId: stageRun.id,
      stageKey: stageRun.stageKey,
      stageName: configuredStage.name,
      finalizedRound,
      currentRound,
      currentMatchCount: currentMatches.length,
      completedMatchCount: currentMatches.filter((match) => match.status === "finished").length,
      stageComplete: finalizedRound === 5,
      nextStageName: nextStage?.name ?? null,
      nextStageType:
        nextStage?.type === "swiss"
          ? "swiss"
          : nextStage?.type === "single_elim"
            ? "playoff"
            : null,
    };
  }

  if (stageRun && configuredStage?.type === "single_elim") {
    const playoffMatches = matches.filter(
      (match) => match.majorStageRunId === stageRun.id && match.ownership === "major_stage",
    );
    const byKey = new Map(playoffMatches.map((match) => [match.managedKey, match]));
    const qfKeys = ["qf-1", "qf-2", "qf-3", "qf-4"];
    const sfKeys = ["sf-1", "sf-2"];
    const finalKeys = frozenSnapshot?.hasThirdPlaceMatch ? ["final-1", "third-1"] : ["final-1"];
    const allPresent = (keys: string[]) => keys.every((key) => byKey.has(key));
    const allFinished = (keys: string[]) =>
      keys.every((key) => byKey.get(key)?.status === "finished");
    const currentRound =
      finalResultStatus != null
        ? null
        : !allFinished(qfKeys) || !allPresent(sfKeys)
          ? "quarterfinal"
          : !allFinished(sfKeys) || !allPresent(finalKeys)
            ? "semifinal"
            : "final";
    const currentKeys =
      currentRound === "quarterfinal"
        ? qfKeys
        : currentRound === "semifinal"
          ? sfKeys
          : currentRound === "final"
            ? finalKeys
            : [];
    const currentMatches = currentKeys.flatMap((key) => {
      const match = byKey.get(key);
      return match ? [match] : [];
    });
    playoffRuntime = {
      seasonId,
      stageRunId: stageRun.id,
      currentRound,
      currentMatchCount: currentMatches.length,
      completedMatchCount: currentMatches.filter((match) => match.status === "finished").length,
      resultPendingConfirmation: finalResultStatus === "pending_confirmation",
    };
  }

  return { swissRuntime, playoffRuntime };
}

function isMajorSwissFinalizedRound(value: number): value is 0 | 1 | 2 | 3 | 4 | 5 {
  return value === 0 || value === 1 || value === 2 || value === 3 || value === 4 || value === 5;
}
