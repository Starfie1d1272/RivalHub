import { beforeEach, describe, expect, it, vi } from "vitest";
import { aggregatePerformanceStats } from "@cs2-toolkit/stats";
import { GET as dataset } from "@/app/api/public/v1/seasons/[slug]/dataset/route";
import { GET as matches, POST, OPTIONS } from "@/app/api/public/v1/seasons/[slug]/matches/route";
import { GET as players } from "@/app/api/public/v1/seasons/[slug]/stats/players/route";
import { archiveResponse } from "@/lib/public-api/http";
import { buildOpenApi } from "@/lib/public-api/openapi";
import { mapDataDto } from "@/lib/public-api/evidence";
import { parseRivalHubDemoEvidenceV1 } from "@/lib/demo-evidence/contract";
import { adaptStatsEvidence } from "@/lib/stats/evidence-adapter";
import { playerDemoDto, teamStatsDto } from "@/lib/public-api/statistics";
import { admitPublicRequest, datasetFlight } from "@/lib/public-api/rate-limit";
import { schemas } from "@/lib/public-api/schemas";
import { admitAuthRequest } from "@/lib/auth/admission";
import { resolveClientIp } from "@/lib/http/client-ip";
import fixture from "tests/fixtures/demo-evidence/normal-map-v1.json";

const { visible, season, teams, exception } = vi.hoisted(() => ({
  visible: vi.fn(),
  season: vi.fn(),
  teams: vi.fn(),
  exception: vi.fn(),
}));
vi.mock("@/db/client", () => ({
  db: {
    select: () => {
      const query = {
        from: () => query,
        innerJoin: () => query,
        where: () =>
          Object.assign(Promise.resolve([{ time: new Date("2026-01-01T00:00:00Z") }]), {
            limit: visible,
          }),
      };
      return query;
    },
  },
}));
vi.mock("@/lib/data/public-seasons", () => ({ getPublicSeasonBySlug: season }));
vi.mock("@/lib/seasons/public-stage", () => ({
  getPublicSeasonStagePresentation: () => ({
    officialStages: [{ key: "swiss", name: "Swiss", source: "main" }],
  }),
}));
vi.mock("@/lib/public-api/directory", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/public-api/directory")>()),
  readTeams: teams,
  readMatches: async () => ({ items: [] }),
}));
vi.mock("@/lib/stats/tournament-query", () => ({
  getTournamentStats: async () => ({
    leaderboard: [],
    entryIdentities: [],
    entryScoreboards: [],
    results: { teams: [] },
    performance: { players: [], teams: [] },
    coverage: { completedMaps: 0, detailedMaps: 0 },
  }),
}));
vi.mock("next/headers", () => ({
  headers: () => {
    throw new Error("No Next request is active");
  },
}));
vi.mock("next/cache", () => ({ cacheLife: vi.fn(), cacheTag: vi.fn() }));
vi.mock("@/lib/observability/server", () => ({ captureException: exception }));

const seasonId = fixture.target.seasonId;
const slug = "example";
const context = { params: Promise.resolve({ slug }) };
const request = (suffix = "", headers?: HeadersInit) =>
  new Request(`https://example.test/api/public/v1/seasons/${slug}/${suffix}`, { headers });

beforeEach(() => {
  vi.clearAllMocks();
  teams.mockResolvedValue({ items: [] });
  visible.mockResolvedValue([{ id: seasonId }]);
  season.mockResolvedValue({
    id: seasonId,
    slug,
    name: "Open",
    kind: "test",
    status: "playing",
    competitionTemplate: "custom",
    logoUrl: null,
    registrationOpensAt: null,
    registrationClosesAt: null,
    endAt: null,
  });
  // Reset the shared production bucket by moving it to a different window.
  admitPublicRequest(null, false, 0);
});

describe("public HTTP contract", () => {
  it.each([
    ["matches?limit=200", /limit.*100/],
    ["matches?offset=-1", /offset.*non-negative whole number/],
    ["matches?limit=1.5", /limit.*1 to 100/],
    ["matches?entryId=invalid", /entryId.*GUID/i],
    ["matches?status=private", /status.*finished/],
    ["matches?include=other", /include.*"maps"/],
    ["matches?stage=bogus", /stage.*Available official stages: "swiss"/],
    ["stats/players?limit=1", /Unknown query parameter.*"limit"/],
    ["stats/players?entryId=a&entryId=b", /entryId.*only once/],
    ["stats/players?format=bo7", /format.*bo1.*bo3.*bo5/],
  ] as const)("returns an actionable problem for %s", async (path, detail) => {
    const get = path.startsWith("matches?") ? matches : players;
    const response = await get(request(path), context);
    expect(response.status).toBe(400);
    expect(response.headers.get("Content-Type")).toBe("application/problem+json");
    expect(await response.json()).toEqual({
      type: "about:blank",
      status: 400,
      title: "Bad Request",
      detail: expect.stringMatching(detail),
    });
  });

  it("returns a problem for writes and supports anonymous conditional preflights", () => {
    expect(POST().status).toBe(405);
    expect(POST().headers.get("Allow")).toBe("GET, HEAD, OPTIONS");
    expect(OPTIONS().status).toBe(204);
    expect(OPTIONS().headers.get("Access-Control-Allow-Headers")).toBe("If-None-Match");
    expect(OPTIONS().headers.has("Access-Control-Allow-Credentials")).toBe(false);
  });

  it("checks live visibility before serving a cached dataset or returning 304", async () => {
    const initial = await dataset(request("dataset"), context);
    expect(initial.status).toBe(200);
    expect(initial.headers.get("Cache-Control")).toBe("no-cache");
    const etag = initial.headers.get("ETag")!;
    const conditional = request("dataset", { "If-None-Match": `"other,tag", ${etag.slice(2)}` });
    const unchanged = await dataset(conditional, context);
    expect(unchanged.status).toBe(304);
    expect(unchanged.headers.get("ETag")).toBe(etag);
    expect(await unchanged.text()).toBe("");
    visible.mockResolvedValue([]);
    const hidden = await dataset(conditional, context);
    expect(hidden.status).toBe(404);
    expect(hidden.headers.get("ETag")).toBeNull();
    expect(teams).toHaveBeenCalledTimes(2);
  });

  it("keeps the dataset validator across cache rebuilds and changes it when public data changes", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      vi.setSystemTime(new Date("2026-01-02T00:00:00Z"));
      const initial = await dataset(request("dataset"), context);
      const etag = initial.headers.get("ETag")!;
      expect(etag).toMatch(/^W\/"[A-Za-z0-9_-]+"$/);
      expect((await initial.json()).manifest).toMatchObject({
        generatedAt: "2026-01-02T00:00:00.000Z",
        dataUpdatedAt: "2026-01-01T00:00:00.000Z",
      });

      vi.setSystemTime(new Date("2026-01-02T00:05:01Z"));
      const rebuilt = await dataset(request("dataset"), context);
      expect(rebuilt.headers.get("ETag")).toBe(etag);
      expect((await rebuilt.json()).manifest.generatedAt).toBe("2026-01-02T00:05:01.000Z");

      const conditional = request("dataset", { "If-None-Match": etag });
      expect((await dataset(conditional, context)).status).toBe(304);

      teams.mockResolvedValue({
        items: [{ entryId: fixture.target.entryAId, teamId: null, name: "New entry", roster: [] }],
      });
      const changed = await dataset(conditional, context);
      expect(changed.status).toBe(200);
      expect(changed.headers.get("ETag")).not.toBe(etag);
    } finally {
      vi.useRealTimers();
    }
  });

  it("disables the API before touching its sources", async () => {
    vi.stubEnv("RIVALHUB_PUBLIC_API_ENABLED", "0");
    try {
      expect((await dataset(request("dataset"), context)).status).toBe(404);
      expect(OPTIONS().status).toBe(404);
      expect(visible).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllEnvs();
    }
  });
});

describe("public DTOs", () => {
  it("projects confirmed Evidence without importing identity or diagnostic fields", () => {
    const evidence = parseRivalHubDemoEvidenceV1(fixture);
    const { target } = evidence;
    const identity = {
      mapId: target.matchMapId,
      matchId: target.matchId,
      seasonId: target.seasonId,
      seasonSlug: slug,
      entryAId: target.entryAId,
      entryBId: target.entryBId,
      entryAName: "Team A",
      entryBName: "Team B",
      mapName: evidence.source.mapName,
    };
    const players = new Map(
      evidence.participants.flatMap(({ steamId64, resolution }) =>
        resolution.status === "matched" ? [[steamId64, resolution.userId] as const] : [],
      ),
    );
    const injected = {
      ...evidence,
      semanticFacts: {
        ...evidence.semanticFacts,
        playerRounds: evidence.semanticFacts.playerRounds.map((row) => ({
          ...row,
          qq: "private",
          utility: { ...row.utility, privateDiagnostic: "private" },
        })),
      },
    };
    const unmatchedSteam = evidence.participants[0]!.steamId64;
    const partialPlayers = new Map(players);
    partialPlayers.delete(unmatchedSteam);
    const archiveMeta = {
      schemaVersion: "cs2-demo-format/3.1",
      byteSize: 1024,
      sha256: "a".repeat(64),
    };
    const dto = mapDataDto(identity, injected, partialPlayers, false, false, archiveMeta);
    expect(dto.meta).toMatchObject({ hasDemo: true, hasArchive: true, hasOcrRating: false });
    expect(dto.archive).toEqual({
      ...archiveMeta,
      downloadUrl: `/api/public/v1/maps/${identity.mapId}/data/package`,
    });
    expect(dto.demoFacts?.participants).toContainEqual({
      playerId: null,
      steamId64: unmatchedSteam,
      teamKey: evidence.participants[0]!.observedTeamKey,
    });
    expect(dto.demoFacts?.rounds).toHaveLength(evidence.sourceFacts.rounds.length);
    expect(dto.demoFacts?.kills).toHaveLength(evidence.sourceFacts.kills.length);
    expect(dto.demoFacts?.kills[0]).toMatchObject({
      victimPlayerId: partialPlayers.get(evidence.sourceFacts.kills[0]!.victimSteamId64) ?? null,
      victimSteamId64: evidence.sourceFacts.kills[0]!.victimSteamId64,
    });
    expect(JSON.stringify(dto)).not.toMatch(
      /nameSnapshot|private|extensions|demoSha256|diagnostic/i,
    );
    expect(mapDataDto(identity, null, new Map(), true, true)).toMatchObject({
      meta: { hasDemo: false, hasArchive: false, hasOcrRating: true, coverage: "scoreboard_only" },
      archive: null,
      demoFacts: null,
    });
  });

  it("exposes the canonical equipment sampling status for confirmed Demo evidence", () => {
    const evidence = parseRivalHubDemoEvidenceV1(fixture);
    const identity = {
      mapId: evidence.target.matchMapId,
      matchId: evidence.target.matchId,
      seasonId,
      seasonSlug: slug,
      entryAId: evidence.target.entryAId,
      entryBId: evidence.target.entryBId,
      entryAName: "Team A",
      entryBName: "Team B",
      mapName: evidence.source.mapName,
    };
    const verified = {
      ...evidence,
      source: {
        ...evidence.source,
        sourceSchemaVersion: "cs2-demo-format/3.1",
        exporterVersion: "cs2df/5.0.1",
      },
    };
    const unknown = {
      ...verified,
      source: { ...verified.source, sourceSchemaVersion: "cs2-demo-format/9.0" },
    };
    const playerIds = new Map<string, string>();
    expect(mapDataDto(identity, verified, playerIds, false, false).meta.equipmentSampling).toBe(
      "freezeEnd",
    );
    expect(mapDataDto(identity, unknown, playerIds, false, false).meta.equipmentSampling).toBe(
      "unverified",
    );
    expect(mapDataDto(identity, null, playerIds, true, true).meta.equipmentSampling).toBeNull();
  });

  it("strips directory PII, audit fields and dataset internal accumulators", () => {
    const team = {
      entryId: fixture.target.entryAId,
      teamId: null,
      name: "Team",
      review: "private",
      roster: [
        {
          playerId: seasonId,
          displayName: "Player",
          email: "private",
          qq: "private",
          student_id: "private",
          steamId64: "76561198000000001",
          realName: "private",
          educationProof: "private",
        },
      ],
    };
    const date = "2026-01-01T00:00:00.000Z";
    const dataset = schemas.Dataset.parse({
      manifest: {
        schemaVersion: 1,
        seasonSlug: slug,
        generatedAt: date,
        dataUpdatedAt: date,
        source: "RivalHub",
        scope: "published-season-data",
      },
      season: {
        seasonId,
        seasonSlug: slug,
        name: "Season",
        kind: "test",
        status: "finished",
        statusLabel: "Finished",
        competitionTemplate: "custom",
        logoUrl: null,
        registrationOpensAt: null,
        registrationClosesAt: null,
        endAt: null,
        stages: [],
      },
      teams: [team],
      matches: [],
      playerStats: [],
      teamStats: [],
      coverage: { completedMaps: 0, detailedMaps: 0 },
      facts: { performance: { internal: "private" } },
    });
    expect(dataset.teams[0]?.roster).toEqual([
      { playerId: seasonId, displayName: "Player", steamId64: "76561198000000001" },
    ]);
    expect(JSON.stringify(dataset)).not.toContain("private");
    expect(dataset).not.toHaveProperty("facts");
  });

  it("keeps toolkit RatioSample values in the Public Data API v1 rate shape", () => {
    const evidence = parseRivalHubDemoEvidenceV1(fixture);
    const bindings = new Map(
      evidence.participants.map((participant, index) => [
        participant.steamId64,
        {
          userId: `player-${index}`,
          entryId:
            participant.observedTeamKey === "teamA"
              ? evidence.target.entryAId
              : evidence.target.entryBId,
        },
      ]),
    );
    const analytics = aggregatePerformanceStats([
      adaptStatsEvidence(evidence, bindings).performance,
    ]);
    const player = analytics.players[0]!;
    const team = analytics.teams.find((row) => row.team.entityKey === evidence.target.entryAId)!;
    const playerDto = playerDemoDto(player.slices);
    const sample = {
      rounds: 10,
      kills: 5,
      deaths: 4,
      assists: 2,
      headshots: 3,
      damage: 400,
      kastRounds: 8,
    };
    const teamResponse = teamStatsDto({
      entryIdentities: [{ entryId: evidence.target.entryAId, teamId: null }],
      entryScoreboards: [],
      results: {
        teams: [
          {
            entryId: evidence.target.entryAId,
            name: "Alpha",
            matches: 1,
            matchWins: 1,
            matchLosses: 0,
            maps: 1,
            mapWins: 1,
            mapLosses: 0,
          },
        ],
      },
      performance: { players: [], teams: [team] },
      performanceSamples: {
        entryTotals: new Map([
          [evidence.target.entryAId, { overall: sample, t: sample, ct: sample }],
        ]),
      },
      coverage: { completedMaps: 1, detailedMaps: 1 },
    } as unknown as Parameters<typeof teamStatsDto>[0]);
    const teamDemo = teamResponse.items[0]?.demo;
    if (!teamDemo) throw new Error("Expected the team Demo DTO");

    expect(playerDto.overall.opening.successRate).toEqual({
      successes: player.slices.overall.opening.successRate.numerator,
      attempts: player.slices.overall.opening.successRate.denominator,
      rate: player.slices.overall.opening.successRate.value,
    });
    expect(teamDemo.overall.opening.successRate).toEqual({
      successes: team.slices.overall.opening.successRate.numerator,
      attempts: team.slices.overall.opening.successRate.denominator,
      rate: team.slices.overall.opening.successRate.value,
    });
    expect(teamDemo.overall.utility.utilityDamagePerRound).toEqual({
      successes: team.slices.overall.utility.utilityDamagePerRound.numerator,
      attempts: team.slices.overall.utility.utilityDamagePerRound.denominator,
      rate: team.slices.overall.utility.utilityDamagePerRound.value,
    });
    expect(teamDemo.overall.opening.successRate).not.toHaveProperty("numerator");
  });

  it("serves raw archive responses without reading bytes on HEAD or 304", async () => {
    const meta = {
      etag: `"${"b".repeat(64)}"`,
      byteSize: 4,
      filename: "example-map1-de_mirage-12345678.zip",
    };
    const readBytes = vi.fn(async () => Buffer.from([0x50, 0x4b, 0x03, 0x04]));

    const head = await archiveResponse(
      new Request("https://example.test/package", { method: "HEAD" }),
      meta,
    );
    expect(head.status).toBe(200);
    expect(head.headers.get("Cache-Control")).toBe("no-cache");
    expect(head.headers.get("ETag")).toBe(meta.etag);
    expect(head.headers.get("Content-Type")).toBe("application/zip");
    expect(head.headers.get("Content-Length")).toBe("4");
    expect(head.headers.get("Content-Disposition")).toBe(`attachment; filename="${meta.filename}"`);
    expect(head.headers.get("Access-Control-Expose-Headers")).toContain("Content-Disposition");
    expect(await head.arrayBuffer()).toHaveProperty("byteLength", 0);

    const notModified = await archiveResponse(
      new Request("https://example.test/package", { headers: { "If-None-Match": meta.etag } }),
      meta,
      readBytes,
    );
    expect(notModified.status).toBe(304);
    expect(notModified.headers.get("Cache-Control")).toBe("no-cache");
    expect(readBytes).not.toHaveBeenCalled();

    const download = await archiveResponse(
      new Request("https://example.test/package"),
      meta,
      readBytes,
    );
    expect(download.status).toBe(200);
    expect(readBytes).toHaveBeenCalledTimes(1);
    expect(Buffer.from(await download.arrayBuffer())).toEqual(
      Buffer.from([0x50, 0x4b, 0x03, 0x04]),
    );
  });

  it("generates a serializable OpenAPI 3.1 contract with resolvable schema references", () => {
    const api = buildOpenApi();
    const serialized = JSON.stringify(api);
    expect(JSON.parse(serialized)).toEqual(api);
    expect(api.openapi).toBe("3.1.0");
    expect(api.servers).toEqual([{ url: "/api/public/v1" }]);
    expect(Object.keys(api.paths)).toHaveLength(13);
    const rateSchema = api.components.schemas.Rate as {
      properties: Record<string, unknown>;
      required: string[];
    };
    expect(rateSchema.properties).toHaveProperty("successes");
    expect(rateSchema.properties).toHaveProperty("attempts");
    expect(rateSchema.properties).toHaveProperty("rate");
    expect(rateSchema.properties).not.toHaveProperty("numerator");
    expect(rateSchema.properties).not.toHaveProperty("denominator");
    expect(rateSchema.properties).not.toHaveProperty("value");
    expect(rateSchema.required).toEqual(expect.arrayContaining(["successes", "attempts", "rate"]));
    const operationIds = new Set<string>();
    for (const [path, methods] of Object.entries(api.paths)) {
      expect(path).toMatch(/^\//);
      for (const op of Object.values(methods)) {
        expect(op.summary.trim()).not.toBe("");
        expect(op.description.trim()).not.toBe("");
        expect(op.tags).toHaveLength(1);
        expect(op.responses).toHaveProperty("200");
        expect(operationIds.has(op.operationId)).toBe(false);
        operationIds.add(op.operationId);
        expect(
          op.parameters.filter((parameter: { in: string }) => parameter.in === "path"),
        ).toEqual(
          [...path.matchAll(/\{([^}]+)\}/g)].map(([, name]) =>
            expect.objectContaining({ name, required: true }),
          ),
        );
      }
    }
    expect(operationIds.size).toBe(14);
    expect(api.paths["/maps/{mapId}/data/package"]).toMatchObject({
      get: {
        operationId: "downloadMapArchive",
        responses: {
          200: {
            headers: {
              "Cache-Control": { schema: { const: "no-cache" } },
              "Content-Disposition": { schema: { type: "string" } },
            },
            content: { "application/zip": { schema: { type: "string", format: "binary" } } },
          },
          304: { headers: { "Cache-Control": { schema: { const: "no-cache" } } } },
        },
      },
      head: {
        operationId: "headMapArchive",
        responses: { 200: { headers: { "Cache-Control": { schema: { const: "no-cache" } } } } },
      },
    });
    expect(api.paths["/"].get.responses).toMatchObject({
      200: {
        headers: { "Cache-Control": { schema: { const: "public, max-age=300" } } },
        content: { "application/json": { schema: { $ref: "#/components/schemas/ApiRoot" } } },
      },
      404: { headers: { "Cache-Control": { schema: { const: "no-store" } } } },
    });
    expect(api.paths["/"].get.responses).not.toHaveProperty("429");
    expect(api.paths["/seasons/{slug}/dataset"].get.responses).toHaveProperty("304");
    for (const path of ["/matches/{matchId}", "/maps/{mapId}/data", "/seasons/{slug}"])
      expect(api.paths[path].get.responses).toHaveProperty("400");
    expect(api.paths["/meta"].get.responses).not.toHaveProperty("400");
    expect(api.paths["/seasons/{slug}/matches"].get.parameters.map(({ name }) => name)).toEqual([
      "slug",
      "limit",
      "offset",
      "stage",
      "status",
      "entryId",
      "include",
    ]);
    expect(api.paths["/seasons/{slug}/stats/teams"].get.parameters).toContainEqual(
      expect.objectContaining({ name: "entryId", in: "query", required: false }),
    );
    const refs = [...serialized.matchAll(/"\$ref":"([^"]+)"/g)].map(([, ref]) => ref!);
    expect(refs.length).toBeGreaterThan(12);
    for (const ref of new Set(refs)) {
      expect(ref).toMatch(/^#\/components\/schemas\/[A-Za-z0-9]+$/);
      expect(Object.hasOwn(api.components.schemas, ref.split("/").at(-1)!)).toBe(true);
    }
    expect(serialized).not.toMatch(/"allOf"|#\/\$defs|"\$id"/);
    expect(api.components.schemas.Match).toMatchObject({
      additionalProperties: false,
      required: expect.arrayContaining(["entryAName", "entryBName", "maps"]),
    });
    expect(api.components.schemas.Matches).toMatchObject({
      properties: { items: { items: { additionalProperties: false, properties: { maps: {} } } } },
    });
    expect(api.components.schemas.Matches).not.toHaveProperty(
      "properties.items.items.required",
      expect.arrayContaining(["maps"]),
    );
    expect(Buffer.byteLength(serialized, "utf8")).toBeLessThan(90_000);
    expect(serialized).not.toMatch(/student_id|verifiedByAdmin/i);
  });
});

describe("public admission", () => {
  it("only trusts one valid address from configured Caddy ingress", () => {
    const headers = new Headers({
      "x-rivalhub-client-ip": "2001:db8::1",
      "x-forwarded-for": "192.0.2.3",
    });
    try {
      vi.stubEnv("RIVALHUB_TRUST_CADDY_CLIENT_IP", "0");
      expect(resolveClientIp(headers)).toBeNull();
      vi.stubEnv("RIVALHUB_TRUST_CADDY_CLIENT_IP", "1");
      expect(resolveClientIp(headers)).toBe("2001:db8::1");
      headers.set("x-rivalhub-client-ip", "2001:db8::1, 192.0.2.3");
      expect(resolveClientIp(headers)).toBeNull();
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("preserves authentication admission outside a request when Caddy is not trusted", async () => {
    vi.stubEnv("RIVALHUB_TRUST_CADDY_CLIENT_IP", "0");
    try {
      await expect(admitAuthRequest()).resolves.toBeUndefined();
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("limits regular, heavy and unknown requests in a shared rolling minute", () => {
    const now = 119_500;
    for (let i = 0; i < 60; i++) expect(admitPublicRequest("192.0.2.1", false, now)).toBeNull();
    expect(admitPublicRequest("192.0.2.1", false, now)).toEqual({ status: 429, retryAfter: 1 });
    for (let i = 0; i < 15; i++) expect(admitPublicRequest("192.0.2.2", true, now)).toBeNull();
    expect(admitPublicRequest("192.0.2.2", true, now)?.status).toBe(429);
    expect(admitPublicRequest("192.0.2.2", false, now)).toBeNull();
    for (let i = 0; i < 30; i++) expect(admitPublicRequest(null, false, now)).toBeNull();
    expect(admitPublicRequest(null, false, now)?.status).toBe(429);
    expect(admitPublicRequest(null, true, 120_000)).toBeNull();
  });

  it("rejects new buckets at capacity while admitting existing buckets", () => {
    for (let i = 0; i < 4096; i++)
      expect(admitPublicRequest(`2001:db8::${i.toString(16)}`, false, 60_000)).toBeNull();
    expect(admitPublicRequest(null, false, 60_000)).toEqual({ status: 503, retryAfter: 60 });
    expect(admitPublicRequest("2001:db8::1", false, 60_000)).toBeNull();
  });

  it("shares one flight per season and releases capacity on success or failure", async () => {
    const data = { body: "{}", etag: 'W/"result"' };
    const first = Promise.withResolvers<typeof data>();
    const second = Promise.withResolvers<typeof data>();
    expect(datasetFlight("a", () => first.promise)).toBe(datasetFlight("a", () => second.promise));
    const failed = datasetFlight("b", () => second.promise);
    expect(datasetFlight("c", async () => data)).toBeNull();
    second.reject(new Error("read failed"));
    await expect(failed).rejects.toThrow("read failed");
    await expect(datasetFlight("c", async () => data)).resolves.toEqual(data);
    first.resolve(data);
    await expect(datasetFlight("a", async () => data)).resolves.toEqual(data);
  });
});
