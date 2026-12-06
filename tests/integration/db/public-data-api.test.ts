import { eq } from "drizzle-orm";
import { describe, expect, it, vi } from "vitest";
import { db } from "@/db/client";
import { matches, seasons } from "@/db/schema";
import { GET as dataset } from "@/app/api/public/v1/seasons/[slug]/dataset/route";
import { GET as listMatches } from "@/app/api/public/v1/seasons/[slug]/matches/route";
import { GET as match } from "@/app/api/public/v1/matches/[matchId]/route";
import { GET as mapData } from "@/app/api/public/v1/maps/[mapId]/data/route";
import { seedFixture, seedMizarStatsHistory } from "./harness/mizar";

vi.mock("next/cache", () => ({ cacheTag: vi.fn(), cacheLife: vi.fn() }));

describe("Public Data API PostgreSQL", () => {
  it("shares official OCR data across routes and withdraws access despite a known ETag", async () => {
    const f = await seedFixture();
    const official = await seedMizarStatsHistory(f);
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
    expect(await list.json()).toMatchObject({
      pagination: { limit: 1, offset: 0, total: 2, hasMore: true },
    });
    const practiceResponse = await match(request(`matches/${practice.matchId}`), {
      params: Promise.resolve({ matchId: practice.matchId }),
    });
    expect(practiceResponse.status).toBe(404);

    const forfeitResponse = await match(request(`matches/${forfeit.id}`), {
      params: Promise.resolve({ matchId: forfeit.id }),
    });
    expect(forfeitResponse.status).toBe(200);
    expect(await forfeitResponse.json()).toMatchObject({ isForfeit: true, maps: [], veto: [] });
    const mapResponse = await mapData(request(`maps/${official.mapIds[0]}/data`), {
      params: Promise.resolve({ mapId: official.mapIds[0]! }),
    });
    expect(mapResponse.status).toBe(200);
    expect(await mapResponse.json()).toMatchObject({
      meta: { hasDemo: false, hasOcrRating: true, coverage: "scoreboard_only" },
      demoFacts: null,
    });

    const path = `seasons/${f.seasonId}/dataset`;
    const published = await dataset(request(path), scope);
    expect(published.status).toBe(200);
    const etag = published.headers.get("ETag");
    expect(etag).toMatch(/^W\//);
    const body = await published.json();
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
});
