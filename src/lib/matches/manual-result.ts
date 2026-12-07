import "server-only";
import { activeSource, expireMatchSourceInTx } from "@/lib/matches/source-lease";
import { and, eq, gt, isNotNull } from "drizzle-orm";
import type { TxDb } from "@/db/client";
import { matchLiveSessions, matchMaps } from "@/db/schema";
import { lockCompetitionMatchInTx as lockMatchInTx } from "@/lib/matches/locking";
import { AppError, ErrorCode } from "@/lib/errors";
import { invalidateLiveSnapshot } from "@/lib/runtime/live-snapshots";
import {
  recordCanonicalMapResultInTx,
  supplementUnassociatedMapResultInTx,
  type CanonicalMapResultCommand,
} from "./results";

/** Manual entry uses the same match → source lock order as reliable ingress. */
export async function recordManualMapResultInTx(tx: TxDb, command: CanonicalMapResultCommand) {
  const match = await lockMatchInTx(tx, command.matchId);
  await expireMatchSourceInTx(tx, match.id);
  // Execution has ended; a source can no longer author live canonical results.
  if (match.testConfig && match.status === "finished")
    return supplementUnassociatedMapResultInTx(tx, command);
  const [source] = await tx
    .select()
    .from(matchLiveSessions)
    .where(and(eq(matchLiveSessions.matchId, command.matchId), activeSource))
    .for("update");
  let recordsCurrentMap = false;
  if (source) {
    const [map] = await tx
      .select()
      .from(matchMaps)
      .where(and(eq(matchMaps.matchId, command.matchId), eq(matchMaps.mapOrder, command.mapOrder)));
    const [laterResult] =
      map && map.id !== source.currentMapId && map.scoreA === null && map.scoreB === null
        ? await tx
            .select({ id: matchMaps.id })
            .from(matchMaps)
            .where(
              and(
                eq(matchMaps.matchId, command.matchId),
                gt(matchMaps.mapOrder, command.mapOrder),
                isNotNull(matchMaps.completedAt),
                isNotNull(matchMaps.scoreA),
                isNotNull(matchMaps.scoreB),
              ),
            )
            .limit(1)
        : [];
    if (
      !map ||
      (!laterResult &&
        (source.autoCanonicalizationArmed ||
          source.manualTakeoverMapEpoch !== source.mapEpoch ||
          source.currentMapId !== map.id))
    )
      throw new AppError(
        ErrorCode.VALIDATION_FAILED,
        "本图由自动数据源负责，请先核对异常并明确人工接管本图。",
      );
    recordsCurrentMap = source.currentMapId === map.id;
  }
  const result = await recordCanonicalMapResultInTx(tx, command);
  if (source && recordsCurrentMap) {
    await tx
      .update(matchLiveSessions)
      .set({ mapExecutionPhase: "inter_map" })
      .where(eq(matchLiveSessions.id, source.id));
    invalidateLiveSnapshot(match.id);
  }
  return result;
}
