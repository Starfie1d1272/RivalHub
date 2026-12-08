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
