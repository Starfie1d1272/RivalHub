import { randomUUID } from "node:crypto";
import { cacheTag } from "next/cache";
import { eq } from "drizzle-orm";
import { describe, expect, it, vi } from "vitest";
import { db } from "@/db/client";
import {
  competitionEntries,
  competitionEntryRepresentativeChanges,
  competitionEntryRosterRevisions,
  matchMaps,
  matches,
  seasons,
} from "@/db/schema";
import { GET as dataset } from "@/app/api/public/v1/seasons/[slug]/dataset/route";
import { GET as listMatches } from "@/app/api/public/v1/seasons/[slug]/matches/route";
import { GET as match } from "@/app/api/public/v1/matches/[matchId]/route";
import { GET as mapData } from "@/app/api/public/v1/maps/[mapId]/data/route";
import { GET as listTeamStats } from "@/app/api/public/v1/seasons/[slug]/stats/teams/route";
import { publicSeasonTag, seasonMatchesTag, seasonParticipantsTag } from "@/lib/cache/tags";
import { requireCompetitionFields } from "@/lib/matches/competition-context";
import { buildTournamentResults } from "@/lib/stats/results";
import { seedDetailedStats } from "./harness/mizar-stats-demo";
import { NOW, seedFixture, seedMizarStatsHistory } from "./harness/mizar";

vi.mock("next/cache", () => ({ cacheTag: vi.fn(), cacheLife: vi.fn() }));

describe("Public Data API PostgreSQL", () => {
  it("shares official OCR data across routes and withdraws access despite a known ETag", async () => {
    const f = await seedFixture();
    const official = await seedMizarStatsHistory(f);
    const entries = {
      entryAId: f.entryAId,
      entryBId: f.entryBId,
      entryAName: "Provider A",
      entryBName: "Provider B",
    };
    const practice = await seedFixture({ isTest: true });
    const [forfeit] = await db
      .insert(matches)
      .values({
        seasonId: f.seasonId,
        entryAId: f.entryAId,
        entryBId: f.entryBId,
        stage: "fixture-stage",
        format: "bo1",
        status: "finished",
        scoreA: 1,
        scoreB: 0,
        isForfeit: true,
        completedAt: new Date(),
      })
      .returning({ id: matches.id });
    const scope = { params: Promise.resolve({ slug: f.seasonId }) };
    const base = new URL("https://integration.invalid/api/public/v1/");
    const request = (path: string, headers?: HeadersInit) =>
      new Request(new URL(path, base), { headers });

    const list = await listMatches(
      request(`seasons/${f.seasonId}/matches?limit=1&status=finished`),
      scope,
    );
    expect(list.status).toBe(200);
    const plain = await list.json();
    expect(plain).toMatchObject({
      items: [expect.objectContaining(entries)],
      pagination: { limit: 1, offset: 0, total: 2, hasMore: true },
    });
    expect(plain.items[0]).not.toHaveProperty("maps");
    expect(cacheTag).toHaveBeenCalledWith(
      publicSeasonTag(f.seasonId),
      seasonMatchesTag(f.seasonId),
      seasonParticipantsTag(f.seasonId),
    );

    const included = await listMatches(
      request(`seasons/${f.seasonId}/matches?include=maps`),
      scope,
    );
    expect(included.status).toBe(200);
    const expanded = await included.json();
    expect(expanded.pagination).toEqual({ limit: 50, offset: 0, total: 3, hasMore: false });
    expect(expanded.items).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ matchId: forfeit.id, maps: [] }),
        expect.objectContaining({
          matchId: official.matchId,
          maps: ["de_ancient", "de_mirage"].map((mapName, index) => ({
            mapId: official.mapIds[index],
            mapName,
            mapOrder: index + 1,
            scoreA: 13,
            scoreB: 7,
            completedAt: NOW.toISOString(),
          })),
        }),
        expect.objectContaining({
          matchId: f.matchId,
          maps: [
            {
              mapId: f.mapOneId,
              mapName: "de_ancient",
              mapOrder: 1,
              scoreA: null,
              scoreB: null,
              completedAt: null,
            },
            {
              mapId: f.mapTwoId,
              mapName: "de_mirage",
              mapOrder: 2,
              scoreA: null,
              scoreB: null,
              completedAt: null,
            },
          ],
        }),
      ]),
    );
    const includedPage = await listMatches(
      request(`seasons/${f.seasonId}/matches?include=maps&limit=1&status=finished`),
      scope,
    );
    expect(includedPage.status).toBe(200);
    const expandedPage = await includedPage.json();
    expect(expandedPage.pagination).toEqual(plain.pagination);
    expect(expandedPage.items).toHaveLength(1);
    expect(expandedPage.items[0]).toMatchObject(plain.items[0]);

    const practiceResponse = await match(request(`matches/${practice.matchId}`), {
      params: Promise.resolve({ matchId: practice.matchId }),
    });
    expect(practiceResponse.status).toBe(404);

    const forfeitResponse = await match(request(`matches/${forfeit.id}`), {
      params: Promise.resolve({ matchId: forfeit.id }),
    });
    expect(forfeitResponse.status).toBe(200);
    expect(await forfeitResponse.json()).toMatchObject({
      ...entries,
      isForfeit: true,
      maps: [],
      veto: [],
    });
    const detail = await match(request(`matches/${official.matchId}`), {
      params: Promise.resolve({ matchId: official.matchId }),
    });
    expect(detail.status).toBe(200);
    expect(await detail.json()).toMatchObject({
      ...entries,
      maps: [1, 2].map((mapOrder) => ({
        mapOrder,
        hasDemo: false,
        hasOcrRating: true,
        scoreboard: expect.any(Array),
      })),
    });
    const mapResponse = await mapData(request(`maps/${official.mapIds[0]}/data`), {
      params: Promise.resolve({ mapId: official.mapIds[0]! }),
    });
    expect(mapResponse.status).toBe(200);
    expect(await mapResponse.json()).toMatchObject({
      ...entries,
      meta: { hasDemo: false, hasOcrRating: true, coverage: "scoreboard_only" },
      demoFacts: null,
    });

    const path = `seasons/${f.seasonId}/dataset`;
    const published = await dataset(request(path), scope);
    expect(published.status).toBe(200);
    const etag = published.headers.get("ETag");
    expect(etag).toMatch(/^W\//);
    const body = await published.json();
    expect(body.matches).toHaveLength(3);
    for (const item of body.matches) {
      expect(item).toMatchObject(entries);
      expect(item).not.toHaveProperty("maps");
    }
    expect(body).toMatchObject({ coverage: { completedMaps: 2, detailedMaps: 0 } });
    expect(body.playerStats).toContainEqual(
      expect.objectContaining({
        playerId: f.fixtureUserIds[0],
        entryIds: [f.entryAId],
        scoreboard: expect.objectContaining({ kills: 20, rounds: 40, hsKills: 10, hsPercent: 50 }),
        demo: null,
      }),
    );
    expect(body.teamStats).toContainEqual(
      expect.objectContaining({
        entryId: f.entryAId,
        teamId: null,
        scoreboard: expect.objectContaining({ kills: 70, rounds: 120, adr: 80, adrRounds: 80 }),
        demo: null,
      }),
    );
    expect(JSON.stringify(body)).not.toMatch(
      /private-review-marker|private-perfect-marker|@local\.test|steamId64|verifiedByAdmin/,
    );

    await db.update(seasons).set({ status: "draft" }).where(eq(seasons.id, f.seasonId));
    const hidden = await dataset(request(path, { "If-None-Match": etag! }), scope);
    expect(hidden.status).toBe(404);
    expect(hidden.headers.has("ETag")).toBe(false);
  });

  it("returns the same team stats under equivalent filters and scopes coverage to the requested entry", async () => {
    const f = await seedFixture();
    const history = await seedMizarStatsHistory(f);
    await seedDetailedStats(f, history);
    const entryCId = randomUUID();
    const revision = randomUUID();
    await db.transaction(async (tx) => {
      await tx.insert(competitionEntries).values({
        id: entryCId,
        competitionId: f.seasonId,
        source: "event_native",
        name: "Provider C",
        representativeUserId: f.fixtureUserIds[0]!,
        currentRosterRevisionId: revision,
      });
      await tx.insert(competitionEntryRepresentativeChanges).values({
        entryId: entryCId,
        toUserId: f.fixtureUserIds[0]!,
        changedByActorId: "integration-test",
      });
      await tx.insert(competitionEntryRosterRevisions).values({
        id: revision,
        entryId: entryCId,
        revisionNumber: 1,
        status: "draft",
        createdBy: f.fixtureUserIds[0]!,
      });
      const [other] = await tx
        .insert(matches)
        .values({
          seasonId: f.seasonId,
          entryAId: f.entryBId,
          entryBId: entryCId,
          stage: "mizar-stats-fixture",
          format: "bo3",
          status: "finished",
          scoreA: 2,
          scoreB: 1,
          completedAt: NOW,
        })
        .returning({ id: matches.id });
      await tx.insert(matchMaps).values({
        matchId: other!.id,
        mapName: "de_ancient",
        mapOrder: 1,
        scoreA: 13,
        scoreB: 7,
        completedAt: NOW,
      });
    });
    const outside = await seedFixture();
    const url = new URL(
      `https://integration.invalid/api/public/v1/seasons/${f.seasonId}/stats/teams`,
    );
    const scope = { params: Promise.resolve({ slug: f.seasonId }) };
    const stats = async (query: Record<string, string>) => {
      url.search = new URLSearchParams(query).toString();
      const response = await listTeamStats(new Request(url), scope);
      expect(response.status).toBe(200);
      return response.json();
    };
    const filters = { stage: "mizar-stats-fixture", format: "bo3", map: "de_ancient" };
    const all = await stats(filters);
    const single = await stats({ ...filters, entryId: f.entryAId });
    expect(all.coverage).toEqual({ completedMaps: 2, detailedMaps: 1 });
    expect(single.coverage).toEqual({ completedMaps: 1, detailedMaps: 1 });
    expect(single.items).toEqual([
      all.items.find((item: { entryId: string }) => item.entryId === f.entryAId),
    ]);
    const [item] = single.items;
    expect(item).toMatchObject({
      entryId: f.entryAId,
      scoreboard: expect.any(Object),
      demo: {
        overall: { rounds: expect.any(Number), playerCombat: { rounds: expect.any(Number) } },
      },
      coverage: { completedMaps: 1, detailedMaps: 1 },
    });

    const series = await db.select().from(matches).where(eq(matches.id, history.matchId));
    const maps = await db.select().from(matchMaps).where(eq(matchMaps.id, history.mapIds[0]!));
    const teams = await db
      .select()
      .from(competitionEntries)
      .where(eq(competitionEntries.competitionId, f.seasonId));
    const record = buildTournamentResults(
      series.map(requireCompetitionFields),
      maps,
      teams,
    ).teams.find(({ entryId }) => entryId === f.entryAId);
    expect(record).toMatchObject({
      matches: 1,
      matchWins: 1,
      matchLosses: 0,
      maps: 1,
      mapWins: 1,
      mapLosses: 0,
    });
    expect(item.record).toEqual({
      matches: record!.matches,
      matchWins: record!.matchWins,
      matchLosses: record!.matchLosses,
      maps: record!.maps,
      mapWins: record!.mapWins,
      mapLosses: record!.mapLosses,
    });

    for (const query of [
      { ...filters, entryId: outside.entryAId },
      { ...filters, map: "de_nuke", entryId: f.entryAId },
      { stage: "fixture-stage", entryId: f.entryAId },
    ]) {
      expect(await stats(query)).toEqual({
        items: [],
        coverage: { completedMaps: 0, detailedMaps: 0 },
      });
    }
  });
});
