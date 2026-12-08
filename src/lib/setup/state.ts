import "server-only";

import { readInstanceSettingsStatus } from "@/lib/settings/service";

import { readPendingRecoveryKey } from "./recovery-key";
import type { SetupWizardState } from "./wizard-state";

export async function readSetupWizardState(): Promise<SetupWizardState> {
  const status = await readInstanceSettingsStatus();
  const recoveryKey = readPendingRecoveryKey();
  return {
    claimed: status.setup.claimed,
    recoveryKey: {
      downloadable: recoveryKey.status === "ready",
      fingerprint: recoveryKey.status === "ready" ? recoveryKey.fingerprint : null,
    },
    brand: {
      name: status.brand.name ?? "",
      shortName: status.brand.shortName ?? "",
      description: status.brand.description ?? "",
      logoAssetId: status.brand.logoAssetId,
      managedByEnv: status.brand.managedByEnv,
    },
    smtp: {
      configured: status.smtp.configured,
      managedByEnv: status.smtp.managedByEnv,
      host: status.smtp.host,
      from: status.smtp.from,
    },
  };
}
