import "server-only";

import { readFrozenReleaseIdentity } from "@/lib/release/identity";

import {
  readMaintenanceProtocol,
  type MaintenanceNotice,
  type MaintenanceProtocolState,
} from "./protocol";
import {
  evaluateUpgradeEligibility,
  fetchLatestReleaseManifest,
  resolveReleaseManifestUrl,
  compareSemver,
  type UpgradeEligibility,
} from "./release-manifest";
import { readMaintenanceReadiness, type MaintenanceReadiness } from "./readiness";

export interface BackupPolicyView {
  enabled: boolean | null;
  schedule: string | null;
  /** Rolling copies kept on the host itself. */
  localCopies: number | null;
  /** Retention of the off-site R2 copies. */
  retentionDays: number | null;
  r2Configured: boolean;
  r2Bucket: string | null;
  r2AccountId: string | null;
}

export interface LastBackupView {
  finishedAt: string | null;
  bytes: number | null;
  ok: boolean | null;
  summary: string | null;
}

export interface UpgradePolicyView {
  enabled: boolean | null;
  windowStart: string | null;
  windowEnd: string | null;
}

export interface ReleaseView {
  currentTag: string | null;
  manifestConfigured: boolean;
  /** False when the remote manifest was not reached or not requested. */
  manifestChecked: boolean;
  latestTag: string | null;
  latestImage: string | null;
  upgradeAvailable: boolean | null;
  eligibility: UpgradeEligibility | null;
}

export interface MaintenanceAdminView {
  available: boolean;
  unavailableReason: string | null;
  notice: MaintenanceNotice | null;
  heartbeatAt: string | null;
  ageKeyFingerprint: string | null;
  backupPolicy: BackupPolicyView;
  lastBackup: LastBackupView | null;
  upgradePolicy: UpgradePolicyView;
  downloads: string[];
  readiness: MaintenanceReadiness;
  release: ReleaseView;
  /** Retention-based estimate of the R2 free tier in use; null when unknown. */
  estimatedR2Bytes: number | null;
}

const UNAVAILABLE_REASONS: Record<string, string> = {
  not_mounted: "服务器还没有挂载维护目录。",
  status_missing: "维护组件没有上报运行状态。",
  not_installed: "服务器上还没有安装维护组件。",
  heartbeat_stale: "维护组件最近一次心跳已经过期。",
  invalid_status: "维护组件上报的状态无法识别。",
};

function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function optionalString(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function optionalInteger(value: unknown): number | null {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : null;
}

function optionalBoolean(value: unknown): boolean | null {
  return typeof value === "boolean" ? value : null;
}

export function readBackupPolicyView(policy: unknown): BackupPolicyView {
  const source = record(policy);
  const r2 = record(source?.r2);
  return {
    enabled: optionalBoolean(source?.enabled),
    schedule: optionalString(source?.schedule),
    localCopies: optionalInteger(source?.localCopies),
    retentionDays: optionalInteger(source?.retentionDays),
    r2Configured: Boolean(r2?.bucket && r2?.accountId),
    r2Bucket: optionalString(r2?.bucket),
    r2AccountId: optionalString(r2?.accountId),
  };
}

export function readLastBackupView(lastBackup: unknown): LastBackupView | null {
  const source = record(lastBackup);
  if (!source) return null;
  return {
    finishedAt: optionalString(source.finishedAt ?? source.completedAt),
    bytes: optionalInteger(source.bytes ?? source.sizeBytes),
    ok: optionalBoolean(source.ok ?? source.success),
    summary: optionalString(source.summary ?? source.message),
  };
}

export function readUpgradePolicyView(policy: unknown): UpgradePolicyView {
  const source = record(policy);
  return {
    enabled: optionalBoolean(source?.enabled),
    windowStart: optionalString(source?.windowStart),
    windowEnd: optionalString(source?.windowEnd),
  };
}

async function readReleaseView(
  env: NodeJS.ProcessEnv,
  includeLatestRelease: boolean,
): Promise<ReleaseView> {
  // The build artefact owns the running version; a mutable host environment
  // must never make the admin view disagree with the deployed image.
  const currentTag = optionalString(readFrozenReleaseIdentity().releaseTag);
  const manifestConfigured = Boolean(resolveReleaseManifestUrl(env));
  if (!includeLatestRelease || !manifestConfigured) {
    return {
      currentTag,
      manifestConfigured,
      manifestChecked: false,
      latestTag: null,
      latestImage: null,
      upgradeAvailable: null,
      eligibility: null,
    };
  }
  const manifest = await fetchLatestReleaseManifest(env, { allowMirrors: true });
  if (!manifest) {
    return {
      currentTag,
      manifestConfigured,
      manifestChecked: false,
      latestTag: null,
      latestImage: null,
      upgradeAvailable: null,
      eligibility: null,
    };
  }
  const eligibility = currentTag ? evaluateUpgradeEligibility(currentTag, manifest) : null;
  const comparison = currentTag ? compareSemver(currentTag, manifest.tag) : null;
  return {
    currentTag,
    manifestConfigured: true,
    manifestChecked: true,
    latestTag: manifest.tag,
    latestImage: manifest.image,
    upgradeAvailable: comparison === null ? null : comparison < 0,
    eligibility,
  };
}

export async function readLatestReleaseView(
  env: NodeJS.ProcessEnv = process.env,
): Promise<ReleaseView> {
  return readReleaseView(env, true);
}

export interface MaintenanceAdminViewOptions {
  /**
   * The remote manifest call is slow and uncached; only the tab that renders
   * release information pays for it.
   */
  includeLatestRelease?: boolean;
}

export async function readMaintenanceAdminView(
  env: NodeJS.ProcessEnv = process.env,
  options: MaintenanceAdminViewOptions = {},
): Promise<MaintenanceAdminView> {
  const protocol: MaintenanceProtocolState = readMaintenanceProtocol(env);
  const [readiness, release] = await Promise.all([
    readMaintenanceReadiness().catch(() => null),
    readReleaseView(env, options.includeLatestRelease ?? true),
  ]);
  const backupPolicy = readBackupPolicyView(protocol.status?.backupPolicy);
  const lastBackup = readLastBackupView(protocol.status?.lastBackup);
  const retentionDays = backupPolicy.retentionDays;
  const estimatedR2Bytes =
    backupPolicy.r2Configured && lastBackup?.bytes && retentionDays
      ? lastBackup.bytes * retentionDays
      : null;

  return {
    available: protocol.available,
    unavailableReason: protocol.available
      ? null
      : (UNAVAILABLE_REASONS[protocol.reason ?? ""] ?? "维护组件暂时不可用。"),
    notice: protocol.notice ?? null,
    heartbeatAt: protocol.status?.workerHeartbeatAt ?? null,
    ageKeyFingerprint: protocol.status?.ageKeyFingerprint ?? null,
    backupPolicy,
    lastBackup,
    upgradePolicy: readUpgradePolicyView(protocol.status?.upgradePolicy),
    downloads: protocol.downloads ?? [],
    readiness: readiness ?? {
      maintenanceLockActive: false,
      inProgressMatches: 0,
      activeVetoSessions: 0,
      upcomingMatches: 0,
      activeLiveSessions: 0,
      inFlightSchedulerJobs: 0,
      inFlightMatchAdmissions: 0,
      ready: false,
      drained: false,
    },
    release,
    estimatedR2Bytes,
  };
}

/** Only a plain artefact name inside the read-only downloads directory is served. */
export function isMaintenanceDownloadName(value: unknown): value is string {
  return typeof value === "string" && /^[A-Za-z0-9][A-Za-z0-9._-]{0,180}$/.test(value);
}

export type MaintenanceRequestState = "queued" | "running" | "succeeded" | "failed";

export type MaintenanceSiteState = "unchanged" | "recovered" | "maintenance" | "unknown";

const SITE_STATES: readonly MaintenanceSiteState[] = [
  "unchanged",
  "recovered",
  "maintenance",
  "unknown",
];

export interface MaintenanceRequestProgress {
  state: MaintenanceRequestState;
  detail: string | null;
  phase?: string | null;
  /** Actual site outcome reported by the host; older workers leave it unknown. */
  siteState?: MaintenanceSiteState;
  rawDetail?: string | null;
  trigger?: "manual" | "auto" | null;
  finishedAt?: string | null;
}

function requestIdOf(value: unknown): string | null {
  const source = record(value);
  return optionalString(source?.requestId);
}

function siteStateOf(value: unknown): MaintenanceSiteState {
  return SITE_STATES.includes(value as MaintenanceSiteState)
    ? (value as MaintenanceSiteState)
    : "unknown";
}

function triggerOf(value: unknown): "manual" | "auto" | null {
  return value === "manual" || value === "auto" ? value : null;
}

/**
 * The host owns the lifecycle; the application only projects it. A request the
 * worker has not picked up yet stays `queued`, so the UI never mistakes an
 * inactive maintenance lock for a finished job. Once the request file is gone
 * and neither currentJob nor lastResult mentions the request, the host will
 * never report on it again: return null so the UI ends tracking.
 */
export function readMaintenanceRequestProgress(
  requestId: string,
  protocol: MaintenanceProtocolState,
  requestPending = true,
): MaintenanceRequestProgress | null {
  const status = protocol.status;
  if (requestIdOf(status?.currentJob) === requestId) {
    const job = record(status?.currentJob);
    return {
      state: "running",
      detail: optionalString(job?.phase ?? job?.message) ?? protocol.notice?.message ?? null,
      phase: optionalString(job?.phase),
    };
  }
  if (requestIdOf(status?.lastResult) === requestId) {
    const result = record(status?.lastResult);
    const failed = result?.ok === false || result?.status === "failed" || result?.success === false;
    return {
      state: failed ? "failed" : "succeeded",
      detail:
        optionalString(result?.summary ?? result?.message ?? result?.error) ??
        protocol.notice?.message ??
        null,
      phase: optionalString(result?.phase),
      siteState: siteStateOf(result?.siteState),
      rawDetail: optionalString(result?.rawDetail),
      trigger: triggerOf(result?.trigger),
      finishedAt: optionalString(result?.finishedAt),
    };
  }
  if (!requestPending) return null;
  return { state: "queued", detail: protocol.notice?.message ?? null };
}
