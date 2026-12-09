import "server-only";

import { randomUUID } from "node:crypto";
import { mkdirSync, statfsSync } from "node:fs";
import { open, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";

import { eq, sql } from "drizzle-orm";

import { db } from "@/db/client";
import { instanceSettings } from "@/db/schema";
import { AppError, ErrorCode } from "@/lib/errors";
import {
  maintenanceStagingDirectory,
  readMaintenanceProtocol,
  submitMaintenanceRequest,
  type MaintenanceRequest,
} from "@/lib/maintenance/protocol";
import {
  INSTANCE_SETTINGS_ID,
  readInstanceSettingsStrict,
  SETUP_CLAIM_LOCK_KEY,
} from "@/lib/settings/service";

/** Browser uploads stay bounded; larger archives belong to R2 pull or the CLI. */
export const RESTORE_ARCHIVE_MAX_BYTES = 2 * 1024 * 1024 * 1024;
/** Headroom the host worker still needs to decrypt and restore the archive. */
export const RESTORE_FREE_SPACE_RESERVE_BYTES = 512 * 1024 * 1024;
/** Free space is re-checked while streaming; the host may fill up mid-upload. */
export const RESTORE_FREE_SPACE_RECHECK_BYTES = 16 * 1024 * 1024;
const RESTORE_STAGING_FILE = /^restore-[0-9a-f-]{36}\.(?:tar\.age|agekey|r2\.json)$/;
const AGE_SECRET_KEY_LINE = /^AGE-SECRET-KEY-(?:PQ-)?1[0-9A-Z]+$/;

/**
 * Administrators paste either the bare private key or the whole downloaded
 * handover document, so only the key line may reach the host identity file.
 */
export function extractAgeSecretKey(input: string): string | null {
  for (const raw of input.split(/\r?\n/)) {
    const line = raw.trim();
    if (AGE_SECRET_KEY_LINE.test(line)) return line;
  }
  return null;
}

export class RestoreUploadError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "RestoreUploadError";
  }
}

export interface RestoreArchiveReceipt {
  fileName: string;
  bytes: number;
}

export interface RestoreR2Credentials {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucket: string;
  objectKey: string;
}

export interface RestoreSubmission {
  source: "upload" | "r2";
  archiveFileName?: string | null;
  agePrivateKey: string;
  r2?: RestoreR2Credentials | null;
  /** Explicit administrator retry that releases the occupancy of a failed request. */
  retry?: boolean;
}

export function isRestoreStagingFileName(value: unknown): value is string {
  return typeof value === "string" && RESTORE_STAGING_FILE.test(value);
}

function ensureStagingDirectory(env: NodeJS.ProcessEnv): string {
  const directory = maintenanceStagingDirectory(env);
  mkdirSync(directory, { recursive: true, mode: 0o700 });
  return directory;
}

function freeBytes(directory: string): number | null {
  try {
    const stats = statfsSync(directory);
    return Number(stats.bavail) * Number(stats.bsize);
  } catch {
    return null;
  }
}

/**
 * The archive is piped from `request.body` straight to disk: nothing buffers
 * the whole file in memory, the size cap is enforced while streaming, and any
 * abort or failure removes the partial file so no half archive is ever
 * referenced by a restore request.
 */
export async function receiveRestoreArchive(
  request: Request,
  env: NodeJS.ProcessEnv = process.env,
): Promise<RestoreArchiveReceipt> {
  const declared = Number(request.headers.get("content-length") ?? Number.NaN);
  if (Number.isFinite(declared) && declared > RESTORE_ARCHIVE_MAX_BYTES) {
    throw new RestoreUploadError(413, "备份体积超出网页上传上限，请改用 R2 拉取或 CLI 恢复。");
  }

  let directory: string;
  try {
    directory = ensureStagingDirectory(env);
  } catch {
    throw new RestoreUploadError(500, "无法写入宿主机维护暂存目录，请确认维护器已安装。");
  }
  // The reserve is required even without a declared length; a declared size only
  // adds the archive itself on top of it.
  assertFreeSpace(directory, Number.isFinite(declared) && declared > 0 ? declared : 0);

  const body = request.body;
  if (!body) throw new RestoreUploadError(400, "未收到备份内容。");

  const fileName = `restore-${randomUUID()}.tar.age`;
  const filePath = join(directory, fileName);
  let handle: Awaited<ReturnType<typeof open>>;
  try {
    handle = await open(filePath, "wx", 0o600);
  } catch {
    throw new RestoreUploadError(500, "无法写入宿主机维护暂存目录，请确认维护器已安装。");
  }
  let written = 0;
  let checkedAt = 0;
  try {
    const reader = body.getReader();
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        if (!value?.byteLength) continue;
        written += value.byteLength;
        if (written > RESTORE_ARCHIVE_MAX_BYTES) {
          await reader.cancel();
          throw new RestoreUploadError(
            413,
            "备份体积超出网页上传上限，请改用 R2 拉取或 CLI 恢复。",
          );
        }
        await handle.write(value);
        if (written - checkedAt >= RESTORE_FREE_SPACE_RECHECK_BYTES) {
          checkedAt = written;
          assertFreeSpace(directory, 0);
        }
      }
    } finally {
      reader.releaseLock();
    }
    await handle.close();
  } catch (error) {
    await handle.close().catch(() => undefined);
    await rm(filePath, { force: true });
    throw error;
  }

  if (written === 0) {
    await rm(filePath, { force: true });
    throw new RestoreUploadError(400, "未收到备份内容。");
  }
  return { fileName, bytes: written };
}

/** A failed statfs is not evidence of free space; only a proven shortfall aborts. */
function assertFreeSpace(directory: string, additionalBytes: number): void {
  const free = freeBytes(directory);
  if (free !== null && free < additionalBytes + RESTORE_FREE_SPACE_RESERVE_BYTES) {
    throw new RestoreUploadError(507, "服务器剩余磁盘空间不足，无法接收该备份。");
  }
}

/**
 * Secrets never travel inside the request JSON: the private key and any R2
 * credentials are written as one-time 0600 staging files and only their names
 * are referenced by the whitelisted `restore` request.
 */
export async function submitRestoreRequest(
  input: RestoreSubmission,
  env: NodeJS.ProcessEnv = process.env,
): Promise<MaintenanceRequest> {
  const archiveFile = input.source === "upload" ? (input.archiveFileName ?? null) : null;
  if (input.source === "upload" && !isRestoreStagingFileName(archiveFile)) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, "备份文件引用无效，请重新上传。");
  }
  if (input.source === "r2" && !input.r2) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, "请填写完整的 R2 凭据。");
  }
  const agePrivateKey = extractAgeSecretKey(input.agePrivateKey);
  if (!agePrivateKey) {
    throw new AppError(
      ErrorCode.VALIDATION_FAILED,
      "没有找到有效的离线恢复私钥（以 AGE-SECRET-KEY-1 开头的一行）。",
    );
  }

  let directory: string;
  try {
    directory = ensureStagingDirectory(env);
  } catch {
    throw new AppError(
      ErrorCode.INTERNAL_ERROR,
      "无法写入宿主机维护暂存目录，请确认维护器已安装。",
    );
  }
  const ageKeyFile = `restore-${randomUUID()}.agekey`;
  const ageKeyPath = join(directory, ageKeyFile);
  await writeFile(ageKeyPath, `${agePrivateKey}\n`, { encoding: "utf8", mode: 0o600 });

  let r2CredentialsFile: string | null = null;
  let r2CredentialsPath: string | null = null;
  if (input.r2) {
    r2CredentialsFile = `restore-${randomUUID()}.r2.json`;
    r2CredentialsPath = join(directory, r2CredentialsFile);
    await writeFile(r2CredentialsPath, JSON.stringify(input.r2), {
      encoding: "utf8",
      mode: 0o600,
    });
  }

  try {
    return submitMaintenanceRequest(
      "restore",
      { source: input.source, archiveFile, ageKeyFile, r2CredentialsFile },
      env,
    );
  } catch (error) {
    // One-time credential files must not outlive a request the host never received.
    await rm(ageKeyPath, { force: true });
    if (r2CredentialsPath) await rm(r2CredentialsPath, { force: true });
    throw error;
  }
}

/**
 * The restore request and the first super_admin claim are mutually exclusive.
 * Both take the same advisory lock, so a claim that lands first permanently
 * closes this branch before any restore request reaches the host. A submitted
 * request in turn occupies the branch until the host reports it failed or the
 * administrator explicitly retries, so a claim can never race a pending
 * restore.
 */
export async function submitRestoreRequestGuarded(
  input: RestoreSubmission,
  env: NodeJS.ProcessEnv = process.env,
): Promise<MaintenanceRequest> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${SETUP_CLAIM_LOCK_KEY}))`);
    const row = await readInstanceSettingsStrict(tx);
    if (!row) throw new AppError(ErrorCode.INTERNAL_ERROR, "实例配置暂时不可用。");
    if (row.setupClaimedAt || row.setupCompletedAt) {
      throw new AppError(ErrorCode.FORBIDDEN, "该实例已认领，恢复入口已永久关闭。");
    }
    const occupied = row.setupRestoreRequestId;
    if (occupied && !input.retry && !hasRestoreRequestFailed(occupied, env)) {
      throw new AppError(
        ErrorCode.FORBIDDEN,
        "已有恢复请求正在处理，请等待其完成或失败后再重新提交。",
      );
    }
    // A retry replaces the occupancy, so it must never overwrite a restore the
    // host is still executing.
    if (input.retry && hasRestoreJobInFlight(env)) {
      throw new AppError(ErrorCode.FORBIDDEN, "宿主机正在执行恢复任务，请等待其结束后再重新提交。");
    }
    const request = await submitRestoreRequest(input, env);
    await tx
      .update(instanceSettings)
      .set({ setupRestoreRequestId: request.requestId, updatedAt: new Date() })
      .where(eq(instanceSettings.id, INSTANCE_SETTINGS_ID));
    return request;
  });
}

/** Only the host knows whether a request ended; the application reads its projection. */
function hasRestoreRequestFailed(requestId: string, env: NodeJS.ProcessEnv): boolean {
  const lastResult = readMaintenanceProtocol(env).status?.lastResult;
  if (typeof lastResult !== "object" || lastResult === null) return false;
  const result = lastResult as Record<string, unknown>;
  if (result.requestId !== requestId) return false;
  return result.ok === false || result.status === "failed" || result.success === false;
}

/** A running restore job on the host must never be replaced by a retry. */
function hasRestoreJobInFlight(env: NodeJS.ProcessEnv): boolean {
  const currentJob = readMaintenanceProtocol(env).status?.currentJob;
  if (typeof currentJob !== "object" || currentJob === null) return false;
  return (currentJob as Record<string, unknown>).action === "restore";
}
