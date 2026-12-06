import { assertCompetitionMatch } from "@/lib/matches/competition-context";
import { syncAutomaticPickEmInTx } from "@/lib/predictions/service";
import { and, eq, inArray } from "drizzle-orm";
import { writeAuditInTx } from "@/lib/audit/write";
import { resolveManagedMajorProfile } from "@/lib/competition/definition";

import type { TxDb } from "@/db/client";
import { majorFinalResults, majorStageEntrants, majorStageRuns, matches } from "@/db/schema";
import { AppError, ErrorCode } from "@/lib/errors";
import { validateSeriesScore } from "@/lib/matches/result-rules";
import { assertSeasonAllowsTournamentMutationInTx } from "@/lib/postevent/guard";
import { buildFinalMajorPlacements, parseMajorFinalPlacementGroups } from "@/lib/major/placement";
import {
  generateMajorPlayoffNextRound,
  generateMajorPlayoffQuarterfinals,
  projectMajorPlayoff,
  seedMajorPlayoffEntrants,
  type MajorPlayoffMatchFact,
  type MajorPlayoffRound,
} from "@/lib/major/playoff";
import {
  getMajorSwissQualifiers,
  projectMajorSwissStage,
  type MajorSwissMatchFact,
} from "@/lib/major/swiss";
import {
  makeMajorRunSnapshotV4,
  materializeMajorStagePlan,
  parseMajorRunSnapshot,
} from "@/lib/major/run-snapshot";
import {
  loadMajorStageEntrantsInTx,
  loadMajorTournamentEntrantsInTx,
} from "@/lib/major/run-entrants";
import { majorAppError } from "@/lib/major/errors";

type FrozenStage = {
  key: string;
  name: string;
  type: string;
  teamCount: number;
  matchFormat: string;
  finalFormat: string | null;
};
type FrozenSnapshot = ReturnType<typeof parseMajorRunSnapshot>;
type PlayoffStep = "quarterfinal" | "semifinal" | "third_place" | "final";

export interface MajorPlayoffStartResult {
  sourceStageRunId: string;
  stageRunId: string;
  created: boolean;
  matchCount: number;
}

export interface MajorPlayoffFinalizationResult {
  stageRunId: string;
  finalizedRound: PlayoffStep;
  createdNextRound: number;
  resultPendingConfirmation: boolean;
  alreadyFinalized: boolean;
}

function swissFact(match: typeof matches.$inferSelect): MajorSwissMatchFact {
  assertCompetitionMatch(match);
  if (
    match.round === null ||
    match.round < 1 ||
    match.round > 5 ||
    match.status !== "finished" ||
    match.completedAt === null ||
    match.scoreA === null ||
    match.scoreB === null
  ) {
    throw majorAppError(ErrorCode.VALIDATION_FAILED, "incompleteSwissResults");
  }
  try {
    validateSeriesScore(match.format, match.scoreA, match.scoreB);
  } catch {
    throw majorAppError(ErrorCode.VALIDATION_FAILED, "invalidSwissResults");
  }
  return {
    matchId: match.id,
    round: match.round as 1 | 2 | 3 | 4 | 5,
    entryAId: match.entryAId,
    entryBId: match.entryBId,
    winnerId: match.scoreA > match.scoreB ? match.entryAId : match.entryBId,
  };
}

function playoffFact(match: typeof matches.$inferSelect): MajorPlayoffMatchFact {
  assertCompetitionMatch(match);
  if (
    match.entryRound !== "quarterfinal" &&
    match.entryRound !== "semifinal" &&
    match.entryRound !== "third_place" &&
    match.entryRound !== "final"
  ) {
    throw new AppError(ErrorCode.INTERNAL_ERROR, "托管淘汰赛比赛缺少有效轮次身份。");
  }
  if (
    match.status !== "finished" ||
    match.completedAt === null ||
    match.scoreA === null ||
    match.scoreB === null
  ) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, "淘汰赛轮次仍有未完成或无正式比分的比赛。");
  }
  try {
    validateSeriesScore(match.format, match.scoreA, match.scoreB);
  } catch {
    throw new AppError(ErrorCode.VALIDATION_FAILED, "淘汰赛轮次含非法正式比分。");
  }
  const slot = Number(match.managedKey?.split("-").at(-1));
  if (!Number.isInteger(slot) || slot < 1)
    throw new AppError(ErrorCode.INTERNAL_ERROR, "托管淘汰赛比赛缺少稳定槽位。");
  return {
    matchId: match.id,
    round: match.entryRound as MajorPlayoffRound,
    slot,
    entryAId: match.entryAId,
    entryBId: match.entryBId,
    winnerId: match.scoreA > match.scoreB ? match.entryAId : match.entryBId,
  };
}

function samePair(match: typeof matches.$inferSelect, entryAId: string, entryBId: string): boolean {
  return (
    (match.entryAId === entryAId && match.entryBId === entryBId) ||
    (match.entryAId === entryBId && match.entryBId === entryAId)
  );
}

function validatePlayoffSourceStage(
  snapshotValue: FrozenSnapshot,
  stageRun: typeof majorStageRuns.$inferSelect,
): FrozenStage {
  if (
    snapshotValue.stage.key !== stageRun.stageKey ||
    snapshotValue.stage.type !== "swiss" ||
    stageRun.finalizedRound !== 5
  ) {
    throw majorAppError(ErrorCode.SEASON_INVALID_STATUS, "sourceStageIncomplete", {
      stageName: snapshotValue.stage.name,
    });
  }
  const stagePlan = materializeMajorStagePlan(snapshotValue);
  if (!resolveManagedMajorProfile({ stagePlan })) {
    throw new AppError(
      ErrorCode.SEASON_CAPABILITY_DISABLED,
      "冻结的 Major 阶段计划不属于受支持的 managed profile。",
    );
  }
  const index = snapshotValue.stagePlan.findIndex((stage) => stage.key === stageRun.stageKey);
  const playoff = snapshotValue.stagePlan[index + 1];
  if (
    !playoff ||
    playoff.type !== "single_elim" ||
    playoff.teamCount !== 8 ||
    playoff.matchFormat !== "bo3" ||
    playoff.finalFormat !== "bo5"
  ) {
    throw new AppError(
      ErrorCode.SEASON_CAPABILITY_DISABLED,
      "最后一个瑞士轮阶段后未配置可运行的标准淘汰赛。",
    );
  }
  return playoff;
}

/** Creates only the QF facts; later rounds are created after their upstream result is finalized. */
export async function startMajorPlayoffInTransaction(
  tx: TxDb,
  input: {
    seasonId: string;
    sourceStageRunId: string;
    actorId: string;
    hasThirdPlaceMatch?: boolean;
  },
): Promise<MajorPlayoffStartResult> {
  await assertSeasonAllowsTournamentMutationInTx(tx, input.seasonId);
  const [sourceRun] = await tx
    .select()
    .from(majorStageRuns)
    .where(
      and(
        eq(majorStageRuns.id, input.sourceStageRunId),
        eq(majorStageRuns.seasonId, input.seasonId),
      ),
    )
    .for("update");
  if (!sourceRun)
    throw majorAppError(ErrorCode.NOT_FOUND, "sourceStageNotFound", { stageName: "Swiss" });
  const sourceSnapshot = parseMajorRunSnapshot(sourceRun.ruleSnapshot, sourceRun.stageKey);
  const playoffStage = validatePlayoffSourceStage(sourceSnapshot, sourceRun);
  const [existingRun] = await tx
    .select()
    .from(majorStageRuns)
    .where(
      and(
        eq(majorStageRuns.seasonId, input.seasonId),
        eq(majorStageRuns.stageKey, playoffStage.key),
      ),
    )
    .for("update");
  if (existingRun) {
    const existing = await tx
      .select({ id: matches.id })
      .from(matches)
      .where(
        and(
          eq(matches.majorStageRunId, existingRun.id),
          eq(matches.ownership, "major_stage"),
          eq(matches.entryRound, "quarterfinal"),
        ),
      )
      .for("update");
    if (existing.length !== 4)
      throw new AppError(
        ErrorCode.INTERNAL_ERROR,
        "淘汰赛 StageRun 已存在但八强赛不完整，拒绝静默重建。",
      );
    return {
      sourceStageRunId: sourceRun.id,
      stageRunId: existingRun.id,
      created: false,
      matchCount: 4,
    };
  }
  const sourceEntrants = await loadMajorStageEntrantsInTx(tx, sourceRun.id);
  const sourceMatches = await tx
    .select()
    .from(matches)
    .where(and(eq(matches.majorStageRunId, sourceRun.id), eq(matches.ownership, "major_stage")))
    .for("update");
  const stageThree = projectMajorSwissStage({
    entrants: sourceEntrants.map((entrant) => ({
      teamId: entrant.competitionEntryId,
      initialStageSeed: entrant.stageSeed,
    })),
    matches: sourceMatches.map(swissFact),
    finalizedRound: 5,
  });
  const playoffEntrants = seedMajorPlayoffEntrants(getMajorSwissQualifiers(stageThree));
  const tournamentEntrants = await loadMajorTournamentEntrantsInTx(tx, input.seasonId);
  const frozenEntrantByTeam = new Map(
    tournamentEntrants.map((entrant) => [entrant.competitionEntryId, entrant]),
  );
  const [playoffRun] = await tx
    .insert(majorStageRuns)
    .values({
      seasonId: input.seasonId,
      stageKey: playoffStage.key,
      startedBy: input.actorId,
      ruleSnapshot: makeMajorRunSnapshotV4({
        ...sourceSnapshot,
        hasThirdPlaceMatch: input.hasThirdPlaceMatch === true,
      }),
    })
    .returning({ id: majorStageRuns.id });
  if (!playoffRun) throw new AppError(ErrorCode.INTERNAL_ERROR, "淘汰赛 StageRun 创建失败。");
  await tx.insert(majorStageEntrants).values(
    playoffEntrants.map((entrant) => {
      const frozen = frozenEntrantByTeam.get(entrant.teamId);
      if (!frozen)
        throw new AppError(ErrorCode.INTERNAL_ERROR, "淘汰赛入口不属于冻结的 Major 赛事事实。");
      return {
        stageRunId: playoffRun.id,
        seasonId: input.seasonId,
        tournamentEntrantId: frozen.entrantId,
        stageSeed: entrant.playoffSeed,
      };
    }),
  );
  const quarterfinals = generateMajorPlayoffQuarterfinals(playoffEntrants);
  const created = await tx
    .insert(matches)
    .values(
      quarterfinals.map((pairing) => ({
        seasonId: input.seasonId,
        entryAId: pairing.higherSeedTeamId,
        entryBId: pairing.lowerSeedTeamId,
        stage: playoffStage.key,
        round: null,
        entryRound: "quarterfinal",
        format: playoffStage.matchFormat as "bo3",
        status: "scheduled" as const,
        ownership: "major_stage" as const,
        majorStageRunId: playoffRun.id,
        managedKey: `qf-${pairing.slot}`,
      })),
    )
    .returning({ id: matches.id });
  if (created.length !== 4)
    throw new AppError(ErrorCode.INTERNAL_ERROR, "淘汰赛八强赛创建数量异常。");
  await writeAuditInTx(tx, {
    seasonId: input.seasonId,
    action: "major.playoff.start",
    actorId: input.actorId,
    targetId: playoffRun.id,
    meta: {
      sourceStageRunId: sourceRun.id,
      stageKey: playoffStage.key,
      entrants: 8,
      managedMatches: 4,
      hasThirdPlaceMatch: input.hasThirdPlaceMatch === true,
    },
  });
  return {
    sourceStageRunId: sourceRun.id,
    stageRunId: playoffRun.id,
    created: true,
    matchCount: created.length,
  };
}

function expectedMatches(
  managed: readonly (typeof matches.$inferSelect)[],
  round: PlayoffStep,
  expectedCount: number,
): readonly (typeof matches.$inferSelect)[] {
  const rows = managed.filter((match) => match.entryRound === round);
  if (rows.length !== expectedCount)
    throw new AppError(ErrorCode.VALIDATION_FAILED, `${round} 托管比赛不完整。`);
  return rows.sort((a, b) => a.managedKey!.localeCompare(b.managedKey!));
}

async function completeSwissFactsForFinalPlacement(
  tx: TxDb,
  seasonId: string,
  sourceSnapshot: FrozenSnapshot,
) {
  const profile = resolveManagedMajorProfile({
    stagePlan: materializeMajorStagePlan(sourceSnapshot),
  });
  if (!profile)
    throw new AppError(
      ErrorCode.INTERNAL_ERROR,
      "冻结的 Major 规则不属于受支持的 managed profile。",
    );
  const swissKeys = profile.swissStages.map((stage) => stage.key);
  const runs = await tx
    .select()
    .from(majorStageRuns)
    .where(and(eq(majorStageRuns.seasonId, seasonId), inArray(majorStageRuns.stageKey, swissKeys)))
    .for("update");
  if (runs.length !== swissKeys.length || runs.some((run) => run.finalizedRound !== 5))
    throw new AppError(
      ErrorCode.INTERNAL_ERROR,
      `最终名次缺少完整的 ${swissKeys.length} 个 Swiss StageRun。`,
    );
  const runByStageKey = new Map(runs.map((run) => [run.stageKey, run]));
  const runIds = runs.map((run) => run.id);
  const matchRows = await tx
    .select()
    .from(matches)
    .where(and(inArray(matches.majorStageRunId, runIds), eq(matches.ownership, "major_stage")))
    .for("update");
  const factsFor = async (key: string) => {
    const run = runByStageKey.get(key);
    if (!run) throw new AppError(ErrorCode.INTERNAL_ERROR, "最终名次缺少指定 Swiss StageRun。 ");
    return {
      entrants: (await loadMajorStageEntrantsInTx(tx, run.id)).map((entrant) => ({
        teamId: entrant.competitionEntryId,
        initialStageSeed: entrant.stageSeed,
      })),
      matches: matchRows.filter((match) => match.majorStageRunId === run.id).map(swissFact),
    };
  };
  const stageFacts: { stageKey: string; facts: Awaited<ReturnType<typeof factsFor>> }[] = [];
  for (const stageKey of swissKeys) {
    stageFacts.push({ stageKey, facts: await factsFor(stageKey) });
  }
  return stageFacts;
}

export async function finalizeMajorPlayoffRoundInTransaction(
  tx: TxDb,
  input: { seasonId: string; stageRunId: string; expectedRound: PlayoffStep; actorId: string },
): Promise<MajorPlayoffFinalizationResult> {
  await assertSeasonAllowsTournamentMutationInTx(tx, input.seasonId);
  const [run] = await tx
    .select()
    .from(majorStageRuns)
    .where(
      and(eq(majorStageRuns.id, input.stageRunId), eq(majorStageRuns.seasonId, input.seasonId)),
    )
    .for("update");
  if (!run)
    throw majorAppError(ErrorCode.NOT_FOUND, "sourceStageNotFound", { stageName: "淘汰赛" });
  const frozen = parseMajorRunSnapshot(run.ruleSnapshot, run.stageKey);
  if (
    frozen.stage.key !== run.stageKey ||
    frozen.stage.type !== "single_elim" ||
    frozen.stage.teamCount !== 8 ||
    frozen.stage.matchFormat !== "bo3" ||
    frozen.stage.finalFormat !== "bo5" ||
    typeof frozen.hasThirdPlaceMatch !== "boolean"
  ) {
    throw majorAppError(ErrorCode.SEASON_CAPABILITY_DISABLED, "playoffNotReady");
  }
  const entrants = await loadMajorStageEntrantsInTx(tx, run.id);
  const managed = await tx
    .select()
    .from(matches)
    .where(and(eq(matches.majorStageRunId, run.id), eq(matches.ownership, "major_stage")))
    .for("update");
  const seeded = seedMajorPlayoffEntrants(
    entrants.map((entrant) => ({
      teamId: entrant.competitionEntryId,
      finalStageSeed: entrant.stageSeed,
    })),
  );
  const qfs = expectedMatches(managed, "quarterfinal", 4);
  const expectedQfs = generateMajorPlayoffQuarterfinals(seeded);
  for (const pairing of expectedQfs) {
    const match = qfs[pairing.slot - 1];
    if (
      !match ||
      !samePair(match, pairing.higherSeedTeamId, pairing.lowerSeedTeamId) ||
      match.managedKey !== `qf-${pairing.slot}` ||
      match.format !== "bo3"
    ) {
      throw new AppError(ErrorCode.VALIDATION_FAILED, "八强赛托管事实与冻结的淘汰赛种子不一致。 ");
    }
  }
  if (input.expectedRound === "quarterfinal") {
    const existingSemifinals = managed.filter((match) => match.entryRound === "semifinal");
    if (existingSemifinals.length > 2)
      throw new AppError(ErrorCode.VALIDATION_FAILED, "半决赛托管比赛数量异常。 ");
    const qfFacts = qfs.map(playoffFact);
    const expectedSemifinals = generateMajorPlayoffNextRound({
      entrants: seeded,
      matches: qfFacts,
    }).map((pair) => ({
      managedKey: `sf-${pair.slot}`,
      entryAId: pair.higherSeedTeamId,
      entryBId: pair.lowerSeedTeamId,
    }));
    const expectedKeys = new Set<string>(
      expectedSemifinals.map((semifinal) => semifinal.managedKey),
    );
    if (
      existingSemifinals.some(
        (match) => match.managedKey === null || !expectedKeys.has(match.managedKey),
      )
    ) {
      throw new AppError(ErrorCode.VALIDATION_FAILED, "半决赛托管槽位不可识别。 ");
    }
    const existingByKey = new Map(existingSemifinals.map((match) => [match.managedKey, match]));
    for (const expected of expectedSemifinals) {
      const existing = existingByKey.get(expected.managedKey);
      if (
        existing &&
        (existing.format !== "bo3" || !samePair(existing, expected.entryAId, expected.entryBId))
      ) {
        throw new AppError(ErrorCode.VALIDATION_FAILED, "半决赛托管事实与八强赛胜者不一致。 ");
      }
    }
    const missing = expectedSemifinals.filter(
      (expected) => !existingByKey.has(expected.managedKey),
    );
    if (missing.length === 0)
      return {
        stageRunId: run.id,
        finalizedRound: "quarterfinal",
        createdNextRound: 0,
        resultPendingConfirmation: false,
        alreadyFinalized: true,
      };
    const created = await tx
      .insert(matches)
      .values(
        missing.map((semifinal) => ({
          seasonId: input.seasonId,
          entryAId: semifinal.entryAId,
          entryBId: semifinal.entryBId,
          stage: run.stageKey,
          entryRound: "semifinal" as const,
          format: "bo3" as const,
          status: "scheduled" as const,
          ownership: "major_stage" as const,
          majorStageRunId: run.id,
          managedKey: semifinal.managedKey,
        })),
      )
      .returning({ id: matches.id });
    if (created.length !== missing.length)
      throw new AppError(ErrorCode.INTERNAL_ERROR, "半决赛创建数量异常。 ");
    await writeAuditInTx(tx, {
      seasonId: input.seasonId,
      action: "major.playoff.finalize_round",
      actorId: input.actorId,
      targetId: run.id,
      meta: { finalizedRound: "quarterfinal", createdNextRound: created.length },
    });
    return {
      stageRunId: run.id,
      finalizedRound: "quarterfinal",
      createdNextRound: created.length,
      resultPendingConfirmation: false,
      alreadyFinalized: false,
    };
  }
  const semifinals = expectedMatches(managed, "semifinal", 2);
  const qfFacts = qfs.map(playoffFact);
  for (const [index, semifinal] of semifinals.entries()) {
    if (
      !samePair(semifinal, qfFacts[index * 2]!.winnerId, qfFacts[index * 2 + 1]!.winnerId) ||
      semifinal.managedKey !== `sf-${index + 1}` ||
      semifinal.format !== "bo3"
    ) {
      throw new AppError(ErrorCode.VALIDATION_FAILED, "半决赛托管事实与八强赛胜者不一致。 ");
    }
  }
  if (input.expectedRound === "semifinal") {
    const sfFacts = semifinals.map(playoffFact);
    const finalPair = generateMajorPlayoffNextRound({
      entrants: seeded,
      matches: [...qfFacts, ...sfFacts],
    })[0]!;
    const expected = [
      {
        managedKey: "final-1",
        entryRound: "final" as const,
        format: "bo5" as const,
        entryAId: finalPair.higherSeedTeamId,
        entryBId: finalPair.lowerSeedTeamId,
      },
      ...(frozen.hasThirdPlaceMatch
        ? [
            {
              managedKey: "third-1",
              entryRound: "third_place" as const,
              format: "bo3" as const,
              entryAId:
                sfFacts[0]!.winnerId === semifinals[0]!.entryAId
                  ? semifinals[0]!.entryBId
                  : semifinals[0]!.entryAId,
              entryBId:
                sfFacts[1]!.winnerId === semifinals[1]!.entryAId
                  ? semifinals[1]!.entryBId
                  : semifinals[1]!.entryAId,
            },
          ]
        : []),
    ];
    const existing = managed.filter(
      (match) => match.entryRound === "final" || match.entryRound === "third_place",
    );
    if (
      existing.some(
        (match) =>
          !expected.some(
            (slot) => slot.managedKey === match.managedKey && slot.entryRound === match.entryRound,
          ),
      )
    )
      throw new AppError(ErrorCode.VALIDATION_FAILED, "终轮托管槽位不可识别。 ");
    const existingByKey = new Map(existing.map((match) => [match.managedKey, match]));
    for (const slot of expected) {
      const match = existingByKey.get(slot.managedKey);
      if (
        match &&
        (match.format !== slot.format || !samePair(match, slot.entryAId!, slot.entryBId!))
      )
        throw new AppError(ErrorCode.VALIDATION_FAILED, "终轮托管事实与半决赛结果不一致。 ");
    }
    const missing = expected.filter((slot) => !existingByKey.has(slot.managedKey));
    if (missing.length === 0)
      return {
        stageRunId: run.id,
        finalizedRound: "semifinal",
        createdNextRound: 0,
        resultPendingConfirmation: false,
        alreadyFinalized: true,
      };
    const created = await tx
      .insert(matches)
      .values(
        missing.map((slot) => ({
          ...slot,
          seasonId: input.seasonId,
          stage: run.stageKey,
          status: "scheduled" as const,
          ownership: "major_stage" as const,
          majorStageRunId: run.id,
        })),
      )
      .returning({ id: matches.id });
    if (created.length !== missing.length)
      throw new AppError(ErrorCode.INTERNAL_ERROR, "淘汰赛后续比赛创建失败。 ");
    await writeAuditInTx(tx, {
      seasonId: input.seasonId,
      action: "major.playoff.finalize_round",
      actorId: input.actorId,
      targetId: run.id,
      meta: {
        finalizedRound: "semifinal",
        createdNextRound: created.length,
        hasThirdPlaceMatch: frozen.hasThirdPlaceMatch,
      },
    });
    return {
      stageRunId: run.id,
      finalizedRound: "semifinal",
      createdNextRound: created.length,
      resultPendingConfirmation: false,
      alreadyFinalized: false,
    };
  }
  const existingResult = await tx
    .select()
    .from(majorFinalResults)
    .where(eq(majorFinalResults.playoffStageRunId, run.id))
    .for("update");
  if (existingResult[0])
    return {
      stageRunId: run.id,
      finalizedRound: "final",
      createdNextRound: 0,
      resultPendingConfirmation: true,
      alreadyFinalized: true,
    };
  const final = expectedMatches(managed, "final", 1)[0]!;
  const thirdPlace = frozen.hasThirdPlaceMatch
    ? expectedMatches(managed, "third_place", 1)[0]!
    : null;
  const playoffFacts = [...qfs, ...semifinals, final, ...(thirdPlace ? [thirdPlace] : [])].map(
    playoffFact,
  );
  const playoff = projectMajorPlayoff({
    entrants: seeded,
    matches: playoffFacts,
    hasThirdPlaceMatch: frozen.hasThirdPlaceMatch,
  });
  const swiss = await completeSwissFactsForFinalPlacement(tx, input.seasonId, frozen);
  const allTournamentEntrants = await loadMajorTournamentEntrantsInTx(tx, input.seasonId);
  const stagePlan = materializeMajorStagePlan(frozen);
  const profile = resolveManagedMajorProfile({ stagePlan });
  if (!profile)
    throw new AppError(ErrorCode.INTERNAL_ERROR, "冻结的淘汰赛不属于受支持的 Major profile。");
  const placements = buildFinalMajorPlacements({
    tournamentTeams: allTournamentEntrants.map(({ competitionEntryId, tournamentSeed }) => ({
      teamId: competitionEntryId,
      tournamentSeed,
    })),
    stagePlan,
    swissStages: swiss,
    playoffMatches: playoffFacts,
    hasThirdPlaceMatch: frozen.hasThirdPlaceMatch,
  });
  const [result] = await tx
    .insert(majorFinalResults)
    .values({
      seasonId: input.seasonId,
      playoffStageRunId: run.id,
      championEntryId: playoff.championId,
      placementGroups: parseMajorFinalPlacementGroups(
        placements,
        playoff.championId,
        profile.entrantCapacity,
      ),
      status: "pending_confirmation",
      finalizedBy: input.actorId,
    })
    .returning({ id: majorFinalResults.id });
  if (!result) throw new AppError(ErrorCode.INTERNAL_ERROR, "正式最终名次创建失败。 ");
  await writeAuditInTx(tx, [
    {
      seasonId: input.seasonId,
      action: "major.playoff.finalize_round",
      actorId: input.actorId,
      targetId: run.id,
      meta: { finalizedRound: "final", createdNextRound: 0 },
    },
    {
      seasonId: input.seasonId,
      action: "major.result.pending_confirmation",
      actorId: input.actorId,
      targetId: result.id,
      meta: {
        playoffStageRunId: run.id,
        championEntryId: playoff.championId,
        placementGroupCount: placements.length,
        hasThirdPlaceMatch: frozen.hasThirdPlaceMatch,
      },
    },
  ]);
  await syncAutomaticPickEmInTx(tx, input.seasonId);
  return {
    stageRunId: run.id,
    finalizedRound: "final",
    createdNextRound: 0,
    resultPendingConfirmation: true,
    alreadyFinalized: false,
  };
}
