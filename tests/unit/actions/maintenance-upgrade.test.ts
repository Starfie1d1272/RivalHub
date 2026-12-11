import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  authorize: vi.fn(),
  revalidate: vi.fn(),
  manifest: vi.fn(),
  readiness: vi.fn(),
  submitUpgrade: vi.fn(),
  submitUpgradePolicy: vi.fn(),
  submitBackupNow: vi.fn(),
  submitBackupPolicy: vi.fn(),
  submitR2Test: vi.fn(),
}));

vi.mock("@/lib/auth/session", () => ({ requireSuperAdmin: mocks.authorize }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidate }));
vi.mock("@/db/client", () => ({
  db: {
    transaction: async (run: (tx: unknown) => Promise<unknown>) =>
      run({ insert: () => ({ values: async () => undefined }) }),
  },
}));
vi.mock("@/lib/maintenance/protocol", () => ({
  readMaintenanceProtocol: () => ({ available: true, status: { installed: true } }),
}));
vi.mock("@/lib/maintenance/readiness", () => ({ readMaintenanceReadiness: mocks.readiness }));
vi.mock("@/lib/maintenance/release-manifest", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/maintenance/release-manifest")>();
  return { ...actual, fetchLatestReleaseManifest: mocks.manifest };
});
vi.mock("@/lib/maintenance/requests", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/maintenance/requests")>();
  return {
    ...actual,
    submitUpgradeRequest: mocks.submitUpgrade,
    submitUpgradePolicyRequest: mocks.submitUpgradePolicy,
    submitBackupNowRequest: mocks.submitBackupNow,
    submitBackupPolicyRequest: mocks.submitBackupPolicy,
    submitR2TestRequest: mocks.submitR2Test,
  };
});

import { requestUpgrade } from "@/actions/maintenance";

function manifest(overrides: Record<string, unknown> = {}) {
  return {
    schemaVersion: 2,
    tag: "v2.30.0",
    commit: "a".repeat(40),
    image: "ghcr.io/starfie1d1272/rivalhub@sha256:" + "b".repeat(64),
    deployBundleUrl: "https://example.com/bundle.tar.gz",
    deployBundleSha256: "c".repeat(64),
    minAutoUpgradeFrom: "v2.29.0",
    backwardCompatibleSince: "v2.29.0",
    upgradeNotice: null,
    ...overrides,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("RIVALHUB_RELEASE_TAG", "v2.29.6");
  mocks.authorize.mockResolvedValue({ userId: "admin-1", email: "admin@example.com" });
  mocks.manifest.mockResolvedValue(manifest());
  mocks.readiness.mockResolvedValue({ ready: true });
  mocks.submitUpgrade.mockReturnValue({ requestId: "req-1" });
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("requestUpgrade re-derives eligibility on the server", () => {
  it("passes the target tag and the forced flag to the host request", async () => {
    await expect(
      requestUpgrade({ targetTag: "v2.30.0", acknowledgeInProgress: false }),
    ).resolves.toEqual({
      success: true,
      data: { requestId: "req-1" },
    });
    expect(mocks.manifest).toHaveBeenCalledWith(process.env, { allowMirrors: false });
    expect(mocks.submitUpgrade).toHaveBeenCalledWith({
      targetTag: "v2.30.0",
      forceDuringMatch: false,
    });
  });

  it("forwards an explicit acknowledgement as a forced upgrade", async () => {
    mocks.readiness.mockResolvedValue({ ready: false });
    await requestUpgrade({ targetTag: "v2.30.0", acknowledgeInProgress: true });
    expect(mocks.submitUpgrade).toHaveBeenCalledWith({
      targetTag: "v2.30.0",
      forceDuringMatch: true,
    });
  });

  it("refuses while matches are running and no acknowledgement was given", async () => {
    mocks.readiness.mockResolvedValue({ ready: false });
    const result = await requestUpgrade({ targetTag: "v2.30.0", acknowledgeInProgress: false });
    expect(result.success).toBe(false);
    expect(mocks.submitUpgrade).not.toHaveBeenCalled();
  });

  it("refuses a target that is not the latest stable release", async () => {
    const result = await requestUpgrade({ targetTag: "v2.29.9", acknowledgeInProgress: false });
    expect(result.success).toBe(false);
    expect(mocks.submitUpgrade).not.toHaveBeenCalled();
  });

  it("refuses a prerelease target", async () => {
    mocks.manifest.mockResolvedValue(manifest({ tag: "v2.30.0-rc.1" }));
    const result = await requestUpgrade({
      targetTag: "v2.30.0-rc.1",
      acknowledgeInProgress: false,
    });
    expect(result.success).toBe(false);
    expect(mocks.submitUpgrade).not.toHaveBeenCalled();
  });

  it("refuses when the current version is below minAutoUpgradeFrom", async () => {
    mocks.manifest.mockResolvedValue(manifest({ minAutoUpgradeFrom: "v2.30.0" }));
    const result = await requestUpgrade({ targetTag: "v2.30.0", acknowledgeInProgress: false });
    expect(result.success).toBe(false);
    expect(mocks.submitUpgrade).not.toHaveBeenCalled();
  });

  it("refuses when the manifest declares no automatic upgrade bound", async () => {
    mocks.manifest.mockResolvedValue(manifest({ minAutoUpgradeFrom: null }));
    const result = await requestUpgrade({ targetTag: "v2.30.0", acknowledgeInProgress: false });
    expect(result.success).toBe(false);
    expect(mocks.submitUpgrade).not.toHaveBeenCalled();
  });
});
