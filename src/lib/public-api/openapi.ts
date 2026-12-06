import { z } from "zod";
import { publicMethods } from "./http";
import { id, matchQuery, playerStatsQuery, schemas, slug, teamStatsQuery } from "./schemas";

const routes = [
  { path: "/meta", operationId: "getMeta", schema: "Meta" },
  { path: "/seasons", operationId: "listSeasons", schema: "Seasons" },
  { path: "/seasons/{slug}", operationId: "getSeason", schema: "Season" },
  { path: "/seasons/{slug}/teams", operationId: "listSeasonTeams", schema: "Teams" },
  {
    path: "/seasons/{slug}/matches",
    operationId: "listSeasonMatches",
    schema: "Matches",
    query: matchQuery.shape,
  },
  { path: "/matches/{matchId}", operationId: "getMatch", schema: "Match" },
  {
    path: "/seasons/{slug}/stats/players",
    operationId: "listSeasonPlayerStats",
    schema: "PlayerStats",
    query: playerStatsQuery.shape,
  },
  {
    path: "/seasons/{slug}/stats/teams",
    operationId: "listSeasonTeamStats",
    schema: "TeamStats",
    query: teamStatsQuery.shape,
  },
  { path: "/maps/{mapId}/data", operationId: "getMapData", schema: "MapData" },
  { path: "/seasons/{slug}/dataset", operationId: "getSeasonDataset", schema: "Dataset" },
  { path: "/openapi.json", operationId: "getOpenApi", schema: null },
] as const satisfies readonly {
  path: string;
  operationId: string;
  schema: keyof typeof schemas | null;
  query?: Record<string, z.ZodType>;
}[];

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
  const contract = route.schema === null;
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
        ...headers(contract ? "public, max-age=3600" : "no-cache"),
        ...(dataset ? etag : {}),
      },
      content: {
        "application/json": {
          schema: contract ? { type: "object" } : { $ref: `#/components/schemas/${route.schema}` },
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
    if (status === "429" && contract) continue;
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
  return { operationId: route.operationId, parameters, responses };
}

export function buildOpenApi() {
  return {
    openapi: "3.1.0",
    info: { title: "RivalHub Public Data API", version: "v1" },
    servers: [{ url: "/api/public/v1" }],
    paths: Object.fromEntries(routes.map((route) => [route.path, { get: operation(route) }])),
    components: {
      schemas: Object.fromEntries(
        Object.entries(schemas).map(([name, schema]) => [name, jsonSchema(schema)]),
      ),
    },
  };
}
