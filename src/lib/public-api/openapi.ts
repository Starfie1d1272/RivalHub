import { z } from "zod";
import { publicMethods } from "./http";
import {
  id,
  matchQuery,
  playerStatsQuery,
  schemas,
  sharedSchemas,
  slug,
  teamStatsQuery,
} from "./schemas";

const routes = [
  {
    path: "/",
    operationId: "getApiRoot",
    schema: "ApiRoot",
    tier: "contract",
    cacheControl: "public, max-age=300",
    tags: ["Discovery"],
    summary: "Discover the Public Data API",
    description:
      "Follow links to API metadata, the seasons directory, OpenAPI, the guide, and the API catalog.",
  },
  {
    path: "/meta",
    operationId: "getMeta",
    schema: "Meta",
    tier: "regular",
    cacheControl: "no-cache",
    tags: ["Discovery"],
    summary: "Read API metadata",
    description: "Identify the instance, version, and available capabilities.",
  },
  {
    path: "/seasons",
    operationId: "listSeasons",
    schema: "Seasons",
    tier: "regular",
    cacheControl: "no-cache",
    tags: ["Seasons"],
    summary: "List public seasons",
    description: "Find season slugs for published competitions.",
  },
  {
    path: "/seasons/{slug}",
    operationId: "getSeason",
    schema: "Season",
    tier: "regular",
    cacheControl: "no-cache",
    tags: ["Seasons"],
    summary: "Read a season",
    description: "Read season metadata and official stage keys accepted by the filters.",
  },
  {
    path: "/seasons/{slug}/teams",
    operationId: "listSeasonTeams",
    schema: "Teams",
    tier: "regular",
    cacheControl: "no-cache",
    tags: ["Seasons"],
    summary: "List season teams",
    description: "Read season entries and their current public rosters.",
  },
  {
    path: "/seasons/{slug}/matches",
    operationId: "listSeasonMatches",
    schema: "Matches",
    tier: "regular",
    cacheControl: "no-cache",
    tags: ["Matches"],
    summary: "List season matches",
    description:
      "Read official series and entry names, with filters and pagination. Use include=maps for ordered map scores.",
    query: matchQuery.shape,
  },
  {
    path: "/matches/{matchId}",
    operationId: "getMatch",
    schema: "Match",
    tier: "regular",
    cacheControl: "no-cache",
    tags: ["Matches"],
    summary: "Read match details",
    description:
      "Read an official series with map scores, veto, OCR scoreboard and available Demo summaries.",
  },
  {
    path: "/seasons/{slug}/stats/players",
    operationId: "listSeasonPlayerStats",
    schema: "PlayerStats",
    tier: "regular",
    cacheControl: "no-cache",
    tags: ["Statistics"],
    summary: "List player stats",
    description:
      "Read OCR and confirmed Demo aggregates by player. Filter by stage, format, map or season entry.",
    query: playerStatsQuery.shape,
  },
  {
    path: "/seasons/{slug}/stats/teams",
    operationId: "listSeasonTeamStats",
    schema: "TeamStats",
    tier: "regular",
    cacheControl: "no-cache",
    tags: ["Statistics"],
    summary: "List team stats",
    description:
      "Read aggregates and series and map records. An entryId with no matching samples returns an empty list.",
    query: teamStatsQuery.shape,
  },
  {
    path: "/maps/{mapId}/data",
    operationId: "getMapData",
    schema: "MapData",
    tier: "heavy",
    cacheControl: "no-cache",
    tags: ["Matches"],
    summary: "Read map evidence",
    description:
      "Read available confirmed Demo facts for one map. Consult coverage and capabilities before interpreting missing data.",
  },
  {
    path: "/seasons/{slug}/dataset",
    operationId: "getSeasonDataset",
    schema: "Dataset",
    tier: "heavy",
    cacheControl: "no-cache",
    tags: ["Seasons"],
    summary: "Download the season dataset",
    description:
      "Export entries, series summaries and aggregate statistics. Send If-None-Match to revalidate an earlier export.",
  },
  {
    path: "/openapi.json",
    operationId: "getOpenApi",
    schema: null,
    tier: "contract",
    cacheControl: "public, max-age=3600",
    tags: ["Discovery"],
    summary: "Read the OpenAPI contract",
    description: "Read the OpenAPI 3.1 document for request and response schemas.",
  },
] as const satisfies readonly {
  path: string;
  operationId: string;
  schema: keyof typeof schemas | null;
  tier: "contract" | "regular" | "heavy";
  cacheControl: string;
  tags: readonly string[];
  summary: string;
  description: string;
  query?: Record<string, z.ZodType>;
}[];

const schemaRef = (name: string) => `#/components/schemas/${name}`;
const registry = z.registry<{ id: string }>();
for (const [name, schema] of Object.entries({ ...schemas, ...sharedSchemas })) {
  registry.add(schema, { id: name });
}

function jsonSchema(schema: z.ZodType, io: "input" | "output" = "output"): Record<string, unknown> {
  const schemaObject = z.toJSONSchema(schema, { io });
  delete schemaObject.$schema;
  return schemaObject;
}

const cors = { "Access-Control-Allow-Origin": { schema: { type: "string", const: "*" } } };
const headers = (cacheControl: string) => ({
  ...cors,
  "Cache-Control": { schema: { type: "string", const: cacheControl } },
});
const etag = {
  ETag: {
    description: "Weak validator for the dataset content, excluding manifest.generatedAt.",
    schema: { type: "string" },
  },
};
const retry = { "Retry-After": { schema: { type: "integer", minimum: 1 } } };
const problems = {
  400: "Invalid parameter or unknown official stage.",
  404: "Resource unavailable.",
  405: "Method not allowed.",
  429: "Request quota exhausted.",
  500: "Unexpected error.",
  503: "Service at capacity or under maintenance.",
};

function operation(route: (typeof routes)[number]) {
  const dataset = route.schema === "Dataset";
  const parameters = [...route.path.matchAll(/\{([^}]+)\}/g)].map(([, name]) => ({
    name,
    in: "path",
    required: true,
    schema: jsonSchema(name === "slug" ? slug : id),
  }));
  if ("query" in route) {
    for (const [name, schema] of Object.entries(route.query))
      parameters.push({ name, in: "query", required: false, schema: jsonSchema(schema, "input") });
  }
  if (dataset)
    parameters.push({
      name: "If-None-Match",
      in: "header",
      required: false,
      schema: { type: "string" },
    });

  const responses: Record<string, unknown> = {
    "200": {
      description: "OK",
      headers: {
        ...headers(route.cacheControl),
        ...(dataset ? etag : {}),
      },
      content: {
        "application/json": {
          schema: route.schema ? { $ref: schemaRef(route.schema) } : { type: "object" },
        },
      },
    },
  };
  if (dataset) {
    responses["304"] = {
      description: "Dataset unchanged and still public.",
      headers: { ...headers("no-cache"), ...etag },
    };
  }
  for (const [status, description] of Object.entries(problems)) {
    if (status === "400" && !parameters.some((p) => p.in === "path" || p.in === "query")) continue;
    if (status === "429" && route.tier === "contract") continue;
    responses[status] = {
      description,
      headers: {
        ...headers("no-store"),
        ...(status === "429" || status === "503" ? retry : {}),
        ...(status === "405"
          ? { Allow: { schema: { type: "string", const: publicMethods } } }
          : {}),
      },
      content: { "application/problem+json": { schema: { $ref: "#/components/schemas/Problem" } } },
    };
  }
  const { operationId, tags, summary, description } = route;
  return { operationId, tags, summary, description, parameters, responses };
}

export function buildOpenApi() {
  const { schemas: generated } = z.toJSONSchema(registry, { io: "output", uri: schemaRef });
  for (const schema of Object.values(generated)) {
    // Embedded schemas share the OpenAPI document's base URI and dialect.
    delete schema.$id;
    delete schema.$schema;
  }
  return {
    openapi: "3.1.0",
    info: { title: "RivalHub Public Data API", version: "v1" },
    servers: [{ url: "/api/public/v1" }],
    paths: Object.fromEntries(routes.map((route) => [route.path, { get: operation(route) }])),
    components: { schemas: generated },
  };
}
