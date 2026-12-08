import { invalidateLiveSnapshot } from "@/lib/runtime/live-snapshots";
import "server-only";
import { expireMatchSourceInTx } from "@/lib/matches/source-lease";
import { createHash } from "node:crypto";
import { ZodError } from "zod";
import { and, asc, eq, gt, inArray } from "drizzle-orm";
import { db } from "@/db/client";
import {
  eventRosterMembers,
  eventRosters,
  matchLiveSessions,
  matchMaps,
  matchVetoSessions,
  mizarReliableReceipts,
  users,
} from "@/db/schema";
import { mizarAuditActorId } from "@/lib/audit/people";
import { writeAuditInTx } from "@/lib/audit/write";
import { ErrorCode } from "@/lib/errors";
import { getDisplayName } from "@/lib/identity/display-name";
import { resolveGameplayUsersBySteam64InTx } from "@/lib/identity/gameplay-steam";
import { loadEffectiveMatchRoster } from "@/lib/match-rosters/effective";
import { applyMatchStatusTransitionInTx } from "@/lib/matches/lifecycle";
import { withMatchAdmissionGuard } from "@/lib/maintenance/guard";
import { lockCompetitionMatchInTx as lockMatchInTx } from "@/lib/matches/locking";
import { startCanonicalMapInTx } from "@/lib/matches/map-start";
import { recordCanonicalMapResultInTx } from "@/lib/matches/results";
import { beginRuntimeResource } from "@/lib/observability/runtime-resources";
import { touchMizarInstallation } from "./heartbeat";
import { assertInstallationInTx, hashCredential } from "./installation";
import { LINEUP_REVIEW_REQUIRED } from "./lineup-display";
import { parseReliableEventV2 } from "./protocol-v2";
import { ReliableRejection } from "./rejection";
import { matchesObservedLineup } from "./source";

const LATE_SUBMISSION_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

export type ReliableV2Outcome =
  "accepted" | "canonicalized" | "canonicalized_with_warning" | "consistent" | "needs_attention";

export type ReliableV2Warning =
  "lineup_mismatch" | "result_conflict" | "manual_takeover" | "map_not_found" | "veto_incomplete";

export interface ReliableV2Result {
  outcome: ReliableV2Outcome;
  duplicate: boolean;
  warning?: ReliableV2Warning;
}

type AuthorizedProvisionalPlayer = {
  userId: string;
  displayName: string | null;
  perfectName: string | null;
};

/** A substitute can use an active alias, but cannot override a starter's selected account. */
function resolveAuthorizedRegisteredLineup(
  observed: readonly string[],
  starters: readonly { userId: string; gameplaySteam64: string | null }[],
  registered: readonly {
    entryId: string;
    userId: string;
    steam64: string | null;
    displayName: string | null;
    perfectName: string | null;
  }[],
  resolutions: ReadonlyMap<string, { userId: string }>,
  match: { entryAId: string; entryBId: string },
): Map<string, AuthorizedProvisionalPlayer> | null {
  const checked = new Set<string>();
  const authorized = new Map<string, AuthorizedProvisionalPlayer>();
  let teamACount = 0;
  let teamBCount = 0;
  for (const steam64 of observed) {
    const userId = resolutions.get(steam64)?.userId;
    if (!userId || checked.has(userId)) return null;
    const team = registered.filter((member) => member.userId === userId);
    if (team.length !== 1) return null;
    const member = team[0]!;
    const starter = starters.find((player) => player.userId === userId);
    if (starter && (starter.gameplaySteam64 ?? member.steam64) !== steam64) return null;
    checked.add(userId);
    authorized.set(steam64, {
      userId: member.userId,
      displayName: member.displayName,
      perfectName: member.perfectName,
    });
    if (member.entryId === match.entryAId) teamACount++;
    if (member.entryId === match.entryBId) teamBCount++;
  }
  return teamACount === 5 && teamBCount === 5 ? authorized : null;
}

/**
 * Only these events can move a scheduled match into play, so only their
 * transactions count as an admission the host readiness probe must wait for.
 */
function runMatchAdmission<T>(kind: string, run: () => Promise<T>): Promise<T> {
  return kind === "match_started" || kind === "map_started" ? withMatchAdmissionGuard(run) : run();
}

export async function ingestMizarReliableV2(
  installationId: string,
  competitionId: string,
  input: unknown,
): Promise<ReliableV2Result> {
  let event: ReturnType<typeof parseReliableEventV2>;
  try {
    event = parseReliableEventV2(input);
  } catch (error) {
    if (error instanceof ZodError) {
      throw new ReliableRejection(
        ErrorCode.VALIDATION_FAILED,
        "制播数据格式无效，请刷新比赛资料并更新 Mizar 后重试。",
        "invalid_schema",
      );
    }
    throw error;
  }

  if (event.competitionId !== competitionId) {
    throw new ReliableRejection(
      ErrorCode.FORBIDDEN,
      "制播数据不属于当前连接。",
      "authority_changed",
    );
  }

  const finishResource = beginRuntimeResource("mizar.reliable");
  try {
    const result = await runMatchAdmission(event.kind, () =>
      db.transaction(async (tx): Promise<ReliableV2Result> => {
        await assertInstallationInTx(tx, installationId, competitionId);
        const match = await lockMatchInTx(tx, event.matchId);
        if (
          match.seasonId !== competitionId ||
          match.entryAId !== event.entryAId ||
          match.entryBId !== event.entryBId
        ) {
          throw new ReliableRejection(
            ErrorCode.FORBIDDEN,
            "当前数据源或比赛资料已经变化，请重新连接。",
            "authority_changed",
          );
        }

        await expireMatchSourceInTx(tx, match.id);
        const [source] = await tx
          .select()
          .from(matchLiveSessions)
          .where(
            and(
              eq(matchLiveSessions.matchId, match.id),
              eq(matchLiveSessions.installationId, installationId),
              eq(matchLiveSessions.producerInstanceId, event.session.producerInstanceId),
              eq(matchLiveSessions.liveSessionId, event.session.liveSessionId),
              eq(matchLiveSessions.authorityRevision, event.session.authorityRevision),
            ),
          )
          .for("update");

        if (!source) {
          throw new ReliableRejection(
            ErrorCode.FORBIDDEN,
            "当前数据源或比赛资料已经变化，请重新连接。",
            "authority_changed",
          );
        }

        const expired = source.closedAt === null && source.leaseExpiresAt.getTime() <= Date.now();
        if (expired) await expireMatchSourceInTx(tx, match.id);
        const closedAt = source.closedAt ?? (expired ? source.leaseExpiresAt : null);
        const closeReason = expired ? "lease_expired" : source.closeReason;
        let superseded = false;
        const allowsClosedSession = event.kind === "map_ended";
        if (closedAt !== null) {
          if (!allowsClosedSession) {
            throw new ReliableRejection(
              ErrorCode.FORBIDDEN,
              "当前数据源或比赛资料已经变化，请重新连接。",
              "authority_changed",
            );
          }
          const withinLateWindow = Date.now() - closedAt.getTime() <= LATE_SUBMISSION_WINDOW_MS;
          if (!withinLateWindow || closeReason === "revoked") {
            throw new ReliableRejection(
              ErrorCode.FORBIDDEN,
              "当前数据源或比赛资料已经变化，请重新连接。",
              "authority_changed",
            );
          }
          const [newerSource] = await tx
            .select({ id: matchLiveSessions.id })
            .from(matchLiveSessions)
            .where(
              and(
                eq(matchLiveSessions.matchId, match.id),
                gt(matchLiveSessions.authorityRevision, source.authorityRevision),
              ),
            )
            .limit(1);
          superseded = Boolean(newerSource);
        }

        const details = {
          kind: event.kind,
          scopeHash: createHash("sha256").update(match.id).digest("hex").slice(0, 16),
        };
        const eventHash = hashCredential(JSON.stringify(event));
        const [receipt] = await tx
          .select()
          .from(mizarReliableReceipts)
          .where(
            and(
              eq(mizarReliableReceipts.sessionId, source.id),
              eq(mizarReliableReceipts.idempotencyKey, event.idempotencyKey),
            ),
          );
        if (receipt) {
          if (receipt.eventHash !== eventHash) {
            throw new ReliableRejection(
              ErrorCode.VALIDATION_FAILED,
              "重复事件内容冲突。",
              "idempotency_conflict",
              details,
            );
          }
          return {
            outcome: receipt.outcome as ReliableV2Outcome,
            duplicate: true,
            ...(event.kind === "map_started" && receipt.outcome === "needs_attention"
              ? { warning: "map_not_found" as const }
              : {}),
          };
        }

        const now = new Date();
        let outcome: ReliableV2Outcome = "accepted";
        let warning: ReliableV2Warning | undefined;
        let lineupDifference: {
          missing: { name: string; userId: string; steam64: string | null }[];
          unexpected: string[];
          duplicated: string[];
        } | null = null;
        const updates: Partial<typeof matchLiveSessions.$inferInsert> = {
          lastReliableEventAt: now,
        };

        if (event.kind === "match_started") {
          if (match.status === "scheduled") {
            await applyMatchStatusTransitionInTx(tx, {
              matchId: match.id,
              nextStatus: "in_progress",
              actorId: mizarAuditActorId(installationId),
              now,
            });
            outcome = "canonicalized";
          } else {
            outcome = "accepted";
          }
        } else if (event.kind === "map_started") {
          const maps = await tx
            .select()
            .from(matchMaps)
            .where(eq(matchMaps.matchId, match.id))
            .orderBy(asc(matchMaps.mapOrder));
          const candidates = maps.filter((m) => {
            if (m.completedAt !== null) return false;
            if (event.mapId !== null) {
              return (
                m.id === event.mapId && (event.mapName === null || m.mapName === event.mapName)
              );
            }
            return event.mapName !== null && m.mapName === event.mapName;
          });
          const targetMap = candidates.length === 1 ? candidates[0] : undefined;
          const currentMap = maps.find((map) => map.id === source.currentMapId);
          const veto =
            targetMap && match.status === "in_progress"
              ? await tx.query.matchVetoSessions.findFirst({
                  where: eq(matchVetoSessions.matchId, match.id),
                  columns: { completedAt: true },
                })
              : undefined;
          if (
            !targetMap ||
            !veto?.completedAt ||
            (currentMap && targetMap.mapOrder < currentMap.mapOrder)
          ) {
            outcome = "needs_attention";
            warning = "map_not_found";
          } else {
            await startCanonicalMapInTx(
              tx,
              match.id,
              targetMap.id,
              mizarAuditActorId(installationId),
              { allowUnobservedPriorMaps: true },
            );
            updates.currentMapId = targetMap.id;
            updates.mapExecutionPhase = "gameplay";
            if (source.currentMapId !== targetMap.id) updates.manualTakeoverMapEpoch = null;
          }
        } else if (superseded) {
          outcome = "needs_attention";
          warning = "result_conflict";
        } else if (event.kind === "map_ended") {
          const maps = await tx
            .select()
            .from(matchMaps)
            .where(eq(matchMaps.matchId, match.id))
            .orderBy(asc(matchMaps.mapOrder));
          const targetMap =
            event.mapId !== null
              ? maps.find(
                  (m) =>
                    m.id === event.mapId && (event.mapName === null || m.mapName === event.mapName),
                )
              : event.mapName !== null
                ? (() => {
                    const byName = maps.filter((m) => m.mapName === event.mapName);
                    return byName.length === 1
                      ? byName[0]
                      : byName.find((m) => m.completedAt === null);
                  })()
                : undefined;

          if (!targetMap) {
            outcome = "needs_attention";
            warning = "map_not_found";
          } else {
            const veto = await tx.query.matchVetoSessions.findFirst({
              where: eq(matchVetoSessions.matchId, match.id),
              columns: { completedAt: true },
            });
            if (!veto?.completedAt) {
              outcome = "needs_attention";
              warning = "veto_incomplete";
            } else if (targetMap.completedAt !== null) {
              if (
                targetMap.scoreA === event.payload.scoreA &&
                targetMap.scoreB === event.payload.scoreB
              ) {
                outcome = "consistent";
              } else {
                updates.continuityHealth = "result_conflict";
                outcome = "needs_attention";
                warning = "result_conflict";
              }
            } else if (
              source.manualTakeoverMapEpoch !== null &&
              source.manualTakeoverMapEpoch === source.mapEpoch &&
              source.currentMapId === targetMap.id
            ) {
              outcome = "needs_attention";
              warning = "manual_takeover";
            } else {
              const roster = await loadEffectiveMatchRoster(tx, [match.id]);
              const observed = event.payload.lineupSteam64;
              const hasTenUnique = observed.length === 10 && new Set(observed).size === 10;
              const lineupValid = matchesObservedLineup(roster, observed);
              const needsFallback = !lineupValid && hasTenUnique;
              const observedPlayers = event.payload.players ?? [];

              let authorizedPlayers: Map<string, AuthorizedProvisionalPlayer> | null = lineupValid
                ? new Map(
                    roster
                      .filter((player) => player.isStarter && player.steam64 !== null)
                      .map((player) => [
                        player.steam64!,
                        {
                          userId: player.userId,
                          displayName: player.displayName ?? null,
                          perfectName: player.perfectName ?? null,
                        },
                      ]),
                  )
                : null;

              if (!lineupValid) {
                const expectedPlayers = roster.filter((player) => player.isStarter);
                lineupDifference = expectedPlayers.length
                  ? {
                      missing: expectedPlayers
                        .filter((player) => !player.steam64 || !observed.includes(player.steam64))
                        .map((player) => ({
                          name: getDisplayName(player),
                          userId: player.userId,
                          steam64: player.steam64,
                        })),
                      unexpected: observed.filter(
                        (id) => !expectedPlayers.some((player) => player.steam64 === id),
                      ),
                      duplicated: [
                        ...new Set(observed.filter((id, index) => observed.indexOf(id) !== index)),
                      ],
                    }
                  : null;

                if (needsFallback) {
                  const registered = await tx
                    .select({
                      entryId: eventRosters.entryId,
                      userId: users.id,
                      steam64: users.steam64,
                      displayName: users.displayName,
                      perfectName: users.perfectName,
                    })
                    .from(eventRosterMembers)
                    .innerJoin(eventRosters, eq(eventRosters.id, eventRosterMembers.eventRosterId))
                    .innerJoin(users, eq(users.id, eventRosterMembers.userId))
                    .where(
                      and(
                        inArray(eventRosters.entryId, [match.entryAId, match.entryBId]),
                        eq(eventRosterMembers.isCurrent, true),
                      ),
                    );
                  const resolutions = await resolveGameplayUsersBySteam64InTx(tx, observed);
                  authorizedPlayers = resolveAuthorizedRegisteredLineup(
                    observed,
                    expectedPlayers,
                    registered,
                    resolutions,
                    match,
                  );
                }
              }

              if (!authorizedPlayers) {
                updates.lineupHealth = "conflict";
                outcome = "needs_attention";
                warning = "lineup_mismatch";
              } else {
                if (match.status === "scheduled") {
                  await applyMatchStatusTransitionInTx(tx, {
                    matchId: match.id,
                    nextStatus: "in_progress",
                    actorId: mizarAuditActorId(installationId),
                    now,
                  });
                }
                await recordCanonicalMapResultInTx(tx, {
                  matchId: match.id,
                  mapOrder: targetMap.mapOrder,
                  mapName: targetMap.mapName,
                  scoreA: event.payload.scoreA,
                  scoreB: event.payload.scoreB,
                  pickedByEntryId: null,
                  teamAStartSide: null,
                  actorId: mizarAuditActorId(installationId),
                });
                if (source.currentMapId === targetMap.id) {
                  updates.mapExecutionPhase = "inter_map";
                }

                if (observedPlayers.length) {
                  const players = observedPlayers.flatMap((player) => {
                    const resolved = authorizedPlayers.get(player.sourcePlayerId);
                    if (
                      !resolved ||
                      (player.canonicalPlayerId && player.canonicalPlayerId !== resolved.userId)
                    )
                      return [];
                    return [
                      {
                        userId: resolved.userId,
                        name: getDisplayName({
                          displayName: resolved.displayName,
                          perfectName: resolved.perfectName,
                          personaName: null,
                        }),
                        kills: player.kills,
                        deaths: player.deaths,
                        assists: player.assists,
                      },
                    ];
                  });
                  if (
                    players.length &&
                    new Set(players.map((p) => p.userId)).size === players.length
                  ) {
                    await tx
                      .update(matchMaps)
                      .set({ provisionalPlayers: players })
                      .where(eq(matchMaps.id, targetMap.id));
                  }
                }

                if (lineupValid) {
                  if (source.lineupHealth !== LINEUP_REVIEW_REQUIRED) {
                    updates.lineupHealth = "healthy";
                  }
                  outcome = "canonicalized";
                } else {
                  updates.lineupHealth = LINEUP_REVIEW_REQUIRED;
                  outcome = "canonicalized_with_warning";
                  warning = "lineup_mismatch";
                }
              }
            }
          }
        }

        if (updates.currentMapId && updates.currentMapId !== source.currentMapId)
          invalidateLiveSnapshot(match.id, updates.currentMapId);
        if (updates.mapExecutionPhase === "inter_map") invalidateLiveSnapshot(match.id);
        await tx.update(matchLiveSessions).set(updates).where(eq(matchLiveSessions.id, source.id));
        await tx.insert(mizarReliableReceipts).values({
          sessionId: source.id,
          idempotencyKey: event.idempotencyKey,
          eventHash,
          kind: event.kind,
          outcome,
        });
        await writeAuditInTx(tx, {
          seasonId: competitionId,
          actorId: mizarAuditActorId(installationId),
          action: "mizar.reliable.accept",
          targetId: match.id,
          meta: {
            schemaVersion: event.schemaVersion,
            kind: event.kind,
            outcome,
            ...(warning ? { warning } : {}),
            lineupDifference,
            sessionId: source.id,
            currentMapId:
              updates.currentMapId === undefined ? source.currentMapId : updates.currentMapId,
            receivedMapId: event.mapId,
            receivedMapName: event.mapName,
            continuityHealth: updates.continuityHealth ?? source.continuityHealth,
            ...(event.kind === "map_ended"
              ? {
                  scoreA: event.payload.scoreA,
                  scoreB: event.payload.scoreB,
                  scoreCT: event.payload.scoreCT,
                  scoreT: event.payload.scoreT,
                }
              : {}),
          },
        });

        return { outcome, duplicate: false, ...(warning ? { warning } : {}) };
      }),
    );

    await touchMizarInstallation(installationId, competitionId);
    return result;
  } finally {
    finishResource();
  }
}
