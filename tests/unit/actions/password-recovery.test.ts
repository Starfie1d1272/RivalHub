import { beforeEach, expect, it, vi } from "vitest";
import { AppError, ErrorCode } from "@/lib/errors";

const mocks = vi.hoisted(() => ({
  read: vi.fn(),
  consume: vi.fn(),
  update: vi.fn(),
  clear: vi.fn(),
  session: vi.fn(),
  transaction: vi.fn(),
  proof: { email: "secondary@example.test", credentialId: "secondary", proofStartedAt: "db-clock" },
  credential: {
    id: "secondary",
    email: "secondary@example.test",
    status: "active",
    emailConfirmedAt: new Date(),
    userId: "canonical",
  },
  tx: {},
}));

vi.mock("@/db/client", () => ({ db: { transaction: mocks.transaction } }));
vi.mock("@/lib/auth/session", () => ({
  getUserSession: mocks.session,
  clearUserSessionCookie: mocks.clear,
}));
vi.mock("@/lib/auth/credentials", () => ({
  readCredentialByEmail: async () => mocks.credential,
  lockCredentialOwnerInTx: async () => "canonical",
  updateCredentialPasswordInTx: mocks.update,
}));
vi.mock("@/lib/auth/email-tokens", () => ({
  readEmailToken: mocks.read,
  consumeEmailTokenInTx: mocks.consume,
}));
vi.mock("@/lib/identity/canonical", () => ({ resolveCanonicalUserId: async () => "canonical" }));
vi.mock("@/lib/auth/session-registry", () => ({ assertAuthenticationFence: async () => {} }));
vi.mock("@/lib/auth/password", () => ({ hashNewPassword: async () => "new-hash" }));

import { resetUserPassword, verifyPasswordRecovery } from "@/actions/password-recovery";

beforeEach(() => {
  vi.resetAllMocks();
  mocks.transaction.mockImplementation(async (run) => run(mocks.tx));
  mocks.read.mockResolvedValue(mocks.proof);
  mocks.consume.mockResolvedValue(mocks.proof);
});

it("checks the reset link without consuming it", async () => {
  expect(await verifyPasswordRecovery("proof")).toEqual({
    success: true,
    data: { email: mocks.proof.email },
  });
  expect(mocks.consume).not.toHaveBeenCalled();
  expect(mocks.transaction).not.toHaveBeenCalled();
});

it("consumes the reset token and writes the password in one transaction before clearing the cookie", async () => {
  expect(await resetUserPassword("proof", "NewPassword!2")).toEqual({
    success: true,
    data: undefined,
  });
  expect(mocks.transaction).toHaveBeenCalledOnce();
  expect(mocks.consume).toHaveBeenCalledWith(mocks.tx, "password_reset", "proof");
  expect(mocks.update).toHaveBeenCalledWith(
    mocks.tx,
    mocks.credential,
    "new-hash",
    "canonical",
    "user.reset_password",
    mocks.credential.emailConfirmedAt,
  );
  expect(mocks.clear.mock.invocationCallOrder[0]).toBeGreaterThan(
    mocks.update.mock.invocationCallOrder[0]!,
  );
});

it("never writes after token rejection or for a different signed-in account", async () => {
  mocks.consume.mockRejectedValueOnce(new AppError(ErrorCode.UNAUTHORIZED, "链接已使用"));
  expect((await resetUserPassword("proof", "NewPassword!2")).success).toBe(false);
  mocks.session.mockResolvedValue({ userId: "different" });
  expect(await resetUserPassword("proof", "NewPassword!2")).toMatchObject({
    success: false,
    error: { code: "FORBIDDEN" },
  });
  expect(mocks.update).not.toHaveBeenCalled();
  expect(mocks.clear).not.toHaveBeenCalled();
});
