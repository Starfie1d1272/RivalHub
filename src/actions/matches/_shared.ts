import { eq, and, or } from "drizzle-orm";
import { db } from "@/db/client";
import { competitionEntries } from "@/db/schema";
import { getMatchOrThrow } from "@/lib/action-utils";
import { deliverMatchProjectionInvalidations } from "@/lib/matches/projection-invalidation/delivery";
import { captureException } from "@/lib/observability/server";

/** The committed result stays committed when presentation invalidation fails. */
export async function revalidateMatchAfterCommit(
  matchId: string,
  operation: string,
): Promise<void> {
  try {
    await deliverMatchProjectionInvalidations("action", [matchId]);
  } catch (error) {
    captureException("action.match_refresh_failure", error, { scope: "action", operation });
  }
}

/**
 * 获取队长所属的队伍 ID（用于 roster 提交和 scheduling 的队长身份校验）。
 * 链路：userId → competitionEntries.representativeUserId（canonical identity bridge）。
 * 必须同时满足：captain identity + match participant + same season（defense-in-depth）。
 */
export async function getEntryIdForRepresentative(
  userId: string,
  match: Pick<Awaited<ReturnType<typeof getMatchOrThrow>>, "seasonId" | "entryAId" | "entryBId">,
): Promise<string | null> {
  const [team] = await db
    .select({ id: competitionEntries.id })
    .from(competitionEntries)
    .where(
      and(
        eq(competitionEntries.representativeUserId, userId),
        eq(competitionEntries.competitionId, match.seasonId),
        or(eq(competitionEntries.id, match.entryAId), eq(competitionEntries.id, match.entryBId)),
      ),
    );

  if (!team) return null;
  return team.id === match.entryAId ? match.entryAId : match.entryBId;
}
