import "server-only";
import { createHash } from "node:crypto";
import { and, eq, isNotNull, max } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/db/client";
import {
  competitionEntries,
  eventRosters,
  matchDemoImports,
  matchPlayerStats,
  matches,
  seasons,
} from "@/db/schema";
import {
  ALL_EVENT_STATS_TAG,
  PUBLIC_STATS_PLAYER_NAMES_TAG,
  eventStatsTag,
  publicSeasonTag,
  seasonMatchesTag,
  seasonParticipantsTag,
} from "@/lib/cache/tags";
import { publicCompetitionEntryIdentityCondition } from "@/lib/competition-entries/public-visibility";
import { officialMatchCondition } from "@/lib/matches/scope";
import { readMatches, readSeason, readTeams } from "./directory";
import { schemas } from "./schemas";
import { getTournamentStats } from "@/lib/stats/tournament-query";
import { playerStatsDto, teamStatsDto } from "./statistics";

async function dataUpdatedAt(seasonId: string) {
  const [season, match, entry, roster, scoreboard, demo] = await Promise.all([
    db.select({ time: seasons.updatedAt }).from(seasons).where(eq(seasons.id, seasonId)),
    db
      .select({ time: max(matches.updatedAt) })
      .from(matches)
      .where(and(eq(matches.seasonId, seasonId), officialMatchCondition())),
    db
      .select({ time: max(competitionEntries.updatedAt) })
      .from(competitionEntries)
      .where(
        and(
          eq(competitionEntries.competitionId, seasonId),
          publicCompetitionEntryIdentityCondition(),
        ),
      ),
    db
      .select({ time: max(eventRosters.updatedAt) })
      .from(eventRosters)
      .innerJoin(competitionEntries, eq(competitionEntries.id, eventRosters.entryId))
      .where(
        and(
          eq(competitionEntries.competitionId, seasonId),
          publicCompetitionEntryIdentityCondition(),
        ),
      ),
    db
      .select({ time: max(matchPlayerStats.verifiedAt) })
      .from(matchPlayerStats)
      .innerJoin(matches, eq(matches.id, matchPlayerStats.matchId))
      .where(
        and(
          eq(matches.seasonId, seasonId),
          officialMatchCondition(),
          isNotNull(matchPlayerStats.verifiedByAdmin),
        ),
      ),
    db
      .select({ time: max(matchDemoImports.confirmedAt) })
      .from(matchDemoImports)
      .innerJoin(matches, eq(matches.id, matchDemoImports.matchId))
      .where(
        and(
          eq(matches.seasonId, seasonId),
          officialMatchCondition(),
          eq(matchDemoImports.status, "confirmed"),
        ),
      ),
  ]);
  if (!season[0]) return null;
  return new Date(
    Math.max(
      ...[season, match, entry, roster, scoreboard, demo].map(([row]) => row?.time?.getTime() ?? 0),
    ),
  ).toISOString();
}

export async function readDataset(seasonId: string, slug: string) {
  "use cache: remote";
  // Expire synchronously so cold rebuilds pass through the process-wide admission gate.
  cacheLife({ stale: 0, revalidate: 300, expire: 300 });
  cacheTag(
    publicSeasonTag(slug),
    seasonMatchesTag(seasonId),
    seasonParticipantsTag(seasonId),
    eventStatsTag(seasonId),
    ALL_EVENT_STATS_TAG,
    PUBLIC_STATS_PLAYER_NAMES_TAG,
  );
  const season = await readSeason(seasonId, slug);
  if (!season) return null;
  const [teams, matches, stats, updated] = await Promise.all([
    readTeams(seasonId, slug),
    readMatches(seasonId, slug),
    getTournamentStats({
      seasonId,
      publicOnly: true,
      view: "players",
      includeEntryScoreboards: true,
      includePlayerMapIds: true,
    }),
    dataUpdatedAt(seasonId),
  ]);
  if (!teams || !updated) return null;
  const players = await playerStatsDto(stats);
  const teamStats = teamStatsDto(stats);
  const content = {
    manifest: {
      schemaVersion: 1,
      seasonSlug: slug,
      dataUpdatedAt: updated,
      source: "RivalHub",
      scope: "published-season-data",
    },
    season,
    teams: teams.items,
    matches: matches.items,
    playerStats: players.items.toSorted((a, b) => a.playerId.localeCompare(b.playerId)),
    teamStats: teamStats.items.toSorted((a, b) => a.entryId.localeCompare(b.entryId)),
    coverage: players.coverage,
  };
  const etag = `W/"${createHash("sha256").update(JSON.stringify(content)).digest("base64url")}"`;
  const body = JSON.stringify(
    schemas.Dataset.parse({
      ...content,
      manifest: { ...content.manifest, generatedAt: new Date().toISOString() },
    }),
  );
  return { body, etag };
}
