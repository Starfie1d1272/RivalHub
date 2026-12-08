/** Client-safe DTO shared by the /setup page and the wizard components. */
export interface SetupWizardState {
  claimed: boolean;
  recoveryKey: {
    downloadable: boolean;
    fingerprint: string | null;
    /** A staged host key exists, so the handover must be confirmed before finishing. */
    handoverRequired: boolean;
  };
  brand: {
    name: string;
    shortName: string;
    description: string;
    logoAssetId: string | null;
    managedByEnv: boolean;
  };
  smtp: {
    configured: boolean;
    managedByEnv: boolean;
    host: string | null;
    from: string | null;
  };
}
