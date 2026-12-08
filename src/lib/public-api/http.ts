import "server-only";
import { ZodError } from "zod";
import { resolveClientIp } from "@/lib/http/client-ip";
import { captureException } from "@/lib/observability/server";
import { publicApiInstance } from "./instance";
import { admitPublicRequest } from "./rate-limit";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Expose-Headers": "ETag, Retry-After, Content-Disposition",
};
export const publicMethods = "GET, HEAD, OPTIONS";
const titles = {
  400: "Bad Request",
  404: "Not Found",
  405: "Method Not Allowed",
  429: "Too Many Requests",
  500: "Internal Server Error",
  503: "Service Unavailable",
} as const;

export class PublicApiError extends Error {
  constructor(
    readonly status: keyof typeof titles,
    detail: string,
  ) {
    super(detail);
  }
}

export const notFound = () =>
  new PublicApiError(404, "The requested public resource was not found.");

export function problem(status: keyof typeof titles, detail: string, headers?: HeadersInit) {
  const responseHeaders = new Headers(headers);
  for (const [name, value] of Object.entries(cors)) responseHeaders.set(name, value);
  responseHeaders.set("Cache-Control", "no-store");
  responseHeaders.set("Content-Type", "application/problem+json");
  return Response.json(
    { type: "about:blank", title: titles[status], status, detail },
    {
      status,
      headers: responseHeaders,
    },
  );
}

export function json(data: unknown, cacheControl = "no-cache") {
  return Response.json(data, { headers: { ...cors, "Cache-Control": cacheControl } });
}

export function matchesIfNoneMatch(request: Request, etag: string) {
  const condition = request.headers.get("If-None-Match");
  return Boolean(
    condition &&
    (condition.trim() === "*" ||
      // Entity tags can contain commas inside the quoted opaque value.
      (condition.match(/(?:W\/)?"[^"]*"/g) ?? []).some(
        (tag) => tag.replace(/^W\//, "") === etag.replace(/^W\//, ""),
      )),
  );
}

export function datasetResponse(request: Request, dataset: { body: string; etag: string }) {
  const headers = { ...cors, "Cache-Control": "no-cache", ETag: dataset.etag };
  if (matchesIfNoneMatch(request, dataset.etag))
    return new Response(null, { status: 304, headers });
  return new Response(dataset.body, {
    headers: { ...headers, "Content-Type": "application/json" },
  });
}

export async function archiveResponse(
  request: Request,
  archive: { etag: string; byteSize: number; filename: string },
  readBytes?: () => Promise<Buffer | null>,
) {
  const baseHeaders = { ...cors, "Cache-Control": "no-cache", ETag: archive.etag };
  if (matchesIfNoneMatch(request, archive.etag))
    return new Response(null, { status: 304, headers: baseHeaders });
  const headers = {
    ...baseHeaders,
    "Content-Type": "application/zip",
    "Content-Length": String(archive.byteSize),
    "Content-Disposition": `attachment; filename="${archive.filename}"`,
  };
  if (!readBytes) return new Response(null, { status: 200, headers });
  const bytes = publicResource(await readBytes());
  return new Response(new Uint8Array(bytes), {
    status: 200,
    headers,
  });
}

export function methodNotAllowed() {
  if (!publicApiInstance().enabled) return problem(404, notFound().message);
  return problem(405, "This public resource only supports read requests.", {
    Allow: publicMethods,
  });
}

export function options() {
  if (!publicApiInstance().enabled) return problem(404, notFound().message);
  return new Response(null, {
    status: 204,
    headers: {
      ...cors,
      Allow: publicMethods,
      "Access-Control-Allow-Methods": publicMethods,
      "Access-Control-Allow-Headers": "If-None-Match",
      "Cache-Control": "no-cache",
    },
  });
}

export async function publicGet(
  request: Request,
  read: () => Response | Promise<Response>,
  tier: "regular" | "heavy" | "contract" = "regular",
) {
  try {
    if (!publicApiInstance().enabled) throw notFound();
    if (tier !== "contract") {
      const limit = admitPublicRequest(resolveClientIp(request.headers), tier === "heavy");
      if (limit)
        return problem(limit.status, "Retry after the current rate limit window.", {
          "Retry-After": String(limit.retryAfter),
        });
    }
    return await read();
  } catch (error) {
    if (error instanceof PublicApiError) return problem(error.status, error.message);
    captureException("public_api.read.failed", error, { scope: "public-api", operation: "read" });
    return problem(500, "The public resource could not be loaded.");
  }
}

export function invalidParameters(error: ZodError): never {
  const issue = error.issues[0];
  if (issue?.code === "unrecognized_keys") {
    const keys = issue.keys.map((key) => JSON.stringify(key)).join(", ");
    throw new PublicApiError(400, `Unknown query parameter(s): ${keys}.`);
  }
  const name = issue?.path[0];
  const detail =
    name === undefined
      ? "Invalid request parameters."
      : `Invalid parameter "${String(name)}". ${issue.message}`;
  throw new PublicApiError(400, detail);
}

export function publicResource<T>(resource: T | null | undefined): T {
  if (resource == null) throw notFound();
  return resource;
}
