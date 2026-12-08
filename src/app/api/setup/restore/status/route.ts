import { readMaintenanceNotice } from "@/lib/maintenance/protocol";
import { readInstanceSettings } from "@/lib/settings/service";

const NO_STORE_HEADERS = { "Cache-Control": "private, no-store" };

/**
 * Public progress facts for the restore waiting screen. It stays readable
 * after the restore rotates `ADMIN_SESSION_SECRET` and replaces the database,
 * which is exactly when the browser needs to learn that it may log in again.
 */
export async function GET(): Promise<Response> {
  const row = await readInstanceSettings();
  const notice = readMaintenanceNotice();
  return Response.json(
    {
      initialized: Boolean(row?.setupCompletedAt),
      claimed: Boolean(row?.setupClaimedAt),
      maintenance: notice
        ? {
            active: notice.active,
            action: notice.action,
            phase: notice.phase,
            message: notice.message,
            startedAt: notice.startedAt,
          }
        : null,
    },
    { headers: NO_STORE_HEADERS },
  );
}
