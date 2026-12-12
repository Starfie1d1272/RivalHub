import { invalidateLiveSnapshot } from "@/lib/runtime/live-snapshots";
import "server-only";
import { mizarAuditActorId } from "@/lib/audit/people";
import { and, eq, desc, asc, sql } from "drizzle-orm";
import { z } from "zod";
import { db, type TxDb } from "@/db/client";
import {
  matchLiveSessions,
  matchMaps,
  matchVetoSessions,
  mizarInstallations,
  mizarClaimReceipts,
  mizarLegacyClaimFences,
  matches,
  users,
} from "@/db/schema";
import { materializeDefaultLineupsInTx } from "@/lib/match-rosters/service";
import { lockCompetitionMatchInTx as lockMatchInTx } from "@/lib/matches/locking";
import { alignObservedAccountsInTx, resolveObservedLineupInTx } from "@/lib/match-rosters/observed";
import { lockGameplayIdentityWriteInTx } from "@/lib/identity/write-lock";
import { AppError, ErrorCode } from "@/lib/errors";
import { writeAuditInTx } from "@/lib/audit/write";
import { assertInstallationInTx } from "./installation";
import { loadMizarMatchDocumentInTx } from "./context";
import { touchMizarInstallation } from "./heartbeat";
import { LINEUP_REVIEW_REQUIRED } from "./lineup-display";
import {
  activeSource,
  expireMatchSourceInTx,
  renewedSourceDeadline,
} from "@/lib/matches/source-lease";
import { canTakeOverReportedMap } from "./manual-takeover";

export const sourceClaimSchema = z.strictObject({
  claimRequestId: z.uuid().optional(),
  matchId: z.uuid(),
  producerInstanceId: z.string().min(1).max(128),
  liveSessionId: z.string().min(1).max(128),
  programSourceGeneration: z.number().int().nonnegative(),
  mapEpoch: z.number().int().nonnegative(),
  contextRevision: z.string().min(1).max(128),
  lease: z.boolean().optional(),
  takeover: z.boolean().default(false),
  lineupSteam64: z
    .array(z.string().regex(/^\d{17}$/))
    .max(10)
    .default([]),
  allowLineupMismatch: z.boolean().default(false),
});

export const sourceReleaseSchema = z.strictObject({
  matchId: z.uuid(),
  producerInstanceId: z.string().min(1).max(128),
  liveSessionId: z.string().min(1).max(128),
});

export const claimRecoverySchema = sourceReleaseSchema.extend({ claimRequestId: z.uuid() });
export const legacyClaimRecoverySchema = sourceReleaseSchema.extend({ legacy: z.literal(true) });

async function readClaimReceipt(
  tx: TxDb,
  installationId: string,
  input: z.infer<typeof sourceReleaseSchema> & { claimRequestId: string },
) {
  const [receipt] = await tx
    .select({ source: matchLiveSessions, active: sql<boolean | null>`(${activeSource})` })
    .from(mizarClaimReceipts)
    .leftJoin(matchLiveSessions, eq(matchLiveSessions.id, mizarClaimReceipts.sourceId))
    .where(
      and(
        eq(mizarClaimReceipts.installationId, installationId),
        eq(mizarClaimReceipts.matchId, input.matchId),
        eq(mizarClaimReceipts.requestId, input.claimRequestId),
      ),
    );
  const source = receipt?.source;
  if (
    source &&
    (source.producerInstanceId !== input.producerInstanceId ||
      source.liveSessionId !== input.liveSessionId)
  )
    throw new AppError(ErrorCode.VALIDATION_FAILED, "认领请求与原来源身份不一致。");
  return receipt;
}

export async function recoverMizarClaim(
  installationId: string,
  competitionId: string,
  rawInput: z.input<typeof claimRecoverySchema>,
) {
  const input = claimRecoverySchema.parse(rawInput);
  return db.transaction(async (tx) => {
    await assertInstallationInTx(tx, installationId, competitionId);
    const match = await lockMatchInTx(tx, input.matchId);
    if (match.seasonId !== competitionId)
      throw new AppError(ErrorCode.FORBIDDEN, "不能访问这场比赛。");
    await expireMatchSourceInTx(tx, match.id);
    const receipt = await readClaimReceipt(tx, installationId, input);
    if (!receipt)
      await tx.insert(mizarClaimReceipts).values({
        installationId,
        matchId: input.matchId,
        requestId: input.claimRequestId,
      });
    const source = receipt?.source;
    if (!source) return { status: "cancelled" as const, claimRequestId: input.claimRequestId };
    return {
      status: "found" as const,
      claimRequestId: input.claimRequestId,
      source: {
        installationId,
        competitionId,
        matchId: source.matchId,
        producerInstanceId: source.producerInstanceId,
        liveSessionId: source.liveSessionId,
        authorityRevision: source.authorityRevision,
        state: source.closedAt ? "closed" : "open",
      },
    };
  });
}

export async function recoverLegacyMizarClaim(
  installationId: string,
  competitionId: string,
  rawInput: z.input<typeof sourceReleaseSchema>,
) {
  const input = sourceReleaseSchema.parse(rawInput);
  const scope = { ...input, installationId, competitionId };
  return db.transaction(async (tx) => {
    await assertInstallationInTx(tx, installationId, competitionId);
    const match = await lockMatchInTx(tx, input.matchId);
    if (match.seasonId !== competitionId)
      throw new AppError(ErrorCode.FORBIDDEN, "不能访问这场比赛。");
    await expireMatchSourceInTx(tx, match.id);
    await tx
      .insert(mizarLegacyClaimFences)
      .values({ installationId, ...input })
      .onConflictDoNothing();
    const [source] = await tx
      .select({ id: matchLiveSessions.id, authorityRevision: matchLiveSessions.authorityRevision })
      .from(matchLiveSessions)
      .where(
        and(
          eq(matchLiveSessions.matchId, input.matchId),
          eq(matchLiveSessions.installationId, installationId),
          eq(matchLiveSessions.producerInstanceId, input.producerInstanceId),
          eq(matchLiveSessions.liveSessionId, input.liveSessionId),
          activeSource,
        ),
      )
      .limit(1);
    if (!source) return { status: "fenced" as const, scope };
    const [numbered] = await tx
      .select({ requestId: mizarClaimReceipts.requestId })
      .from(mizarClaimReceipts)
      .where(eq(mizarClaimReceipts.sourceId, source.id))
      .limit(1);
    if (numbered) return { status: "ambiguous" as const };
    return {
      status: "found" as const,
      source: { ...scope, authorityRevision: source.authorityRevision, state: "open" as const },
    };
  });
}

export const sourceStatusSchema = sourceReleaseSchema.extend({
  authorityRevision: z.coerce.number().int().positive().optional(),
});

/** Resolve only the caller's exact intent; repeated tuples are deliberately ambiguous. */
export async function readMizarSourceStatus(
  installationId: string,
  competitionId: string,
  rawInput: z.input<typeof sourceStatusSchema>,
) {
  const input = sourceStatusSchema.parse(rawInput);
  return db.transaction(async (tx) => {
    await assertInstallationInTx(tx, installationId, competitionId);
    const rows = await tx
      .select({
        sessionId: matchLiveSessions.id,
        installationId: matchLiveSessions.installationId,
        matchId: matchLiveSessions.matchId,
        producerInstanceId: matchLiveSessions.producerInstanceId,
        liveSessionId: matchLiveSessions.liveSessionId,
        authorityRevision: matchLiveSessions.authorityRevision,
        closedAt: sql<Date | null>`case when ${activeSource} then null
          else coalesce(${matchLiveSessions.closedAt}, ${matchLiveSessions.leaseExpiresAt}) end`,
        closeReason: sql<string | null>`case
          when ${matchLiveSessions.closedAt} is not null then ${matchLiveSessions.closeReason}
          when ${activeSource} then null else 'lease_expired' end`,
        matchStatus: matches.status,
      })
      .from(matchLiveSessions)
      .innerJoin(matches, eq(matches.id, matchLiveSessions.matchId))
      .where(
        and(
          eq(matches.seasonId, competitionId),
          eq(matchLiveSessions.installationId, installationId),
          eq(matchLiveSessions.matchId, input.matchId),
          eq(matchLiveSessions.producerInstanceId, input.producerInstanceId),
          eq(matchLiveSessions.liveSessionId, input.liveSessionId),
          input.authorityRevision === undefined
            ? undefined
            : eq(matchLiveSessions.authorityRevision, input.authorityRevision),
        ),
      )
      .limit(2);
    if (!rows.length) return { status: "not_found" as const };
    if (rows.length > 1) return { status: "ambiguous" as const };
    const { closedAt, ...source } = rows[0];
    return {
      status: "found" as const,
      source: {
        ...source,
        competitionId,
        state: closedAt ? ("closed" as const) : ("open" as const),
      },
    };
  });
}

export async function claimMizarSource(
  installationId: string,
  competitionId: string,
  rawInput: z.input<typeof sourceClaimSchema>,
) {
  const input = sourceClaimSchema.parse(rawInput);
  const result = await db.transaction(async (tx) => {
    if (input.lineupSteam64.length === 10) await lockGameplayIdentityWriteInTx(tx);
    await assertInstallationInTx(tx, installationId, competitionId);
    const match = await lockMatchInTx(tx, input.matchId);
    if (match.seasonId !== competitionId)
      throw new AppError(ErrorCode.FORBIDDEN, "不能连接这场比赛的数据源。");
    const claimRequestId = input.claimRequestId;
    if (claimRequestId) {
      const receipt = await readClaimReceipt(tx, installationId, { ...input, claimRequestId });
      if (receipt) {
        if (!receipt.source || !receipt.active)
          throw new AppError(ErrorCode.VALIDATION_FAILED, "原网站同步申请已结清。");
        return { claimed: true as const, authorityRevision: receipt.source.authorityRevision };
      }
    } else {
      const [fenced] = await tx
        .select({ matchId: mizarLegacyClaimFences.matchId })
        .from(mizarLegacyClaimFences)
        .where(
          and(
            eq(mizarLegacyClaimFences.installationId, installationId),
            eq(mizarLegacyClaimFences.matchId, input.matchId),
            eq(mizarLegacyClaimFences.producerInstanceId, input.producerInstanceId),
            eq(mizarLegacyClaimFences.liveSessionId, input.liveSessionId),
          ),
        );
      if (fenced) throw new AppError(ErrorCode.VALIDATION_FAILED, "旧版认领已结清。");
    }
    if (!["scheduled", "in_progress"].includes(match.status))
      throw new AppError(ErrorCode.FORBIDDEN, "不能连接这场比赛的数据源。");
    const recordReceipt = async (sourceId: string | null) => {
      if (claimRequestId)
        await tx.insert(mizarClaimReceipts).values({
          installationId,
          matchId: match.id,
          requestId: claimRequestId,
          sourceId,
        });
    };
    if (!input.allowLineupMismatch) await materializeDefaultLineupsInTx(tx, match);
    const context = await loadMizarMatchDocumentInTx(tx, match.id, competitionId);
    if (input.contextRevision !== context.revision)
      throw new AppError(ErrorCode.VALIDATION_FAILED, "比赛资料已变化，请刷新后重试。");
    const lineup =
      input.lineupSteam64.length === 10
        ? await resolveObservedLineupInTx(tx, match.id, input.lineupSteam64)
        : null;
    const lineupValid = lineup?.valid;
    const observedLineup = input.allowLineupMismatch && lineup?.complete;
    if (input.lineupSteam64.length > 0 && !lineupValid && !observedLineup)
      throw new AppError(ErrorCode.VALIDATION_FAILED, "实际首发不匹配，请核对后重试。");
    const [active] = await tx
      .select()
      .from(matchLiveSessions)
      .where(and(eq(matchLiveSessions.matchId, match.id), activeSource))
      .for("update");
    if (
      active?.installationId === installationId &&
      active.producerInstanceId === input.producerInstanceId &&
      active.liveSessionId === input.liveSessionId
    ) {
      if (lineup) {
        await alignObservedAccountsInTx(
          tx,
          lineup,
          competitionId,
          mizarAuditActorId(installationId),
        );
        await tx
          .update(matchLiveSessions)
          .set(
            lineupValid
              ? { lineupHealth: "healthy", observedLineupSteam64: null }
              : {
                  lineupHealth: LINEUP_REVIEW_REQUIRED,
                  observedLineupSteam64: input.lineupSteam64,
                  autoCanonicalizationArmed: false,
                },
          )
          .where(eq(matchLiveSessions.id, active.id));
        if (lineupValid && active.lineupHealth !== "healthy") invalidateLiveSnapshot(match.id);
      }
      if (active.contextRevision !== input.contextRevision)
        await tx
          .update(matchLiveSessions)
          .set({
            contextRevision: input.contextRevision,
            autoCanonicalizationArmed: false,
            continuityHealth: "unknown",
          })
          .where(eq(matchLiveSessions.id, active.id));
      await recordReceipt(active.id);
      return { authorityRevision: active.authorityRevision, claimed: true };
    }
    if (active && !input.takeover) {
      await recordReceipt(null);
      const [device] = await tx
        .select({ displayName: users.displayName })
        .from(mizarInstallations)
        .innerJoin(users, eq(users.id, mizarInstallations.authorizedByUserId))
        .where(eq(mizarInstallations.id, active.installationId));
      return {
        claimed: false,
        activeDeviceName: device?.displayName?.trim() || "另一位赛事管理员",
        authorityRevision: active.authorityRevision,
      };
    }
    const [latest] = await tx
      .select({ revision: matchLiveSessions.authorityRevision })
      .from(matchLiveSessions)
      .where(eq(matchLiveSessions.matchId, match.id))
      .orderBy(desc(matchLiveSessions.authorityRevision))
      .limit(1);
    invalidateLiveSnapshot(match.id);
    const now = new Date();
    if (active)
      await tx
        .update(matchLiveSessions)
        .set({ closedAt: now, closeReason: "handover", autoCanonicalizationArmed: false })
        .where(eq(matchLiveSessions.id, active.id));
    if (lineup)
      await alignObservedAccountsInTx(tx, lineup, competitionId, mizarAuditActorId(installationId));
    if (!active) await expireMatchSourceInTx(tx, match.id);
    const [binding] = await tx
      .insert(matchLiveSessions)
      .values({
        matchId: match.id,
        installationId,
        producerInstanceId: input.producerInstanceId,
        liveSessionId: input.liveSessionId,
        authorityRevision: (latest?.revision ?? 0) + 1,
        programSourceGeneration: input.programSourceGeneration,
        mapEpoch: input.mapEpoch,
        contextRevision: input.contextRevision,
        leaseExpiresAt: input.lease
          ? renewedSourceDeadline
          : sql`statement_timestamp() + interval '24 hours'`,
        identityHealth: "unknown",
        observedLineupSteam64: observedLineup && !lineupValid ? input.lineupSteam64 : null,
        lineupHealth: lineupValid ? "healthy" : observedLineup ? LINEUP_REVIEW_REQUIRED : "unknown",
        continuityHealth: "unknown",
        autoCanonicalizationArmed: false,
      })
      .returning();
    await writeAuditInTx(tx, {
      seasonId: competitionId,
      actorId: mizarAuditActorId(installationId),
      action: "mizar.source.claim",
      targetId: match.id,
      meta: {
        installationId,
        authorityRevision: binding.authorityRevision,
        previousInstallationId: active?.installationId ?? null,
      },
    });
    await recordReceipt(binding.id);
    return { claimed: true, authorityRevision: binding.authorityRevision };
  });
  if (result.claimed) await touchMizarInstallation(installationId, competitionId);
  return result;
}

function exactSource(
  installationId: string,
  input: z.infer<typeof sourceReleaseSchema>,
  authorityRevision: number,
) {
  return and(
    eq(matchLiveSessions.matchId, input.matchId),
    eq(matchLiveSessions.installationId, installationId),
    eq(matchLiveSessions.authorityRevision, authorityRevision),
    eq(matchLiveSessions.producerInstanceId, input.producerInstanceId),
    eq(matchLiveSessions.liveSessionId, input.liveSessionId),
  );
}

export async function renewMizarSource(
  installationId: string,
  competitionId: string,
  input: z.infer<typeof sourceReleaseSchema>,
  authorityRevision: number,
) {
  const renewed = await db.transaction(async (tx) => {
    await assertInstallationInTx(tx, installationId, competitionId);
    const match = await lockMatchInTx(tx, input.matchId);
    if (match.seasonId !== competitionId)
      throw new AppError(ErrorCode.FORBIDDEN, "不能访问这场比赛。");
    const [source] = await tx
      .update(matchLiveSessions)
      .set({ leaseExpiresAt: renewedSourceDeadline })
      .where(and(exactSource(installationId, input, authorityRevision), activeSource))
      .returning({ id: matchLiveSessions.id });
    if (!source) await expireMatchSourceInTx(tx, match.id);
    return !!source;
  });
  if (!renewed) throw new AppError(ErrorCode.FORBIDDEN, "数据源已过期或权限已变化。");
}

export async function releaseMizarSource(
  installationId: string,
  competitionId: string,
  input: z.infer<typeof sourceReleaseSchema>,
  authorityRevision: number,
) {
  const released = await db.transaction(async (tx) => {
    await assertInstallationInTx(tx, installationId, competitionId);
    const match = await lockMatchInTx(tx, input.matchId);
    if (match.seasonId !== competitionId)
      throw new AppError(ErrorCode.FORBIDDEN, "不能访问这场比赛。");
    const identity = exactSource(installationId, input, authorityRevision);
    const [source] = await tx
      .update(matchLiveSessions)
      .set({
        closedAt: sql`statement_timestamp()`,
        closeReason: "released",
        autoCanonicalizationArmed: false,
      })
      .where(and(identity, activeSource))
      .returning({ id: matchLiveSessions.id });
    if (!source) {
      await expireMatchSourceInTx(tx, match.id);
      const [previous] = await tx
        .select({ closeReason: matchLiveSessions.closeReason })
        .from(matchLiveSessions)
        .where(identity);
      return previous?.closeReason === "released";
    }
    invalidateLiveSnapshot(match.id);
    await writeAuditInTx(tx, {
      seasonId: competitionId,
      actorId: mizarAuditActorId(installationId),
      action: "mizar.source.release",
      targetId: input.matchId,
      meta: {
        authorityRevision,
        producerInstanceId: input.producerInstanceId,
        liveSessionId: input.liveSessionId,
      },
    });
    return true;
  });
  if (!released) throw new AppError(ErrorCode.FORBIDDEN, "数据源权限已变化，请刷新后重试。");
}

export const manualMapTakeoverSchema = z.strictObject({
  sessionId: z.uuid(),
  mapEpoch: z.number().int().nonnegative(),
  mapId: z.uuid(),
  recoverMapBinding: z.boolean().optional(),
  // An authenticated administrator reports a real collection failure. Browser
  // freshness is presentation only and is never an authorization fact.
  operatorReport: z
    .strictObject({
      reason: z.string().trim().min(1, "请填写已确认的采集问题。").max(500),
      programSourceGeneration: z.number().int().nonnegative(),
      lastReliableSeq: z.number().int().min(-1),
      currentMapId: z.uuid().nullable(),
    })
    .optional(),
});
export async function takeOverCurrentMap(
  matchId: string,
  actorId: string,
  expected: z.infer<typeof manualMapTakeoverSchema>,
) {
  expected = manualMapTakeoverSchema.parse(expected);
  await db.transaction(async (tx) => {
    const match = await lockMatchInTx(tx, matchId);
    await expireMatchSourceInTx(tx, match.id);
    const [source] = await tx
      .select()
      .from(matchLiveSessions)
      .where(and(eq(matchLiveSessions.matchId, matchId), activeSource))
      .for("update");
    if (!source || match.status !== "in_progress")
      throw new AppError(ErrorCode.VALIDATION_FAILED, "当前没有需要接管的正式对局。");
    if (source.id !== expected.sessionId || source.mapEpoch !== expected.mapEpoch)
      throw new AppError(ErrorCode.VALIDATION_FAILED, "当前地图或数据源已变化，请刷新后重试。");
    const report = expected.operatorReport;
    const maps = await tx
      .select({
        id: matchMaps.id,
        mapOrder: matchMaps.mapOrder,
        completedAt: matchMaps.completedAt,
      })
      .from(matchMaps)
      .where(eq(matchMaps.matchId, matchId))
      .orderBy(asc(matchMaps.mapOrder));
    const map = maps.find((map) => map.id === expected.mapId);
    if (!map || map.completedAt !== null)
      throw new AppError(ErrorCode.VALIDATION_FAILED, "本图已有正式赛果，请使用结果更正流程。");
    const alreadyTakenOver =
      source.manualTakeoverMapEpoch === source.mapEpoch &&
      source.currentMapId === expected.mapId &&
      !source.autoCanonicalizationArmed;
    if (
      report &&
      (source.programSourceGeneration !== report.programSourceGeneration ||
        source.lastReliableSeq !== report.lastReliableSeq ||
        (source.currentMapId !== report.currentMapId &&
          !(alreadyTakenOver && canTakeOverReportedMap(maps, map.id, report.currentMapId))))
    ) {
      throw new AppError(ErrorCode.VALIDATION_FAILED, "采集状态已变化，请刷新后重新核对问题。");
    }
    if (expected.recoverMapBinding || report) {
      const veto = await tx.query.matchVetoSessions.findFirst({
        where: eq(matchVetoSessions.matchId, matchId),
        columns: { completedAt: true },
      });
      if (!veto?.completedAt)
        throw new AppError(ErrorCode.VALIDATION_FAILED, "请先完成 BP 地图计划，再恢复地图绑定。");
      const nextMap = maps.find((map) => map.completedAt === null);
      const bindingAllowed = report
        ? canTakeOverReportedMap(maps, map.id, source.currentMapId)
        : source.currentMapId === null &&
          !source.autoCanonicalizationArmed &&
          ["execution_conflict", "conflict"].includes(source.continuityHealth);
      if (nextMap?.id !== expected.mapId || (!alreadyTakenOver && !bindingAllowed)) {
        throw new AppError(
          ErrorCode.VALIDATION_FAILED,
          "正式待进行地图或异常已变化，请刷新后重新核对。",
        );
      }
    } else if (source.currentMapId !== expected.mapId)
      throw new AppError(ErrorCode.VALIDATION_FAILED, "当前地图或数据源已变化，请刷新后重试。");
    if (alreadyTakenOver) return;
    if (
      !report &&
      ![source.identityHealth, source.lineupHealth, source.continuityHealth].some((health) =>
        [
          "conflict",
          "source_conflict",
          "result_conflict",
          "execution_conflict",
          "stale",
          LINEUP_REVIEW_REQUIRED,
        ].includes(health),
      )
    )
      throw new AppError(ErrorCode.VALIDATION_FAILED, "当前没有已核实的异常需要人工接管。");
    invalidateLiveSnapshot(match.id);
    await tx
      .update(matchLiveSessions)
      .set({
        autoCanonicalizationArmed: false,
        manualTakeoverMapEpoch: source.mapEpoch,
        currentMapId: map.id,
        ...(source.currentMapId !== map.id ? { mapExecutionPhase: "waiting" } : {}),
      })
      .where(eq(matchLiveSessions.id, source.id));
    await writeAuditInTx(tx, {
      seasonId: match.seasonId,
      actorId,
      action: "mizar.map.manual_takeover",
      targetId: matchId,
      meta: {
        sessionId: source.id,
        mapEpoch: source.mapEpoch,
        programSourceGeneration: source.programSourceGeneration,
        previousManualTakeoverMapEpoch: source.manualTakeoverMapEpoch,
        previousMapId: source.currentMapId,
        mapId: map.id,
        mapOrder: map.mapOrder,
        recoveredMapBinding: source.currentMapId !== map.id,
        continuityHealth: source.continuityHealth,
        operatorReportedProblem: report?.reason ?? null,
        reviewedReliableSeq: report?.lastReliableSeq ?? null,
      },
    });
  });
}
