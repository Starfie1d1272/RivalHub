import "server-only";

import { randomUUID } from "node:crypto";
import { mkdirSync, statfsSync } from "node:fs";
import { open, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";

import { AppError, ErrorCode } from "@/lib/errors";
import {
  maintenanceStagingDirectory,
  submitMaintenanceRequest,
  type MaintenanceRequest,
} from "@/lib/maintenance/protocol";

/** Browser uploads stay bounded; larger archives belong to R2 pull or the CLI. */
export const RESTORE_ARCHIVE_MAX_BYTES = 2 * 1024 * 1024 * 1024;
/** Headroom the host worker still needs to decrypt and restore the archive. */
export const RESTORE_FREE_SPACE_RESERVE_BYTES = 512 * 1024 * 1024;
const RESTORE_STAGING_FILE = /^restore-[0-9a-f-]{36}\.(?:tar\.age|agekey|r2\.json)$/;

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
  if (Number.isFinite(declared) && declared > 0) {
    const free = freeBytes(directory);
    if (free !== null && free < declared + RESTORE_FREE_SPACE_RESERVE_BYTES) {
      throw new RestoreUploadError(507, "服务器剩余磁盘空间不足，无法接收该备份。");
    }
  }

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
  const agePrivateKey = input.agePrivateKey.trim();
  if (!agePrivateKey) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, "请填写离线恢复私钥。");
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
