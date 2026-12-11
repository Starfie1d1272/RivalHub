import "server-only";

import { randomUUID } from "node:crypto";
import { existsSync, readdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export const MAINTENANCE_PROTOCOL_VERSION = 1;
export const MAINTENANCE_ROOT_ENV = "RIVALHUB_MAINTENANCE_ROOT";
export const DEFAULT_MAINTENANCE_ROOT = "/run/rivalhub-maintenance";
export const MAINTENANCE_HEARTBEAT_TIMEOUT_ENV = "RIVALHUB_MAINTENANCE_HEARTBEAT_TIMEOUT_MS";
/** systemd runs the worker as oneshot + timer, so a daily heartbeat is normal. */
export const DEFAULT_MAINTENANCE_HEARTBEAT_TIMEOUT_MS = 26 * 60 * 60 * 1000;
export const MAINTENANCE_REQUEST_MAX_BYTES = 64 * 1024;

export const MAINTENANCE_REQUEST_ACTIONS = [
  "upgrade",
  "configure_upgrade",
  "backup_now",
  "restore",
  "configure_backup",
  "test_r2",
  "clear_setup_age_key",
] as const;

export type MaintenanceRequestAction = (typeof MAINTENANCE_REQUEST_ACTIONS)[number];

export interface MaintenanceNotice {
  active: boolean;
  action: string | null;
  phase: string | null;
  message: string | null;
  startedAt: string | null;
}

export interface MaintenanceWorkerStatus {
  protocolVersion: 1;
  installed: boolean;
  workerHeartbeatAt: string | null;
  currentJob: unknown;
  lastResult: unknown;
  backupPolicy: unknown;
  upgradePolicy: unknown;
  lastBackup: unknown;
  ageKeyFingerprint: string | null;
  pendingSetupKeyPath: string | null;
}

export interface MaintenanceProtocolState {
  available: boolean;
  reason?:
    "not_mounted" | "status_missing" | "not_installed" | "heartbeat_stale" | "invalid_status";
  status?: MaintenanceWorkerStatus;
  notice?: MaintenanceNotice | null;
  downloads?: string[];
}

export interface MaintenanceRequest {
  protocolVersion: 1;
  requestId: string;
  action: MaintenanceRequestAction;
  payload: Record<string, unknown>;
  createdAt: string;
}

function maintenanceRoot(env: NodeJS.ProcessEnv): string {
  return env[MAINTENANCE_ROOT_ENV]?.trim() || DEFAULT_MAINTENANCE_ROOT;
}

/** Read-only host view; the application never writes into this directory. */
export function maintenanceStateDirectory(env: NodeJS.ProcessEnv = process.env): string {
  return join(maintenanceRoot(env), "state");
}

/** Writable staging area for streamed archives and one-time credentials. */
export function maintenanceStagingDirectory(env: NodeJS.ProcessEnv = process.env): string {
  return join(maintenanceRoot(env), "requests", "staging");
}

/** Read-only artefacts the worker offers for browser download. */
export function maintenanceDownloadsDirectory(env: NodeJS.ProcessEnv = process.env): string {
  return join(maintenanceRoot(env), "state", "downloads");
}

function heartbeatTimeoutMs(env: NodeJS.ProcessEnv): number {
  const raw = Number(env[MAINTENANCE_HEARTBEAT_TIMEOUT_ENV]);
  return Number.isSafeInteger(raw) && raw > 0 ? raw : DEFAULT_MAINTENANCE_HEARTBEAT_TIMEOUT_MS;
}

function readJsonFile(path: string): unknown {
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch {
    return null;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function optionalString(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value : null;
}

function readNotice(root: string): MaintenanceNotice | null {
  const raw = readJsonFile(join(root, "public", "maintenance.json"));
  if (!isRecord(raw)) return null;
  return {
    active: raw.active === true,
    action: optionalString(raw.action),
    phase: optionalString(raw.phase),
    message: optionalString(raw.message),
    startedAt: optionalString(raw.startedAt),
  };
}

function readStatus(root: string): MaintenanceWorkerStatus | null {
  const raw = readJsonFile(join(root, "state", "worker-status.json"));
  if (!isRecord(raw) || raw.protocolVersion !== MAINTENANCE_PROTOCOL_VERSION) return null;
  return {
    protocolVersion: MAINTENANCE_PROTOCOL_VERSION,
    installed: raw.installed === true,
    workerHeartbeatAt: optionalString(raw.workerHeartbeatAt),
    currentJob: raw.currentJob ?? null,
    lastResult: raw.lastResult ?? null,
    backupPolicy: raw.backupPolicy ?? null,
    upgradePolicy: raw.upgradePolicy ?? null,
    lastBackup: raw.lastBackup ?? null,
    ageKeyFingerprint: optionalString(raw.ageKeyFingerprint),
    pendingSetupKeyPath: optionalString(raw.pendingSetupKeyPath),
  };
}

function readDownloads(root: string): string[] {
  try {
    return readdirSync(join(root, "state", "downloads"))
      .filter((name) => !name.startsWith("."))
      .sort();
  } catch {
    return [];
  }
}

/**
 * The host maintenance worker owns the three directories; the application only
 * reads the public/state views and writes whitelisted requests. Anything that
 * is not mounted or not healthy degrades to `available: false` so every
 * business flow keeps working without a host worker.
 */
export function readMaintenanceProtocol(
  env: NodeJS.ProcessEnv = process.env,
  now: number = Date.now(),
): MaintenanceProtocolState {
  const root = maintenanceRoot(env);
  if (!existsSync(root)) return { available: false, reason: "not_mounted" };
  const status = readStatus(root);
  if (!status) return { available: false, reason: "status_missing" };
  if (!status.installed) return { available: false, reason: "not_installed", status };
  const heartbeat = status.workerHeartbeatAt ? Date.parse(status.workerHeartbeatAt) : Number.NaN;
  if (!Number.isFinite(heartbeat) || now - heartbeat > heartbeatTimeoutMs(env)) {
    return { available: false, reason: "heartbeat_stale", status };
  }
  return {
    available: true,
    status,
    notice: readNotice(root),
    downloads: readDownloads(root),
  };
}

/** Public maintenance lock. A read failure means "no lock", never "locked". */
export function isMaintenanceLockActive(env: NodeJS.ProcessEnv = process.env): boolean {
  try {
    return existsSync(join(maintenanceRoot(env), "public", "active"));
  } catch {
    return false;
  }
}

export function readMaintenanceNotice(
  env: NodeJS.ProcessEnv = process.env,
): MaintenanceNotice | null {
  try {
    return readNotice(maintenanceRoot(env));
  } catch {
    return null;
  }
}

export function isMaintenanceRequestAction(value: unknown): value is MaintenanceRequestAction {
  return (
    typeof value === "string" && (MAINTENANCE_REQUEST_ACTIONS as readonly string[]).includes(value)
  );
}

const REQUEST_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** Whether the worker has not consumed the request file yet. */
export function maintenanceRequestPending(
  requestId: string,
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  if (!REQUEST_ID_PATTERN.test(requestId)) return false;
  try {
    return existsSync(join(maintenanceRoot(env), "requests", `req-${requestId}.json`));
  } catch {
    return false;
  }
}

export class MaintenanceRequestError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MaintenanceRequestError";
  }
}

/**
 * Atomically publish a whitelisted request for the host worker. The temporary
 * file never uses the `req-` prefix, so the worker cannot observe a partial
 * request, and no path, image or command outside the whitelist is accepted.
 */
export function submitMaintenanceRequest(
  action: MaintenanceRequestAction,
  payload: Record<string, unknown> = {},
  env: NodeJS.ProcessEnv = process.env,
  now: Date = new Date(),
): MaintenanceRequest {
  if (!isMaintenanceRequestAction(action)) {
    throw new MaintenanceRequestError("不支持的宿主机维护指令。");
  }
  if (!isRecord(payload)) {
    throw new MaintenanceRequestError("维护请求载荷必须是对象。");
  }
  const request: MaintenanceRequest = {
    protocolVersion: MAINTENANCE_PROTOCOL_VERSION,
    requestId: randomUUID(),
    action,
    payload,
    createdAt: now.toISOString(),
  };
  const serialized = JSON.stringify(request);
  if (Buffer.byteLength(serialized, "utf8") > MAINTENANCE_REQUEST_MAX_BYTES) {
    throw new MaintenanceRequestError("维护请求体积超出上限。");
  }
  const directory = join(maintenanceRoot(env), "requests");
  const temporaryPath = join(directory, `tmp-${request.requestId}.json`);
  const finalPath = join(directory, `req-${request.requestId}.json`);
  try {
    writeFileSync(temporaryPath, serialized, { encoding: "utf8", mode: 0o600 });
    renameSync(temporaryPath, finalPath);
  } catch (error) {
    throw new MaintenanceRequestError(
      `无法写入宿主机维护请求目录：${error instanceof Error ? error.message : "unknown"}`,
    );
  }
  return request;
}
