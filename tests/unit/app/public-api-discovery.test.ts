import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET as root, OPTIONS as rootOptions, POST as rootPost } from "@/app/api/public/v1/route";
import robots from "@/app/robots";
import { GET as llms, OPTIONS as llmsOptions, POST as llmsPost } from "@/app/llms.txt/route";
import {
  GET as apiCatalog,
  OPTIONS as apiCatalogOptions,
  POST as apiCatalogPost,
} from "@/app/.well-known/api-catalog/route";
import {
  API_CATALOG_CONTENT_TYPE,
  buildApiCatalog,
  publicApiDiscoveryLinks,
  seasonDatasetJsonLd,
  serializeJsonLd,
} from "@/lib/public-api/discovery";

vi.mock("next/server", () => ({ connection: async () => {} }));

const origin = "https://rivalhub.example";

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_APP_URL", origin);
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("robots discovery rules", () => {
  it("allows the public API prefix while preserving internal API blocks", async () => {
    const result = await robots();
    expect(result.rules).toMatchObject({ allow: ["/", "/api/public/v1$", "/api/public/v1/"] });
    expect((result.rules as { disallow: string[] }).disallow).toContain("/api");
    expect(result.sitemap).toBe(`${origin}/sitemap.xml`);
  });

  it("does not allow the public API prefix when the API is disabled", async () => {
    vi.stubEnv("RIVALHUB_PUBLIC_API_ENABLED", "0");
    const result = await robots();
    expect(result.rules).toMatchObject({ allow: "/" });
    expect((result.rules as { disallow: string[] }).disallow).toContain("/api");
  });
});

describe("public API root", () => {
  const request = () => new Request(`${origin}/api/public/v1`);

  it("serves cacheable JSON navigation when enabled", async () => {
    const response = await root(request());
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("application/json");
    expect(response.headers.get("Cache-Control")).toBe("public, max-age=300");
    expect(response.headers.get("Access-Control-Allow-Origin")).toBe("*");
    expect(await response.json()).toEqual({
      name: "RivalHub Public Data API",
      apiVersion: "v1",
      links: {
        meta: "/api/public/v1/meta",
        seasons: "/api/public/v1/seasons",
        openapi: "/api/public/v1/openapi.json",
        guide: "/llms.txt",
        catalog: "/.well-known/api-catalog",
      },
    });
    expect(rootPost().status).toBe(405);
    expect(rootOptions().status).toBe(204);
  });

  it("withdraws discovery when disabled", async () => {
    vi.stubEnv("RIVALHUB_PUBLIC_API_ENABLED", "0");
    const response = await root(request());
    expect(response.status).toBe(404);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(response.headers.get("Content-Type")).toBe("application/problem+json");
    expect(rootPost().status).toBe(404);
    expect(rootOptions().status).toBe(404);
  });
});

describe("llms.txt contract", () => {
  const request = () => new Request(`${origin}/llms.txt`);

  it("serves discoverable navigation and statistics semantics", async () => {
    const response = await llms(request());
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("text/plain; charset=utf-8");
    expect(response.headers.get("Cache-Control")).toBe("public, max-age=300");
    expect(response.headers.get("Access-Control-Allow-Origin")).toBe("*");
    const text = await response.text();
    for (const route of [
      "/api/public/v1/meta",
      "/api/public/v1/openapi.json",
      "/.well-known/api-catalog",
      "/api/public/v1/seasons/{slug}/teams",
      "/api/public/v1/maps/{mapId}/data",
      "/api/public/v1/seasons/{slug}/dataset",
    ])
      expect(text).toContain(route);
    expect(text).toContain("playerId");
    expect(text).toContain("If-None-Match");
    expect(text).toContain("Retry-After");
    expect(text).toMatch(/hsPercent.*0–100/);
    expect(text).toMatch(/kast.*0–1/);
    expect(text).toContain("stage");
    expect(text).toContain("format");
    expect(text).toContain("map");
    expect(text).toContain("entryId");
  });

  it("rejects writes and supports preflight", async () => {
    const write = llmsPost();
    expect(write.status).toBe(405);
    expect(write.headers.get("Allow")).toBe("GET, HEAD, OPTIONS");
    const preflight = llmsOptions();
    expect(preflight.status).toBe(204);
    expect(preflight.headers.get("Access-Control-Allow-Methods")).toBe("GET, HEAD, OPTIONS");
  });

  it("returns 404 without caching when the API is disabled", async () => {
    vi.stubEnv("RIVALHUB_PUBLIC_API_ENABLED", "0");
    const response = await llms(request());
    expect(response.status).toBe(404);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(response.headers.get("Content-Type")).toBe("application/problem+json");
    expect(llmsPost().status).toBe(404);
    expect(llmsOptions().status).toBe(404);
  });
});

describe("api-catalog contract", () => {
  const request = () => new Request(`${origin}/.well-known/api-catalog`);

  it("describes the public API with the canonical request origin", async () => {
    const response = await apiCatalog(request());
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe(API_CATALOG_CONTENT_TYPE);
    expect(response.headers.get("Cache-Control")).toBe("public, max-age=300");
    expect(response.headers.get("Access-Control-Allow-Origin")).toBe("*");
    expect(response.headers.get("Link")).toBe(
      `<${origin}/.well-known/api-catalog>; rel="api-catalog"`,
    );
    expect(await response.json()).toEqual(buildApiCatalog(origin));
    expect(await (await apiCatalog(request())).json()).toMatchObject({
      linkset: [
        {
          anchor: `${origin}/.well-known/api-catalog`,
          item: [{ href: `${origin}/api/public/v1/meta` }],
        },
        {
          anchor: `${origin}/api/public/v1/meta`,
          "service-desc": [
            { href: `${origin}/api/public/v1/openapi.json`, type: "application/json" },
          ],
          describedby: [{ href: `${origin}/llms.txt`, type: "text/plain" }],
        },
      ],
    });
  });

  it("rejects writes, supports preflight, and follows a changed runtime origin", async () => {
    expect(apiCatalogPost().status).toBe(405);
    expect(apiCatalogOptions().status).toBe(204);
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://other.example");
    const response = await apiCatalog(request());
    const body = await response.json();
    expect(body.linkset[0].item[0].href).toBe("https://other.example/api/public/v1/meta");
    expect(JSON.stringify(body)).not.toContain(origin);
    expect(response.headers.get("Link")).toBe(
      '<https://other.example/.well-known/api-catalog>; rel="api-catalog"',
    );
  });

  it("returns 404 without caching when the API is disabled", async () => {
    vi.stubEnv("RIVALHUB_PUBLIC_API_ENABLED", "0");
    const response = await apiCatalog(request());
    expect(response.status).toBe(404);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(response.headers.get("Link")).toBeNull();
    expect(apiCatalogPost().status).toBe(404);
    expect(apiCatalogOptions().status).toBe(404);
  });
});

describe("HTML discovery links", () => {
  it("declares the four machine discovery relations", () => {
    expect(publicApiDiscoveryLinks).toEqual([
      { rel: "service-desc", type: "application/json", href: "/api/public/v1/openapi.json" },
      { rel: "service-meta", type: "application/json", href: "/api/public/v1/meta" },
      { rel: "describedby", type: "text/plain", href: "/llms.txt" },
      { rel: "api-catalog", type: "application/linkset+json", href: "/.well-known/api-catalog" },
    ]);
  });
});

describe("season Dataset JSON-LD", () => {
  const season = { name: "春季赛", slug: "spring 2026", status: "playing" };

  it("builds a neutral public dataset descriptor from loaded season data", () => {
    const jsonLd = seasonDatasetJsonLd({ enabled: true, season, origin });
    expect(jsonLd).toMatchObject({
      "@context": "https://schema.org",
      "@type": "Dataset",
      name: "春季赛",
      url: `${origin}/spring%202026`,
      isAccessibleForFree: true,
      distribution: {
        "@type": "DataDownload",
        encodingFormat: "application/json",
        contentUrl: `${origin}/api/public/v1/seasons/spring%202026/dataset`,
      },
    });
    expect(jsonLd!.description.length).toBeGreaterThanOrEqual(50);
    expect(jsonLd).not.toHaveProperty("publisher");
  });

  it("only names a publisher when an organization name is explicitly configured", () => {
    expect(
      seasonDatasetJsonLd({ enabled: true, season, origin, organizationName: "  " }),
    ).not.toHaveProperty("publisher");
    expect(
      seasonDatasetJsonLd({
        enabled: true,
        season,
        origin,
        organizationName: "  RivalHub League  ",
      }),
    ).toMatchObject({ publisher: { "@type": "Organization", name: "RivalHub League" } });
  });

  it("is omitted for drafts and when the public API is disabled", () => {
    expect(
      seasonDatasetJsonLd({ enabled: true, season: { ...season, status: "draft" }, origin }),
    ).toBeNull();
    expect(seasonDatasetJsonLd({ enabled: false, season, origin })).toBeNull();
  });

  it("escapes script-closing markup while remaining valid JSON", () => {
    const jsonLd = seasonDatasetJsonLd({
      enabled: true,
      season: { ...season, name: "A </script><b>season" },
      origin,
    });
    const serialized = serializeJsonLd(jsonLd);
    expect(serialized).not.toContain("</script>");
    expect(serialized).toContain("\\u003c/script");
    expect(JSON.parse(serialized).name).toBe("A </script><b>season");
  });
});
