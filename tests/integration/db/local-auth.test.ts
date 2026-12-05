import { randomUUID } from "node:crypto";
import { expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  tasks: [] as Array<() => Promise<void>>,
  send: vi.fn(),
  cookie: vi.fn(),
  clear: vi.fn(),
  session: undefined as
    undefined | { userId: string; email: string; credentialId: string; sessionId: string },
}));

vi.mock("next/server", () => ({ after: (task: () => Promise<void>) => state.tasks.push(task) }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth/mail", () => ({ sendAuthEmail: state.send }));
vi.mock("@/lib/auth/session", () => ({
  saveUserSessionCookie: state.cookie,
  clearUserSessionCookie: state.clear,
  getUserSession: async () => state.session,
  requireCredentialSession: async () => state.session,
  requireAuth: async () => state.session,
  createUserSession: vi.fn(),
}));

import { changeUserPassword } from "@/actions/account";
import { confirmEmailVerification } from "@/actions/auth-confirmation";
import {
  resendCurrentEmailVerification,
  resendSignupConfirmation,
  sendPasswordResetEmail,
  signUp,
} from "@/actions/auth";
import { confirmSecondaryEmailIdentity, requestSecondaryEmailIdentity } from "@/actions/identity";
import { resetUserPassword, verifyPasswordRecovery } from "@/actions/password-recovery";
import { hashEmailToken } from "@/lib/auth/email-tokens";
import { verifyPassword } from "@/lib/auth/password";
import { createLocalPool } from "./harness/database";

it("commits four email proofs with their owning changes and rolls back reset on audit failure", async () => {
  vi.stubEnv("NEXT_PUBLIC_AUTH_EMAIL_RESEND_COOLDOWN_SECONDS", "60");
  vi.stubEnv("TURNSTILE_SECRET_KEY", "");
  state.send.mockResolvedValue(true);
  const pool = createLocalPool();
  const id = randomUUID();
  const email = `${id}@local.test`;
  const secondary = `secondary-${email}`;
  const fault = `auth_fault_${id.replaceAll("-", "")}`;

  const deliver = async () => {
    await state.tasks.shift()?.();
    return state.send.mock.lastCall?.[2] as string;
  };
  const tokenRow = async (token: string) =>
    (
      await pool.query(
        "SELECT consumed_at, token_hash FROM auth_email_tokens WHERE token_hash=$1",
        [hashEmailToken(token)],
      )
    ).rows[0];

  try {
    expect((await signUp(email, "Previous!Attempt0", "Previous!Attempt0")).success).toBe(true);
    const originalSignup = await deliver();
    const readPending = async () =>
      (
        await pool.query(
          "SELECT password_hash, expires_at FROM auth_pending_signups WHERE email=$1",
          [email],
        )
      ).rows[0];
    const originalPending = await readPending();

    expect((await signUp(email, "Suppressed!Password0", "Suppressed!Password0")).success).toBe(
      true,
    );
    expect((await resendSignupConfirmation(email)).success).toBe(true);
    expect(state.tasks).toHaveLength(0);
    expect(await readPending()).toEqual(originalPending);
    expect((await tokenRow(originalSignup)).consumed_at).toBeNull();

    await pool.query(
      "UPDATE auth_email_tokens SET created_at=now()-interval '2 hours' WHERE email=$1",
      [email],
    );
    expect((await signUp(email, "Original!Password1", "Original!Password1")).success).toBe(true);
    const signup = await deliver();
    expect((await confirmEmailVerification("signup", originalSignup)).success).toBe(false);
    expect((await pool.query("SELECT id FROM users WHERE email=$1", [email])).rowCount).toBe(0);
    expect(await tokenRow(signup)).toEqual({
      consumed_at: null,
      token_hash: hashEmailToken(signup),
    });

    const attempts = await Promise.all([
      confirmEmailVerification("signup", signup),
      confirmEmailVerification("signup", signup),
    ]);
    expect(attempts.filter((result) => result.success)).toHaveLength(1);
    const [user, sessionId, credentialId] = state.cookie.mock.lastCall!;
    state.session = { ...user, sessionId, credentialId };
    expect(
      (await pool.query("SELECT id FROM application_sessions WHERE id=$1", [sessionId])).rowCount,
    ).toBe(1);
    expect(
      (await pool.query("SELECT id FROM auth_pending_signups WHERE email=$1", [email])).rowCount,
    ).toBe(0);

    await pool.query("UPDATE users SET email_verified_at=NULL WHERE id=$1", [user.userId]);
    await pool.query(
      "UPDATE auth_email_tokens SET created_at=now()-interval '2 hours' WHERE email=$1",
      [email],
    );
    expect((await resendCurrentEmailVerification()).success).toBe(true);
    const reverify = await deliver();
    expect((await confirmEmailVerification("reverify", reverify)).success).toBe(true);
    expect((await confirmEmailVerification("reverify", reverify)).success).toBe(false);

    expect((await requestSecondaryEmailIdentity(secondary)).success).toBe(true);
    const [, , token, link] = state.send.mock.lastCall!;
    expect((await confirmSecondaryEmailIdentity({ requestId: link.request, token })).success).toBe(
      true,
    );
    expect((await confirmSecondaryEmailIdentity({ requestId: link.request, token })).success).toBe(
      false,
    );
    expect(
      (
        await pool.query("SELECT user_id, password_hash FROM auth_credentials WHERE email=$1", [
          secondary,
        ])
      ).rows,
    ).toEqual([{ user_id: user.userId, password_hash: null }]);

    await pool.query(
      "UPDATE auth_email_tokens SET created_at=now()-interval '2 hours' WHERE email=$1",
      [email],
    );
    expect((await sendPasswordResetEmail(email)).success).toBe(true);
    const recovery = await deliver();
    expect((await verifyPasswordRecovery(recovery)).success).toBe(true);
    expect((await tokenRow(recovery)).consumed_at).toBeNull();
    await pool.query(`CREATE FUNCTION ${fault}() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN RAISE EXCEPTION 'synthetic audit error'; END $$`);
    await pool.query(`CREATE TRIGGER ${fault} BEFORE INSERT ON audit_logs FOR EACH ROW
      WHEN (NEW.action = 'user.reset_password') EXECUTE FUNCTION ${fault}()`);
    expect((await resetUserPassword(recovery, "New!Password2")).success).toBe(false);
    expect((await tokenRow(recovery)).consumed_at).toBeNull();
    expect(
      (await pool.query("SELECT id FROM application_sessions WHERE user_id=$1", [user.userId]))
        .rowCount,
    ).toBe(2);
    const readPassword = async () =>
      (await pool.query("SELECT password_hash FROM auth_credentials WHERE id=$1", [credentialId]))
        .rows[0].password_hash;
    expect(await verifyPassword("Original!Password1", await readPassword())).toBe(true);
    expect(state.clear).not.toHaveBeenCalled();
    await pool.query(`DROP TRIGGER ${fault} ON audit_logs`);
    expect((await resetUserPassword(recovery, "New!Password2")).success).toBe(true);
    expect((await resetUserPassword(recovery, "New!Password2")).success).toBe(false);
    expect(
      (await pool.query("SELECT id FROM application_sessions WHERE user_id=$1", [user.userId]))
        .rowCount,
    ).toBe(0);
    expect(await verifyPassword("New!Password2", await readPassword())).toBe(true);

    const reissued = (
      await pool.query(
        "INSERT INTO application_sessions(user_id, expires_at) VALUES ($1, now()+interval '1 hour') RETURNING id",
        [user.userId],
      )
    ).rows[0].id;
    state.session = { ...user, sessionId: reissued, credentialId };
    expect((await changeUserPassword("New!Password2", "Changed!Password3")).success).toBe(true);
    expect(await verifyPassword("Changed!Password3", await readPassword())).toBe(true);
    expect(
      (await pool.query("SELECT id FROM application_sessions WHERE user_id=$1", [user.userId]))
        .rowCount,
    ).toBe(0);
    expect(
      (
        await pool.query(
          "SELECT action FROM audit_logs WHERE actor_id=$1 AND action IN ('user.change_password','user.reset_password') ORDER BY action",
          [user.userId],
        )
      ).rows,
    ).toEqual([{ action: "user.change_password" }, { action: "user.reset_password" }]);
  } finally {
    await pool.query(`DROP TRIGGER IF EXISTS ${fault} ON audit_logs`);
    await pool.query(`DROP FUNCTION IF EXISTS ${fault}()`);
    await pool.end();
    vi.unstubAllEnvs();
  }
});
