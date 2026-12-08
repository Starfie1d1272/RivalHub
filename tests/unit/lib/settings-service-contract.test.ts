import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  transaction: vi.fn(),
  row: { value: null as Record<string, unknown> | null },
  updates: [] as Record<string, unknown>[],
  executes: [] as unknown[],
}));

vi.mock("@/db/client", () => ({
  db: {
    select: () => ({
      from: () => ({
        where: () => ({
          limit: async () => (mocks.row.value ? [mocks.row.value] : []),
        }),
      }),
    }),
    transaction: mocks.transaction,
  },
}));
vi.mock("@/lib/observability/server", () => ({
  captureException: vi.fn(),
  logEvent: vi.fn(),
}));

import {
  isServiceGroupManagedByEnv,
  readInstanceSettingsStatus,
  updateInstanceSettings,
} from "@/lib/settings/service";

const ENCRYPTED = {
  algorithm: "aes-256-gcm" as const,
  iv: "aXYxMjM0NTY3ODkw",
  authTag: "YXV0aHRhZ2F1dGh0YWc=",
  ciphertext: "Y2lwaGVydGV4dA==",
};

function useTransaction() {
  mocks.transaction.mockImplementation(async (run: (tx: unknown) => Promise<unknown>) =>
    run({
      update: () => ({
        set: (values: Record<string, unknown>) => ({
          where: async () => {
            mocks.updates.push(values);
          },
        }),
      }),
      execute: async (query: unknown) => {
        mocks.executes.push(query);
        return { rows: [] };
      },
      insert: () => ({ values: async () => undefined }),
    }),
  );
}

beforeEach(() => {
  mocks.row.value = null;
  mocks.updates.length = 0;
  mocks.executes.length = 0;
  vi.clearAllMocks();
  useTransaction();
});

describe("deployment environment takeover anchors", () => {
  it("ignores compose defaults that carry no configuration", () => {
    const composeDefaults = {
      NODE_ENV: "test" as const,
      SMTP_SECURE: "false",
      SMTP_PORT: "465",
      OCR_PROVIDER: "siliconflow",
      SILICONFLOW_MODEL: "Qwen/Qwen3.5-27B",
      SILICONFLOW_API_URL: "https://api.siliconflow.cn/v1/chat/completions",
    };
    expect(isServiceGroupManagedByEnv("smtp", composeDefaults)).toBe(false);
    expect(isServiceGroupManagedByEnv("ocr", composeDefaults)).toBe(false);
  });

  it("takes the whole group over as soon as an anchor variable is set", () => {
    expect(
      isServiceGroupManagedByEnv("smtp", {
        NODE_ENV: "test" as const,
        SMTP_HOST: "smtp.example.com",
      }),
    ).toBe(true);
    expect(
      isServiceGroupManagedByEnv("smtp", {
        NODE_ENV: "test" as const,
        SMTP_FROM: "noreply@example.com",
      }),
    ).toBe(true);
    expect(
      isServiceGroupManagedByEnv("ocr", {
        NODE_ENV: "test" as const,
        SILICONFLOW_API_KEY: "sk-test",
      }),
    ).toBe(true);
  });

  it("reports the environment secret as configured instead of the database cipher", async () => {
    const status = await readInstanceSettingsStatus({
      NODE_ENV: "test" as const,
      SMTP_HOST: "smtp.example.com",
      SMTP_FROM: "noreply@example.com",
      SMTP_PASS: "env-pass",
      SMTP_PORT: "587",
      SMTP_SECURE: "false",
      SILICONFLOW_API_KEY: "sk-env",
    });
    expect(status.smtp.managedByEnv).toBe(true);
    expect(status.smtp.configured).toBe(true);
    expect(status.smtp.pass).toEqual({ configured: true, masked: true });
    expect(status.smtp.port).toBe(587);
    expect(status.smtp.secure).toBe(false);
    expect(status.ocr.managedByEnv).toBe(true);
    expect(status.ocr.apiKey).toEqual({ configured: true, masked: true });
  });

  it("echoes the stored effective SMTP values when the group is not managed", async () => {
    mocks.row.value = {
      setupClaimedAt: null,
      setupCompletedAt: null,
      publicRegistrationEnabled: false,
      smtpConfig: {
        host: "smtp.stored.test",
        port: null,
        secure: true,
        user: "mailer",
        pass: ENCRYPTED,
        from: "noreply@stored.test",
      },
      serviceTestResults: {},
    };
    const status = await readInstanceSettingsStatus({ NODE_ENV: "test" as const });
    expect(status.smtp.managedByEnv).toBe(false);
    expect(status.smtp.port).toBe(465);
    expect(status.smtp.secure).toBe(true);
    expect(status.smtp.user).toBe("mailer");
    expect(status.smtp.pass).toEqual({ configured: true, masked: true });
  });
});

describe("configuration writes", () => {
  it("invalidates the last test result of every service group it changes", async () => {
    await updateInstanceSettings(
      { ocrConfig: { provider: "siliconflow", apiUrl: null, model: null, apiKey: ENCRYPTED } },
      "actor",
    );
    await updateInstanceSettings({ organizationName: "Org" }, "actor");

    expect(mocks.executes).toHaveLength(1);
    expect(JSON.stringify(mocks.executes[0])).toContain("service_test_results");
    expect(mocks.updates).toHaveLength(2);
  });
});
