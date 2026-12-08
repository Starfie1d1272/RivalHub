import "server-only";

import {
  getCurrentUserAuthorization,
  requireSuperAdmin,
  type CurrentUserAuthorization,
} from "@/lib/auth/session";
import { AppError, ErrorCode } from "@/lib/errors";
import { readInstanceSettings } from "@/lib/settings/service";

import { isSetupSessionAuthorized } from "./session";

export type SetupAccess =
  | { status: "locked" }
  | { status: "unavailable" }
  | { status: "token_required" }
  | { status: "unclaimed" }
  | { status: "admin_required" }
  | { status: "resume"; email: string };

/**
 * `/setup` is a state machine on one durable fact: the instance is unclaimed,
 * claimed by an existing super_admin, or permanently locked.
 */
export async function resolveSetupAccess(): Promise<SetupAccess> {
  const row = await readInstanceSettings();
  if (!row) return { status: "unavailable" };
  if (row.setupCompletedAt) return { status: "locked" };
  if (row.setupClaimedAt) {
    const authorization = await getCurrentUserAuthorization();
    if (authorization?.role === "super_admin") {
      return { status: "resume", email: authorization.email };
    }
    return { status: "admin_required" };
  }
  return (await isSetupSessionAuthorized())
    ? { status: "unclaimed" }
    : { status: "token_required" };
}

/** The restore branch exists only before the first super_admin is created. */
export async function assertRestoreBranchOpen(): Promise<void> {
  const row = await readInstanceSettings();
  if (!row) throw new AppError(ErrorCode.INTERNAL_ERROR, "实例配置暂时不可用。");
  if (row.setupClaimedAt || row.setupCompletedAt) {
    throw new AppError(ErrorCode.FORBIDDEN, "该实例已认领，恢复入口已永久关闭。");
  }
  if (!(await isSetupSessionAuthorized())) {
    throw new AppError(ErrorCode.UNAUTHORIZED, "初始化会话无效，请重新打开一次性初始化链接。");
  }
}

/** Wizard steps after the first super_admin exists and before setup is locked. */
export async function requireSetupAdmin(): Promise<CurrentUserAuthorization> {
  const authorization = await requireSuperAdmin();
  const row = await readInstanceSettings();
  if (!row?.setupClaimedAt) {
    throw new AppError(ErrorCode.FORBIDDEN, "尚未创建管理员账号。");
  }
  if (row.setupCompletedAt) {
    throw new AppError(ErrorCode.FORBIDDEN, "初始化已完成。");
  }
  return authorization;
}
