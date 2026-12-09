/** Client-safe DTO shared by the /setup page and the wizard components. */
export interface SetupWizardState {
  claimed: boolean;
  recoveryKey: {
    downloadable: boolean;
    fingerprint: string | null;
    /** The host still holds a key copy, so finishing must wait until it is cleared. */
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
    port: number | null;
    secure: boolean | null;
    user: string | null;
    from: string | null;
  };
}
