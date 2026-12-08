import { readMaintenanceRequestProgress } from "@/lib/maintenance/admin-view";
import { readMaintenanceProtocol } from "@/lib/maintenance/protocol";
import { readInstanceSettings } from "@/lib/settings/service";

const NO_STORE_HEADERS = { "Cache-Control": "private, no-store" };

/**
 * Public progress facts for the restore waiting screen. It stays readable
 * after the restore rotates `ADMIN_SESSION_SECRET` and replaces the database,
 * which is exactly when the browser needs to learn that it may log in again.
 */
export async function GET(request: Request): Promise<Response> {
  const row = await readInstanceSettings();
  const protocol = readMaintenanceProtocol();
  const requestId = new URL(request.url).searchParams.get("requestId");
  return Response.json(
    {
      initialized: Boolean(row?.setupCompletedAt),
      claimed: Boolean(row?.setupClaimedAt),
      maintenance: protocol.notice
        ? {
            active: protocol.notice.active,
            action: protocol.notice.action,
            phase: protocol.notice.phase,
            message: protocol.notice.message,
            startedAt: protocol.notice.startedAt,
          }
        : null,
      request: requestId ? readMaintenanceRequestProgress(requestId, protocol) : null,
    },
    { headers: NO_STORE_HEADERS },
  );
}
