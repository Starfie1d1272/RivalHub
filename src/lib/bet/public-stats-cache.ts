import "server-only";
import { beginRuntimeResource } from "@/lib/observability/runtime-resources";
import { cacheLife, cacheTag } from "next/cache";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { seasons } from "@/db/schema";
import {
  ALL_EVENT_STATS_TAG,
  eventStatsTag,
  publicSeasonTag,
  publicBetTag,
} from "@/lib/cache/tags";
import { PUBLIC_STATS_CACHE_LIFE } from "@/lib/cache/life";
import { preserveBetPublicFillFailure } from "./public-stats-failure";
import type { UnifiedBoardScope } from "./board-read";
import {
  readBetPublicStatsSnapshot,
  projectBetPublicStats,
  type BetPublicStatsScope,
} from "./public-stats-read";

async function cachedStats(seasonId: string, slug: string, scope: BetPublicStatsScope) {
  "use cache";
  // Domain tags expire on every foreground market write; the bound covers scheduler settlement.
  cacheLife({
    stale: 0,
    revalidate: PUBLIC_STATS_CACHE_LIFE.revalidate,
    expire: PUBLIC_STATS_CACHE_LIFE.expire,
  });
  cacheTag(
    publicBetTag(seasonId),
    publicSeasonTag(slug),
    eventStatsTag(seasonId),
    ALL_EVENT_STATS_TAG,
  );
  const done = beginRuntimeResource("stats.public.fill");
  try {
    const snapshot = await db.transaction(
      async (tx) => {
        const season = await tx.query.seasons.findFirst({
          where: eq(seasons.id, seasonId),
          columns: { status: true, competitionTemplate: true },
        });
        if (!season || season.status === "draft" || season.competitionTemplate !== "major")
          return undefined;
        return readBetPublicStatsSnapshot(tx, seasonId, scope);
      },
      { accessMode: "read only", isolationLevel: "repeatable read" },
    );
    return await (snapshot ? projectBetPublicStats(snapshot) : undefined);
  } catch (error) {
    preserveBetPublicFillFailure(error);
  } finally {
    done();
  }
}

/** Caller authorizes the season and resolves the viewer outside this shared cache. */
export async function getBetPublicStats(
  season: { id: string; slug: string; status: string },
  scope: UnifiedBoardScope = {},
) {
  if (season.status === "draft") return undefined;
  const view = scope.view ?? "open";
  if (["records", "leaderboard"].includes(view)) return undefined;
  return cachedStats(season.id, season.slug, {
    matchId: scope.matchId,
    view: view === "event" ? "event" : undefined,
    includeEvent: !scope.matchId && ["event", "mine", "settled"].includes(view),
    includeFree: !["event", "records", "leaderboard"].includes(view),
  });
}
