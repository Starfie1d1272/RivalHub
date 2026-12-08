import "server-only";

import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import { rm, writeFile } from "node:fs/promises";
import { join } from "node:path";

import { AppError, ErrorCode } from "@/lib/errors";

import { maintenanceStagingDirectory, submitMaintenanceRequest } from "./protocol";
import type { MaintenanceRequest } from "./protocol";

export const BACKUP_RETENTION_MIN_DAYS = 1;
export const BACKUP_RETENTION_MAX_DAYS = 30;
export const UPGRADE_WINDOW_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

export interface R2CredentialsInput {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucket: string;
  objectKeyPrefix?: string;
}

function requireStagingDirectory(env: NodeJS.ProcessEnv): string {
  const directory = maintenanceStagingDirectory(env);
  try {
    mkdirSync(directory, { recursive: true, mode: 0o700 });
  } catch {
    throw new AppError(
      ErrorCode.INTERNAL_ERROR,
      "无法写入宿主机维护暂存目录，请确认维护器已安装。",
    );
  }
  return directory;
}

/**
 * R2 secrets never travel inside the request JSON. They are written as a
 * one-time 0600 staging file and only its name is referenced by the
 * whitelisted request; a request the host never received removes them again.
 */
async function withStagedR2Credentials<T>(
  r2: R2CredentialsInput | null,
  env: NodeJS.ProcessEnv,
  run: (fileName: string | null) => T,
): Promise<T> {
  if (!r2) return run(null);
  const directory = requireStagingDirectory(env);
  const fileName = `backup-${randomUUID()}.r2.json`;
  const filePath = join(directory, fileName);
  await writeFile(filePath, JSON.stringify(r2), { encoding: "utf8", mode: 0o600 });
  try {
    return run(fileName);
  } catch (error) {
    await rm(filePath, { force: true });
    throw error;
  }
}

export function assertMaintenanceWorkerAvailable(available: boolean): void {
  if (!available) {
    throw new AppError(
      ErrorCode.FORBIDDEN,
      "服务器还没有接入维护组件，暂时只能查看状态；请按页面上的命令行指引在服务器上操作。",
    );
  }
}

export function assertRetentionDays(days: number): void {
  if (
    !Number.isSafeInteger(days) ||
    days < BACKUP_RETENTION_MIN_DAYS ||
    days > BACKUP_RETENTION_MAX_DAYS
  ) {
    throw new AppError(
      ErrorCode.VALIDATION_FAILED,
      `备份保留天数需要在 ${BACKUP_RETENTION_MIN_DAYS} 到 ${BACKUP_RETENTION_MAX_DAYS} 天之间。`,
    );
  }
}

export function assertUpgradeWindow(start: string, end: string): void {
  if (!UPGRADE_WINDOW_PATTERN.test(start) || !UPGRADE_WINDOW_PATTERN.test(end)) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, "更新时段需要是 HH:MM 格式。");
  }
  if (start === end) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, "更新时段的开始与结束时间不能相同。");
  }
}

export function assertLocalCopies(copies: number): void {
  if (
    !Number.isSafeInteger(copies) ||
    copies < BACKUP_RETENTION_MIN_DAYS ||
    copies > BACKUP_RETENTION_MAX_DAYS
  ) {
    throw new AppError(
      ErrorCode.VALIDATION_FAILED,
      `本地保留份数需要在 ${BACKUP_RETENTION_MIN_DAYS} 到 ${BACKUP_RETENTION_MAX_DAYS} 之间。`,
    );
  }
}

export async function submitBackupPolicyRequest(input: {
  localCopies: number;
  retentionDays: number;
  r2: R2CredentialsInput | null;
  /** Drop the stored R2 configuration instead of keeping it. */
  clearR2?: boolean;
  env?: NodeJS.ProcessEnv;
}): Promise<MaintenanceRequest> {
  assertLocalCopies(input.localCopies);
  assertRetentionDays(input.retentionDays);
  const env = input.env ?? process.env;
  return withStagedR2Credentials(input.r2, env, (r2CredentialsFile) =>
    submitMaintenanceRequest(
      "configure_backup",
      {
        localCopies: input.localCopies,
        retentionDays: input.retentionDays,
        r2CredentialsFile,
        clearR2: input.clearR2 === true,
      },
      env,
    ),
  );
}

export async function submitR2TestRequest(input: {
  r2: R2CredentialsInput | null;
  env?: NodeJS.ProcessEnv;
}): Promise<MaintenanceRequest> {
  const env = input.env ?? process.env;
  return withStagedR2Credentials(input.r2, env, (r2CredentialsFile) =>
    submitMaintenanceRequest("test_r2", { r2CredentialsFile }, env),
  );
}

export function submitBackupNowRequest(env: NodeJS.ProcessEnv = process.env): MaintenanceRequest {
  return submitMaintenanceRequest("backup_now", { prepareDownload: true }, env);
}

export function submitUpgradeRequest(
  input: { targetTag: string; forceDuringMatch: boolean },
  env: NodeJS.ProcessEnv = process.env,
): MaintenanceRequest {
  return submitMaintenanceRequest(
    "upgrade",
    { targetTag: input.targetTag, forceDuringMatch: input.forceDuringMatch },
    env,
  );
}

export function submitUpgradePolicyRequest(input: {
  enabled: boolean;
  windowStart: string;
  windowEnd: string;
  env?: NodeJS.ProcessEnv;
}): MaintenanceRequest {
  assertUpgradeWindow(input.windowStart, input.windowEnd);
  return submitMaintenanceRequest(
    "configure_upgrade",
    {
      enabled: input.enabled,
      windowStart: input.windowStart,
      windowEnd: input.windowEnd,
      timezone: "Asia/Shanghai",
    },
    input.env ?? process.env,
  );
}
