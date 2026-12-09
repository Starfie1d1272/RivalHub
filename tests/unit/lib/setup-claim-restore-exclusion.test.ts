import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { instanceSettings, users } from "@/db/schema";

const mocks = vi.hoisted(() => ({
  row: { value: null as Record<string, unknown> | null },
  auditFacts: { value: [] as unknown[] },
  protocol: { value: null as unknown },
  updates: [] as Record<string, unknown>[],
  credential: vi.fn(),
  superAdmins: { value: [] as unknown[] },
}));

vi.mock("@/db/client", () => ({
  db: {
    // Top-level selects in this suite only read audit facts.
    select: () => ({
      from: () => ({
        where: () => ({
          limit: async () => mocks.auditFacts.value,
        }),
      }),
    }),
    transaction: async (run: (tx: unknown) => Promise<unknown>) =>
      run({
        execute: async () => ({ rows: [] }),
        select: () => ({
          from: (table: unknown) => ({
            where: () => ({
              limit: async () => {
                if (table === users) return mocks.superAdmins.value;
                if (table === instanceSettings) return mocks.row.value ? [mocks.row.value] : [];
                return [];
              },
            }),
          }),
        }),
        update: () => ({
          set: (values: Record<string, unknown>) => ({
            where: () => {
              const apply = () => {
                mocks.updates.push(values);
                return [{ id: 1 }];
              };
              return {
                returning: async () => apply(),
                then: (resolve: (value: unknown) => unknown, reject: (error: unknown) => unknown) =>
                  Promise.resolve(apply()).then(resolve, reject),
              };
            },
          }),
        }),
        insert: () => ({ values: async () => undefined }),
      }),
  },
}));
vi.mock("@/lib/maintenance/protocol", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/maintenance/protocol")>();
  return { ...actual, readMaintenanceProtocol: () => mocks.protocol.value };
});
vi.mock("@/lib/auth/credentials", () => ({ readCredentialByEmail: mocks.credential }));
vi.mock("@/lib/auth/password", () => ({ hashNewPassword: async () => "hash" }));
vi.mock("@/lib/auth/session", () => ({ createUserSession: async () => undefined }));
vi.mock("@/lib/auth/session-registry", () => ({ beginAuthentication: async () => new Date() }));
vi.mock("@/lib/auth/email-tokens", () => ({ lockAuthEmail: async () => undefined }));
vi.mock("@/lib/audit/write", () => ({ writeAuditInTx: async () => undefined }));

import { createFirstSuperAdmin } from "@/lib/setup/claim";
import { readRecoveryHandoverRequirement } from "@/lib/setup/handover";
import { submitRestoreRequestGuarded } from "@/lib/setup/restore";

let root: string;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "rivalhub-restore-"));
  process.env.RIVALHUB_MAINTENANCE_ROOT = root;
  mocks.row.value = {
    setupClaimedAt: null,
    setupCompletedAt: null,
    setupTokenConsumedAt: null,
    setupRestoreRequestId: null,
  };
  mocks.auditFacts.value = [];
  mocks.superAdmins.value = [];
  mocks.updates.length = 0;
  mocks.credential.mockResolvedValue(undefined);
  mocks.protocol.value = { available: false, reason: "not_mounted" };
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
  delete process.env.RIVALHUB_MAINTENANCE_ROOT;
});

function requestFiles(): string[] {
  try {
    return readdirSync(join(root, "requests")).filter((name) => name.startsWith("req-"));
  } catch {
    return [];
  }
}

describe("restore and claim are mutually exclusive", () => {
  it("accepts a restore request while the instance is still unclaimed", async () => {
    const request = await submitRestoreRequestGuarded({
      source: "upload",
      archiveFileName: "restore-00000000-0000-4000-8000-000000000000.tar.age",
      agePrivateKey: "AGE-SECRET-KEY-1QQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQ",
    });
    expect(request.action).toBe("restore");
    expect(requestFiles()).toHaveLength(1);
    expect(mocks.updates).toEqual([
      expect.objectContaining({ setupRestoreRequestId: request.requestId }),
    ]);
  });

  it("refuses a restore request once the instance is claimed", async () => {
    mocks.row.value = {
      setupClaimedAt: new Date(),
      setupCompletedAt: null,
      setupTokenConsumedAt: null,
      setupRestoreRequestId: null,
    };
    await expect(
      submitRestoreRequestGuarded({
        source: "upload",
        archiveFileName: "restore-00000000-0000-4000-8000-000000000000.tar.age",
        agePrivateKey: "AGE-SECRET-KEY-1QQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQ",
      }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(requestFiles()).toHaveLength(0);
  });

  it("refuses a restore request once initialization is complete", async () => {
    mocks.row.value = {
      setupClaimedAt: new Date(),
      setupCompletedAt: new Date(),
      setupTokenConsumedAt: new Date(),
      setupRestoreRequestId: null,
    };
    await expect(
      submitRestoreRequestGuarded({
        source: "r2",
        agePrivateKey: "AGE-SECRET-KEY-1QQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQ",
        r2: {
          accountId: "acct",
          accessKeyId: "key",
          secretAccessKey: "secret",
          bucket: "bucket",
          objectKey: "backup.tar.age",
        },
      }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(requestFiles()).toHaveLength(0);
  });

  it("refuses a second restore request while the first one is still in flight", async () => {
    mocks.row.value = {
      setupClaimedAt: null,
      setupCompletedAt: null,
      setupTokenConsumedAt: null,
      setupRestoreRequestId: "req-in-flight",
    };
    await expect(
      submitRestoreRequestGuarded({
        source: "upload",
        archiveFileName: "restore-00000000-0000-4000-8000-000000000000.tar.age",
        agePrivateKey: "AGE-SECRET-KEY-1QQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQ",
      }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(requestFiles()).toHaveLength(0);
  });

  it("releases a failed occupancy so the restore can be submitted again", async () => {
    mocks.row.value = {
      setupClaimedAt: null,
      setupCompletedAt: null,
      setupTokenConsumedAt: null,
      setupRestoreRequestId: "req-failed",
    };
    mocks.protocol.value = {
      available: true,
      status: { lastResult: { requestId: "req-failed", ok: false } },
    };

    const request = await submitRestoreRequestGuarded({
      source: "upload",
      archiveFileName: "restore-00000000-0000-4000-8000-000000000000.tar.age",
      agePrivateKey: "AGE-SECRET-KEY-1QQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQ",
    });

    expect(request.requestId).not.toBe("req-failed");
    expect(mocks.updates).toEqual([
      expect.objectContaining({ setupRestoreRequestId: request.requestId }),
    ]);
  });

  it("releases the occupancy when the administrator explicitly retries", async () => {
    mocks.row.value = {
      setupClaimedAt: null,
      setupCompletedAt: null,
      setupTokenConsumedAt: null,
      setupRestoreRequestId: "req-in-flight",
    };

    const request = await submitRestoreRequestGuarded({
      source: "upload",
      archiveFileName: "restore-00000000-0000-4000-8000-000000000000.tar.age",
      agePrivateKey: "AGE-SECRET-KEY-1QQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQ",
      retry: true,
    });

    expect(mocks.updates).toEqual([
      expect.objectContaining({ setupRestoreRequestId: request.requestId }),
    ]);
  });

  it("refuses a retry while the host is still executing a restore job", async () => {
    mocks.row.value = {
      setupClaimedAt: null,
      setupCompletedAt: null,
      setupTokenConsumedAt: null,
      setupRestoreRequestId: "req-in-flight",
    };
    mocks.protocol.value = {
      available: true,
      status: { currentJob: { action: "restore", requestId: "req-in-flight" } },
    };

    await expect(
      submitRestoreRequestGuarded({
        source: "upload",
        archiveFileName: "restore-00000000-0000-4000-8000-000000000000.tar.age",
        agePrivateKey: "AGE-SECRET-KEY-1QQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQ",
        retry: true,
      }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(requestFiles()).toHaveLength(0);
  });

  it("refuses to claim the instance while a restore request holds the branch", async () => {
    mocks.row.value = {
      setupClaimedAt: null,
      setupCompletedAt: null,
      setupTokenConsumedAt: null,
      setupRestoreRequestId: "req-in-flight",
    };

    await expect(
      createFirstSuperAdmin({ email: "admin@example.test", password: "StrongPassword!9" }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("allows the claim once the restore occupancy is gone", async () => {
    await expect(
      createFirstSuperAdmin({ email: "admin@example.test", password: "StrongPassword!9" }),
    ).resolves.toMatchObject({ email: "admin@example.test" });
  });
});

describe("recovery key handover gate", () => {
  it("requires the handover while the host still stages a private key", async () => {
    mocks.protocol.value = {
      available: true,
      status: {
        installed: true,
        pendingSetupKeyPath: "/run/rivalhub-maintenance/state/pending.agekey",
      },
    };
    await expect(readRecoveryHandoverRequirement()).resolves.toEqual({
      required: true,
      requested: false,
    });
  });

  it("keeps requiring the handover after the request until the host clears the key", async () => {
    mocks.protocol.value = {
      available: true,
      status: {
        installed: true,
        pendingSetupKeyPath: "/run/rivalhub-maintenance/state/pending.agekey",
      },
    };
    mocks.auditFacts.value = [{ id: "audit-1" }];
    await expect(readRecoveryHandoverRequirement()).resolves.toEqual({
      required: true,
      requested: true,
    });
  });

  it("requires the handover while the last clear job has not succeeded", async () => {
    mocks.protocol.value = {
      available: true,
      status: {
        installed: true,
        pendingSetupKeyPath: null,
        lastResult: { action: "clear_setup_age_key", ok: false },
      },
    };
    await expect(readRecoveryHandoverRequirement()).resolves.toEqual({
      required: true,
      requested: false,
    });
  });

  it("releases the gate once the host reports the key is gone", async () => {
    mocks.protocol.value = {
      available: true,
      status: {
        installed: true,
        pendingSetupKeyPath: null,
        lastResult: { action: "clear_setup_age_key", ok: true },
      },
    };
    await expect(readRecoveryHandoverRequirement()).resolves.toEqual({
      required: false,
      requested: false,
    });
  });

  it("keeps the skip path when no maintenance worker is available", async () => {
    await expect(readRecoveryHandoverRequirement()).resolves.toEqual({
      required: false,
      requested: false,
    });
  });

  it("keeps the skip path when the worker is mounted but not installed", async () => {
    mocks.protocol.value = {
      available: false,
      reason: "not_installed",
      status: { installed: false, pendingSetupKeyPath: "/run/pending.agekey" },
    };
    await expect(readRecoveryHandoverRequirement()).resolves.toEqual({
      required: false,
      requested: false,
    });
  });
});
