"use server";

import { randomBytes } from "node:crypto";
import { and, eq, gt, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db/client";
import {
  authCredentials,
  authEmailTokens,
  identityLinkRequests,
  userMergeAuthorizations,
} from "@/db/schema";
import { actionError } from "@/lib/action-utils";
import { authenticationError } from "@/lib/auth/action-error";
import { readCredentialByEmail } from "@/lib/auth/credentials";
import { beginAuthentication, assertFreshAuthenticationInTx } from "@/lib/auth/session-registry";
import { secondaryEmailLinkProofSchema } from "@/lib/auth/email-token-format";
import {
  consumeEmailTokenInTx,
  issueEmailTokenInTx,
  invalidEmailToken,
  lockAuthEmail,
} from "@/lib/auth/email-tokens";
import { sendAuthEmail } from "@/lib/auth/mail";
import { destroyUserSession, requireAuth } from "@/lib/auth/session";
import {
  completeSecondaryIdentityLinkInTx,
  hashIdentityLinkState,
  revokeSecondaryEmailIdentityInTx,
  type CompleteIdentityLinkOutcome,
} from "@/lib/identity/linking";
import { resolveCanonicalUserId } from "@/lib/identity/canonical";
import { normalizeEmail } from "@/lib/utils/email";
import {
  safeRegistrationReturnPath,
  withRegistrationReturnPath,
} from "@/lib/registrations/return-path";
import { AppError, ErrorCode } from "@/lib/errors";
import { fail, ok, type ActionResult } from "@/types/action";

const emailSchema = z.email().max(320);
const uuidSchema = z.uuid();

export async function requestSecondaryEmailIdentity(
  emailInput: string,
  returnTo?: string | null,
): Promise<ActionResult<void>> {
  const parsed = emailSchema.safeParse(
    typeof emailInput === "string" ? emailInput.trim() : emailInput,
  );
  if (!parsed.success)
    return fail({ code: ErrorCode.VALIDATION_FAILED, message: "请输入有效的邮箱地址。" });
  try {
    const startedAt = await beginAuthentication(db);
    const session = await requireAuth();
    const email = normalizeEmail(parsed.data);
    const token = randomBytes(32).toString("base64url");
    const request = await db.transaction(async (tx) => {
      await lockAuthEmail(tx, email);
      await assertFreshAuthenticationInTx(tx, session.userId, startedAt);
      const [pending] = await tx
        .select({ id: identityLinkRequests.id })
        .from(identityLinkRequests)
        .where(
          and(
            eq(identityLinkRequests.userId, session.userId),
            eq(identityLinkRequests.normalizedEmail, email),
            eq(identityLinkRequests.status, "pending"),
            gt(identityLinkRequests.expiresAt, sql`clock_timestamp()`),
          ),
        );
      if (pending) return null;
      const delivery = await issueEmailTokenInTx(
        tx,
        {
          email,
          purpose: "link_identity",
          userId: session.userId,
        },
        token,
      );
      if (!delivery)
        throw new AppError(ErrorCode.EMAIL_SEND_RATE_LIMITED, "邮件发送过于频繁，请稍后再试。");
      await tx
        .update(identityLinkRequests)
        .set({ status: "cancelled", completedAt: sql`clock_timestamp()` })
        .where(
          and(
            eq(identityLinkRequests.userId, session.userId),
            eq(identityLinkRequests.normalizedEmail, email),
            eq(identityLinkRequests.status, "pending"),
          ),
        );
      const [created] = await tx
        .insert(identityLinkRequests)
        .values({
          userId: session.userId,
          normalizedEmail: email,
          stateTokenHash: hashIdentityLinkState(token),
          expiresAt: delivery.expiresAt,
        })
        .returning({ id: identityLinkRequests.id });
      await tx
        .update(authEmailTokens)
        .set({ linkRequestId: created!.id })
        .where(eq(authEmailTokens.id, delivery.id));
      return created!;
    });
    if (!request)
      return fail({
        code: ErrorCode.VALIDATION_FAILED,
        message: "已有有效的邮箱绑定请求，请检查邮箱；原链接到期后再重新发起。",
        meta: { outcome: "unknown" },
      });

    const target = safeRegistrationReturnPath(returnTo);
    if (
      !(await sendAuthEmail("link_identity", email, token, {
        request: request.id,
        ...(target ? { returnTo: target } : {}),
      }))
    )
      return fail({
        code: ErrorCode.INTERNAL_ERROR,
        message: "验证邮件投递结果尚未确认，请先检查邮箱。",
        meta: { outcome: "unknown" },
      });
    return ok(undefined);
  } catch (error) {
    return authenticationError("requestSecondaryEmailIdentity", error);
  }
}

export async function confirmSecondaryEmailIdentity(input: {
  requestId: string;
  token: string;
  returnTo?: string | null;
}): Promise<ActionResult<CompleteIdentityLinkOutcome & { redirectTo: string }>> {
  const parsed = secondaryEmailLinkProofSchema.safeParse(input);
  if (!parsed.success)
    return fail({ code: ErrorCode.VALIDATION_FAILED, message: "邮箱绑定链接无效，请重新发起。" });
  try {
    const session = await requireAuth();
    const outcome = await db.transaction(async (tx) => {
      const proof = await consumeEmailTokenInTx(tx, "link_identity", parsed.data.token);
      if (proof.linkRequestId !== parsed.data.requestId) throw invalidEmailToken();
      if (proof.userId !== session.userId)
        throw new AppError(
          ErrorCode.FORBIDDEN,
          "请退出当前账号，登录发起绑定的 RivalHub 账号，再从邮件重新打开此链接。",
        );

      let credential = await readCredentialByEmail(tx, proof.email);
      if (credential?.status === "revoked") throw invalidEmailToken();
      if (!credential) {
        [credential] = await tx
          .insert(authCredentials)
          .values({
            email: proof.email,
            emailConfirmedAt: proof.consumedAt,
          })
          .returning();
      }
      const result = await completeSecondaryIdentityLinkInTx(tx, {
        requestId: parsed.data.requestId,
        stateToken: parsed.data.token,
        currentUserId: session.userId,
        authId: credential!.id,
        email: proof.email,
        verifiedAt: proof.consumedAt!,
      });
      let ownerId = session.userId;
      if (result.kind === "merge_required") {
        const [authorization] = await tx
          .select({ ownerId: userMergeAuthorizations.counterpartyUserId })
          .from(userMergeAuthorizations)
          .where(eq(userMergeAuthorizations.id, result.authorizationId));
        if (!authorization) throw invalidEmailToken();
        ownerId = authorization.ownerId;
      }
      if (credential!.userId && (await resolveCanonicalUserId(tx, credential!.userId)) !== ownerId)
        throw invalidEmailToken();
      await tx
        .update(authCredentials)
        .set({
          emailConfirmedAt: credential!.emailConfirmedAt ?? proof.consumedAt,
          passwordHash: credential!.emailConfirmedAt ? credential!.passwordHash : null,
          userId: ownerId,
          updatedAt: sql`clock_timestamp()`,
        })
        .where(eq(authCredentials.id, credential!.id));
      return result;
    });
    revalidatePath("/settings/education");
    revalidatePath("/settings/security");
    return ok({
      ...outcome,
      redirectTo: withRegistrationReturnPath(
        outcome.kind === "merge_required"
          ? `/settings/security/merge?authorization=${outcome.authorizationId}`
          : "/settings/education",
        input.returnTo,
      ),
    });
  } catch (error) {
    return authenticationError("confirmSecondaryEmailIdentity", error);
  }
}

export async function revokeSecondaryEmailIdentity(
  identityId: string,
): Promise<ActionResult<{ localExitCompleted: boolean }>> {
  const parsed = uuidSchema.safeParse(identityId);
  if (!parsed.success)
    return fail({ code: ErrorCode.VALIDATION_FAILED, message: "credential id 无效。" });
  try {
    const session = await requireAuth();
    await db.transaction((tx) =>
      revokeSecondaryEmailIdentityInTx(tx, { userId: session.userId, identityId: parsed.data }),
    );
  } catch (error) {
    return actionError("revokeSecondaryEmailIdentity", error);
  }
  try {
    await destroyUserSession();
    revalidatePath("/settings/security");
    revalidatePath("/settings/education");
    return ok({ localExitCompleted: true });
  } catch (error) {
    actionError("revokeSecondaryEmailIdentity", error, "after_commit");
    return ok({ localExitCompleted: false });
  }
}
