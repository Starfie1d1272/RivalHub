import "server-only";
import { and, asc, count, eq, inArray, ne, or } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/db/client";
import {
  competitionEntries,
  competitionEntryRosterMembers,
  competitionEntryRosterRevisions,
  eventRosterMembers,
  eventRosters,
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
import { invalidParameters, notFound, PublicApiError } from "./http";
import { schemas, season as seasonSchema, matchSummary, matchQuery } from "./schemas";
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
    return schemas.Teams.parse({
      items: teams.map(({ entry, roster }) => ({
        entryId: entry.id,
        teamId: entry.teamId,
        name: entry.name,
        roster: roster.map(({ userId, name }) => ({ playerId: userId, displayName: name })),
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
        }),
      ),
    })),
  });
}

export const matchColumns = {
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

export function matchDto(
  row: {
    [K in keyof typeof matchColumns]:
      | (typeof matchColumns)[K]["_"]["data"]
      | ((typeof matchColumns)[K]["_"]["notNull"] extends true ? never : null);
  },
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
  cacheTag(publicSeasonTag(slug), seasonMatchesTag(seasonId));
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
      const items = rows.map((row) => matchDto(requireCompetitionFields(row), slug));
      if (!query) return { items };
      const [{ total }] = await tx.select({ total: count() }).from(matches).where(condition);
      const { limit, offset } = query;
      return {
        items,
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
  if (!season.stages.some(({ key }) => key === stage))
    throw new PublicApiError(400, "Unknown official stage.");
}

export function parseQuery<T extends z.ZodType>(request: Request, schema: T): z.output<T> {
  const values: Record<string, string | number> = Object.create(null);
  for (const [name, value] of new URL(request.url).searchParams) {
    if (Object.hasOwn(values, name)) invalidParameters();
    values[name] =
      name === "limit" || name === "offset"
        ? /^\d+$/.test(value)
          ? Number(value)
          : Number.NaN
        : value;
  }
  const result = schema.safeParse(values);
  return result.success ? result.data : invalidParameters(result.error);
}
