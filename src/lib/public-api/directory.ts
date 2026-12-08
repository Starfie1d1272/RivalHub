import "server-only";
import { and, asc, count, eq, inArray, ne, or } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { db, type TxDb } from "@/db/client";
import {
  competitionEntries,
  competitionEntryRosterMembers,
  competitionEntryRosterRevisions,
  eventRosterMembers,
  eventRosters,
  matchDemoArchives,
  matchMaps,
  matches,
  seasons,
  steamProfiles,
  users,
} from "@/db/schema";
import {
  PUBLIC_SEASON_CATALOG_TAG,
  PUBLIC_STATS_PLAYER_NAMES_TAG,
  publicSeasonTag,
  seasonMatchesTag,
  seasonParticipantsTag,
} from "@/lib/cache/tags";
import { publicCompetitionEntryIdentityCondition } from "@/lib/competition-entries/public-visibility";
import {
  getPublicSeasonBySlug,
  getPublicSeasonCatalog,
  type PublicSeason,
} from "@/lib/data/public-seasons";
import { getPublicDisplayName } from "@/lib/identity/display-name";
import { getMajorPublicParticipantSummary } from "@/lib/major/public-participants";
import { requireCompetitionFields } from "@/lib/matches/competition-context";
import { officialMatchCondition } from "@/lib/matches/scope";
import { presentSeasonStatus } from "@/lib/seasons/presentation";
import { getPublicSeasonStagePresentation } from "@/lib/seasons/public-stage";
import { loadStatsContext } from "@/lib/stats/tournament-scope";
import { invalidParameters, notFound, PublicApiError } from "./http";
import {
  schemas,
  season as seasonSchema,
  matchSummary,
  matchQuery,
  normalizeSteamId64,
} from "./schemas";
import type { z } from "zod";

export const iso = (date: Date | null) => date?.toISOString() ?? null;

export async function requirePublicSeason(slug: string) {
  const [season] = await db
    .select({ id: seasons.id })
    .from(seasons)
    .where(and(eq(seasons.slug, slug), ne(seasons.status, "draft")))
    .limit(1);
  if (!season) throw notFound();
  return season.id;
}

function seasonDto(season: PublicSeason) {
  return seasonSchema.parse({
    ...season,
    seasonId: season.id,
    seasonSlug: season.slug,
    statusLabel: presentSeasonStatus(season.status).label,
    registrationOpensAt: iso(season.registrationOpensAt),
    registrationClosesAt: iso(season.registrationClosesAt),
    endAt: iso(season.endAt),
  });
}

export async function readSeasons() {
  const visible = await db
    .select({ id: seasons.id })
    .from(seasons)
    .where(ne(seasons.status, "draft"));
  const ids = new Set(visible.map(({ id }) => id));
  return schemas.Seasons.parse({
    items: (await getPublicSeasonCatalog()).filter(({ id }) => ids.has(id)).map(seasonDto),
  });
}

export async function readSeason(seasonId: string, slug: string) {
  "use cache: remote";
  cacheLife("seconds");
  cacheTag(PUBLIC_SEASON_CATALOG_TAG, publicSeasonTag(slug), seasonMatchesTag(seasonId));
  const season = await getPublicSeasonBySlug(slug);
  if (season?.id !== seasonId) return null;
  const stages = (await getPublicSeasonStagePresentation(season)).officialStages;
  return schemas.Season.parse({ ...seasonDto(season), stages });
}

export async function readTeams(seasonId: string, slug: string) {
  "use cache: remote";
  cacheLife("seconds");
  cacheTag(publicSeasonTag(slug), seasonParticipantsTag(seasonId), PUBLIC_STATS_PLAYER_NAMES_TAG);
  const season = await getPublicSeasonBySlug(slug);
  if (season?.id !== seasonId) return null;
  if (season.competitionTemplate === "major") {
    const { teams } = await getMajorPublicParticipantSummary(season);
    const userIds = [...new Set(teams.flatMap(({ roster }) => roster.map(({ userId }) => userId)))];
    const steamRows = userIds.length
      ? await db
          .select({ id: users.id, steam64: users.steam64 })
          .from(users)
          .where(inArray(users.id, userIds))
      : [];
    const steamById = new Map(steamRows.map((row) => [row.id, normalizeSteamId64(row.steam64)]));
    return schemas.Teams.parse({
      items: teams.map(({ entry, roster }) => ({
        entryId: entry.id,
        teamId: entry.teamId,
        name: entry.name,
        roster: roster.map(({ userId, name }) => ({
          playerId: userId,
          displayName: name,
          steamId64: steamById.get(userId) ?? null,
        })),
      })),
    });
  }

  const [entries, eventRoster, approvedRoster] = await Promise.all([
    db
      .select({
        entryId: competitionEntries.id,
        teamId: competitionEntries.teamId,
        name: competitionEntries.name,
      })
      .from(competitionEntries)
      .where(
        and(
          eq(competitionEntries.competitionId, seasonId),
          publicCompetitionEntryIdentityCondition(),
        ),
      )
      .orderBy(asc(competitionEntries.formationOrder), asc(competitionEntries.id)),
    db
      .select({
        entryId: eventRosters.entryId,
        playerId: users.id,
        steam64: users.steam64,
        displayName: users.displayName,
        perfectName: users.perfectName,
        personaName: steamProfiles.personaName,
      })
      .from(eventRosterMembers)
      .innerJoin(eventRosters, eq(eventRosterMembers.eventRosterId, eventRosters.id))
      .innerJoin(competitionEntries, eq(competitionEntries.id, eventRosters.entryId))
      .innerJoin(users, eq(users.id, eventRosterMembers.userId))
      .leftJoin(steamProfiles, eq(steamProfiles.steam64, users.steam64))
      .where(
        and(
          eq(competitionEntries.competitionId, seasonId),
          publicCompetitionEntryIdentityCondition(),
          eq(eventRosterMembers.isCurrent, true),
          eq(competitionEntries.registrationStatus, "approved"),
          inArray(eventRosters.status, ["confirmed", "frozen"]),
        ),
      )
      .orderBy(asc(users.id)),
    db
      .select({
        entryId: competitionEntries.id,
        playerId: users.id,
        steam64: users.steam64,
        displayName: users.displayName,
        perfectName: users.perfectName,
        personaName: steamProfiles.personaName,
      })
      .from(competitionEntries)
      .innerJoin(
        competitionEntryRosterRevisions,
        and(
          eq(competitionEntryRosterRevisions.id, competitionEntries.approvedRosterRevisionId),
          eq(competitionEntryRosterRevisions.entryId, competitionEntries.id),
          eq(competitionEntryRosterRevisions.status, "approved"),
        ),
      )
      .innerJoin(
        competitionEntryRosterMembers,
        eq(competitionEntryRosterMembers.revisionId, competitionEntryRosterRevisions.id),
      )
      .innerJoin(users, eq(users.id, competitionEntryRosterMembers.userId))
      .leftJoin(steamProfiles, eq(steamProfiles.steam64, users.steam64))
      .where(
        and(
          eq(competitionEntries.competitionId, seasonId),
          publicCompetitionEntryIdentityCondition(),
        ),
      )
      .orderBy(asc(users.id)),
  ]);
  const byEntry = Map.groupBy(eventRoster, ({ entryId }) => entryId);
  const approvedByEntry = Map.groupBy(approvedRoster, ({ entryId }) => entryId);
  return schemas.Teams.parse({
    items: entries.map((entry) => ({
      ...entry,
      roster: (byEntry.get(entry.entryId) ?? approvedByEntry.get(entry.entryId) ?? []).map(
        (player) => ({
          playerId: player.playerId,
          displayName: getPublicDisplayName(player),
          steamId64: normalizeSteamId64(player.steam64),
        }),
      ),
    })),
  });
}

const matchColumns = {
  matchId: matches.id,
  seasonId: matches.seasonId,
  entryAId: matches.entryAId,
  entryBId: matches.entryBId,
  stage: matches.stage,
  round: matches.round,
  format: matches.format,
  status: matches.status,
  scoreA: matches.scoreA,
  scoreB: matches.scoreB,
  scheduledAt: matches.scheduledAt,
  completedAt: matches.completedAt,
  resultDisposition: matches.resultDisposition,
  isForfeit: matches.isForfeit,
};

type MatchEntries = { entryAId: string; entryBId: string };

export function readMatchEntryNames(seasonId: string, match: MatchEntries) {
  return selectMatchEntryNames(db, seasonId, [match]);
}

export function readMatchEntryNamesInTx(
  tx: TxDb,
  seasonId: string,
  matches: readonly MatchEntries[],
) {
  return selectMatchEntryNames(tx, seasonId, matches);
}

async function selectMatchEntryNames(
  tx: Pick<TxDb, "select">,
  seasonId: string,
  matches: readonly MatchEntries[],
) {
  const entryIds = [...new Set(matches.flatMap(({ entryAId, entryBId }) => [entryAId, entryBId]))];
  const entries = entryIds.length
    ? await tx
        .select({ id: competitionEntries.id, name: competitionEntries.name })
        .from(competitionEntries)
        .where(
          and(
            eq(competitionEntries.competitionId, seasonId),
            inArray(competitionEntries.id, entryIds),
          ),
        )
    : [];
  const names = new Map(entries.map(({ id, name }) => [id, name]));
  return ({ entryAId, entryBId }: MatchEntries) => ({
    // Official matches have same-season foreign keys for both entries.
    entryAName: names.get(entryAId)!,
    entryBName: names.get(entryBId)!,
  });
}

export function matchDto(
  row: {
    [K in keyof typeof matchColumns]:
      | (typeof matchColumns)[K]["_"]["data"]
      | ((typeof matchColumns)[K]["_"]["notNull"] extends true ? never : null);
  } & { entryAName: string; entryBName: string },
  slug: string,
) {
  return matchSummary.parse({
    ...row,
    seasonSlug: slug,
    scheduledAt: iso(row.scheduledAt),
    completedAt: iso(row.completedAt),
  });
}

type MatchQuery = z.output<typeof matchQuery>;

export async function readMatches(seasonId: string, slug: string, query?: MatchQuery) {
  "use cache: remote";
  cacheLife("seconds");
  cacheTag(publicSeasonTag(slug), seasonMatchesTag(seasonId), seasonParticipantsTag(seasonId));
  const condition = and(
    eq(matches.seasonId, seasonId),
    officialMatchCondition(),
    query?.stage ? eq(matches.stage, query.stage) : undefined,
    query?.status ? eq(matches.status, query.status) : undefined,
    query?.entryId
      ? or(eq(matches.entryAId, query.entryId), eq(matches.entryBId, query.entryId))
      : undefined,
  );
  return db.transaction(
    async (tx) => {
      const ordered = tx
        .select(matchColumns)
        .from(matches)
        .where(condition)
        .orderBy(asc(matches.scheduledAt), asc(matches.id));
      const rows = query ? await ordered.limit(query.limit).offset(query.offset) : await ordered;
      const official = rows.map(requireCompetitionFields);
      const entryNames = await readMatchEntryNamesInTx(tx, seasonId, official);
      const items = official.map((row) => matchDto({ ...row, ...entryNames(row) }, slug));
      if (!query) return { items };
      const [{ total }] = await tx.select({ total: count() }).from(matches).where(condition);
      const { limit, offset } = query;
      const maps =
        query.include && items.length
          ? await tx
              .select({
                matchId: matchMaps.matchId,
                map: {
                  mapId: matchMaps.id,
                  mapName: matchMaps.mapName,
                  mapOrder: matchMaps.mapOrder,
                  scoreA: matchMaps.scoreA,
                  scoreB: matchMaps.scoreB,
                  completedAt: matchMaps.completedAt,
                },
              })
              .from(matchMaps)
              .where(
                inArray(
                  matchMaps.matchId,
                  items.map(({ matchId }) => matchId),
                ),
              )
              .orderBy(asc(matchMaps.mapOrder))
          : [];
      const archivedMapIds = new Set<string>();
      if (maps.length > 0) {
        const statsContext = await loadStatsContext(
          tx,
          { seasonId },
          { matchIds: items.map(({ matchId }) => matchId), skipLabels: true },
        );
        const confirmedImportIds = statsContext.currentRefs.map(({ current }) => current.id);
        if (confirmedImportIds.length > 0) {
          const archiveRows = await tx
            .select({ matchMapId: matchDemoArchives.matchMapId })
            .from(matchDemoArchives)
            .where(inArray(matchDemoArchives.importId, confirmedImportIds));
          for (const row of archiveRows) archivedMapIds.add(row.matchMapId);
        }
      }
      const mapsByMatch = Map.groupBy(maps, ({ matchId }) => matchId);
      return {
        items: query.include
          ? items.map((item) => ({
              ...item,
              maps: (mapsByMatch.get(item.matchId) ?? []).map(({ map }) => ({
                ...map,
                completedAt: iso(map.completedAt),
                hasArchive: archivedMapIds.has(map.mapId),
              })),
            }))
          : items,
        pagination: { limit, offset, total, hasMore: offset + items.length < total },
      };
    },
    { isolationLevel: "repeatable read", accessMode: "read only" },
  );
}

export async function requireStage(seasonId: string, slug: string, stage?: string) {
  if (!stage) return;
  const season = await readSeason(seasonId, slug);
  if (!season) throw notFound();
  const keys = season.stages.map(({ key }) => key);
  if (!keys.includes(stage)) {
    const available = keys.length ? keys.map((key) => JSON.stringify(key)).join(", ") : "none";
    throw new PublicApiError(
      400,
      `Unknown parameter value for "stage". Available official stages: ${available}.`,
    );
  }
}

export function parseQuery<T extends z.ZodType>(request: Request, schema: T): z.output<T> {
  const values: Record<string, string | number> = Object.create(null);
  for (const [name, value] of new URL(request.url).searchParams) {
    if (Object.hasOwn(values, name))
      throw new PublicApiError(
        400,
        `Query parameter ${JSON.stringify(name)} must appear only once.`,
      );
    values[name] =
      name === "limit" || name === "offset" ? (/^\d+$/.test(value) ? Number(value) : value) : value;
  }
  const result = schema.safeParse(values);
  return result.success ? result.data : invalidParameters(result.error);
}
