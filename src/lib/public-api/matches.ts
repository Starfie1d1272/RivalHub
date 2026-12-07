import "server-only";
import { and, asc, eq, ne } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { db, type TxDb } from "@/db/client";
import { matchDemoImports, matchMaps, matchVetoSteps, matches, seasons } from "@/db/schema";
import {
  ALL_EVENT_STATS_TAG,
  PUBLIC_STATS_PLAYER_NAMES_TAG,
  eventStatsTag,
  matchStatsTag,
  publicSeasonTag,
  seasonMatchesTag,
  seasonParticipantsTag,
} from "@/lib/cache/tags";
import { loadEffectiveMatchRosterIdentities } from "@/lib/match-rosters/effective";
import { assertCompetitionMatch } from "@/lib/matches/competition-context";
import { loadMatchScoreboard, type MatchScoreboardPlayer } from "@/lib/matches/detail-scoreboard";
import { officialMatchCondition } from "@/lib/matches/scope";
import { getPublicMatchPerformance } from "@/lib/stats/cached-query";
import { withPublicPlayerLabels } from "@/lib/stats/public-player-labels";
import { loadCurrentProjectionRefs, loadStatsContext } from "@/lib/stats/tournament-scope";
import type { RivalHubDemoEvidenceV1 } from "@/lib/demo-evidence/contract";
import { resolveGameplayUsersBySteam64InTx } from "@/lib/identity/gameplay-steam";
import { getPublicDisplayName } from "@/lib/identity/display-name";
import { iso, matchDto, readMatchEntryNames, readMatchEntryNamesInTx } from "./directory";
import { mapDataDto } from "./evidence";
import { notFound } from "./http";
import { id, matchDetail } from "./schemas";
import { playerDemoDto } from "./statistics";

const publicMatch = and(officialMatchCondition(), ne(seasons.status, "draft"));

export async function requirePublicMatch(matchId: string) {
  const [row] = await db
    .select({ seasonId: seasons.id, slug: seasons.slug })
    .from(matches)
    .innerJoin(seasons, eq(matches.seasonId, seasons.id))
    .where(and(eq(matches.id, matchId), publicMatch))
    .limit(1);
  if (!row) throw notFound();
  return row;
}

export async function requirePublicMap(mapId: string) {
  const [row] = await db
    .select({ matchId: matches.id, seasonId: seasons.id, slug: seasons.slug })
    .from(matchMaps)
    .innerJoin(matches, eq(matches.id, matchMaps.matchId))
    .innerJoin(seasons, eq(matches.seasonId, seasons.id))
    .where(and(eq(matchMaps.id, mapId), publicMatch))
    .limit(1);
  if (!row) throw notFound();
  return row;
}

function matchTags(matchId: string, seasonId: string, slug: string) {
  cacheTag(
    publicSeasonTag(slug),
    seasonMatchesTag(seasonId),
    seasonParticipantsTag(seasonId),
    matchStatsTag(matchId),
    eventStatsTag(seasonId),
    ALL_EVENT_STATS_TAG,
    PUBLIC_STATS_PLAYER_NAMES_TAG,
  );
}

function confirmedPlayers(rows: MatchScoreboardPlayer[] = []) {
  return rows.filter((row) => !row.isProvisional).sort((a, b) => a.userId.localeCompare(b.userId));
}

function hasOcrRating(rows: MatchScoreboardPlayer[]) {
  return rows.some((row) => row.ratingPro !== null);
}

export async function readMatch(matchId: string, seasonId: string, slug: string) {
  "use cache: remote";
  cacheLife("seconds");
  matchTags(matchId, seasonId, slug);
  const match = await db.query.matches.findFirst({
    where: and(eq(matches.id, matchId), eq(matches.seasonId, seasonId), officialMatchCondition()),
  });
  if (!match) return null;
  assertCompetitionMatch(match);
  const [maps, veto, roster, performance, entryNames] = await Promise.all([
    db
      .select()
      .from(matchMaps)
      .where(eq(matchMaps.matchId, matchId))
      .orderBy(asc(matchMaps.mapOrder)),
    db
      .select({
        stepOrder: matchVetoSteps.stepOrder,
        actionType: matchVetoSteps.actionType,
        mapName: matchVetoSteps.mapName,
        entryId: matchVetoSteps.entryId,
        side: matchVetoSteps.side,
      })
      .from(matchVetoSteps)
      .where(eq(matchVetoSteps.matchId, matchId))
      .orderBy(asc(matchVetoSteps.stepOrder)),
    loadEffectiveMatchRosterIdentities(db, [matchId]),
    getPublicMatchPerformance(matchId, "public"),
    readMatchEntryNames(seasonId, match),
  ]);
  if (!performance) return null;
  const scoreboard = await loadMatchScoreboard(
    match,
    maps,
    new Map(roster.map(({ userId, entryId }) => [userId, entryId])),
    performance,
  );
  const { id: rowId, ...row } = match;
  const confirmedMaps = new Set(performance.confirmedMapIds);
  return withPublicPlayerLabels((label) => {
    const player = (
      row: Omit<MatchScoreboardPlayer, "isProvisional" | "userId"> & { userId: string },
    ) => ({
      playerId: row.userId,
      displayName: label(row.userId, getPublicDisplayName({})),
      entryId: row.teamId,
      scoreboard: row,
    });
    return matchDetail.parse({
      ...matchDto({ ...row, ...entryNames(row), matchId: rowId }, slug),
      maps: maps.map((map) => {
        const players = confirmedPlayers(scoreboard.mapPlayers.get(map.id));
        return {
          ...map,
          mapId: map.id,
          completedAt: iso(map.completedAt),
          hasDemo: confirmedMaps.has(map.id),
          hasOcrRating: hasOcrRating(players),
          scoreboard: players.map(player),
        };
      }),
      veto,
      scoreboard: scoreboard.summaryPlayers.flatMap((row) =>
        row.userId ? [player({ ...row, userId: row.userId })] : [],
      ),
      demo: performance.overall.flatMap((row) =>
        id.safeParse(row.player.entityKey).success
          ? [
              {
                playerId: row.player.entityKey,
                displayName: label(row.player.entityKey, getPublicDisplayName({})),
                entryIds: row.teamEntityKeys,
                demo: playerDemoDto(row.slices),
              },
            ]
          : [],
      ),
      coverage: {
        completedMaps: scoreboard.completed.length,
        detailedMaps: scoreboard.detailedMapIds.size,
      },
    });
  });
}

async function mapSnapshot(
  tx: TxDb,
  mapId: string,
  matchId: string,
  seasonId: string,
  slug: string,
) {
  const [row] = await tx
    .select({ match: matches, map: matchMaps })
    .from(matchMaps)
    .innerJoin(matches, eq(matches.id, matchMaps.matchId))
    .where(
      and(
        eq(matchMaps.id, mapId),
        eq(matches.id, matchId),
        eq(matches.seasonId, seasonId),
        officialMatchCondition(),
      ),
    );
  if (!row) return null;
  const { match, map } = row;
  assertCompetitionMatch(match);
  const entryNames = await readMatchEntryNamesInTx(tx, seasonId, [match]);
  const context = await loadStatsContext(
    tx,
    { seasonId },
    {
      matchIds: [matchId],
      matchMapRows: [row],
      skipLabels: true,
    },
  );
  const current = context.currentRefs[0]?.current;
  const [stored] = current
    ? await tx
        .select({ payload: matchDemoImports.payload })
        .from(matchDemoImports)
        .where(eq(matchDemoImports.id, current.id))
    : [];
  const [projection] = current ? await loadCurrentProjectionRefs(tx, context) : [];
  const scoreboard = await loadMatchScoreboard(
    match,
    [map],
    new Map(context.roster.map(({ userId, entryId }) => [userId, entryId])),
    null,
    projection ? { [mapId]: projection.current.id } : {},
    tx,
  );
  const players = confirmedPlayers(scoreboard.mapPlayers.get(mapId));
  // Confirmed ingestion validates Evidence V1. Resolve aliases against this match's current lineup.
  const evidence = (stored?.payload as RivalHubDemoEvidenceV1 | undefined) ?? null;
  const bindings = await resolveGameplayUsersBySteam64InTx(
    tx,
    evidence?.participants.map((row) => row.steamId64) ?? [],
  );
  const roster = context.rosterByMatchAndUser.get(matchId);
  const playerIds = new Map(
    evidence?.participants.flatMap(({ steamId64, observedTeamKey }) => {
      const userId = bindings.get(steamId64)?.userId;
      const entryId = observedTeamKey === "teamA" ? match.entryAId : match.entryBId;
      return userId && roster?.get(userId)?.entryId === entryId
        ? [[steamId64, userId] as const]
        : [];
    }),
  );
  return mapDataDto(
    {
      mapId,
      matchId,
      seasonId,
      seasonSlug: slug,
      mapName: map.mapName,
      entryAId: match.entryAId,
      entryBId: match.entryBId,
      ...entryNames(match),
    },
    evidence,
    playerIds,
    hasOcrRating(players),
    players.length > 0,
  );
}

export async function readMapData(mapId: string, matchId: string, seasonId: string, slug: string) {
  "use cache: remote";
  cacheLife("seconds");
  matchTags(matchId, seasonId, slug);
  return db.transaction((tx) => mapSnapshot(tx, mapId, matchId, seasonId, slug), {
    isolationLevel: "repeatable read",
    accessMode: "read only",
  });
}
