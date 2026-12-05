"use server";

import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { and, eq, isNull, ne, sql } from "drizzle-orm";
import { z } from "zod";
import { db, type TxDb } from "@/db/client";
import { authEmailTokens, authPendingSignups, users } from "@/db/schema";
import { ok, fail, type ActionResult } from "@/types/action";
import { ErrorCode } from "@/lib/errors";
import { admitAuthRequest } from "@/lib/auth/admission";
import { authenticationError } from "@/lib/auth/action-error";
import { actionError } from "@/lib/action-utils";
import { isPasswordPolicySatisfied, PASSWORD_POLICY_MESSAGE } from "@/lib/config/auth-config";
import { normalizeEmail } from "@/lib/utils/email";
import { safeLocalRedirect } from "@/lib/auth/redirect";
import { withRegistrationReturnPath } from "@/lib/registrations/return-path";
import { requireAuth, createUserSession, destroyUserSession } from "@/lib/auth/session";
import { beginAuthentication } from "@/lib/auth/session-registry";
import { authenticateCredentialInTx, readCredentialByEmail } from "@/lib/auth/credentials";
import { hashNewPassword, verifyPassword } from "@/lib/auth/password";
import { issueEmailTokenInTx, lockAuthEmail } from "@/lib/auth/email-tokens";
import { sendAuthEmail } from "@/lib/auth/mail";
import { claimAdminInviteInTx } from "@/lib/auth/admin-invites";
import { captureException, logEvent } from "@/lib/observability/server";

const authEmailSchema = z.string().trim().max(320).pipe(z.email());
const invalidEmail = () =>
  fail({
    code: ErrorCode.VALIDATION_FAILED,
    message: "请输入有效的邮箱地址",
  });
const invalidLogin = () =>
  fail({
    code: ErrorCode.UNAUTHORIZED,
    message: "邮箱或密码错误",
  });

export async function loginWithPassword(
  email: string,
  password: string,
): Promise<ActionResult<{ email: string }>> {
  if (!authEmailSchema.safeParse(email).success) return invalidEmail();
  if (typeof password !== "string" || !password) return invalidLogin();
  const normalizedEmail = normalizeEmail(email);
  try {
    await admitAuthRequest(normalizedEmail);
    const startedAt = await beginAuthentication(db);
    const credential = await readCredentialByEmail(db, normalizedEmail);
    const verified = await verifyPassword(
      password,
      credential?.status === "active" ? credential.passwordHash : null,
    );
    if (!verified || !credential) return invalidLogin();
    if (!credential.emailConfirmedAt)
      return fail({
        code: ErrorCode.EMAIL_NOT_CONFIRMED,
        message: "此邮箱尚未验证，请通过找回密码验证邮箱并设置新密码。",
      });

    const user = await db.transaction(async (tx) => {
      await lockAuthEmail(tx, normalizedEmail);
      const current = await readCredentialByEmail(tx, normalizedEmail);
      if (
        !current ||
        current.id !== credential.id ||
        current.passwordHash !== credential.passwordHash
      )
        return null;
      return authenticateCredentialInTx(tx, current, startedAt, "signup_confirmation");
    });
    if (!user) return invalidLogin();
    await createUserSession({ userId: user.id, email: user.email }, startedAt, credential.id);
    return ok({ email: normalizedEmail });
  } catch (error) {
    return authenticationError("loginWithPassword", error);
  }
}

export async function signUp(
  email: string,
  password: string,
  confirmPassword: string,
  turnstileToken?: string,
  next?: string,
): Promise<ActionResult<{ email: string }>> {
  if (!authEmailSchema.safeParse(email).success) return invalidEmail();
  if (typeof password !== "string" || !isPasswordPolicySatisfied(password))
    return fail({ code: ErrorCode.VALIDATION_FAILED, message: PASSWORD_POLICY_MESSAGE });
  if (password !== confirmPassword) {
    return fail({ code: ErrorCode.VALIDATION_FAILED, message: "两次输入的密码不一致" });
  }
  const normalizedEmail = normalizeEmail(email);

  try {
    await admitAuthRequest(normalizedEmail);

    // Turnstile 验证码校验
    const secretKey = process.env.TURNSTILE_SECRET_KEY;
    if (secretKey) {
      if (typeof turnstileToken !== "string" || !turnstileToken) {
        return fail({ code: ErrorCode.VALIDATION_FAILED, message: "请完成验证码校验" });
      }
      try {
        const verifyResult = await fetch(
          "https://challenges.cloudflare.com/turnstile/v0/siteverify",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ secret: secretKey, response: turnstileToken }),
          },
        );
        const verifyData = (await verifyResult.json()) as {
          success: boolean;
          "error-codes"?: string[];
          hostname?: string;
          action?: string;
        };
        if (!verifyData.success) {
          logEvent({
            level: "warn",
            event: "auth.turnstile.rejected",
            scope: "security",
            operation: "signup.turnstile",
            errorClass: "expected",
            safeContext: {
              errorCodes: (verifyData["error-codes"] ?? []).slice(0, 3),
              hostname: verifyData.hostname,
              action: verifyData.action,
            },
          });
          return fail({
            code: ErrorCode.VALIDATION_FAILED,
            message: "验证码校验失败，请刷新后重试",
          });
        }
      } catch (error) {
        captureException("provider.turnstile.failure", error, {
          scope: "provider",
          operation: "turnstile.verify",
          errorClass: "dependency",
          retryable: true,
          safeContext: { provider: "turnstile" },
        });
        return fail({ code: ErrorCode.INTERNAL_ERROR, message: "验证服务暂不可用，请稍后重试" });
      }
    }

    const hash = await hashNewPassword(password);
    const delivery = await db.transaction((tx) =>
      prepareSignupEmailInTx(tx, normalizedEmail, hash),
    );
    queueSignupEmail(normalizedEmail, next, delivery);
    return ok({ email: normalizedEmail });
  } catch (error) {
    return authenticationError("signUp", error);
  }
}

async function prepareSignupEmailInTx(tx: TxDb, email: string, passwordHash?: string) {
  await lockAuthEmail(tx, email);
  if (await readCredentialByEmail(tx, email)) return null;
  const [pending] = await tx
    .select()
    .from(authPendingSignups)
    .where(eq(authPendingSignups.email, email))
    .for("update");
  if (!passwordHash && (!pending || pending.expiresAt <= new Date())) return null;

  const delivery = await issueEmailTokenInTx(tx, { email, purpose: "signup" });
  if (!delivery) return null;

  if (passwordHash) {
    await tx
      .update(authEmailTokens)
      .set({ consumedAt: sql`clock_timestamp()` })
      .where(
        and(
          eq(authEmailTokens.email, email),
          eq(authEmailTokens.purpose, "signup"),
          isNull(authEmailTokens.consumedAt),
          ne(authEmailTokens.id, delivery.id),
        ),
      );
    await tx
      .insert(authPendingSignups)
      .values({ email, passwordHash, expiresAt: delivery.expiresAt })
      .onConflictDoUpdate({
        target: authPendingSignups.email,
        set: { passwordHash, expiresAt: delivery.expiresAt, updatedAt: sql`clock_timestamp()` },
      });
  } else {
    await tx
      .update(authPendingSignups)
      .set({ expiresAt: delivery.expiresAt })
      .where(eq(authPendingSignups.email, email));
  }
  return delivery;
}

function queueSignupEmail(
  email: string,
  next: string | undefined,
  delivery: Awaited<ReturnType<typeof prepareSignupEmailInTx>>,
) {
  if (!delivery) return;
  const target = safeLocalRedirect(next, "");
  after(async () => {
    await sendAuthEmail("signup", email, delivery.token, target ? { next: target } : {});
  });
}

export async function resendSignupConfirmation(
  email: string,
  next?: string,
): Promise<ActionResult<void>> {
  if (!authEmailSchema.safeParse(email).success) return invalidEmail();
  try {
    const normalizedEmail = normalizeEmail(email);
    await admitAuthRequest(normalizedEmail);
    const delivery = await db.transaction((tx) => prepareSignupEmailInTx(tx, normalizedEmail));
    queueSignupEmail(normalizedEmail, next, delivery);
    return ok(undefined);
  } catch (error) {
    return authenticationError("resendSignupConfirmation", error);
  }
}

export async function resendCurrentEmailVerification(
  returnTo?: string | null,
): Promise<ActionResult<void>> {
  try {
    const session = await requireAuth();
    const delivery = await db.transaction(async (tx) => {
      await lockAuthEmail(tx, normalizeEmail(session.email));
      const [user] = await tx
        .select()
        .from(users)
        .where(and(eq(users.id, session.userId), eq(users.status, "active")))
        .for("update");
      if (!user || user.emailVerifiedAt || user.email !== session.email) return null;

      const email = normalizeEmail(user.email);
      const credential = await readCredentialByEmail(tx, email);
      if (credential?.status !== "active" || !credential.emailConfirmedAt) return null;
      return issueEmailTokenInTx(tx, {
        email,
        purpose: "reverify",
        credentialId: credential.id,
        userId: user.id,
      });
    });
    if (!delivery) return ok(undefined);
    const next = returnTo
      ? withRegistrationReturnPath("/settings/education", returnTo)
      : "/settings/education";
    if (!(await sendAuthEmail("reverify", normalizeEmail(session.email), delivery.token, { next })))
      return fail({
        code: ErrorCode.INTERNAL_ERROR,
        message: "验证邮件暂时无法发送，请稍后重试。",
      });
    return ok(undefined);
  } catch (error) {
    return authenticationError("resendCurrentEmailVerification", error);
  }
}

export async function sendPasswordResetEmail(email: string): Promise<ActionResult<undefined>> {
  if (!authEmailSchema.safeParse(email).success) return invalidEmail();
  const normalizedEmail = normalizeEmail(email);
  try {
    await admitAuthRequest(normalizedEmail);
    const delivery = await db.transaction(async (tx) => {
      await lockAuthEmail(tx, normalizedEmail);
      const credential = await readCredentialByEmail(tx, normalizedEmail);
      if (credential?.status !== "active") return null;
      return issueEmailTokenInTx(tx, {
        email: normalizedEmail,
        purpose: "password_reset",
        credentialId: credential.id,
        userId: credential.userId,
      });
    });
    if (delivery)
      after(async () => {
        await sendAuthEmail("password_reset", normalizedEmail, delivery.token);
      });
    return ok(undefined);
  } catch (error) {
    return authenticationError("sendPasswordResetEmail", error);
  }
}

export async function logoutUser(): Promise<ActionResult<undefined>> {
  try {
    await destroyUserSession();
    return ok(undefined);
  } catch (e) {
    return actionError("logoutUser", e);
  }
}

export async function claimInviteCode(code: string): Promise<ActionResult<{ role: string }>> {
  if (!code || code.trim() === "") {
    return fail({ code: ErrorCode.VALIDATION_FAILED, message: "请输入邀请码" });
  }

  const session = await requireAuth();

  try {
    const result = await db.transaction((tx) =>
      claimAdminInviteInTx(tx, {
        code: code.trim(),
        userId: session.userId,
      }),
    );

    // Role/grants are DB-derived; claiming an invite does not reissue a login.

    revalidatePath("/admin");
    return ok({ role: result.role });
  } catch (e) {
    return actionError("claimInviteCode", e);
  }
}
