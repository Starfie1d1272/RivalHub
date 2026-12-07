import "server-only";
import { activeSource } from "@/lib/matches/source-lease";
import { sql } from "drizzle-orm";
import { db } from "@/db/client";
import {
  eventRosterMembers,
  eventRosters,
  matches,
  matchMaps,
  matchLiveSessions,
  mizarInstallations,
  seasons,
  competitionQualificationRuns,
  users,
  userGameplaySteamIds,
} from "@/db/schema";
import {
  recordLiveDropReason,
  recordLiveIngestOutcome,
  recordLiveIngestStage,
  type LiveDropReason,
  type LiveIngestOutcome,
} from "@/lib/observability/server";
import { beginRuntimeResource } from "@/lib/observability/runtime-resources";
import { AppError, ErrorCode } from "@/lib/errors";
import { parseLiveSnapshotV1 } from "./protocol";
import { projectPublicLive } from "./live-projection";
import { storeLiveSnapshot } from "@/lib/runtime/live-snapshots";
import { isLineupMismatchOnly } from "./lineup-display";

// One producer cadence interval; requests delayed beyond it are disposable.
const LIVE_FRAME_BUDGET_MS = 500;
const MAX_LIVE_TRANSACTIONS = 4;

const key = Symbol.for("rivalhub.mizar-live-in-flight");
const globals = globalThis as typeof globalThis & { [key]?: Set<string> };
const nodeProcess = process as NodeJS.Process & { [key]?: Set<string> };
const liveInFlight = (globals[key] ??= nodeProcess[key] ??= new Set());

/** Keep the source and publication fences held through the synchronous snapshot write. */
export async function ingestMizarLive(
  credentialHash: string,
  input: unknown,
  authorityRevision: number,
  receivedAt = performance.now(),
) {
  const snapshot = parseLiveSnapshotV1(input);
  if (snapshot.cursor.liveSessionId === null)
    throw new AppError(ErrorCode.FORBIDDEN, "制播数据不属于当前连接。");
  const finishResource = beginRuntimeResource("mizar.live");
  const matchKey = snapshot.matchId.toLowerCase();
  let admitted = false;
  let outcome: LiveIngestOutcome = "error";
  try {
    const elapsed = performance.now() - receivedAt;
    if (elapsed > LIVE_FRAME_BUDGET_MS) {
      outcome = "frame_expired";
      recordLiveIngestStage("expired", elapsed);
      return { accepted: false, reason: "frame_expired" };
    }
    if (liveInFlight.has(matchKey) || liveInFlight.size >= MAX_LIVE_TRANSACTIONS) {
      outcome = "contended";
      recordLiveIngestStage("contended", elapsed);
      return { accepted: false, reason: "contended" };
    }
    liveInFlight.add(matchKey);
    admitted = true;

    const result = await db.transaction(async (tx) => {
      // No stale frame may sit in the shared pool and later become fresh again.
      if (performance.now() - receivedAt > LIVE_FRAME_BUDGET_MS)
        return { accepted: false, reason: "frame_expired" };
      const gate = await tx.execute<{ acquired: boolean }>(sql`SELECT
        set_config('lock_timeout', '25ms', true), set_config('statement_timeout', '1000ms', true),
        pg_try_advisory_xact_lock(hashtextextended(${"mizar-live:" + snapshot.matchId}, 0)) AS acquired`);
      if (!gate.rows[0]?.acquired) return { accepted: false, reason: "contended" };
      const lineupMismatchOnly = isLineupMismatchOnly(snapshot.capability);
      // Materialized dependencies preserve installation → match → source lock order in one round trip.
      const authority = await tx.execute<{
        installationId: string | null;
        match: {
          id: string;
          status: string;
          format: string;
          entryAId: string;
          entryBId: string;
        } | null;
        publicMatch: boolean;
        mapCompleted: boolean;
        source: {
          installationId: string;
          authorityRevision: number;
          producerInstanceId: string;
          liveSessionId: string;
          currentMapId: string | null;
          leaseExpiresAt: string;
        } | null;
        identities: Record<string, string>;
      }>(sql`WITH installation AS MATERIALIZED (
        SELECT ${mizarInstallations.id} AS id, ${mizarInstallations.competitionId} AS "competitionId" FROM ${mizarInstallations}
        WHERE ${mizarInstallations.credentialHash}=${credentialHash}
          AND ${mizarInstallations.revokedAt} IS NULL FOR SHARE
      ), publication AS MATERIALIZED (
        SELECT id, status FROM ${seasons}
        WHERE id=(SELECT "competitionId" FROM installation) FOR SHARE
      ), current_match AS MATERIALIZED (
        SELECT ${matches.id} AS id, ${matches.status} AS status, ${matches.format} AS format,
          ${matches.entryAId} AS "entryAId", ${matches.entryBId} AS "entryBId", ${matches.qualificationRunId} AS qualification_id,
          ${matches.testConfig} IS NOT NULL AS is_test
        FROM ${matches} WHERE ${matches.id}=${snapshot.matchId} AND ${matches.seasonId}=(SELECT id FROM publication)
          AND ${matches.seasonId}=${snapshot.competitionId} FOR SHARE
      ), current_source AS MATERIALIZED (
        SELECT ${matchLiveSessions.installationId} AS "installationId", ${matchLiveSessions.authorityRevision} AS "authorityRevision",
          ${matchLiveSessions.producerInstanceId} AS "producerInstanceId", ${matchLiveSessions.liveSessionId} AS "liveSessionId",
          ${matchLiveSessions.currentMapId} AS "currentMapId",
          ${matchLiveSessions.leaseExpiresAt} AS "leaseExpiresAt"
        FROM ${matchLiveSessions} WHERE ${matchLiveSessions.matchId}=(SELECT id FROM current_match)
          AND ${activeSource} FOR SHARE
      ), qualification AS MATERIALIZED (
        SELECT id FROM ${competitionQualificationRuns}
        WHERE id=(SELECT qualification_id FROM current_match)
          AND ${competitionQualificationRuns.startedAt} IS NOT NULL
          AND ${competitionQualificationRuns.completedAt} IS NULL FOR SHARE
      ), roster_users AS MATERIALIZED (
        SELECT ${eventRosterMembers.userId} AS "userId"
        FROM ${eventRosterMembers}
        INNER JOIN ${eventRosters} ON ${eventRosters.id} = ${eventRosterMembers.eventRosterId}
        WHERE ${eventRosters.entryId} IN ((SELECT "entryAId" FROM current_match), (SELECT "entryBId" FROM current_match))
          AND ${eventRosterMembers.isCurrent} = true
      ), roster AS MATERIALIZED (
        SELECT ${users.steam64} AS steam64, ${users.id} AS "userId"
        FROM ${users}
        WHERE ${users.id} IN (SELECT "userId" FROM roster_users) AND ${users.steam64} IS NOT NULL
        UNION ALL
        SELECT ${userGameplaySteamIds.steam64} AS steam64, ${userGameplaySteamIds.userId} AS "userId"
        FROM ${userGameplaySteamIds}
        WHERE ${userGameplaySteamIds.userId} IN (SELECT "userId" FROM roster_users)
          AND ${userGameplaySteamIds.status} = 'active'
      ) SELECT (SELECT id FROM installation) AS "installationId",
        (SELECT row_to_json(current_match) FROM current_match) AS match,
        (SELECT row_to_json(current_source) FROM current_source) AS source,
        COALESCE((SELECT status='playing' OR (
          CASE WHEN (SELECT is_test FROM current_match)
            THEN status IN ('registration', 'voting', 'drafting')
            ELSE status='registration' AND EXISTS (SELECT 1 FROM qualification)
          END) FROM publication), false) AS "publicMatch",
        EXISTS (SELECT 1 FROM ${matchMaps} WHERE ${matchMaps.matchId}=${snapshot.matchId}
          AND ${matchMaps.id}=${snapshot.map.mapId} AND ${matchMaps.completedAt} IS NOT NULL) AS "mapCompleted",
        CASE WHEN ${lineupMismatchOnly}
          THEN COALESCE((SELECT jsonb_object_agg("steam64", "userId") FROM roster), '{}'::jsonb)
          ELSE '{}'::jsonb END AS identities`);
      const {
        installationId,
        match,
        source,
        publicMatch,
        mapCompleted,
        identities: identityRows,
      } = authority.rows[0]!;
      if (!installationId) throw new AppError(ErrorCode.FORBIDDEN, "制播设备连接已撤销。");
      // Authentication and source authority are the only 403 boundaries. A
      // live frame that cannot contribute data is dropped with 200 so Mizar
      // keeps streaming until the match/capability facts recover.
      if (
        !source ||
        source.installationId !== installationId ||
        source.authorityRevision !== authorityRevision ||
        source.producerInstanceId !== snapshot.cursor.producerInstanceId ||
        source.liveSessionId !== snapshot.cursor.liveSessionId
      ) {
        throw new AppError(ErrorCode.FORBIDDEN, "实时数据源校验未通过。");
      }
      // current_source is keyed by current_match, so a valid source implies its match row.
      const currentMatch = match!;
      const dropFrame = (reason: LiveDropReason) => {
        recordLiveDropReason(reason);
        return { accepted: false as const, reason: "delivery_dropped" as const };
      };
      if (currentMatch.status !== "in_progress") return dropFrame("match_not_in_progress");
      if (currentMatch.format !== snapshot.format) return dropFrame("format_mismatch");
      if (!snapshot.capability.telemetryFresh) return dropFrame("telemetry_stale");
      if (!snapshot.capability.contextFresh) return dropFrame("context_stale");
      if (snapshot.capability.identity !== "matched" && !lineupMismatchOnly)
        return dropFrame("identity_unmatched");
      if (!snapshot.capability.canonicalTeams) return dropFrame("teams_uncanonical");
      if (
        ![currentMatch.entryAId, currentMatch.entryBId].includes(snapshot.teams.ct.entryId ?? "") ||
        ![currentMatch.entryAId, currentMatch.entryBId].includes(snapshot.teams.t.entryId ?? "") ||
        snapshot.teams.ct.entryId === snapshot.teams.t.entryId
      )
        throw new AppError(ErrorCode.VALIDATION_FAILED, "实时队伍不匹配。");
      recordLiveIngestStage("authorized", performance.now() - receivedAt);
      if (performance.now() - receivedAt > LIVE_FRAME_BUDGET_MS)
        return { accepted: false, reason: "frame_expired" };
      const identities = lineupMismatchOnly ? new Map(Object.entries(identityRows)) : undefined;
      if (performance.now() - receivedAt > LIVE_FRAME_BUDGET_MS)
        return { accepted: false, reason: "frame_expired" };
      const payload = projectPublicLive(
        snapshot,
        authorityRevision,
        new Date().toISOString(),
        identities,
      );
      if (!publicMatch) return dropFrame("public_match_unavailable");
      if (mapCompleted) return dropFrame("map_completed");
      if (source.currentMapId && source.currentMapId !== snapshot.map.mapId)
        return dropFrame("map_mismatch");
      if (
        !storeLiveSnapshot(payload, {
          seasonId: snapshot.competitionId,
          installationId,
          leaseExpiresAt: Date.parse(source.leaseExpiresAt),
        })
      )
        return dropFrame("store_rejected");
      recordLiveIngestStage("published", performance.now() - receivedAt);
      return { accepted: true };
    });
    outcome = result.accepted ? "accepted" : (result.reason as LiveIngestOutcome);
    if (outcome === "frame_expired")
      recordLiveIngestStage("expired", performance.now() - receivedAt);
    if (outcome === "contended") recordLiveIngestStage("contended", performance.now() - receivedAt);
    return result;
  } catch (error) {
    // Lock/statement budgets drop this frame. No DB/HTTP replay, including
    // ambiguous connection failures (the shared DB retry owner is unchanged).
    const cause = error instanceof Error && error.cause ? error.cause : error;
    const code = cause && typeof cause === "object" && "code" in cause ? cause.code : undefined;
    if (code === "55P03" || code === "57014") {
      outcome = "contended";
      recordLiveIngestStage("contended", performance.now() - receivedAt);
      return { accepted: false, reason: "contended" };
    }
    if (error instanceof AppError) outcome = "rejected";
    throw error;
  } finally {
    if (admitted) liveInFlight.delete(matchKey);
    try {
      recordLiveIngestOutcome(outcome, performance.now() - receivedAt);
    } finally {
      finishResource();
    }
  }
}
