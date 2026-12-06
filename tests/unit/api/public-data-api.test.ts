import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET as dataset } from "@/app/api/public/v1/seasons/[slug]/dataset/route";
import { GET as matches, POST, OPTIONS } from "@/app/api/public/v1/seasons/[slug]/matches/route";
import { GET as players } from "@/app/api/public/v1/seasons/[slug]/stats/players/route";
import { buildOpenApi } from "@/lib/public-api/openapi";
import { mapDataDto } from "@/lib/public-api/evidence";
import { parseRivalHubDemoEvidenceV1 } from "@/lib/demo-evidence/contract";
import { admitPublicRequest, datasetFlight } from "@/lib/public-api/rate-limit";
import { schemas } from "@/lib/public-api/schemas";
import { admitAuthRequest } from "@/lib/auth/admission";
import { resolveClientIp } from "@/lib/http/client-ip";
import fixture from "tests/fixtures/demo-evidence/normal-map-v1.json";

const { visible, season, readDataset, exception } = vi.hoisted(() => ({
  visible: vi.fn(),
  season: vi.fn(),
  readDataset: vi.fn(),
  exception: vi.fn(),
}));
vi.mock("@/db/client", () => ({
  db: { select: () => ({ from: () => ({ where: () => ({ limit: visible }) }) }) },
}));
vi.mock("@/lib/data/public-seasons", () => ({ getPublicSeasonBySlug: season }));
vi.mock("@/lib/seasons/public-stage", () => ({
  getPublicSeasonStagePresentation: () => ({
    officialStages: [{ key: "swiss", name: "Swiss", source: "main" }],
  }),
}));
vi.mock("@/lib/public-api/dataset", () => ({ readDataset }));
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
    "limit=0",
    "limit=101",
    "offset=-1",
    "limit=1.5",
    "limit=1&limit=2",
    "entryId=invalid",
    "status=private",
    "stage=unknown",
  ])("rejects the invalid matches filter %s", async (query) => {
    const response = await matches(request(`matches?${query}`), context);
    expect(response.status).toBe(400);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(response.headers.get("Content-Type")).toBe("application/problem+json");
    expect(response.headers.get("Access-Control-Allow-Origin")).toBe("*");
    expect(await response.json()).toMatchObject({ type: "about:blank", status: 400 });
  });

  it("rejects an unknown statistics format", async () => {
    expect((await players(request("stats/players?format=bo2"), context)).status).toBe(400);
  });

  it("returns a problem for writes and supports anonymous conditional preflights", () => {
    expect(POST().status).toBe(405);
    expect(POST().headers.get("Allow")).toBe("GET, HEAD, OPTIONS");
    expect(OPTIONS().status).toBe(204);
    expect(OPTIONS().headers.get("Access-Control-Allow-Headers")).toBe("If-None-Match");
    expect(OPTIONS().headers.has("Access-Control-Allow-Credentials")).toBe(false);
  });

  it("checks live visibility before serving a cached dataset or returning 304", async () => {
    readDataset.mockResolvedValue({ body: '{"manifest":{}}', etag: 'W/"same"' });
    const initial = await dataset(request("dataset"), context);
    expect(initial.status).toBe(200);
    expect(initial.headers.get("Cache-Control")).toBe("no-cache");
    const conditional = request("dataset", { "If-None-Match": '"other,tag", "same"' });
    const unchanged = await dataset(conditional, context);
    expect(unchanged.status).toBe(304);
    expect(unchanged.headers.get("ETag")).toBe('W/"same"');
    expect(await unchanged.text()).toBe("");
    visible.mockResolvedValue([]);
    const hidden = await dataset(conditional, context);
    expect(hidden.status).toBe(404);
    expect(hidden.headers.get("ETag")).toBeNull();
    expect(readDataset).toHaveBeenCalledTimes(2);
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
    const dto = mapDataDto(identity, injected, players, false, false);
    expect(dto.meta).toMatchObject({ hasDemo: true, hasOcrRating: false });
    expect(dto.demoFacts?.rounds).toHaveLength(evidence.sourceFacts.rounds.length);
    expect(dto.demoFacts?.kills).toHaveLength(evidence.sourceFacts.kills.length);
    expect(dto.demoFacts?.kills[0]?.victimPlayerId).toBe(
      players.get(evidence.sourceFacts.kills[0]!.victimSteamId64),
    );
    expect(JSON.stringify(dto)).not.toMatch(
      /steamId64|\d{17}|nameSnapshot|private|extensions|demoSha256|diagnostic/i,
    );
    expect(mapDataDto(identity, null, new Map(), true, true)).toMatchObject({
      meta: { hasDemo: false, hasOcrRating: true, coverage: "scoreboard_only" },
      demoFacts: null,
    });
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
          steamId64: "private",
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
    expect(dataset.teams[0]?.roster).toEqual([{ playerId: seasonId, displayName: "Player" }]);
    expect(JSON.stringify(dataset)).not.toContain("private");
    expect(dataset).not.toHaveProperty("facts");
  });

  it("generates a serializable OpenAPI 3.1 contract with resolvable schema references", () => {
    const api = buildOpenApi();
    const serialized = JSON.stringify(api);
    expect(JSON.parse(serialized)).toEqual(api);
    expect(api.openapi).toBe("3.1.0");
    expect(Object.keys(api.paths)).toHaveLength(11);
    expect(Object.keys(api.components.schemas)).toHaveLength(11);
    expect(api.paths["/seasons/{slug}/dataset"].get.responses).toHaveProperty("304");
    expect(api.paths["/seasons/{slug}/matches"].get.parameters.map(({ name }) => name)).toEqual([
      "slug",
      "limit",
      "offset",
      "stage",
      "status",
      "entryId",
    ]);
    for (const [, name] of serialized.matchAll(/#\/components\/schemas\/([^"]+)"/g))
      expect(api.components.schemas).toHaveProperty(name);
    expect(serialized).not.toMatch(/steamId64|student_id|verifiedByAdmin/i);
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
