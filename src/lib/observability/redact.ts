import { safeErrorDigest } from "./error-digest";
import { extractPgError, type PgErrorInfo } from "@/db/errors";

export interface SafeException {
  name?: string;
  message?: string;
  code?: string;
  constraint?: string;
  schema?: string;
  table?: string;
  column?: string;
  stack?: string;
  cause?: SafeException;
}

const MAX_CAUSE_DEPTH = 8;
const MAX_TEXT_LENGTH = 600;
const MAX_STACK_LENGTH = 4_000;
const MAX_CONTEXT_KEYS = 24;
const MAX_ARRAY_ITEMS = 8;

const RUNTIME_NUMERIC_KEYS = new Set([
  "returnedRows",
  "queryMs",
  "unsupported",
  "cgroupCurrentBytes",
  "cgroupPeakBytes",
  "cgroupOom",
  "cgroupOomKill",
  "requests",
  "status200",
  "status304",
  "other",
  "fullBuilds",
  "encodedResponses",
  "encodedBodyBytes",
  "sampledAt",
  "uptimeSeconds",
  "rssBytes",
  "heapUsedBytes",
  "heapTotalBytes",
  "externalBytes",
  "arrayBuffersBytes",
  "heapLimitBytes",
  "constrainedMemoryBytes",
  "eventLoopUtilization",
  "eventLoopDelayP99Ms",
  "eventLoopDelayMaxMs",
  "generation",
  "retiringTotal",
  "failures",
  "totalMs",
  "maxMs",
  "reuse",
  "connect",
  "queued",
  "waitingPeak",
  "waitingTotal",
  "bucketLe0",
  "bucketLe4",
  "bucketGt10",
  "bucketLe1",
  "bucketLe10",
  "bucketLe100",
  "bucketLe1000",
  "bucketGt1000",
  "inFlight",
  "peak",
]);

const SAFE_CONTEXT_KEYS = new Set([
  ...RUNTIME_NUMERIC_KEYS,
  "firstAt",
  "lastAt",
  "scopeHash",
  "receivedCursor",
  "storedCursor",
  "action",
  "attempt",
  "backend",
  "clientProduct",
  "clientVersion",
  "column",
  "connectionState",
  "configuredGraceMs",
  "actualOverdueMs",
  "constraint",
  "count",
  "completionTokens",
  "promptTokens",
  "providerTraceId",
  "imageDigest",
  "configDigest",
  "outputRepeatedChunkPercent",
  "rowCount",
  "emptyNameRows",
  "finishReason",
  "outputChars",
  "outputWhitespacePercent",
  "durationMs",
  "errorClass",
  "errorDigest",
  "errorCodes",
  "errorMessage",
  "errorName",
  "errorStack",
  "environment",
  "hostname",
  "host",
  "httpStatus",
  "imageBytes",
  "importId",
  "jobKey",
  "kind",
  "method",
  "mimeType",
  "minVersion",
  "model",
  "operation",
  "outcome",
  "phase",
  "poolTotal",
  "poolIdle",
  "poolWaiting",
  "poolMax",
  "provider",
  "providerCode",
  "queryOperation",
  "reason",
  "release",
  "renderSource",
  "responseFormat",
  "retryable",
  "routeType",
  "rowIndex",
  "schema",
  "spanKind",
  "stage",
  "status",
  "source",
  "table",
  "workflow",
]);

const SENSITIVE_TEXT_PATTERN =
  /(?:password|passwd|secret|token(?:_hash)?|api[_-]?key|authorization|cookie|set-cookie|session|jwt|bearer|turnstile|evidence|education|verification(?:[_\s-]?code)|cron_secret)/i;
const SQL_TEXT_PATTERN =
  /(?:\$\d+|\b(?:select|insert|update|delete|alter|create|drop)\b(?:\s+|[(`])|(?:query|params?)\s*[:=])/i;

type ErrorObject = object | ((...args: never[]) => unknown);

function isObject(value: unknown): value is ErrorObject {
  return (typeof value === "object" && value !== null) || typeof value === "function";
}

function readProperty(value: ErrorObject, property: string): unknown {
  try {
    return Reflect.get(value, property);
  } catch {
    return undefined;
  }
}

function readString(value: ErrorObject, property: string): string | undefined {
  const candidate = readProperty(value, property);
  return typeof candidate === "string" ? candidate : undefined;
}

export function redactText(value: string, maxLength = MAX_TEXT_LENGTH): string {
  let safe = value
    .replace(/\bsb_secret_[A-Za-z0-9_-]+/g, "[REDACTED_KEY]")
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .trim();
  if (SQL_TEXT_PATTERN.test(safe)) return "[REDACTED]";
  safe = safe
    // URLs can carry credentials in their authority, path, query, or fragment.
    .replace(/\b[a-z][a-z0-9+.-]*:\/\/[^\s<>"']+/gi, (url) => {
      try {
        const parsed = new URL(url);
        return /^https?:$/.test(parsed.protocol)
          ? `${parsed.origin}/[REDACTED_URL_DETAILS]`
          : "[REDACTED_URL]";
      } catch {
        return "[REDACTED_URL]";
      }
    })
    .replace(/data:[^,;\s]+;base64,[A-Za-z0-9+/=]+/gi, "data:[REDACTED]")
    .replace(
      /\b(?:Bearer|Basic)\s+[A-Za-z0-9._~+/=-]+/gi,
      (match) => `${match.split(/\s+/, 1)[0]} [REDACTED]`,
    )
    .replace(
      /([?&](?:password|passwd|secret|token|token_hash|api[_-]?key|key|code)=[^&#\s]*)/gi,
      (match) => {
        const separator = match.slice(0, match.indexOf("=") + 1);
        return `${separator}[REDACTED]`;
      },
    )
    .replace(/\b(?:sk|rk|pk)_[A-Za-z0-9_-]{8,}\b/g, "[REDACTED_KEY]")
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[REDACTED_EMAIL]");
  if (SENSITIVE_TEXT_PATTERN.test(safe)) {
    safe = safe
      .replace(
        /\b(?:education\s+)?(?:verification\s+code|evidence|code)\s*[:=]\s*[^,\s}]+/gi,
        "[REDACTED]",
      )
      .replace(
        /([A-Za-z_-]*(?:password|passwd|secret|token|api[_-]?key|authorization|cookie|session|jwt|turnstile|evidence|education(?:[_-]?(?:evidence|code|verification[_-]?code))?|verification[_-]?code)[A-Za-z_-]*\s*[:=]\s*)[^,\s}]+/gi,
        "$1[REDACTED]",
      );
  }
  return safe.slice(0, maxLength);
}

export function safeCode(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const code = value.trim();
  if (/^(?:sb_secret|sk|rk|pk)_[A-Za-z0-9_-]{8,}$/i.test(code)) return undefined;
  return /^[A-Za-z0-9_.:-]{1,100}$/.test(code) ? code : undefined;
}

export function extractSafeException(
  error: unknown,
  pgInfo: PgErrorInfo | null = extractPgError(error),
): SafeException {
  if (pgInfo) {
    const result: SafeException = { name: "PostgreSQLError" };
    const code = safeCode(pgInfo.code);
    if (code) result.code = code;
    for (const property of ["constraint", "schema", "table", "column"] as const) {
      const value = redactText(pgInfo[property] ?? "", 160);
      if (value) result[property] = value;
    }
    return result;
  }

  const seen = new Set<ErrorObject>();
  let current: unknown = error;
  const result: SafeException = {};
  let previous: SafeException | undefined;

  for (let depth = 0; depth < MAX_CAUSE_DEPTH && isObject(current); depth += 1) {
    if (seen.has(current)) break;
    seen.add(current);

    const entry: SafeException = depth === 0 ? result : {};
    entry.name = redactText(readString(current, "name") ?? "Error", 120);
    const code = safeCode(readString(current, "code"));
    if (code) entry.code = code;
    // Existing adapters consume the first available code as a summary.
    if (!result.code && code) result.code = code;
    const message = readString(current, "message");
    if (message) entry.message = redactText(message);
    // One stack is sufficient; bound the entire diagnostic, not eight stacks.
    if (depth === 0) {
      const stack = readString(current, "stack");
      if (stack) entry.stack = redactText(stack, MAX_STACK_LENGTH);
    }
    if (previous) previous.cause = entry;
    previous = entry;

    current = readProperty(current, "cause");
  }

  return result;
}

export function sanitizeSafeContext(
  context: Record<string, unknown> | undefined,
): Record<string, unknown> {
  if (!context || typeof context !== "object") return {};
  const result: Record<string, unknown> = {};
  let count = 0;
  // Inspect only bounded, allowlisted own data fields. Accessors and hostile
  // proxies must not execute arbitrary work or discard the original failure.
  for (const key of SAFE_CONTEXT_KEYS) {
    if (count >= MAX_CONTEXT_KEYS) break;
    try {
      const descriptor = Object.getOwnPropertyDescriptor(context, key);
      if (!descriptor || !("value" in descriptor)) continue;
      const value = descriptor.value;
      let safeValue: unknown;
      if (RUNTIME_NUMERIC_KEYS.has(key)) {
        safeValue =
          typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : undefined;
      } else if (key === "scopeHash") {
        safeValue = typeof value === "string" && /^[a-f0-9]{16}$/.test(value) ? value : undefined;
      } else if (["firstAt", "lastAt", "receivedCursor", "storedCursor"].includes(key)) {
        safeValue =
          typeof value === "number" && Number.isSafeInteger(value) && value >= 0
            ? value
            : undefined;
      } else if (key === "finishReason") {
        safeValue =
          typeof value === "string" &&
          ["stop", "eos", "length", "content_filter", "tool_calls", "unknown"].includes(value)
            ? value
            : undefined;
      } else if (key === "imageDigest" || key === "configDigest") {
        safeValue = typeof value === "string" && /^[a-f0-9]{64}$/.test(value) ? value : undefined;
      } else if (key === "providerTraceId") {
        safeValue =
          typeof value === "string" && /^ti_[a-zA-Z0-9_-]{8,64}$/.test(value) ? value : undefined;
      } else if (
        [
          "completionTokens",
          "promptTokens",
          "outputChars",
          "outputWhitespacePercent",
          "outputRepeatedChunkPercent",
          "rowCount",
          "emptyNameRows",
        ].includes(key)
      ) {
        const max =
          key === "outputWhitespacePercent" || key === "outputRepeatedChunkPercent"
            ? 100
            : 1_000_000;
        safeValue =
          typeof value === "number" && Number.isSafeInteger(value) && value >= 0 && value <= max
            ? value
            : undefined;
      } else {
        safeValue = key === "errorDigest" ? safeErrorDigest(value) : sanitizeContextValue(value);
      }
      if (safeValue !== undefined) {
        result[key] = safeValue;
        count += 1;
      }
    } catch {
      // Retain the other valid fields if this individual value is unreadable.
    }
  }
  return result;
}

function sanitizeContextValue(value: unknown): string | number | boolean | string[] | undefined {
  if (typeof value === "string") return redactText(value);
  if (typeof value === "number") return Number.isFinite(value) ? value : undefined;
  if (typeof value === "boolean") return value;
  if (Array.isArray(value)) {
    const values = value
      .slice(0, MAX_ARRAY_ITEMS)
      .map((item) => (typeof item === "string" ? redactText(item, 160) : undefined));
    return values.every((item): item is string => item !== undefined) ? values : undefined;
  }
  return undefined;
}
