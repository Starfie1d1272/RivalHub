import { beforeEach, expect, it, vi } from "vitest";
import { AppError, ErrorCode } from "@/lib/errors";

const mocks = vi.hoisted(() => ({
  clear: vi.fn(),
  verify: vi.fn(),
  update: vi.fn(),
  readSession: vi.fn(),
  current: undefined as
    undefined | { id: string; status: string; emailConfirmedAt: Date; passwordHash: string },
  tx: {
    select: () => ({ from: () => ({ where: async () => [{ email: "secondary@example.test" }] }) }),
  },
  transaction: vi.fn(),
}));

vi.mock("@/db/client", () => ({ db: { select: mocks.tx.select, transaction: mocks.transaction } }));
vi.mock("@/lib/auth/session", () => ({
  requireCredentialSession: async () => ({
    credentialId: "secondary",
    userId: "canonical",
    sessionId: "session",
  }),
  clearUserSessionCookie: mocks.clear,
}));
vi.mock("@/lib/auth/credentials", () => ({
  lockCredentialOwnerInTx: async () => "canonical",
  readCredentialByEmail: async () => mocks.current,
  updateCredentialPasswordInTx: mocks.update,
}));
vi.mock("@/lib/auth/email-tokens", () => ({ lockAuthEmail: async () => {} }));
vi.mock("@/lib/auth/session-registry", () => ({
  beginAuthentication: async () => "db-clock",
  readApplicationSession: mocks.readSession,
}));
vi.mock("@/lib/auth/password", () => ({
  hashNewPassword: async () => "new-hash",
  verifyPassword: mocks.verify,
}));

import { changeUserPassword } from "@/actions/account";

beforeEach(() => {
  vi.resetAllMocks();
  mocks.current = {
    id: "secondary",
    status: "active",
    emailConfirmedAt: new Date(),
    passwordHash: "old-hash",
  };
  mocks.transaction.mockImplementation(async (run) => run(mocks.tx));
  mocks.readSession.mockResolvedValue({ userId: "canonical" });
  mocks.verify.mockResolvedValue(true);
});

it("checks the login credential and delegates the password write within one transaction, then clears the cookie", async () => {
  expect(await changeUserPassword("OldPassword!1", "NewPassword!2")).toEqual({
    success: true,
    data: undefined,
  });
  expect(mocks.transaction).toHaveBeenCalledOnce();
  expect(mocks.verify).toHaveBeenCalledWith("OldPassword!1", "old-hash");
  expect(mocks.update).toHaveBeenCalledWith(
    mocks.tx,
    mocks.current,
    "new-hash",
    "canonical",
    "user.change_password",
  );
  expect(mocks.clear.mock.invocationCallOrder[0]).toBeGreaterThan(
    mocks.update.mock.invocationCallOrder[0]!,
  );
});

it("leaves the cookie in place when the password transaction rejects", async () => {
  mocks.update.mockRejectedValue(new AppError(ErrorCode.UNAUTHORIZED, "账户状态已变更"));
  expect((await changeUserPassword("OldPassword!1", "NewPassword!2")).success).toBe(false);
  expect(mocks.clear).not.toHaveBeenCalled();
});

it("never writes when the old password fails or the session has already been revoked", async () => {
  mocks.verify.mockResolvedValue(false);
  expect((await changeUserPassword("WrongPassword!", "NewPassword!2")).success).toBe(false);
  mocks.readSession.mockResolvedValue(null);
  mocks.verify.mockResolvedValue(true);
  expect((await changeUserPassword("OldPassword!1", "NewPassword!2")).success).toBe(false);
  expect(mocks.update).not.toHaveBeenCalled();
});
