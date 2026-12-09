import "server-only";

import { readInstanceSettingsStatus } from "@/lib/settings/service";

import { readRecoveryHandoverRequirement } from "./handover";
import { readPendingRecoveryKey } from "./recovery-key";
import type { SetupWizardState } from "./wizard-state";

export async function readSetupWizardState(): Promise<SetupWizardState> {
  const [status, handover] = await Promise.all([
    readInstanceSettingsStatus(),
    readRecoveryHandoverRequirement(),
  ]);
  const recoveryKey = readPendingRecoveryKey();
  return {
    claimed: status.setup.claimed,
    recoveryKey: {
      downloadable: recoveryKey.status === "ready",
      fingerprint: recoveryKey.status === "ready" ? recoveryKey.fingerprint : null,
      handoverRequired: handover.required,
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
      port: status.smtp.port,
      secure: status.smtp.secure,
      user: status.smtp.user,
      from: status.smtp.from,
    },
  };
}
