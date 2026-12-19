import "server-only";

import { AppError, ErrorCode } from "@/lib/errors";
import { logEvent } from "@/lib/observability/server";
import {
  readUploaderVersionPolicy,
  UPLOADER_FALLBACK_INSTALL_URL,
  UPLOADER_PRODUCT_ID,
} from "@/lib/production/uploader";

export const UPLOADER_VERSION_HEADER = "x-uploader-version";

const VERSION_PATTERN = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;

type VersionTuple = readonly [number, number, number];

export interface VersionGateDiagnostics {
  operation: string;
  requestId?: string;
  route?: string;
}

export function parseClientVersion(raw: string): VersionTuple | null {
  if (raw.length === 0 || raw.length > 32) return null;
  const match = VERSION_PATTERN.exec(raw);
  if (!match) return null;
  const tuple = [Number(match[1]), Number(match[2]), Number(match[3])] as const;
  return tuple.every(Number.isSafeInteger) ? tuple : null;
}

export function compareClientVersion(a: VersionTuple, b: VersionTuple): number {
  for (let i = 0; i < 3; i++) {
    if (a[i] !== b[i]) return a[i]! < b[i]! ? -1 : 1;
  }
  return 0;
}

/**
 * Resolves the effective minimum Uploader version before entering a DB transaction.
 * Explicit DAK_UPLOADER_MIN_VERSION overrides the remote manifest (for offline/pinned
 * deployments). When unset, reads the public Uploader latest.json policy (cached and
 * fail-open) so multi-school deployments stay aligned without editing .env files.
 */
export async function resolveUploaderMinVersion(
  diagnostics: VersionGateDiagnostics = { operation: "evidence.submit" },
): Promise<string | null> {
  const overrideRaw = process.env.DAK_UPLOADER_MIN_VERSION?.trim() ?? "";
  if (overrideRaw) {
    if (!parseClientVersion(overrideRaw)) {
      logEvent({
        level: "warn",
        event: "dak.uploader.invalid_min_version_config",
        scope: "dak",
        operation: diagnostics.operation,
        requestId: diagnostics.requestId,
        route: diagnostics.route,
        errorClass: "expected",
        safeContext: {
          phase: "validate",
          reason: "invalid_min_version_config",
          clientProduct: UPLOADER_PRODUCT_ID,
        },
      });
      return null;
    }
    return overrideRaw;
  }
  return readUploaderVersionPolicy();
}

/**
 * Online minimum version admission for NEW Evidence submissions from clients
 * reporting X-Uploader-Version.
 *
 * Called only after idempotency/receipt lookup so exact retries and already
 * accepted imports keep working. Missing headers remain allowed so legacy and
 * third-party API clients are never blocked solely for lacking the header.
 */
export function evaluateUploaderVersionGate(
  rawHeader: string | null | undefined,
  diagnostics: VersionGateDiagnostics = { operation: "evidence.submit" },
  resolvedMinVersion?: string | null,
): AppError | null {
  const minRaw =
    resolvedMinVersion !== undefined
      ? (resolvedMinVersion?.trim() ?? "")
      : (process.env.DAK_UPLOADER_MIN_VERSION?.trim() ?? "");
  if (!minRaw) return null;

  const minVersion = parseClientVersion(minRaw);
  if (!minVersion) {
    logEvent({
      level: "warn",
      event: "dak.uploader.invalid_min_version_config",
      scope: "dak",
      operation: diagnostics.operation,
      requestId: diagnostics.requestId,
      route: diagnostics.route,
      errorClass: "expected",
      safeContext: {
        phase: "validate",
        reason: "invalid_min_version_config",
        clientProduct: UPLOADER_PRODUCT_ID,
      },
    });
    return null;
  }

  const clientRaw = rawHeader?.trim() ?? "";
  if (!clientRaw) return null;

  const clientVersion = parseClientVersion(clientRaw);
  if (!clientVersion) {
    logEvent({
      level: "warn",
      event: "dak.uploader.invalid_version_header",
      scope: "dak",
      operation: diagnostics.operation,
      requestId: diagnostics.requestId,
      route: diagnostics.route,
      errorClass: "expected",
      safeContext: {
        phase: "validate",
        reason: "invalid_version_header",
        clientProduct: UPLOADER_PRODUCT_ID,
        clientVersion: "invalid",
        minVersion: minRaw,
      },
    });
    return null;
  }

  if (compareClientVersion(clientVersion, minVersion) >= 0) return null;

  logEvent({
    level: "warn",
    event: "dak.uploader.update_required",
    scope: "dak",
    operation: diagnostics.operation,
    requestId: diagnostics.requestId,
    route: diagnostics.route,
    errorClass: "expected",
    errorCode: ErrorCode.CLIENT_UPDATE_REQUIRED,
    safeContext: {
      httpStatus: 409,
      phase: "validate",
      clientProduct: UPLOADER_PRODUCT_ID,
      clientVersion: clientRaw,
      minVersion: minRaw,
    },
  });

  return new AppError(
    ErrorCode.CLIENT_UPDATE_REQUIRED,
    `当前 RivalHub Demo Uploader 版本（${clientRaw}）低于最低支持版本（${minRaw}），请更新后继续提交。`,
    {
      product: UPLOADER_PRODUCT_ID,
      currentVersion: clientRaw,
      minimumVersion: minRaw,
      installUrl: UPLOADER_FALLBACK_INSTALL_URL,
    },
  );
}
