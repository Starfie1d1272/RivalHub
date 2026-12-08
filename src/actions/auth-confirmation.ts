"use server";

import { and, eq, gt, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { authCredentials, authPendingSignups } from "@/db/schema";
import { authenticationError } from "@/lib/auth/action-error";
import { saveUserSessionCookie } from "@/lib/auth/session";
import { issueApplicationSessionInTx } from "@/lib/auth/session-registry";
import {
  authenticateCredentialInTx,
  isPasswordLoginEnabled,
  readCredentialByEmail,
} from "@/lib/auth/credentials";
import { consumeEmailTokenInTx, invalidEmailToken } from "@/lib/auth/email-tokens";
import { safeLocalRedirect } from "@/lib/auth/redirect";
import { ok, type ActionResult } from "@/types/action";

/** Only the explicit confirmation action consumes the email proof. */
export async function confirmEmailVerification(
  flow: "signup" | "reverify",
  token: string,
  next?: string,
): Promise<ActionResult<{ redirectTo: string }>> {
  if (flow !== "signup" && flow !== "reverify")
    return authenticationError("confirmEmailVerification", invalidEmailToken());
  try {
    const { user, sessionId, credentialId } = await db.transaction(async (tx) => {
      const proof = await consumeEmailTokenInTx(tx, flow, token);
      let credential = await readCredentialByEmail(tx, proof.email);
      if (flow === "signup") {
        if (credential) throw invalidEmailToken();
        const [pending] = await tx
          .delete(authPendingSignups)
          .where(
            and(
              eq(authPendingSignups.email, proof.email),
              gt(authPendingSignups.expiresAt, sql`clock_timestamp()`),
            ),
          )
          .returning();
        if (!pending) throw invalidEmailToken();

        [credential] = await tx
          .insert(authCredentials)
          .values({
            email: pending.email,
            passwordHash: pending.passwordHash,
            emailConfirmedAt: proof.consumedAt,
          })
          .returning();
      } else {
        if (
          !proof.userId ||
          credential?.id !== proof.credentialId ||
          !credential ||
          !isPasswordLoginEnabled(credential)
        )
          throw invalidEmailToken();
        [credential] = await tx
          .update(authCredentials)
          .set({ emailConfirmedAt: proof.consumedAt, updatedAt: sql`clock_timestamp()` })
          .where(eq(authCredentials.id, credential.id))
          .returning();
      }
      const startedAt = proof.proofStartedAt;
      const source = flow === "signup" ? "signup_confirmation" : "existing_account_reverification";
      const user = await authenticateCredentialInTx(tx, credential!, startedAt, source);
      if (flow === "reverify" && proof.userId && user.id !== proof.userId)
        throw invalidEmailToken();
      const sessionId = await issueApplicationSessionInTx(tx, user.id, startedAt);
      return { user, sessionId, credentialId: credential!.id };
    });
    await saveUserSessionCookie({ userId: user.id, email: user.email }, sessionId, credentialId);
    return ok({
      redirectTo: safeLocalRedirect(next, flow === "reverify" ? "/settings/education" : "/"),
    });
  } catch (error) {
    return authenticationError("confirmEmailVerification", error);
  }
}
