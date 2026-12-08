import "server-only";

import { and, eq, isNull, sql } from "drizzle-orm";
import type { DB, TxDb } from "@/db/client";
import { authCredentials, authEmailTokens, userIdentities, users } from "@/db/schema";
import { writeAuditInTx } from "@/lib/audit/write";
import { AppError, ErrorCode } from "@/lib/errors";
import { resolveCanonicalUserId, resolveOrCreateCanonicalUserInTx } from "@/lib/identity/canonical";
import { bootstrapConfiguredOwnerInTx } from "./owner-bootstrap";
import {
  assertFreshAuthenticationInTx,
  revokeAllApplicationSessionsInTx,
} from "./session-registry";

type Credential = typeof authCredentials.$inferSelect;

export async function readCredentialByEmail(database: Pick<DB, "select">, email: string) {
  const [credential] = await database
    .select()
    .from(authCredentials)
    .where(eq(authCredentials.email, email));
  return credential;
}

/**
 * A credential created by the instance setup wizard may sign in before its
 * email ownership is proven; every other credential must be confirmed.
 */
export function isPasswordLoginEnabled(
  credential: Pick<Credential, "status" | "emailConfirmedAt" | "setupProvisionedAt">,
): boolean {
  return (
    credential.status === "active" &&
    Boolean(credential.emailConfirmedAt || credential.setupProvisionedAt)
  );
}

/**
 * The setup account manages the instance without touching any email
 * verification fact: no identity row and no `emailVerifiedAt` is written.
 */
async function authenticateSetupProvisionedInTx(
  tx: TxDb,
  credential: Credential,
  startedAt: string,
) {
  const userId = credential.userId ? await resolveCanonicalUserId(tx, credential.userId) : null;
  if (!userId) throw new AppError(ErrorCode.UNAUTHORIZED, "登录方式不可用。");
  await assertFreshAuthenticationInTx(tx, userId, startedAt);
  const [user] = await tx
    .select()
    .from(users)
    .where(and(eq(users.id, userId), eq(users.status, "active")));
  if (!user) throw new AppError(ErrorCode.UNAUTHORIZED, "登录方式不可用。");
  return user;
}

export async function authenticateCredentialInTx(
  tx: TxDb,
  credential: Credential,
  startedAt: string,
  source: "signup_confirmation" | "existing_account_reverification",
) {
  if (!isPasswordLoginEnabled(credential))
    throw new AppError(ErrorCode.UNAUTHORIZED, "登录方式不可用。");
  if (!credential.emailConfirmedAt) {
    return authenticateSetupProvisionedInTx(tx, credential, startedAt);
  }

  const expectedUserId = credential.userId
    ? await resolveCanonicalUserId(tx, credential.userId)
    : null;
  if (credential.userId && !expectedUserId)
    throw new AppError(ErrorCode.UNAUTHORIZED, "登录方式不可用。");
  const user = await resolveOrCreateCanonicalUserInTx(tx, {
    authId: credential.id,
    email: credential.email,
    verifiedAt: credential.emailConfirmedAt,
    source,
    allowCreate: credential.userId === null,
    authenticationStartedAt: startedAt,
    expectedUserId,
  });
  if (credential.userId !== user.id)
    await tx
      .update(authCredentials)
      .set({ userId: user.id, updatedAt: sql`clock_timestamp()` })
      .where(eq(authCredentials.id, credential.id));
  return bootstrapConfiguredOwnerInTx(tx, user);
}

export async function lockCredentialOwnerInTx(tx: TxDb, credential: Credential, startedAt: string) {
  const userId = credential.userId ? await resolveCanonicalUserId(tx, credential.userId) : null;
  if (credential.userId && !userId) throw new AppError(ErrorCode.UNAUTHORIZED, "登录方式不可用。");
  if (userId) await assertFreshAuthenticationInTx(tx, userId, startedAt);

  const identities = await tx
    .select({ status: userIdentities.status, userId: userIdentities.userId })
    .from(userIdentities)
    .where(
      and(
        eq(userIdentities.provider, "supabase_auth"),
        eq(userIdentities.providerSubject, credential.id),
      ),
    );
  const active = identities.find((row) => row.status === "active");
  if (active ? active.userId !== userId : identities.some((row) => row.status === "revoked"))
    throw new AppError(ErrorCode.UNAUTHORIZED, "登录方式不可用。");
  return userId;
}

export async function updateCredentialPasswordInTx(
  tx: TxDb,
  credential: Credential,
  passwordHash: string,
  userId: string | null,
  action: "user.change_password" | "user.reset_password",
  emailConfirmedAt = credential.emailConfirmedAt,
) {
  await tx
    .update(authCredentials)
    .set({ passwordHash, emailConfirmedAt, updatedAt: sql`clock_timestamp()` })
    .where(eq(authCredentials.id, credential.id));
  await tx
    .update(authEmailTokens)
    .set({ consumedAt: sql`clock_timestamp()` })
    .where(
      and(eq(authEmailTokens.credentialId, credential.id), isNull(authEmailTokens.consumedAt)),
    );
  if (userId) await revokeAllApplicationSessionsInTx(tx, userId);
  await writeAuditInTx(tx, {
    action,
    actorId: userId ?? "system",
    targetId: userId ?? credential.id,
    meta: { credentialId: credential.id },
  });
}
