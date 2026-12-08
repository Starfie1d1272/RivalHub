import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  authorize: vi.fn(),
  revalidate: vi.fn(),
  encrypt: vi.fn(),
  row: { value: null as Record<string, unknown> | null },
  updates: [] as Record<string, unknown>[],
  executes: [] as unknown[],
}));

vi.mock("@/lib/auth/session", () => ({ requireSuperAdmin: mocks.authorize }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidate }));
vi.mock("@/lib/settings/endpoint-guard", () => ({
  assertPublicHttpsEndpoint: vi.fn(async () => undefined),
  assertPublicSmtpHost: vi.fn(async () => undefined),
}));
vi.mock("@/lib/settings/crypto", () => ({
  encryptSecret: mocks.encrypt,
  isConfigMasterKeyAvailable: () => true,
  maskSecret: (value: unknown) => ({ configured: Boolean(value), masked: true as const }),
  isEncryptedSecret: (value: unknown) => Boolean(value),
  decryptSecret: vi.fn(),
  readConfigMasterKey: vi.fn(),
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
    transaction: async (run: (tx: unknown) => Promise<unknown>) =>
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
  },
}));

import {
  saveAdminOcr,
  saveAdminSmtp,
  saveAdminSteam,
  saveAdminTurnstile,
} from "@/actions/admin-settings";

const ENCRYPTED = {
  algorithm: "aes-256-gcm" as const,
  iv: "aXYxMjM0NTY3ODkw",
  authTag: "YXV0aHRhZ2F1dGh0YWc=",
  ciphertext: "Y2lwaGVydGV4dA==",
};
const NEW_ENCRYPTED = { ...ENCRYPTED, ciphertext: "bmV3Y2lwaGVydGV4dA==" };

beforeEach(() => {
  vi.clearAllMocks();
  mocks.updates.length = 0;
  mocks.executes.length = 0;
  mocks.authorize.mockResolvedValue({ userId: "admin-1", email: "admin@example.com" });
  mocks.encrypt.mockReturnValue(NEW_ENCRYPTED);
  mocks.row.value = {
    ocrConfig: {
      provider: "siliconflow",
      apiUrl: "https://api.example.com",
      model: "m",
      apiKey: ENCRYPTED,
    },
    smtpConfig: {
      host: "smtp.example.com",
      port: 465,
      secure: true,
      user: "mailer",
      pass: ENCRYPTED,
      from: "noreply@example.com",
    },
    steamConfig: { apiKey: ENCRYPTED },
    turnstileConfig: { siteKey: "site-key", secretKey: ENCRYPTED },
    serviceTestResults: {
      ocr: { lastTestedAt: null, lastTestStatus: "success", lastTestSummary: "ok" },
    },
  };
});

describe("external service edits keep the stored secret", () => {
  it("keeps the OCR key when the key field is left empty", async () => {
    const result = await saveAdminOcr({
      apiKey: "",
      apiUrl: "https://api.example.com",
      model: "m2",
    });
    expect(result.success).toBe(true);
    expect(mocks.updates[0]?.ocrConfig).toMatchObject({ apiKey: ENCRYPTED, model: "m2" });
    expect(mocks.encrypt).not.toHaveBeenCalled();
  });

  it("keeps the SMTP password and echoes the stored values", async () => {
    const result = await saveAdminSmtp({
      host: "smtp.example.com",
      port: 465,
      secure: true,
      user: "mailer",
      pass: "",
      from: "noreply@example.com",
    });
    expect(result.success).toBe(true);
    expect(mocks.updates[0]?.smtpConfig).toMatchObject({
      pass: ENCRYPTED,
      port: 465,
      user: "mailer",
    });
  });

  it("keeps the Turnstile secret when only the site key changes", async () => {
    const result = await saveAdminTurnstile({ siteKey: "new-site-key", secretKey: "" });
    expect(result.success).toBe(true);
    expect(mocks.updates[0]?.turnstileConfig).toMatchObject({
      siteKey: "new-site-key",
      secretKey: ENCRYPTED,
    });
  });

  it("replaces the secret when a new one is entered", async () => {
    const result = await saveAdminSteam({ apiKey: "fresh-key" });
    expect(result.success).toBe(true);
    expect(mocks.updates[0]?.steamConfig).toMatchObject({ apiKey: NEW_ENCRYPTED });
  });

  it("clears the stored configuration only on an explicit request", async () => {
    const result = await saveAdminSteam({ apiKey: "", clear: true });
    expect(result.success).toBe(true);
    expect(mocks.updates[0]?.steamConfig).toBeNull();
    expect(mocks.encrypt).not.toHaveBeenCalled();
  });

  it("invalidates the previous test result of the edited service", async () => {
    await saveAdminOcr({ apiKey: "", apiUrl: "https://api.example.com" });
    expect(mocks.executes).toHaveLength(1);
    expect(JSON.stringify(mocks.executes[0])).toContain("service_test_results");
  });
});
