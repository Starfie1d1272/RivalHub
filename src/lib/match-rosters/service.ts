import { withDbTrafficSource } from "@/lib/observability/db-traffic";
import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import { writeAuditInTx } from "@/lib/audit/write";

import type { TxDb } from "@/db/client";
import {
  competitionEntries,
  competitionQualificationRuns,
  educationVerifications,
  eventRosterMembers,
  eventRosters,
  institutions,
  majorStageRuns,
  matchLineupIncidents,
  matchRosterPlayers,
  matchRosters,
  seasons,
  users,
  type Match as DbMatch,
} from "@/db/schema";
import { AppError, ErrorCode } from "@/lib/errors";
import { frozenStageRunAffiliationRules } from "@/lib/major/frozen-affiliation-rules";
import { parseMajorRunSnapshot } from "@/lib/major/run-snapshot";
import {
  evaluateExternalStrengthRule,
  getPlayerStrengthBreakdown,
  type PlayerStrengthInput,
} from "@/lib/major/player-strength";
import { unresolvedQualificationFindings } from "@/lib/competition-entries/restriction-overrides";
import type { FrozenRestrictionOverrideSnapshot } from "@/lib/major/run-snapshot";
import { lockCompetitionMatchInTx as lockMatchInTx } from "@/lib/matches/locking";
import type { CompetitionMatch } from "@/lib/matches/competition-context";
import {
  recordGameplaySteamIdentityInTx,
  resolveGameplayUsersBySteam64InTx,
} from "@/lib/identity/gameplay-steam";
import { lockGameplayIdentityWriteInTx } from "@/lib/identity/write-lock";
import { loadActiveSanctionsInTx } from "@/lib/discipline/service";
import { assertSinglePrestartEntryCoherenceInTx } from "@/lib/event-rosters/coherence";
import type { CompetitiveProfileConfig, InstitutionAffiliationRule } from "@/types/season";
import { evaluateStartingLineup, type LineupMemberFact } from "./lineup";
import { resolveMatchLineupPolicy, type MatchLineupPolicy } from "./policy";

type Match = CompetitionMatch<DbMatch>;

/**
 * G1 transactional services behind every explicit lineup action:
 * participant submit, admin select, confirm, and the start gate.
 * Server Actions stay thin wrappers (session + revalidate) around these so the
 * local PostgreSQL integration suite can drive the exact production logic.
 */

export interface TeamLineupContext {
  /** Affiliation rules frozen in the StageRun snapshot; empty outside Major. */
  rules: readonly InstitutionAffiliationRule[];
  frozenRosterUserIds: ReadonlySet<string> | null;
  memberFacts: Map<string, LineupMemberFact>;
  competitiveProfile: CompetitiveProfileConfig | null;
  frozenCompetitiveFacts: Map<string, PlayerStrengthInput> | null;
  /** Source revision of the frozen event roster, used to bind snapshot overrides. */
  frozenRosterRevisionId: string | null;
  /** Explicitly absent on legacy StageRuns, which must not gain new rules. */
  externalStrengthGapEnabled: boolean;
  frozenRestrictionOverrides: readonly FrozenRestrictionOverrideSnapshot[];
  policy: MatchLineupPolicy;
}

function frozenCompetitiveProfile(ruleSnapshot: unknown): CompetitiveProfileConfig | null {
  if (!ruleSnapshot || typeof ruleSnapshot !== "object")
    throw new AppError(ErrorCode.INTERNAL_ERROR, "StageRun 缺少冻结规则。");
  const candidate = (ruleSnapshot as { competitiveProfile?: unknown }).competitiveProfile;
  if (candidate === null) return null;
  if (!candidate || typeof candidate !== "object")
    throw new AppError(ErrorCode.INTERNAL_ERROR, "StageRun 缺少冻结的竞技档案规则。");
  const profile = candidate as Partial<CompetitiveProfileConfig>;
  if (
    typeof profile.platform !== "string" ||
    typeof profile.currentSeasonKey !== "string" ||
    typeof profile.previousSeasonKey !== "string" ||
    !Array.isArray(profile.rankOrder)
  )
    throw new AppError(ErrorCode.INTERNAL_ERROR, "StageRun 冻结的竞技档案规则不可用。");
  const policy = profile.evidencePolicy;
  if (
    policy &&
    (policy.historicalWeight !== 50 ||
      policy.referenceSeasonWeight !== 20 ||
      policy.recentSeasonWeight !== 30 ||
      typeof policy.referenceSeasonKey !== "string" ||
      !Array.isArray(policy.recentSeasonKeys) ||
      !policy.recentSeasonKeys.every((key) => typeof key === "string") ||
      (policy.sourceSelection !== undefined &&
        policy.sourceSelection !== "primary_then_fallback" &&
        policy.sourceSelection !== "strongest_equivalent"))
  ) {
    throw new AppError(ErrorCode.INTERNAL_ERROR, "StageRun 冻结的竞技参考策略不可用。");
  }
  if (
    profile.externalStrengthMaxStarGap !== undefined &&
    (!Number.isSafeInteger(profile.externalStrengthMaxStarGap) ||
      profile.externalStrengthMaxStarGap < 0)
  ) {
    throw new AppError(ErrorCode.INTERNAL_ERROR, "StageRun 冻结的外校星差阈值不可用。 ");
  }
  const fallback = profile.fallbackConversion;
  if (
    fallback &&
    (fallback.sourcePlatform !== "fivee" ||
      typeof fallback.version !== "string" ||
      !fallback.seasonKeyMap ||
      typeof fallback.seasonKeyMap !== "object" ||
      (!fallback.mapping && !fallback.rankMap) ||
      (fallback.mapping && typeof fallback.mapping !== "object") ||
      (fallback.rankMap && typeof fallback.rankMap !== "object"))
  ) {
    throw new AppError(
      ErrorCode.INTERNAL_ERROR,
      "本阶段已锁定的 5E 换算规则不可用，请联系赛事管理员。",
    );
  }
  return {
    platform: profile.platform,
    currentSeasonKey: profile.currentSeasonKey,
    previousSeasonKey: profile.previousSeasonKey,
    rankOrder: profile.rankOrder.filter((rank): rank is string => typeof rank === "string"),
    evidencePolicy: policy
      ? {
          historicalWeight: 50,
          referenceSeasonKey: policy.referenceSeasonKey,
          referenceSeasonWeight: 20,
          recentSeasonKeys: [...policy.recentSeasonKeys],
          recentSeasonWeight: 30,
          ...(policy.sourceSelection ? { sourceSelection: policy.sourceSelection } : {}),
        }
      : undefined,
    fallbackConversion: fallback
      ? {
          sourcePlatform: "fivee",
          version: fallback.version,
          seasonKeyMap: { ...fallback.seasonKeyMap },
          ...(fallback.mapping ? { mapping: fallback.mapping } : {}),
          ...(fallback.rankMap ? { rankMap: { ...fallback.rankMap } } : {}),
        }
      : undefined,
    externalStrengthMaxStarGap:
      typeof profile.externalStrengthMaxStarGap === "number"
        ? profile.externalStrengthMaxStarGap
        : undefined,
  };
}

function frozenCompetitiveFacts(ruleSnapshot: unknown): Map<string, PlayerStrengthInput> {
  if (!ruleSnapshot || typeof ruleSnapshot !== "object")
    throw new AppError(ErrorCode.INTERNAL_ERROR, "StageRun 缺少冻结竞技事实。");
  const rows = (ruleSnapshot as { frozenCompetitiveFacts?: unknown }).frozenCompetitiveFacts;
  if (!Array.isArray(rows))
    throw new AppError(ErrorCode.INTERNAL_ERROR, "StageRun 缺少冻结竞技事实。");
  const result = new Map<string, PlayerStrengthInput>();
  for (const row of rows) {
    if (!row || typeof row !== "object")
      throw new AppError(ErrorCode.INTERNAL_ERROR, "StageRun 冻结竞技事实不可用。");
    const value = row as {
      userId?: unknown;
      label?: unknown;
      historicalPeak?: unknown;
      previousSeasonPeak?: unknown;
      currentSeasonPeak?: unknown;
      recentSeasonPeaks?: unknown;
    };
    if (typeof value.userId !== "string" || !value.userId)
      throw new AppError(ErrorCode.INTERNAL_ERROR, "StageRun 冻结竞技事实不可用。");
    if (value.label !== undefined && (typeof value.label !== "string" || !value.label))
      throw new AppError(ErrorCode.INTERNAL_ERROR, "StageRun 冻结竞技事实不可用。");
    const rank = (fact: unknown) => {
      if (fact === null) return null;
      if (!fact || typeof fact !== "object")
        throw new AppError(ErrorCode.INTERNAL_ERROR, "StageRun 冻结竞技事实不可用。");
      const candidate = fact as {
        rank?: unknown;
        rating?: unknown;
        ratingComparable?: unknown;
        stars?: unknown;
        sourcePlatform?: unknown;
        sourceSeasonKey?: unknown;
        sourceRank?: unknown;
        sourceStars?: unknown;
        conversionVersion?: unknown;
      };
      if (typeof candidate.rank !== "string" || typeof candidate.rating !== "number")
        throw new AppError(ErrorCode.INTERNAL_ERROR, "StageRun 冻结竞技事实不可用。");
      if (
        candidate.ratingComparable !== undefined &&
        typeof candidate.ratingComparable !== "boolean"
      )
        throw new AppError(ErrorCode.INTERNAL_ERROR, "StageRun 冻结竞技事实不可用。");
      if (
        candidate.stars !== undefined &&
        candidate.stars !== null &&
        typeof candidate.stars !== "number"
      )
        throw new AppError(ErrorCode.INTERNAL_ERROR, "StageRun 冻结竞技事实不可用。");
      if (
        candidate.sourceStars !== undefined &&
        candidate.sourceStars !== null &&
        (typeof candidate.sourceStars !== "number" ||
          !Number.isSafeInteger(candidate.sourceStars) ||
          candidate.sourceStars < 0)
      )
        throw new AppError(ErrorCode.INTERNAL_ERROR, "StageRun 冻结竞技事实不可用。");
      if (candidate.sourcePlatform !== undefined && typeof candidate.sourcePlatform !== "string")
        throw new AppError(ErrorCode.INTERNAL_ERROR, "StageRun 冻结竞技事实不可用。");
      if (
        candidate.sourceSeasonKey !== undefined &&
        candidate.sourceSeasonKey !== null &&
        typeof candidate.sourceSeasonKey !== "string"
      )
        throw new AppError(ErrorCode.INTERNAL_ERROR, "StageRun 冻结竞技事实不可用。");
      if (candidate.sourceRank !== undefined && typeof candidate.sourceRank !== "string")
        throw new AppError(ErrorCode.INTERNAL_ERROR, "StageRun 冻结竞技事实不可用。");
      if (
        candidate.conversionVersion !== undefined &&
        candidate.conversionVersion !== null &&
        typeof candidate.conversionVersion !== "string"
      )
        throw new AppError(ErrorCode.INTERNAL_ERROR, "StageRun 冻结竞技事实不可用。");
      return {
        rank: candidate.rank,
        rating: candidate.rating,
        ratingComparable: candidate.ratingComparable,
        stars: candidate.stars as number | null | undefined,
        sourcePlatform: candidate.sourcePlatform,
        sourceSeasonKey: candidate.sourceSeasonKey as string | null | undefined,
        sourceRank: candidate.sourceRank,
        sourceStars: candidate.sourceStars as number | null | undefined,
        conversionVersion: candidate.conversionVersion as string | undefined,
      };
    };
    if (value.recentSeasonPeaks !== undefined && !Array.isArray(value.recentSeasonPeaks))
      throw new AppError(ErrorCode.INTERNAL_ERROR, "StageRun 冻结竞技事实不可用。");
    result.set(value.userId, {
      userId: value.userId,
      label: typeof value.label === "string" ? value.label : value.userId,
      historicalPeak: rank(value.historicalPeak),
      previousSeasonPeak: rank(value.previousSeasonPeak),
      currentSeasonPeak: rank(value.currentSeasonPeak),
      recentSeasonPeaks: Array.isArray(value.recentSeasonPeaks)
        ? value.recentSeasonPeaks.map(rank)
        : undefined,
    });
  }
  return result;
}

function assertScheduledOrThrow(match: Pick<Match, "status">): void {
  if (match.status !== "scheduled") {
    throw new AppError(
      ErrorCode.MATCH_INVALID_TRANSITION,
      `比赛当前状态为 ${match.status}，阵容只能在开赛前调整。`,
    );
  }
}

/** Lock the mutable roster owner before validating or persisting a lineup. */
async function lockCurrentEventRosterForLineupInTx(
  tx: TxDb,
  match: Match,
  entryId: string,
): Promise<void> {
  const [entry] = await tx
    .select({ id: competitionEntries.id })
    .from(competitionEntries)
    .where(
      and(eq(competitionEntries.id, entryId), eq(competitionEntries.competitionId, match.seasonId)),
    )
    .for("update");
  if (!entry || (match.entryAId !== entryId && match.entryBId !== entryId)) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, "参赛队伍不属于本场比赛的赛季。");
  }

  const [roster] = await tx
    .select({ status: eventRosters.status })
    .from(eventRosters)
    .where(eq(eventRosters.entryId, entryId))
    .for("update");
  const allowedStatuses =
    match.qualificationRunId || match.testConfig ? ["confirmed", "frozen"] : ["frozen"];
  if (!roster || !allowedStatuses.includes(roster.status)) {
    throw new AppError(
      ErrorCode.VALIDATION_FAILED,
      "本队正式名单状态已变化，请刷新后重新提交阵容。",
    );
  }

  if (match.qualificationRunId || match.testConfig) {
    await assertSinglePrestartEntryCoherenceInTx(tx, match.seasonId, {
      competitionEntryId: entryId,
    });
  }
}

/** Entrant membership resolves its confirmed event roster or the later frozen snapshot. */
async function loadEventRosterUserIdsInTx(
  tx: TxDb,
  seasonId: string,
  entryId: string,
  allowedStatuses: readonly ("confirmed" | "frozen")[],
): Promise<{
  ids: ReadonlySet<string>;
  verificationsByUser: Map<string, LineupMemberFact["verification"]>;
  rosterRevisionId: string | null;
}> {
  const [roster] = await tx
    .select({
      id: eventRosters.id,
      status: eventRosters.status,
      sourceRosterRevisionId: eventRosters.sourceRosterRevisionId,
    })
    .from(eventRosters)
    .innerJoin(competitionEntries, eq(competitionEntries.id, eventRosters.entryId))
    .where(and(eq(competitionEntries.competitionId, seasonId), eq(eventRosters.entryId, entryId)));
  if (!roster || !allowedStatuses.includes(roster.status as "confirmed" | "frozen")) {
    throw new AppError(ErrorCode.INTERNAL_ERROR, "本队缺少已锁定的赛事名单，无法校验本场阵容。");
  }

  const rows = await tx
    .select({
      id: eventRosterMembers.id,
      userId: eventRosterMembers.userId,
      status: educationVerifications.status,
      institutionCode: institutions.moeInstitutionCode,
      academicStatus: educationVerifications.academicStatus,
    })
    .from(eventRosterMembers)
    // The authoritative verification adopted by the frozen tournament roster.
    .innerJoin(
      educationVerifications,
      eq(educationVerifications.id, eventRosterMembers.educationVerificationId),
    )
    .innerJoin(institutions, eq(institutions.id, educationVerifications.institutionId))
    .where(
      and(eq(eventRosterMembers.eventRosterId, roster.id), eq(eventRosterMembers.isCurrent, true)),
    );

  const ids = new Set<string>();
  const verificationsByUser = new Map<string, LineupMemberFact["verification"]>();
  for (const row of rows) {
    ids.add(row.userId);
    if (!verificationsByUser.has(row.userId)) {
      verificationsByUser.set(row.userId, {
        institutionCode: row.institutionCode ?? null,
        academicStatus: row.academicStatus,
        status: row.status,
      });
    }
  }
  return { ids, verificationsByUser, rosterRevisionId: roster.sourceRosterRevisionId };
}

async function loadTeamLineupContextInTx(
  tx: TxDb,
  match: Match,
  entryId: string,
  lockRows: boolean,
): Promise<TeamLineupContext> {
  return withDbTrafficSource("match.lineup.read", async () => {
    const canonicalEntry = await tx
      .select({ id: competitionEntries.id })
      .from(competitionEntries)
      .where(
        and(
          eq(competitionEntries.competitionId, match.seasonId),
          eq(competitionEntries.id, entryId),
        ),
      );
    if (canonicalEntry.length === 0 || (match.entryAId !== entryId && match.entryBId !== entryId)) {
      throw new AppError(ErrorCode.VALIDATION_FAILED, "参赛队伍不属于本场比赛的赛季。");
    }

    let rules: readonly InstitutionAffiliationRule[] = [];
    let frozenRosterUserIds: ReadonlySet<string> | null = null;
    let verificationsByUser: Map<string, LineupMemberFact["verification"]> | null = null;
    let competitiveProfile: CompetitiveProfileConfig | null = null;
    let frozenCompetitiveFactsByUser: Map<string, PlayerStrengthInput> | null = null;
    let frozenRosterRevisionId: string | null = null;
    let externalStrengthGapEnabled = false;
    let frozenRestrictionOverrides: readonly FrozenRestrictionOverrideSnapshot[] = [];
    const [season] = await tx
      .select({
        starterCount: seasons.starterCount,
        competitionTemplate: seasons.competitionTemplate,
      })
      .from(seasons)
      .where(eq(seasons.id, match.seasonId));
    if (!season) throw new AppError(ErrorCode.INTERNAL_ERROR, "比赛所属赛季不存在。");
    let policy: MatchLineupPolicy;
    if (match.ownership !== "major_stage") {
      policy = resolveMatchLineupPolicy({
        ownership: match.ownership,
        seasonStarterCount: season.starterCount,
      });
    } else {
      // Assigned below after the canonical StageRun snapshot has been loaded.
      policy = { starterCount: 0, maxSubstitutes: 0 };
    }

    if (match.ownership === "major_stage") {
      if (!match.majorStageRunId) {
        throw new AppError(ErrorCode.INTERNAL_ERROR, "托管比赛缺少对应的 StageRun。");
      }
      const [stageRun] = await tx
        .select({ ruleSnapshot: majorStageRuns.ruleSnapshot, stageKey: majorStageRuns.stageKey })
        .from(majorStageRuns)
        .where(eq(majorStageRuns.id, match.majorStageRunId));
      if (!stageRun) {
        throw new AppError(ErrorCode.INTERNAL_ERROR, "托管比赛缺少对应的 StageRun。");
      }
      // Parse once before every frozen consumer; never use mutable season rules.
      const frozenSnapshot = parseMajorRunSnapshot(stageRun.ruleSnapshot, stageRun.stageKey);
      externalStrengthGapEnabled =
        frozenSnapshot.qualificationPolicy?.externalStrengthGap?.enabled === true;
      frozenRestrictionOverrides = frozenSnapshot.frozenRestrictionOverrides ?? [];
      policy = resolveMatchLineupPolicy({
        ownership: match.ownership,
        seasonStarterCount: season.starterCount,
        majorStageRun: stageRun,
      });
      // Frozen at StageRun creation; never read from mutable season configuration.
      rules = frozenStageRunAffiliationRules(stageRun.ruleSnapshot);
      const configuredCompetitiveProfile = frozenCompetitiveProfile(stageRun.ruleSnapshot);
      // The StageRun policy is the runtime authority.  Keep the profile's
      // platform/rank facts, but consume the threshold that was frozen with
      // this run instead of a mutable or merely duplicated profile value.
      competitiveProfile =
        configuredCompetitiveProfile && frozenSnapshot.qualificationPolicy?.externalStrengthGap
          ? {
              ...configuredCompetitiveProfile,
              externalStrengthMaxStarGap:
                frozenSnapshot.qualificationPolicy.externalStrengthGap.maxGap,
            }
          : configuredCompetitiveProfile;
      frozenCompetitiveFactsByUser = competitiveProfile
        ? frozenCompetitiveFacts(stageRun.ruleSnapshot)
        : null;
      const frozen = await loadEventRosterUserIdsInTx(tx, match.seasonId, entryId, ["frozen"]);
      frozenRosterUserIds = frozen.ids;
      verificationsByUser = frozen.verificationsByUser;
      frozenRosterRevisionId = frozen.rosterRevisionId;
      if (externalStrengthGapEnabled && !competitiveProfile) {
        throw new AppError(
          ErrorCode.INTERNAL_ERROR,
          "StageRun 启用了外校星差规则但缺少冻结竞技档案。 ",
        );
      }
    }

    if (match.qualificationRunId || (match.testConfig && season.competitionTemplate === "major")) {
      const coherent = await assertSinglePrestartEntryCoherenceInTx(
        tx,
        match.seasonId,
        { competitionEntryId: entryId },
        { lockRows },
      );
      if (coherent.eventRoster.status !== "confirmed" && coherent.eventRoster.status !== "frozen") {
        throw new AppError(
          ErrorCode.INTERNAL_ERROR,
          "Play-in 队伍缺少已确认的赛事名单，无法校验本场阵容。",
        );
      }
      const roster = await loadEventRosterUserIdsInTx(tx, match.seasonId, entryId, [
        "confirmed",
        "frozen",
      ]);
      frozenRosterUserIds = roster.ids;
      verificationsByUser = roster.verificationsByUser;
      frozenRosterRevisionId = roster.rosterRevisionId;
      const run = match.qualificationRunId
        ? (
            await tx
              .select()
              .from(competitionQualificationRuns)
              .where(
                and(
                  eq(competitionQualificationRuns.id, match.qualificationRunId),
                  eq(competitionQualificationRuns.seasonId, match.seasonId),
                ),
              )
          )[0]
        : null;
      const snapshot = match.testConfig
        ? match.testConfig.eligibility?.[entryId === match.entryAId ? "a" : "b"]
        : coherent.eventRoster.eligibilitySnapshot;
      if (
        !snapshot ||
        snapshot.version !== 1 ||
        snapshot.entryId !== entryId ||
        snapshot.rosterRevisionId !== roster.rosterRevisionId ||
        (match.qualificationRunId &&
          (!run?.eligibilityPolicy ||
            JSON.stringify(snapshot.policy) !== JSON.stringify(run.eligibilityPolicy)))
      ) {
        throw new AppError(
          ErrorCode.VALIDATION_FAILED,
          match.testConfig
            ? "测试赛资格快照与当前名单不一致，请按最新名单重新创建测试赛。"
            : "Play-in 资格快照缺失或名单版本已变化，请先同步已批准名单。",
        );
      }
      rules = snapshot.policy.affiliationRules;
      competitiveProfile = snapshot.policy.competitiveProfile;
      externalStrengthGapEnabled = snapshot.policy.externalStrengthGapEnabled;
      frozenCompetitiveFactsByUser = new Map(
        snapshot.competitiveFacts.map((fact) => [fact.userId, fact]),
      );
      frozenRestrictionOverrides = snapshot.restrictionOverrides;
      policy = {
        starterCount: snapshot.policy.starterCount,
        maxSubstitutes: snapshot.policy.maxSubstitutes,
      };
    }

    const acceptedRosterStatuses =
      match.qualificationRunId || match.testConfig
        ? (["confirmed", "frozen"] as const)
        : (["frozen"] as const);
    const memberRows = await tx
      .select({ id: eventRosterMembers.id, userId: eventRosterMembers.userId })
      .from(eventRosterMembers)
      .innerJoin(eventRosters, eq(eventRosters.id, eventRosterMembers.eventRosterId))
      .where(
        and(
          eq(eventRosters.entryId, entryId),
          inArray(eventRosters.status, acceptedRosterStatuses),
          eq(eventRosterMembers.isCurrent, true),
        ),
      );

    // H1: active match-participation sanctions apply to every ownership mode.
    const participationBans = await loadActiveSanctionsInTx(tx, {
      seasonId: match.seasonId,
      effect: "match_participation_block",
      subjectUserIds: memberRows.map((row) => row.userId),
    });

    const memberFacts = new Map<string, LineupMemberFact>();
    for (const row of memberRows) {
      memberFacts.set(row.id, {
        eventRosterMemberId: row.id,
        userId: row.userId,
        verification: (rules.length > 0 ? verificationsByUser?.get(row.userId) : null) ?? null,
        participationBlocked: participationBans.has(row.userId),
      });
    }

    return {
      rules,
      frozenRosterUserIds,
      memberFacts,
      competitiveProfile,
      frozenCompetitiveFacts: frozenCompetitiveFactsByUser,
      frozenRosterRevisionId,
      externalStrengthGapEnabled,
      frozenRestrictionOverrides,
      policy,
    };
  });
}

interface StartingLineupInput {
  match: Match;
  entryId: string;
  starterIds: readonly string[];
  substituteIds?: readonly string[];
}

export async function assertStartingLineupAllowedInTx(
  tx: TxDb,
  args: StartingLineupInput,
): Promise<{ affiliatedStarterCounts: Map<string, number> }> {
  const preflight = await evaluateStartingLineupInTx(tx, args, true);
  if (!preflight.valid)
    throw new AppError(ErrorCode.VALIDATION_FAILED, preflight.blockers.join("；"));
  return { affiliatedStarterCounts: preflight.affiliatedStarterCounts };
}

/** Advisory preflight inside a consistent read snapshot. Mutation callers revalidate under locks. */
export function getStartingLineupPreflightInTx(tx: TxDb, args: StartingLineupInput) {
  return evaluateStartingLineupInTx(tx, args, false);
}

async function evaluateStartingLineupInTx(
  tx: TxDb,
  args: StartingLineupInput,
  lockRows: boolean,
): Promise<{ valid: boolean; blockers: string[]; affiliatedStarterCounts: Map<string, number> }> {
  const context = await loadTeamLineupContextInTx(tx, args.match, args.entryId, lockRows);
  const result = evaluateStartingLineup({
    starterIds: args.starterIds,
    substituteIds: args.substituteIds,
    policy: context.policy,
    memberFacts: context.memberFacts,
    frozenRosterUserIds: context.frozenRosterUserIds ?? undefined,
    affiliationRules: context.rules.length > 0 ? context.rules : undefined,
  });
  const blockers = [...result.blockers];
  if (context.competitiveProfile) {
    const starterFacts = args.starterIds
      .map((id) => context.memberFacts.get(id))
      .filter((item): item is LineupMemberFact => Boolean(item));
    const players = starterFacts.map((member) => {
      const strength = context.frozenCompetitiveFacts?.get(member.userId);
      if (!strength) {
        blockers.push(`首发 ${member.userId} 缺少本届冻结的竞技档案。`);
        return {
          userId: member.userId,
          label: member.userId,
          historicalPeak: null,
          previousSeasonPeak: null,
          currentSeasonPeak: null,
          isHome: false,
        };
      }
      const required = getPlayerStrengthBreakdown(strength, context.competitiveProfile!);
      if (!required.available)
        blockers.push(`首发 ${member.userId} 的竞技档案不可确认：${required.blockers.join(" ")}`);
      const verification = member.verification;
      const isHome = Boolean(
        verification &&
        context.rules.some(
          (rule) =>
            rule.institutionCode === verification.institutionCode &&
            rule.eligibleAcademicStatuses.includes(verification.academicStatus),
        ),
      );
      return { ...strength, isHome };
    });
    // The new external-strength policy is opt-in in the frozen snapshot. A
    // legacy StageRun without this capability keeps its historical
    // completeness/affiliation semantics and is never reinterpreted by the
    // current three-star rule.
    if (context.externalStrengthGapEnabled) {
      const externalRule = evaluateExternalStrengthRule({
        players,
        config: context.competitiveProfile,
      });
      const overrides = context.frozenRestrictionOverrides.filter(
        (override) =>
          override.entryId === args.entryId &&
          override.rosterRevisionId === context.frozenRosterRevisionId,
      );
      const unresolved = unresolvedQualificationFindings(externalRule.findings, overrides);
      blockers.push(...unresolved.map((finding) => finding.message));
    }
  }
  return {
    valid: blockers.length === 0,
    blockers: [...new Set(blockers)],
    affiliatedStarterCounts: result.affiliatedStarterCounts,
  };
}

function loadPersistedPlayers(
  players: readonly { eventRosterMemberId: string; isStarter: boolean }[],
): { starterIds: string[]; substituteIds: string[] } {
  return {
    starterIds: players.filter((row) => row.isStarter).map((row) => row.eventRosterMemberId),
    substituteIds: players.filter((row) => !row.isStarter).map((row) => row.eventRosterMemberId),
  };
}

export interface PersistedRosterSummary {
  rosterId: string;
  matchId: string;
  entryId: string;
  starterIds: string[];
  substituteIds: string[];
  vetoRepresentativeEventRosterMemberId: string | null;
}

/** Both writes take the identity gate before the match lock, as Demo review does. */
async function lockPreMatchGameplayPlayerInTx(
  tx: TxDb,
  input: { matchId: string; seasonId: string; memberId: string },
) {
  await lockGameplayIdentityWriteInTx(tx);
  const match = await lockMatchInTx(tx, input.matchId);
  if (match.seasonId !== input.seasonId)
    throw new AppError(ErrorCode.FORBIDDEN, "比赛不属于当前赛事。");
  assertScheduledOrThrow(match);

  const [player] = await tx
    .select({ rosterId: matchRosters.id, userId: eventRosterMembers.userId })
    .from(matchRosterPlayers)
    .innerJoin(matchRosters, eq(matchRosters.id, matchRosterPlayers.rosterId))
    .innerJoin(
      eventRosterMembers,
      eq(eventRosterMembers.id, matchRosterPlayers.eventRosterMemberId),
    )
    .where(
      and(
        eq(matchRosters.matchId, match.id),
        inArray(matchRosters.entryId, [match.entryAId, match.entryBId]),
        eq(matchRosterPlayers.eventRosterMemberId, input.memberId),
      ),
    );
  if (!player) throw new AppError(ErrorCode.NOT_FOUND, "选手不在本场名单中。");
  return player;
}

export async function addMatchGameplayAlternateInTx(
  tx: TxDb,
  input: {
    matchId: string;
    seasonId: string;
    memberId: string;
    actorId: string;
    steam64: string;
    reason: string;
  },
) {
  const player = await lockPreMatchGameplayPlayerInTx(tx, input);
  const identity = await recordGameplaySteamIdentityInTx(tx, {
    userId: player.userId,
    steam64: input.steam64,
    actorId: input.actorId,
    provenance: "admin_confirmed_alternate",
    sourceCompetitionId: input.seasonId,
    reason: input.reason,
  });
  if (identity.created)
    await writeAuditInTx(tx, {
      seasonId: input.seasonId,
      actorId: input.actorId,
      action: "match.roster.gameplay_identity.add",
      targetId: identity.id,
      meta: { matchId: input.matchId, userId: player.userId },
    });
  return identity;
}

export async function selectMatchGameplaySteamInTx(
  tx: TxDb,
  input: {
    matchId: string;
    seasonId: string;
    memberId: string;
    actorId: string;
    steam64: string | null;
  },
) {
  const player = await lockPreMatchGameplayPlayerInTx(tx, input);
  if (input.steam64 !== null) {
    const owner = (await resolveGameplayUsersBySteam64InTx(tx, [input.steam64])).get(input.steam64);
    if (owner?.userId !== player.userId || owner.source !== "gameplay_alias")
      throw new AppError(ErrorCode.VALIDATION_FAILED, "请选择该选手已确认的替代账号。");
  }
  await tx
    .update(matchRosterPlayers)
    .set({ gameplaySteam64: input.steam64 })
    .where(
      and(
        eq(matchRosterPlayers.rosterId, player.rosterId),
        eq(matchRosterPlayers.eventRosterMemberId, input.memberId),
      ),
    );
  await writeAuditInTx(tx, {
    seasonId: input.seasonId,
    actorId: input.actorId,
    action: "match.roster.gameplay_steam.select",
    targetId: player.rosterId,
    meta: { matchId: input.matchId, userId: player.userId, gameplaySteam64: input.steam64 },
  });
}

/**
 * Upsert the explicit lineup for (match, team). This owner locks the current
 * event roster before authoritative qualification and frozen-policy validation.
 */
export async function persistMatchRosterInTx(
  tx: TxDb,
  args: {
    match: Match;
    entryId: string;
    submittedBy: string | null;
    actorId?: string;
    source: "participant" | "system_default" | "admin_select";
    starterIds: readonly string[];
    substituteIds?: readonly string[];
    vetoRepresentativeEventRosterMemberId?: string | null;
    allowPostStartAdminCorrection?: boolean;
  },
): Promise<PersistedRosterSummary> {
  const substituteIds = args.substituteIds ?? [];
  const vetoRepresentativeEventRosterMemberId = args.vetoRepresentativeEventRosterMemberId ?? null;
  if (
    vetoRepresentativeEventRosterMemberId &&
    !args.starterIds.includes(vetoRepresentativeEventRosterMemberId)
  ) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, "BP 负责人必须是本场首发队员。");
  }
  await lockCurrentEventRosterForLineupInTx(tx, args.match, args.entryId);
  await assertStartingLineupAllowedInTx(tx, {
    match: args.match,
    entryId: args.entryId,
    starterIds: args.starterIds,
    substituteIds,
  });
  const now = new Date();
  const allowPostStartAdmin =
    Boolean(args.allowPostStartAdminCorrection) &&
    args.source === "admin_select" &&
    ["scheduled", "in_progress", "finished"].includes(args.match.status);
  if (!allowPostStartAdmin && args.match.status !== "scheduled")
    throw new AppError(ErrorCode.MATCH_INVALID_TRANSITION, "比赛已开始，首发已定格。");
  const late =
    args.match.scheduledAt !== null &&
    now.getTime() >= args.match.scheduledAt.getTime() - 2 * 60 * 60_000;
  if (late && args.source === "participant")
    throw new AppError(ErrorCode.VALIDATION_FAILED, "临近开赛调整首发，请联系赛事管理员。");
  if (late && args.source === "admin_select" && !args.actorId)
    throw new AppError(ErrorCode.VALIDATION_FAILED, "临近开赛调整首发必须记录操作人。");
  const [existing] = await tx
    .select({
      id: matchRosters.id,
      confirmedAt: matchRosters.confirmedAt,
      confirmedBy: matchRosters.confirmedBy,
    })
    .from(matchRosters)
    .where(and(eq(matchRosters.matchId, args.match.id), eq(matchRosters.entryId, args.entryId)));
  if (late && args.source === "admin_select" && existing && args.match.status === "scheduled") {
    await tx.insert(matchLineupIncidents).values({
      matchId: args.match.id,
      entryId: args.entryId,
      actorId: args.actorId!,
      reason: "临近开赛调整首发",
    });
    await writeAuditInTx(tx, {
      seasonId: args.match.seasonId,
      action: "match.roster.late_lineup",
      actorId: args.actorId!,
      targetId: existing.id,
      meta: { matchId: args.match.id, entryId: args.entryId, starterIds: args.starterIds },
    });
  }
  const retainedAccounts = new Map<string, string>();
  let rosterId: string;
  if (existing) {
    rosterId = existing.id;
    const keepConfirmed = args.match.status !== "scheduled" && allowPostStartAdmin;
    await tx
      .update(matchRosters)
      .set({
        status: keepConfirmed ? "confirmed" : "submitted",
        submittedBy: args.submittedBy,
        source: args.source,
        lockedAt: now,
        confirmedAt: keepConfirmed ? (existing.confirmedAt ?? now) : null,
        confirmedBy: keepConfirmed ? (existing.confirmedBy ?? args.actorId ?? null) : null,
        updatedAt: now,
      })
      .where(eq(matchRosters.id, existing.id));
    const retained = await tx
      .select({
        memberId: matchRosterPlayers.eventRosterMemberId,
        steam64: matchRosterPlayers.gameplaySteam64,
        userId: eventRosterMembers.userId,
      })
      .from(matchRosterPlayers)
      .innerJoin(
        eventRosterMembers,
        eq(eventRosterMembers.id, matchRosterPlayers.eventRosterMemberId),
      )
      .where(
        and(
          eq(matchRosterPlayers.rosterId, rosterId),
          inArray(matchRosterPlayers.eventRosterMemberId, [...args.starterIds, ...substituteIds]),
        ),
      );
    const selected = retained.flatMap((row) => (row.steam64 ? [row.steam64] : []));
    const owners = keepConfirmed ? null : await resolveGameplayUsersBySteam64InTx(tx, selected);
    for (const row of retained) {
      if (row.steam64 && (owners === null || owners.get(row.steam64)?.userId === row.userId))
        retainedAccounts.set(row.memberId, row.steam64);
    }
    await tx.delete(matchRosterPlayers).where(eq(matchRosterPlayers.rosterId, existing.id));
  } else {
    const inserted = await tx
      .insert(matchRosters)
      .values({
        matchId: args.match.id,
        entryId: args.entryId,
        submittedBy: args.submittedBy,
        source: args.source,
        status: "submitted",
        lockedAt: now,
      })
      .returning({ id: matchRosters.id });
    if (!inserted[0]) throw new AppError(ErrorCode.INTERNAL_ERROR, "写入比赛名单失败。");
    rosterId = inserted[0].id;
  }

  await tx.insert(matchRosterPlayers).values([
    ...args.starterIds.map((id) => ({
      rosterId,
      eventRosterMemberId: id,
      isStarter: true,
      gameplaySteam64: retainedAccounts.get(id),
      isVetoRepresentative: id === vetoRepresentativeEventRosterMemberId,
    })),
    ...substituteIds.map((id) => ({
      rosterId,
      eventRosterMemberId: id,
      isStarter: false,
      gameplaySteam64: retainedAccounts.get(id),
    })),
  ]);

  return {
    rosterId,
    matchId: args.match.id,
    entryId: args.entryId,
    starterIds: [...args.starterIds],
    substituteIds: [...substituteIds],
    vetoRepresentativeEventRosterMemberId,
  };
}

export interface ConfirmRosterOutcome {
  rosterId: string;
  matchId: string;
  entryId: string;
  starterIds: string[];
  alreadyConfirmed: boolean;
}

export async function confirmMatchRosterInTx(
  tx: TxDb,
  args: { rosterId: string; actorId: string; expectedMatchId?: string; expectedSeasonId?: string },
): Promise<ConfirmRosterOutcome> {
  // Discover without taking a child lock; the canonical season/match fence
  // precedes every mutable roster row. Recheck the discovered association.
  const [scope] = await tx
    .select({ matchId: matchRosters.matchId, entryId: matchRosters.entryId })
    .from(matchRosters)
    .where(eq(matchRosters.id, args.rosterId));
  if (!scope) throw new AppError(ErrorCode.NOT_FOUND, "名单不存在。");
  const match = await lockMatchInTx(tx, scope.matchId);
  if (
    (args.expectedMatchId && match.id !== args.expectedMatchId) ||
    (args.expectedSeasonId && match.seasonId !== args.expectedSeasonId)
  ) {
    throw new AppError(
      ErrorCode.VALIDATION_FAILED,
      "名单所属赛事或比赛已变化，请重新授权后再操作。",
    );
  }
  const [roster] = await tx
    .select()
    .from(matchRosters)
    .where(eq(matchRosters.id, args.rosterId))
    .for("update");
  if (!roster) throw new AppError(ErrorCode.NOT_FOUND, "名单不存在。");
  if (roster.matchId !== scope.matchId || roster.entryId !== scope.entryId) {
    throw new AppError(
      ErrorCode.VALIDATION_FAILED,
      "名单所属比赛或队伍已变化，请重新读取后再操作。",
    );
  }
  assertScheduledOrThrow(match);
  await lockCurrentEventRosterForLineupInTx(tx, match, roster.entryId);

  const players = await tx
    .select({
      eventRosterMemberId: matchRosterPlayers.eventRosterMemberId,
      isStarter: matchRosterPlayers.isStarter,
    })
    .from(matchRosterPlayers)
    .where(eq(matchRosterPlayers.rosterId, roster.id));
  if (players.length === 0) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, "名单没有任何队员，无法确认。");
  }
  const { starterIds, substituteIds } = loadPersistedPlayers(players);

  if (roster.status === "confirmed") {
    // Idempotent re-confirm: state unchanged, no duplicate audit event.
    return {
      rosterId: roster.id,
      matchId: match.id,
      entryId: roster.entryId,
      starterIds,
      alreadyConfirmed: true,
    };
  }

  // Re-validate against fresh facts; confirmation is an eligibility decision.
  await assertStartingLineupAllowedInTx(tx, {
    match,
    entryId: roster.entryId,
    starterIds,
    substituteIds,
  });

  const now = new Date();
  await tx
    .update(matchRosters)
    .set({ status: "confirmed", confirmedAt: now, confirmedBy: args.actorId, updatedAt: now })
    .where(eq(matchRosters.id, roster.id));

  await writeAuditInTx(tx, {
    seasonId: match.seasonId,
    action: "match.roster.confirm",
    actorId: args.actorId,
    targetId: roster.id,
    meta: { matchId: match.id, entryId: roster.entryId, starterIds, substituteIds },
  });

  return {
    rosterId: roster.id,
    matchId: match.id,
    entryId: roster.entryId,
    starterIds,
    alreadyConfirmed: false,
  };
}

export interface StartLineupSummary extends PersistedRosterSummary {
  status: "confirmed";
}

/**
 * Start gate: fresh validation turns each effective submitted lineup into a
 * confirmed historical lineup in the same transaction as the Match start.
 */
export async function freezeEffectiveLineupsForStartInTx(
  tx: TxDb,
  match: Match,
  now: Date,
  actorId: string,
): Promise<StartLineupSummary[]> {
  const rosters = await tx.select().from(matchRosters).where(eq(matchRosters.matchId, match.id));
  const rosterByEntry = new Map(rosters.map((row) => [row.entryId, row]));

  const summaries: StartLineupSummary[] = [];
  for (const entryId of [match.entryAId, match.entryBId]) {
    const roster = rosterByEntry.get(entryId);
    if (!roster) {
      throw new AppError(
        ErrorCode.VALIDATION_FAILED,
        "该场比赛还有队伍没有有效首发阵容，不能开始比赛。",
      );
    }

    const players = await tx
      .select({
        eventRosterMemberId: matchRosterPlayers.eventRosterMemberId,
        gameplaySteam64: matchRosterPlayers.gameplaySteam64,
        userId: eventRosterMembers.userId,
        isStarter: matchRosterPlayers.isStarter,
        isVetoRepresentative: matchRosterPlayers.isVetoRepresentative,
      })
      .from(matchRosterPlayers)
      .innerJoin(
        eventRosterMembers,
        eq(eventRosterMembers.id, matchRosterPlayers.eventRosterMemberId),
      )
      .where(eq(matchRosterPlayers.rosterId, roster.id));
    const { starterIds, substituteIds } = loadPersistedPlayers(players);

    if (roster.status !== "submitted" && roster.status !== "confirmed")
      throw new AppError(ErrorCode.VALIDATION_FAILED, "本场首发状态无效，请重新提交。");
    await lockCurrentEventRosterForLineupInTx(tx, match, entryId);
    await assertStartingLineupAllowedInTx(tx, { match, entryId, starterIds, substituteIds });
    const accountOwners = await resolveGameplayUsersBySteam64InTx(
      tx,
      players.flatMap((player) => (player.gameplaySteam64 ? [player.gameplaySteam64] : [])),
    );
    if (
      players.some(
        (player) =>
          player.gameplaySteam64 &&
          accountOwners.get(player.gameplaySteam64)?.userId !== player.userId,
      )
    ) {
      throw new AppError(
        ErrorCode.VALIDATION_FAILED,
        "本场名单含已失效的 Steam 账号，请重新选择。",
      );
    }

    await tx
      .update(matchRosterPlayers)
      .set({
        gameplaySteam64: sql`(
          select ${users.steam64}
          from ${eventRosterMembers}
          join ${users} on ${users.id} = ${eventRosterMembers.userId}
          where ${eventRosterMembers.id} = ${matchRosterPlayers.eventRosterMemberId}
        )`,
      })
      .where(
        and(eq(matchRosterPlayers.rosterId, roster.id), isNull(matchRosterPlayers.gameplaySteam64)),
      );
    if (roster.status === "submitted") {
      await tx
        .update(matchRosters)
        .set({ status: "confirmed", confirmedAt: now, confirmedBy: actorId, updatedAt: now })
        .where(eq(matchRosters.id, roster.id));
      await writeAuditInTx(tx, {
        seasonId: match.seasonId,
        action: "match.roster.confirm",
        actorId,
        targetId: roster.id,
        meta: {
          matchId: match.id,
          entryId,
          atStart: true,
          source: roster.source,
          submittedBy: roster.submittedBy,
          starterIds,
          substituteIds,
        },
      });
    }
    summaries.push({
      rosterId: roster.id,
      matchId: match.id,
      entryId,
      starterIds,
      substituteIds,
      vetoRepresentativeEventRosterMemberId:
        players.find((player) => player.isVetoRepresentative)?.eventRosterMemberId ?? null,
      status: "confirmed",
    });
  }
  return summaries;
}

/** Materialize only declared current primary starters; no membership-order fallback. */
export async function materializeDefaultLineupsInTx(
  tx: TxDb,
  match: Match,
  now = new Date(),
  force = false,
): Promise<number> {
  if (match.status !== "scheduled") return 0;
  if (
    !force &&
    (!match.scheduledAt || now.getTime() < match.scheduledAt.getTime() - 2 * 60 * 60_000)
  )
    return 0;
  let created = 0;
  for (const entryId of [match.entryAId, match.entryBId]) {
    const [existing] = await tx
      .select({ id: matchRosters.id })
      .from(matchRosters)
      .where(and(eq(matchRosters.matchId, match.id), eq(matchRosters.entryId, entryId)));
    if (existing) continue;
    await lockCurrentEventRosterForLineupInTx(tx, match, entryId);
    const members = await tx
      .select({
        id: eventRosterMembers.id,
        primary: eventRosterMembers.isPrimaryStarter,
        userId: eventRosterMembers.userId,
      })
      .from(eventRosterMembers)
      .innerJoin(eventRosters, eq(eventRosters.id, eventRosterMembers.eventRosterId))
      .where(and(eq(eventRosters.entryId, entryId), eq(eventRosterMembers.isCurrent, true)));
    const starterIds = members.filter((member) => member.primary).map((member) => member.id);
    if (starterIds.length !== 5)
      throw new AppError(
        ErrorCode.VALIDATION_FAILED,
        "本队尚无五名合法默认首发，请联系赛事管理员。",
      );
    const [entry] = await tx
      .select({ representative: competitionEntries.representativeUserId })
      .from(competitionEntries)
      .where(eq(competitionEntries.id, entryId));
    const summary = await persistMatchRosterInTx(tx, {
      match,
      entryId,
      source: "system_default",
      submittedBy: null,
      starterIds,
      vetoRepresentativeEventRosterMemberId:
        members.find((member) => member.primary && member.userId === entry?.representative)?.id ??
        null,
    });
    await writeAuditInTx(tx, {
      seasonId: match.seasonId,
      action: "match.roster.system_default",
      actorId: "system",
      targetId: summary.rosterId,
      meta: { matchId: match.id, entryId, starterIds },
    });
    created += 1;
  }
  return created;
}
