import "server-only";

import { eq } from "drizzle-orm";

import { db } from "@/db/client";
import { auditLogs } from "@/db/schema";
import { readMaintenanceProtocol } from "@/lib/maintenance/protocol";

export const RECOVERY_KEY_CLEAR_REQUESTED_ACTION = "instance.setup.recovery_key_clear_requested";

export interface RecoveryHandoverRequirement {
  /** A staged private key exists on the host and must be handed over first. */
  required: boolean;
  /** The administrator already asked the host to drop its copy. */
  requested: boolean;
}

/**
 * The handover is mandatory only when the host actually staged a private key.
 * Deployments without a maintenance worker keep the skip path.
 */
export async function readRecoveryHandoverRequirement(): Promise<RecoveryHandoverRequirement> {
  const protocol = readMaintenanceProtocol();
  const required = Boolean(protocol.available && protocol.status?.pendingSetupKeyPath);
  if (!required) return { required: false, requested: false };
  const [fact] = await db
    .select({ id: auditLogs.id })
    .from(auditLogs)
    .where(eq(auditLogs.action, RECOVERY_KEY_CLEAR_REQUESTED_ACTION))
    .limit(1);
  return { required: true, requested: Boolean(fact) };
}
