import { beforeEach, expect, it, vi } from "vitest";
import { randomBytes } from "node:crypto";
import type { SQL } from "drizzle-orm";
import { PgDialect } from "drizzle-orm/pg-core";
import { authEmailTokens } from "@/db/schema";

const mock = vi.hoisted(() => ({
  read: vi.fn(),
  update: vi.fn(),
  where: vi.fn(),
  execute: vi.fn(),
  insert: vi.fn(),
  after: vi.fn(),
  credential: vi.fn(),
  send: vi.fn(),
}));
vi.mock("next/server", () => ({ after: mock.after }));
vi.mock("@/db/client", () => ({
  db: {
    // Registration gating reads instance settings and must fail closed on error.
    select: () => ({ from: () => ({ where: () => ({ limit: async () => [] }) }) }),
    transaction: async (run: (tx: unknown) => unknown) =>
      run({
        select: () => ({ from: () => ({ where: mock.where }) }),
        execute: mock.execute,
        insert: mock.insert,
        update: mock.update,
      }),
  },
}));
vi.mock("@/lib/auth/credentials", () => ({ readCredentialByEmail: mock.credential }));
vi.mock("@/lib/auth/mail", () => ({ sendAuthEmail: mock.send }));
vi.mock("@/lib/auth/session", () => ({}));

import { sendPasswordResetEmail, signUp } from "@/actions/auth";
import { consumeEmailTokenInTx, issueEmailTokenInTx, lockAuthEmail } from "@/lib/auth/email-tokens";
import { db } from "@/db/client";

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("TURNSTILE_SECRET_KEY", "");
});

it("returns the same reset receipt for missing, throttled and eligible credentials", async () => {
  mock.credential.mockResolvedValueOnce(undefined);
  mock.credential.mockResolvedValue({ status: "active", emailConfirmedAt: new Date(), id: "id" });
  mock.where
    .mockResolvedValueOnce([{ sent: 1, coolingDown: true }])
    .mockResolvedValueOnce([{ sent: 0, coolingDown: false }]);
  mock.insert.mockReturnValue({
    values: () => ({ returning: async () => [{ id: "token", expiresAt: new Date() }] }),
  });
  const results = [];
  for (let attempt = 0; attempt < 3; attempt++)
    results.push(await sendPasswordResetEmail("email@example.test"));
  expect(results).toEqual(Array(3).fill({ success: true, data: undefined }));
  expect(mock.after).toHaveBeenCalledOnce();
  expect(mock.send).not.toHaveBeenCalled();
});

it("does not write pending data or send a registration email for an existing address", async () => {
  mock.credential.mockResolvedValue({ status: "active", emailConfirmedAt: new Date() });
  expect(await signUp("Email@example.test", "StrongPassword!9", "StrongPassword!9")).toEqual({
    success: true,
    data: { email: "email@example.test" },
  });
  expect(mock.insert).not.toHaveBeenCalled();
  expect(mock.after).not.toHaveBeenCalled();
});

it.each(["signup", "password_reset", "reverify", "link_identity"] as const)(
  "%s checks the purpose, hashed token, expiry and unconsumed state in its atomic update",
  async (purpose) => {
    const token = randomBytes(32).toString("base64url");
    const row = { email: "email@example.test", tokenHash: "a".repeat(64) };
    const returning = vi.fn().mockResolvedValueOnce([row]).mockResolvedValueOnce([]);
    const predicate = vi.fn<(condition: SQL) => { returning: typeof returning }>(() => ({
      returning,
    }));
    mock.where.mockResolvedValue([row]);
    mock.update.mockReturnValue({ set: () => ({ where: predicate }) });

    const consume = () => db.transaction((tx) => consumeEmailTokenInTx(tx, purpose, token));
    await expect(consume()).resolves.toEqual(row);
    await expect(consume()).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    expect(mock.update).toHaveBeenCalledWith(authEmailTokens);
    const condition = new PgDialect().sqlToQuery(predicate.mock.calls[0]![0]!);
    expect(condition.params).toEqual([purpose, row.tokenHash]);
    expect(condition.sql).toContain('"consumed_at" is null');
    expect(condition.sql).toContain('"expires_at" > clock_timestamp()');
  },
);

it("enforces the hourly limit even after the cooldown", async () => {
  mock.where.mockResolvedValue([{ sent: 5, coolingDown: false }]);
  await expect(
    db.transaction(async (tx) => {
      await lockAuthEmail(tx, "email@example.test");
      return issueEmailTokenInTx(tx, { purpose: "signup", email: "email@example.test" });
    }),
  ).resolves.toBeNull();
  expect(mock.insert).not.toHaveBeenCalled();
});
