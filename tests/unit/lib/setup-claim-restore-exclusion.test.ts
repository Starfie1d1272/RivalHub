import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  row: { value: null as Record<string, unknown> | null },
  auditFacts: { value: [] as unknown[] },
  protocol: { value: null as unknown },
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
          from: () => ({
            where: () => ({
              limit: async () => (mocks.row.value ? [mocks.row.value] : []),
            }),
          }),
        }),
      }),
  },
}));
vi.mock("@/lib/maintenance/protocol", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/maintenance/protocol")>();
  return { ...actual, readMaintenanceProtocol: () => mocks.protocol.value };
});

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
  };
  mocks.auditFacts.value = [];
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
      agePrivateKey: "AGE-SECRET-KEY-TEST",
    });
    expect(request.action).toBe("restore");
    expect(requestFiles()).toHaveLength(1);
  });

  it("refuses a restore request once the instance is claimed", async () => {
    mocks.row.value = {
      setupClaimedAt: new Date(),
      setupCompletedAt: null,
      setupTokenConsumedAt: null,
    };
    await expect(
      submitRestoreRequestGuarded({
        source: "upload",
        archiveFileName: "restore-00000000-0000-4000-8000-000000000000.tar.age",
        agePrivateKey: "AGE-SECRET-KEY-TEST",
      }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(requestFiles()).toHaveLength(0);
  });

  it("refuses a restore request once initialization is complete", async () => {
    mocks.row.value = {
      setupClaimedAt: new Date(),
      setupCompletedAt: new Date(),
      setupTokenConsumedAt: new Date(),
    };
    await expect(
      submitRestoreRequestGuarded({
        source: "r2",
        agePrivateKey: "AGE-SECRET-KEY-TEST",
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
});

describe("recovery key handover gate", () => {
  it("requires the handover while the host still stages a private key", async () => {
    mocks.protocol.value = {
      available: true,
      status: { pendingSetupKeyPath: "/run/rivalhub-maintenance/state/pending.agekey" },
    };
    await expect(readRecoveryHandoverRequirement()).resolves.toEqual({
      required: true,
      requested: false,
    });
  });

  it("accepts an existing clear request as the handover fact", async () => {
    mocks.protocol.value = {
      available: true,
      status: { pendingSetupKeyPath: "/run/rivalhub-maintenance/state/pending.agekey" },
    };
    mocks.auditFacts.value = [{ id: "audit-1" }];
    await expect(readRecoveryHandoverRequirement()).resolves.toEqual({
      required: true,
      requested: true,
    });
  });

  it("keeps the skip path when no maintenance worker is available", async () => {
    await expect(readRecoveryHandoverRequirement()).resolves.toEqual({
      required: false,
      requested: false,
    });
  });
});
