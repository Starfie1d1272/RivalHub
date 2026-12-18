import "server-only";

import { ErrorCode } from "@/lib/errors";
import { integrationJson } from "@/lib/demo-integration/http";
import { logEvent } from "@/lib/observability/server";
import {
  readUploaderDownloads,
  UPLOADER_FALLBACK_INSTALL_URL,
  UPLOADER_PRODUCT_ID,
} from "@/lib/production/uploader";

export const UPLOADER_VERSION_HEADER = "x-uploader-version";

const SEMVER_PATTERN =
  /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?$/;

interface ParsedSemver {
  major: number;
  minor: number;
  patch: number;
  prerelease: string[];
}

interface VersionGateDiagnostics {
  operation: string;
  phase: string;
  requestId: string;
  route: string;
}

export function parseClientSemver(raw: string): ParsedSemver | null {
  if (raw.length === 0 || raw.length > 64) return null;
  const match = SEMVER_PATTERN.exec(raw);
  if (!match) return null;
  const major = Number(match[1]);
  const minor = Number(match[2]);
  const patch = Number(match[3]);
  if (![major, minor, patch].every(Number.isSafeInteger)) return null;
  const prerelease = match[4] ? match[4].split(".") : [];
  return { major, minor, patch, prerelease };
}

function compareIdentifiers(a: string, b: string): number {
  const aNumeric = /^\d+$/.test(a);
  const bNumeric = /^\d+$/.test(b);
  if (aNumeric && bNumeric) {
    const aNum = Number(a);
    const bNum = Number(b);
    return aNum === bNum ? 0 : aNum < bNum ? -1 : 1;
  }
  if (aNumeric !== bNumeric) return aNumeric ? -1 : 1;
  return a === b ? 0 : a < b ? -1 : 1;
}

export function compareClientSemver(a: ParsedSemver, b: ParsedSemver): number {
  if (a.major !== b.major) return a.major < b.major ? -1 : 1;
  if (a.minor !== b.minor) return a.minor < b.minor ? -1 : 1;
  if (a.patch !== b.patch) return a.patch < b.patch ? -1 : 1;
  if (a.prerelease.length === 0 && b.prerelease.length === 0) return 0;
  if (a.prerelease.length === 0) return 1;
  if (b.prerelease.length === 0) return -1;
  const len = Math.max(a.prerelease.length, b.prerelease.length);
  for (let i = 0; i < len; i++) {
    const left = a.prerelease[i];
    const right = b.prerelease[i];
    if (left === undefined) return -1;
    if (right === undefined) return 1;
    const diff = compareIdentifiers(left, right);
    if (diff !== 0) return diff;
  }
  return 0;
}

/**
 * Optional online minimum version admission for official managed Uploader
 * clients. Disabled by default when DAK_UPLOADER_MIN_VERSION is unset/blank.
 *
 * Requests without X-Uploader-Version remain allowed so legacy clients and
 * third-party API consumers are never rejected solely for lacking the header.
 * The header is compatibility metadata only, never an auth or export proof.
 */
export async function checkUploaderVersionGate(
  request: Request,
  diagnostics: VersionGateDiagnostics,
): Promise<Response | null> {
  const minRaw = process.env.DAK_UPLOADER_MIN_VERSION?.trim() ?? "";
  if (!minRaw) return null;

  const minVersion = parseClientSemver(minRaw);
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

  const clientRaw = request.headers.get(UPLOADER_VERSION_HEADER)?.trim() ?? "";
  if (!clientRaw) return null;

  const clientVersion = parseClientSemver(clientRaw);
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

  if (compareClientSemver(clientVersion, minVersion) >= 0) return null;

  const downloads = await readUploaderDownloads();
  const installUrl = downloads?.windows ?? UPLOADER_FALLBACK_INSTALL_URL;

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

  return integrationJson(
    request,
    {
      error: {
        code: ErrorCode.CLIENT_UPDATE_REQUIRED,
        message: `当前 RivalHub Demo Uploader 版本（${clientRaw}）低于最低支持版本（${minRaw}），请更新后继续提交。`,
        product: UPLOADER_PRODUCT_ID,
        currentVersion: clientRaw,
        minimumVersion: minRaw,
        installUrl,
      },
    },
    { status: 409 },
  );
}
