import { createHash, randomUUID } from "node:crypto";
import { cacheTag } from "next/cache";
import { eq } from "drizzle-orm";
import { describe, expect, it, vi } from "vitest";
import { db } from "@/db/client";
import {
  competitionEntries,
  competitionEntryRepresentativeChanges,
  competitionEntryRosterRevisions,
  eventRosterMembers,
  matchDemoArchives,
  matchDemoImports,
  matchDemoStatProjections,
  matchMaps,
  matchRosterPlayers,
  matches,
  seasons,
  userGameplaySteamIds,
  users,
} from "@/db/schema";
import { GET as dataset } from "@/app/api/public/v1/seasons/[slug]/dataset/route";
import { GET as listMatches } from "@/app/api/public/v1/seasons/[slug]/matches/route";
import { GET as match } from "@/app/api/public/v1/matches/[matchId]/route";
import { GET as mapData } from "@/app/api/public/v1/maps/[mapId]/data/route";
import {
  GET as mapPackage,
  HEAD as headMapPackage,
} from "@/app/api/public/v1/maps/[mapId]/data/package/route";
import { GET as listPlayerStats } from "@/app/api/public/v1/seasons/[slug]/stats/players/route";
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
            hasArchive: false,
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
              hasArchive: false,
            },
            {
              mapId: f.mapTwoId,
              mapName: "de_mirage",
              mapOrder: 2,
              scoreA: null,
              scoreB: null,
              completedAt: null,
              hasArchive: false,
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
    const detailJson = await detail.json();
    expect(detailJson).toMatchObject({
      ...entries,
      maps: [1, 2].map((mapOrder) => ({
        mapOrder,
        hasDemo: false,
        hasArchive: false,
        hasOcrRating: true,
        scoreboard: expect.any(Array),
      })),
    });
    // Pure OCR maps without frozen SPEC-001 gameplaySteam64 never fabricate steamId64.
    expect(
      detailJson.maps[0].scoreboard.every(
        (row: { steamId64: string | null }) => row.steamId64 === null,
      ),
    ).toBe(true);
    const mapResponse = await mapData(request(`maps/${official.mapIds[0]}/data`), {
      params: Promise.resolve({ mapId: official.mapIds[0]! }),
    });
    expect(mapResponse.status).toBe(200);
    expect(await mapResponse.json()).toMatchObject({
      ...entries,
      meta: { hasDemo: false, hasArchive: false, hasOcrRating: true, coverage: "scoreboard_only" },
      archive: null,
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
      /private-review-marker|private-perfect-marker|@local\.test|verifiedByAdmin/,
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

  it("keeps confirmed stats and raw ZIP downloads active when a newer pending candidate exists (B12)", async () => {
    const f = await seedFixture();
    const history = await seedMizarStatsHistory(f);
    await seedDetailedStats(f, history);
    const mapId = history.mapIds[0]!;
    const [confirmedImport] = await db
      .select()
      .from(matchDemoImports)
      .where(eq(matchDemoImports.matchMapId, mapId))
      .limit(1);
    expect(confirmedImport?.status).toBe("confirmed");

    const zipBytes = Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00, 0x00, 0x00]);
    const archiveSha256 = createHash("sha256").update(zipBytes).digest("hex");
    await db.insert(matchDemoArchives).values({
      importId: confirmedImport!.id,
      matchMapId: mapId,
      demoSha256: confirmedImport!.demoSha256,
      archiveSha256,
      schemaVersion: "cs2-demo-format/3.1",
      exporterVersion: "cs2df/5.0.1",
      byteSize: zipBytes.length,
      bytes: zipBytes,
    });

    // Insert newer pending and needs_attention candidates on the same map; B12 ensures confirmed stays authoritative.
    await db.insert(matchDemoImports).values([
      {
        seasonId: confirmedImport!.seasonId,
        matchId: confirmedImport!.matchId,
        matchMapId: mapId,
        stageKey: confirmedImport!.stageKey,
        demoSha256: confirmedImport!.demoSha256,
        payloadSha256: "e".repeat(64),
        contractVersion: confirmedImport!.contractVersion,
        semanticProfile: confirmedImport!.semanticProfile,
        analysisVersion: confirmedImport!.analysisVersion,
        evidenceRevision: confirmedImport!.evidenceRevision,
        status: "pending",
        payload: confirmedImport!.payload,
        submittedByPairingId: confirmedImport!.submittedByPairingId,
        createdAt: new Date(confirmedImport!.createdAt.getTime() + 60_000),
      },
      {
        seasonId: confirmedImport!.seasonId,
        matchId: confirmedImport!.matchId,
        matchMapId: mapId,
        stageKey: confirmedImport!.stageKey,
        demoSha256: confirmedImport!.demoSha256,
        payloadSha256: "f".repeat(64),
        contractVersion: confirmedImport!.contractVersion,
        semanticProfile: confirmedImport!.semanticProfile,
        analysisVersion: confirmedImport!.analysisVersion,
        evidenceRevision: confirmedImport!.evidenceRevision,
        status: "needs_attention",
        payload: confirmedImport!.payload,
        submittedByPairingId: confirmedImport!.submittedByPairingId,
        createdAt: new Date(confirmedImport!.createdAt.getTime() + 120_000),
      },
    ]);

    const base = new URL("https://integration.invalid/api/public/v1/");
    const req = (path: string, init?: RequestInit) => new Request(new URL(path, base), init);

    const included = await listMatches(req(`seasons/${f.seasonId}/matches?include=maps`), {
      params: Promise.resolve({ slug: f.seasonId }),
    });
    expect(included.status).toBe(200);
    const expanded = await included.json();
    const historyItem = expanded.items.find(
      (item: { matchId: string }) => item.matchId === history.matchId,
    );
    expect(historyItem.maps).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ mapId, hasArchive: true }),
        expect.objectContaining({ mapId: history.mapIds[1], hasArchive: false }),
      ]),
    );

    const detail = await match(req(`matches/${history.matchId}`), {
      params: Promise.resolve({ matchId: history.matchId }),
    });
    expect(detail.status).toBe(200);
    const detailJson = await detail.json();
    expect(detailJson.maps[0]).toMatchObject({ mapId, hasDemo: true, hasArchive: true });
    expect(detailJson.maps[1]).toMatchObject({
      mapId: history.mapIds[1],
      hasDemo: false,
      hasArchive: false,
    });

    const data = await mapData(req(`maps/${mapId}/data`), { params: Promise.resolve({ mapId }) });
    expect(data.status).toBe(200);
    expect(await data.json()).toMatchObject({
      meta: { hasDemo: true, hasArchive: true },
      archive: {
        schemaVersion: "cs2-demo-format/3.1",
        byteSize: zipBytes.length,
        sha256: archiveSha256,
        downloadUrl: `/api/public/v1/maps/${mapId}/data/package`,
      },
      demoFacts: { participants: expect.any(Array) },
    });

    const head = await headMapPackage(req(`maps/${mapId}/data/package`, { method: "HEAD" }), {
      params: Promise.resolve({ mapId }),
    });
    expect(head.status).toBe(200);
    expect(head.headers.get("ETag")).toBe(`"${archiveSha256}"`);
    expect(head.headers.get("Cache-Control")).toBe("no-cache");
    expect(head.headers.get("Content-Length")).toBe(String(zipBytes.length));
    expect(head.headers.get("Access-Control-Expose-Headers")).toContain("Content-Disposition");

    const download = await mapPackage(req(`maps/${mapId}/data/package`), {
      params: Promise.resolve({ mapId }),
    });
    expect(download.status).toBe(200);
    expect(download.headers.get("Content-Type")).toBe("application/zip");
    const downloadedBytes = Buffer.from(await download.arrayBuffer());
    expect(createHash("sha256").update(downloadedBytes).digest("hex")).toBe(archiveSha256);

    const notModified = await mapPackage(
      req(`maps/${mapId}/data/package`, { headers: { "If-None-Match": `"${archiveSha256}"` } }),
      { params: Promise.resolve({ mapId }) },
    );
    expect(notModified.status).toBe(304);

    await db.update(seasons).set({ status: "draft" }).where(eq(seasons.id, f.seasonId));
    const hidden = await mapPackage(
      req(`maps/${mapId}/data/package`, { headers: { "If-None-Match": `"${archiveSha256}"` } }),
      { params: Promise.resolve({ mapId }) },
    );
    expect(hidden.status).toBe(404);
  });

  it("aligns match SteamID64 with valid projections across alternate accounts and multi-account BO3", async () => {
    const f = await seedFixture();
    const history = await seedMizarStatsHistory(f);
    const userId = f.fixtureUserIds[0]!;
    const [userRow] = await db
      .select({ steam64: users.steam64 })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);
    const primarySteam = userRow!.steam64!;
    const altSteam = "76561199999999901";
    await db.insert(userGameplaySteamIds).values({
      userId,
      steam64: altSteam,
      status: "active",
      provenance: "admin_confirmed_alternate",
      confirmedByUserId: userId,
      confirmedAt: NOW,
      reason: "integration fixture alternate account",
    });
    const [memberRow] = await db
      .select({ id: eventRosterMembers.id })
      .from(eventRosterMembers)
      .where(eq(eventRosterMembers.userId, userId))
      .limit(1);
    await db
      .update(matchRosterPlayers)
      .set({ gameplaySteam64: altSteam })
      .where(eq(matchRosterPlayers.eventRosterMemberId, memberRow!.id));

    await seedDetailedStats(f, history, {
      mapIndex: 0,
      steamOverrides: new Map([[userId, altSteam]]),
    });
    await seedDetailedStats(f, history, {
      mapIndex: 1,
      steamOverrides: new Map([[userId, primarySteam]]),
    });

    const base = new URL("https://integration.invalid/api/public/v1/");
    const req = (path: string) => new Request(new URL(path, base));
    const map1Id = history.mapIds[0]!;
    const map2Id = history.mapIds[1]!;

    // /stats/players exposes current primary steam64, while /maps/{map1}/data exposes observed altSteam.
    const playerStatsRes = await listPlayerStats(req(`seasons/${f.seasonId}/stats/players`), {
      params: Promise.resolve({ slug: f.seasonId }),
    });
    expect(playerStatsRes.status).toBe(200);
    const playerStatsJson = await playerStatsRes.json();
    expect(
      playerStatsJson.items.find((row: { playerId: string }) => row.playerId === userId)?.steamId64,
    ).toBe(primarySteam);

    const map1Res = await mapData(req(`maps/${map1Id}/data`), {
      params: Promise.resolve({ mapId: map1Id }),
    });
    expect(map1Res.status).toBe(200);
    const map1Json = await map1Res.json();
    expect(map1Json.demoFacts.participants).toContainEqual(
      expect.objectContaining({ playerId: userId, steamId64: altSteam }),
    );

    // Multi-account BO3: per-map scoreboards reflect each map's observed steam64; series summaries return null.
    const bo3Res = await match(req(`matches/${history.matchId}`), {
      params: Promise.resolve({ matchId: history.matchId }),
    });
    expect(bo3Res.status).toBe(200);
    const bo3 = await bo3Res.json();
    expect(
      bo3.maps[0].scoreboard.find((row: { playerId: string }) => row.playerId === userId)
        ?.steamId64,
    ).toBe(altSteam);
    expect(
      bo3.maps[1].scoreboard.find((row: { playerId: string }) => row.playerId === userId)
        ?.steamId64,
    ).toBe(primarySteam);
    expect(
      bo3.scoreboard.find((row: { playerId: string }) => row.playerId === userId)?.steamId64,
    ).toBeNull();
    expect(
      bo3.demo.find((row: { playerId: string }) => row.playerId === userId)?.steamId64,
    ).toBeNull();

    // Invalidate map2 projection while keeping its import confirmed and frozen gameplaySteam64 set.
    // Map 2 must NOT fall back to frozenSteamByUser and must NOT pollute series demo steamId64.
    const [map2Import] = await db
      .select({ id: matchDemoImports.id })
      .from(matchDemoImports)
      .where(eq(matchDemoImports.matchMapId, map2Id))
      .limit(1);
    await db
      .update(matchDemoStatProjections)
      .set({ analysisVersion: "invalid-mismatch" })
      .where(eq(matchDemoStatProjections.importId, map2Import!.id));

    const afterInvalidRes = await match(req(`matches/${history.matchId}`), {
      params: Promise.resolve({ matchId: history.matchId }),
    });
    expect(afterInvalidRes.status).toBe(200);
    const afterInvalid = await afterInvalidRes.json();
    expect(
      afterInvalid.maps[1].scoreboard.find((row: { playerId: string }) => row.playerId === userId)
        ?.steamId64,
    ).toBeNull();
    expect(
      afterInvalid.demo.find((row: { playerId: string }) => row.playerId === userId)?.steamId64,
    ).toBe(altSteam);
  });
});
