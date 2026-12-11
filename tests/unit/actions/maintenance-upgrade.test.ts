import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  authorize: vi.fn(),
  revalidate: vi.fn(),
  readiness: vi.fn(),
  submitUpgrade: vi.fn(),
  submitUpgradePolicy: vi.fn(),
  submitBackupNow: vi.fn(),
  submitBackupPolicy: vi.fn(),
  submitR2Test: vi.fn(),
  fetch: vi.fn(),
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

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal("fetch", mocks.fetch);
  vi.stubEnv("RIVALHUB_RELEASE_TAG", "v2.29.6");
  mocks.authorize.mockResolvedValue({ userId: "admin-1", email: "admin@example.com" });
  mocks.readiness.mockResolvedValue({ ready: true });
  mocks.submitUpgrade.mockReturnValue({ requestId: "req-1" });
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("requestUpgrade is a zero-network local gate; the host updater is the authority", () => {
  it("passes the target tag and the forced flag to the host request without any remote call", async () => {
    await expect(
      requestUpgrade({ targetTag: "v2.30.0", acknowledgeInProgress: false }),
    ).resolves.toEqual({
      success: true,
      data: { requestId: "req-1" },
    });
    expect(mocks.fetch).not.toHaveBeenCalled();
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

  it("refuses prerelease and malformed targets", async () => {
    for (const targetTag of ["v2.30.0-rc.1", "2.30.0", "latest", "v2.30"]) {
      const result = await requestUpgrade({ targetTag, acknowledgeInProgress: false });
      expect(result.success).toBe(false);
    }
    expect(mocks.submitUpgrade).not.toHaveBeenCalled();
  });

  it("refuses the same version and downgrades using frozen build identity", async () => {
    vi.stubEnv("RIVALHUB_RELEASE_TAG", "v2.30.0");
    for (const targetTag of ["v2.30.0", "v2.29.9"]) {
      const result = await requestUpgrade({ targetTag, acknowledgeInProgress: false });
      expect(result.success).toBe(false);
    }
    expect(mocks.submitUpgrade).not.toHaveBeenCalled();
  });

  it("refuses when the frozen current version is unknown", async () => {
    vi.stubEnv("RIVALHUB_RELEASE_TAG", "");
    const result = await requestUpgrade({ targetTag: "v2.30.0", acknowledgeInProgress: false });
    expect(result.success).toBe(false);
    expect(mocks.submitUpgrade).not.toHaveBeenCalled();
  });

  it("compares SemVer numerically, not lexicographically", async () => {
    vi.stubEnv("RIVALHUB_RELEASE_TAG", "v2.30.9");
    await expect(
      requestUpgrade({ targetTag: "v2.30.10", acknowledgeInProgress: false }),
    ).resolves.toMatchObject({ success: true });
  });
});
