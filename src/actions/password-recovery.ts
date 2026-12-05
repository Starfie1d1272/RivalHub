"use server";

import { db, type DB } from "@/db/client";
import { failValidation } from "@/lib/action-utils";
import { admitAuthEmail, admitAuthRequest } from "@/lib/auth/admission";
import { authenticationError } from "@/lib/auth/action-error";
import {
  lockCredentialOwnerInTx,
  readCredentialByEmail,
  updateCredentialPasswordInTx,
} from "@/lib/auth/credentials";
import { consumeEmailTokenInTx, invalidEmailToken, readEmailToken } from "@/lib/auth/email-tokens";
import { hashNewPassword } from "@/lib/auth/password";
import { clearUserSessionCookie, getUserSession } from "@/lib/auth/session";
import { assertAuthenticationFence } from "@/lib/auth/session-registry";
import { isPasswordPolicySatisfied, PASSWORD_POLICY_MESSAGE } from "@/lib/config/auth-config";
import { AppError, ErrorCode } from "@/lib/errors";
import { resolveCanonicalUserId } from "@/lib/identity/canonical";
import { ok, type ActionResult } from "@/types/action";

async function readRecoveryCredential(
  database: Pick<DB, "select">,
  proof: Awaited<ReturnType<typeof readEmailToken>>,
) {
  const credential = await readCredentialByEmail(database, proof.email);
  if (credential?.id !== proof.credentialId || credential?.status !== "active")
    throw invalidEmailToken();
  return credential;
}

function assertRecoveryAccount(sessionUserId: string | undefined, credentialUserId: string | null) {
  if (sessionUserId && sessionUserId !== credentialUserId)
    throw new AppError(ErrorCode.FORBIDDEN, "当前登录的账号与找回链接不一致。请先退出当前账号。");
}

export async function verifyPasswordRecovery(
  token: string,
): Promise<ActionResult<{ email: string }>> {
  try {
    const proof = await readEmailToken(db, "password_reset", token);
    const credential = await readRecoveryCredential(db, proof);
    const userId = credential.userId ? await resolveCanonicalUserId(db, credential.userId) : null;
    assertRecoveryAccount((await getUserSession())?.userId, userId);
    if (userId) await assertAuthenticationFence(db, userId, proof.proofStartedAt);
    return ok({ email: credential.email });
  } catch (error) {
    return authenticationError("verifyPasswordRecovery", error);
  }
}

export async function resetUserPassword(
  token: string,
  password: string,
): Promise<ActionResult<void>> {
  if (typeof password !== "string" || !isPasswordPolicySatisfied(password))
    return failValidation(PASSWORD_POLICY_MESSAGE);
  try {
    await admitAuthRequest();
    const proof = await readEmailToken(db, "password_reset", token);
    admitAuthEmail(proof.email);
    const session = await getUserSession();
    const hash = await hashNewPassword(password);
    await db.transaction(async (tx) => {
      const proof = await consumeEmailTokenInTx(tx, "password_reset", token);
      const credential = await readRecoveryCredential(tx, proof);
      const userId = await lockCredentialOwnerInTx(tx, credential, proof.proofStartedAt);
      assertRecoveryAccount(session?.userId, userId);
      await updateCredentialPasswordInTx(
        tx,
        credential,
        hash,
        userId,
        "user.reset_password",
        credential.emailConfirmedAt ?? proof.consumedAt,
      );
    });
  } catch (error) {
    return authenticationError("resetUserPassword", error);
  }
  try {
    await clearUserSessionCookie();
  } catch (error) {
    authenticationError("resetUserPassword", error, "after_commit");
  }
  return ok(undefined);
}
