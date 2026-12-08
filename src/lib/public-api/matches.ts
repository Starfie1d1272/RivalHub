import "server-only";
import { and, asc, eq, inArray, ne } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { db, type TxDb } from "@/db/client";
import {
  matchDemoArchives,
  matchDemoImports,
  matchDemoStatProjections,
  matchMaps,
  matchVetoSteps,
  matches,
  seasons,
} from "@/db/schema";
import {
  ALL_EVENT_STATS_TAG,
  PUBLIC_STATS_PLAYER_NAMES_TAG,
  eventStatsTag,
  matchStatsTag,
  publicSeasonTag,
  seasonMatchesTag,
  seasonParticipantsTag,
} from "@/lib/cache/tags";
import { loadEffectiveMatchRoster } from "@/lib/match-rosters/effective";
import { assertCompetitionMatch } from "@/lib/matches/competition-context";
import { loadMatchScoreboard, type MatchScoreboardPlayer } from "@/lib/matches/detail-scoreboard";
import { officialMatchCondition } from "@/lib/matches/scope";
import { getPublicMatchPerformance } from "@/lib/stats/cached-query";
import { STATISTICS_PROJECTION_VERSION } from "@/lib/stats/projection-version";
import { withPublicPlayerLabels } from "@/lib/stats/public-player-labels";
import { loadCurrentProjectionRefs, loadStatsContext } from "@/lib/stats/tournament-scope";
import type { RivalHubDemoEvidenceV1 } from "@/lib/demo-evidence/contract";
import { resolveGameplayUsersBySteam64InTx } from "@/lib/identity/gameplay-steam";
import { getPublicDisplayName } from "@/lib/identity/display-name";
import { iso, matchDto, readMatchEntryNames, readMatchEntryNamesInTx } from "./directory";
import { mapDataDto } from "./evidence";
import { notFound } from "./http";
import { id, matchDetail, normalizeSteamId64 } from "./schemas";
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

function sanitizeFilenameToken(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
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
    loadEffectiveMatchRoster(db, [matchId]),
    getPublicMatchPerformance(matchId, "public"),
    readMatchEntryNames(seasonId, match),
  ]);
  if (!performance) return null;
  const confirmedImportIds = Object.values(performance.confirmedImports);
  const [scoreboard, archiveRows, projectionRows] = await Promise.all([
    loadMatchScoreboard(
      match,
      maps,
      new Map(roster.map(({ userId, entryId }) => [userId, entryId])),
      performance,
    ),
    confirmedImportIds.length
      ? db
          .select({ matchMapId: matchDemoArchives.matchMapId })
          .from(matchDemoArchives)
          .where(inArray(matchDemoArchives.importId, confirmedImportIds))
      : Promise.resolve([]),
    confirmedImportIds.length
      ? db
          .select({
            importId: matchDemoStatProjections.importId,
            identityBindings: matchDemoStatProjections.identityBindings,
          })
          .from(matchDemoStatProjections)
          .where(
            and(
              inArray(matchDemoStatProjections.importId, confirmedImportIds),
              eq(matchDemoStatProjections.projectionVersion, STATISTICS_PROJECTION_VERSION),
            ),
          )
      : Promise.resolve([]),
  ]);
  const { id: rowId, ...row } = match;
  const confirmedMaps = new Set(performance.confirmedMapIds);
  const archivedMaps = new Set(archiveRows.map(({ matchMapId }) => matchMapId));
  const mapIdByImportId = new Map(
    Object.entries(performance.confirmedImports).map(([mapId, importId]) => [importId, mapId]),
  );
  const observedByMapAndUser = new Map<string, Map<string, string>>();
  const observedSetByUser = new Map<string, Set<string>>();
  for (const projection of projectionRows) {
    const mapId = mapIdByImportId.get(projection.importId);
    if (!mapId) continue;
    const byUser = observedByMapAndUser.get(mapId) ?? new Map<string, string>();
    for (const binding of projection.identityBindings) {
      const normalized = normalizeSteamId64(binding.steam64);
      if (!normalized) continue;
      byUser.set(binding.userId, normalized);
      const userSet = observedSetByUser.get(binding.userId) ?? new Set<string>();
      userSet.add(normalized);
      observedSetByUser.set(binding.userId, userSet);
    }
    observedByMapAndUser.set(mapId, byUser);
  }
  // Only expose explicit SPEC-001 frozen match gameplaySteam64 on OCR maps; never fabricate from mutable profile steam64.
  const frozenSteamByUser = new Map<string, string | null>(
    roster.map(({ userId, gameplaySteam64 }) => [userId, normalizeSteamId64(gameplaySteam64)]),
  );
  const steamForMapPlayer = (mapId: string, userId: string): string | null =>
    (confirmedMaps.has(mapId) ? observedByMapAndUser.get(mapId)?.get(userId) : undefined) ??
    frozenSteamByUser.get(userId) ??
    null;
  const steamForSeriesScoreboard = (userId: string, mapIds: readonly string[]): string | null => {
    if (!mapIds.length) return null;
    const values = mapIds.map((mapId) => steamForMapPlayer(mapId, userId));
    if (values.some((value) => value === null)) return null;
    const distinct = new Set(values);
    return distinct.size === 1 ? (values[0] ?? null) : null;
  };
  const steamForSeriesDemo = (userId: string): string | null => {
    const observed = observedSetByUser.get(userId);
    return observed && observed.size === 1 ? ([...observed][0] ?? null) : null;
  };

  return withPublicPlayerLabels((label) => {
    const player = (
      row: Omit<MatchScoreboardPlayer, "isProvisional" | "userId"> & { userId: string },
      steamId64: string | null,
    ) => ({
      playerId: row.userId,
      displayName: label(row.userId, getPublicDisplayName({})),
      steamId64,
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
          hasArchive: archivedMaps.has(map.id),
          hasOcrRating: hasOcrRating(players),
          scoreboard: players.map((p) => player(p, steamForMapPlayer(map.id, p.userId))),
        };
      }),
      veto,
      scoreboard: scoreboard.summaryPlayers.flatMap((row) =>
        row.userId
          ? [
              player(
                { ...row, userId: row.userId },
                steamForSeriesScoreboard(row.userId, row.mapIds),
              ),
            ]
          : [],
      ),
      demo: performance.overall.flatMap((row) =>
        id.safeParse(row.player.entityKey).success
          ? [
              {
                playerId: row.player.entityKey,
                displayName: label(row.player.entityKey, getPublicDisplayName({})),
                steamId64: steamForSeriesDemo(row.player.entityKey),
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
  const [[stored], [archiveRow]] = current
    ? await Promise.all([
        tx
          .select({ payload: matchDemoImports.payload })
          .from(matchDemoImports)
          .where(eq(matchDemoImports.id, current.id)),
        tx
          .select({
            schemaVersion: matchDemoArchives.schemaVersion,
            byteSize: matchDemoArchives.byteSize,
            sha256: matchDemoArchives.archiveSha256,
          })
          .from(matchDemoArchives)
          .where(eq(matchDemoArchives.importId, current.id)),
      ])
    : [[], []];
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
    archiveRow ?? null,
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

export interface PublicMapArchiveMetadata {
  importId: string;
  schemaVersion: string;
  byteSize: number;
  sha256: string;
  etag: string;
  filename: string;
}

/** Reads only archive metadata for the current confirmed import; never touches match_demo_archives.bytes. */
export async function readMapArchiveMetadata(
  mapId: string,
  matchId: string,
  seasonId: string,
  slug: string,
): Promise<PublicMapArchiveMetadata | null> {
  return db.transaction(
    async (tx) => {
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
      const context = await loadStatsContext(
        tx,
        { seasonId },
        { matchIds: [matchId], matchMapRows: [row], skipLabels: true },
      );
      const current = context.currentRefs[0]?.current;
      if (!current) return null;
      const [archive] = await tx
        .select({
          importId: matchDemoArchives.importId,
          schemaVersion: matchDemoArchives.schemaVersion,
          byteSize: matchDemoArchives.byteSize,
          sha256: matchDemoArchives.archiveSha256,
        })
        .from(matchDemoArchives)
        .where(eq(matchDemoArchives.importId, current.id))
        .limit(1);
      if (!archive) return null;
      const slugToken = sanitizeFilenameToken(slug) || "match";
      const mapToken = sanitizeFilenameToken(row.map.mapName) || "map";
      return {
        ...archive,
        etag: `"${archive.sha256}"`,
        filename: `${slugToken}-map${row.map.mapOrder}-${mapToken}-${mapId.slice(0, 8)}.zip`,
      };
    },
    { isolationLevel: "repeatable read", accessMode: "read only" },
  );
}

/** Reads raw Research ZIP bytes only for GET responses that miss If-None-Match. */
export async function readMapArchiveBytes(importId: string): Promise<Buffer | null> {
  const [row] = await db
    .select({ bytes: matchDemoArchives.bytes })
    .from(matchDemoArchives)
    .where(eq(matchDemoArchives.importId, importId))
    .limit(1);
  return row?.bytes ?? null;
}
