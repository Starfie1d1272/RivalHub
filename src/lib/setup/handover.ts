import "server-only";

import { eq } from "drizzle-orm";

import { db } from "@/db/client";
import { auditLogs } from "@/db/schema";
import { readMaintenanceProtocol } from "@/lib/maintenance/protocol";

export const RECOVERY_KEY_CLEAR_REQUESTED_ACTION = "instance.setup.recovery_key_clear_requested";

export interface RecoveryHandoverRequirement {
  /** The host still holds a key copy, or has not confirmed dropping it yet. */
  required: boolean;
  /** The administrator already asked the host to drop its copy. */
  requested: boolean;
}

/**
 * A deployment without an installed maintenance worker keeps the skip path: no
 * host-side copy exists, so there is nothing to hand over. Once a worker is
 * installed, finishing is blocked until the host itself reports the staged key
 * is gone and its last clear job succeeded — asking is not the same as cleared.
 */
export async function readRecoveryHandoverRequirement(): Promise<RecoveryHandoverRequirement> {
  const status = readMaintenanceProtocol().status;
  if (status?.installed !== true) return { required: false, requested: false };
  if (!status.pendingSetupKeyPath && !lastKeyClearFailed(status.lastResult)) {
    return { required: false, requested: false };
  }
  const [fact] = await db
    .select({ id: auditLogs.id })
    .from(auditLogs)
    .where(eq(auditLogs.action, RECOVERY_KEY_CLEAR_REQUESTED_ACTION))
    .limit(1);
  return { required: true, requested: Boolean(fact) };
}

function lastKeyClearFailed(lastResult: unknown): boolean {
  if (typeof lastResult !== "object" || lastResult === null) return false;
  const result = lastResult as Record<string, unknown>;
  if (result.action !== "clear_setup_age_key") return false;
  return result.ok === false || result.status === "failed" || result.success === false;
}
