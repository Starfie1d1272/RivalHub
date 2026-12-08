import "server-only";

import { isInstanceSetupPending, isInstanceSetupUnclaimed } from "@/lib/settings/service";

import { isSetupTokenConfigured } from "./session";

/**
 * The web wizard is only the entry point when the deployment issues a one-time
 * token. Without it there is no authorized way into `/setup`, so the legacy
 * `RIVALHUB_OWNER_EMAIL` bootstrap and public registration stay open instead
 * of leaving a fresh instance with no way forward.
 */
export async function shouldGuideToSetup(): Promise<boolean> {
  return isSetupTokenConfigured() && (await isInstanceSetupPending());
}

/** Login is only redirected while no account could possibly exist yet. */
export async function shouldGuideLoginToSetup(): Promise<boolean> {
  return isSetupTokenConfigured() && (await isInstanceSetupUnclaimed());
}
