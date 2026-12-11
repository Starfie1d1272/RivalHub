import { requireSuperAdmin } from "@/lib/auth/session";
import { AppError, ErrorCode } from "@/lib/errors";
import {
  readBackupPolicyView,
  readLastBackupView,
  readMaintenanceRequestProgress,
  readUpgradePolicyView,
} from "@/lib/maintenance/admin-view";
import { maintenanceRequestPending, readMaintenanceProtocol } from "@/lib/maintenance/protocol";

const HEADERS = { "Cache-Control": "private, no-store", Vary: "Cookie" };

/** Progress facts for the backup / update tab; read-only and DB-free. */
export async function GET(request: Request): Promise<Response> {
  try {
    await requireSuperAdmin();
  } catch (error) {
    const status = error instanceof AppError && error.code === ErrorCode.UNAUTHORIZED ? 401 : 403;
    return Response.json({ error: "需要超级管理员权限。" }, { status, headers: HEADERS });
  }
  const requestId = new URL(request.url).searchParams.get("requestId");
  // Read the queue file before the worker status: the worker publishes
  // currentJob before consuming the file, so this order never observes a
  // request that is already gone without its job or result.
  const requestPending = requestId ? maintenanceRequestPending(requestId) : false;
  const protocol = readMaintenanceProtocol();
  return Response.json(
    {
      available: protocol.available,
      installed: protocol.status?.installed === true,
      notice: protocol.notice ?? null,
      currentJob: protocol.status?.currentJob ?? null,
      lastResult: protocol.status?.lastResult ?? null,
      heartbeatAt: protocol.status?.workerHeartbeatAt ?? null,
      downloads: protocol.downloads ?? [],
      lastBackup: readLastBackupView(protocol.status?.lastBackup),
      backupPolicy: readBackupPolicyView(protocol.status?.backupPolicy),
      upgradePolicy: readUpgradePolicyView(protocol.status?.upgradePolicy),
      request: requestId
        ? readMaintenanceRequestProgress(requestId, protocol, requestPending)
        : null,
    },
    { headers: HEADERS },
  );
}
