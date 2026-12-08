import "server-only";

import { AppError, ErrorCode } from "@/lib/errors";

import { isMaintenanceLockActive } from "./protocol";

export const MAINTENANCE_ACTIVE_MESSAGE =
  "系统正在执行维护升级，暂时不能开始比赛或 BP，请稍后再试。";

/** New match starts and BP starts are the only writes the host lock must fence. */
export function assertMatchAdmissionAllowed(): void {
  if (isMaintenanceLockActive()) {
    throw new AppError(ErrorCode.MAINTENANCE_ACTIVE, MAINTENANCE_ACTIVE_MESSAGE);
  }
}

let inFlightMatchAdmissions = 0;

/**
 * In-process counter for admissions that are already past the lock check. The
 * host readiness probe uses it so a maintenance window never opens while a
 * start transaction is still committing.
 */
export async function withMatchAdmissionGuard<T>(fn: () => Promise<T>): Promise<T> {
  inFlightMatchAdmissions += 1;
  try {
    return await fn();
  } finally {
    inFlightMatchAdmissions -= 1;
  }
}

export function readInFlightMatchAdmissions(): number {
  return inFlightMatchAdmissions;
}
