import { observePublicStatsFill } from "@/lib/stats/public-fill";
import { observeStatsCacheFill, recordStatsCache } from "@/lib/observability/read-budget";
import { preservePublicStatsDependencyFailure } from "@/lib/stats/availability";
import "server-only";

import { cacheLife, cacheTag } from "next/cache";
import { PUBLIC_STATS_TAG } from "@/lib/cache/tags";
import { PUBLIC_STATS_CACHE_LIFE } from "@/lib/cache/life";
import { getPlayerCareerPerformances } from "@/lib/stats/tournament-query";
import { playerScores } from "@/lib/stats/player-attributes";
import type { PublicPlayerIdentity } from "@/lib/identity/public-player";
import type { LineupStyleMember } from "./lineup-style";

async function getCareerAttributes(playerIds: string[]) {
  "use cache";
  cacheTag(PUBLIC_STATS_TAG);
  cacheLife(PUBLIC_STATS_CACHE_LIFE);
  return observeStatsCacheFill("lineup.style", () =>
    observePublicStatsFill(() =>
      preservePublicStatsDependencyFailure(async () => {
        const careers = await getPlayerCareerPerformances(playerIds);
        return careers.map(({ playerId, prism }) => ({
          userId: playerId,
          maps: prism?.maps ?? 0,
          rounds: prism?.rounds ?? 0,
          attributes: playerScores(prism),
          proAttributes: playerScores(prism, "PRO"),
        }));
      }),
    ),
  );
}

export async function getPublicLineupStyle(
  members: readonly PublicPlayerIdentity[],
): Promise<LineupStyleMember[]> {
  if (!members.length) return [];
  recordStatsCache("lineup.style", "readCalls");
  const careers = new Map(
    (await getCareerAttributes([...new Set(members.map((member) => member.userId))].sort())).map(
      (career) => [career.userId, career],
    ),
  );
  return members.map((member) => ({
    ...careers.get(member.userId)!,
    userId: member.userId,
    name: member.name,
    avatarUrl: member.avatarUrl,
    hasActivePublicSanction: member.hasActivePublicSanction,
  }));
}
