import "server-only";

import { createHash, randomBytes } from "node:crypto";
import { and, eq, getTableColumns, gt, isNull, lte, sql } from "drizzle-orm";
import { db, type DB, type TxDb } from "@/db/client";
import { authEmailTokens, authPendingSignups } from "@/db/schema";
import { AppError, ErrorCode } from "@/lib/errors";
import { readAuthEmailResendCooldown } from "@/lib/runtime/public-config";
import { reserveAuthEmailDelivery } from "./admission";
import { emailTokenSchema } from "./email-token-format";

export type EmailTokenPurpose = typeof authEmailTokens.$inferSelect.purpose;

const SENDS_PER_HOUR = 5;
const TTL_MINUTES: Record<EmailTokenPurpose, number> = {
  signup: 60,
  password_reset: 30,
  reverify: 30,
  link_identity: 30,
};

export function hashEmailToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/** Serialize all changes involving the same normalized login email. */
export async function lockAuthEmail(tx: TxDb, email: string): Promise<void> {
  await tx.execute(
    sql`select pg_advisory_xact_lock(hashtextextended(${`local-auth:${email}`}, 0))`,
  );
}

/** Caller holds the email lock. A null result is intentionally ambiguous to public callers. */
export async function issueEmailTokenInTx(
  tx: TxDb,
  values: Pick<
    typeof authEmailTokens.$inferInsert,
    "email" | "purpose" | "userId" | "credentialId" | "linkRequestId"
  >,
  token = randomBytes(32).toString("base64url"),
) {
  const cooldown = readAuthEmailResendCooldown();
  const [limit] = await tx
    .select({
      sent: sql<number>`(count(*) filter (where ${authEmailTokens.createdAt} >
        clock_timestamp() - interval '1 hour'))::int`,
      coolingDown: sql<boolean>`coalesce(bool_or(${authEmailTokens.createdAt} >
        clock_timestamp() - ${cooldown} * interval '1 second'), false)`,
    })
    .from(authEmailTokens)
    .where(
      and(
        eq(authEmailTokens.email, values.email),
        gt(
          authEmailTokens.createdAt,
          sql`clock_timestamp() - ${Math.max(3600, cooldown)} * interval '1 second'`,
        ),
      ),
    );
  if (limit!.coolingDown || limit!.sent >= SENDS_PER_HOUR || !reserveAuthEmailDelivery())
    return null;

  const [row] = await tx
    .insert(authEmailTokens)
    .values({
      ...values,
      tokenHash: hashEmailToken(token),
      startedAt: sql`clock_timestamp()`,
      createdAt: sql`clock_timestamp()`,
      expiresAt: sql`clock_timestamp() + ${TTL_MINUTES[values.purpose]} * interval '1 minute'`,
    })
    .returning({ id: authEmailTokens.id, expiresAt: authEmailTokens.expiresAt });
  return { token, id: row!.id, expiresAt: row!.expiresAt };
}

export function invalidEmailToken() {
  return new AppError(ErrorCode.UNAUTHORIZED, "链接无效、已过期或已使用，请重新申请邮件。");
}

const proofFields = {
  ...getTableColumns(authEmailTokens),
  proofStartedAt: sql<string>`${authEmailTokens.startedAt}::text`,
};

function liveToken(purpose: EmailTokenPurpose, hash: string) {
  return and(
    eq(authEmailTokens.purpose, purpose),
    eq(authEmailTokens.tokenHash, hash),
    isNull(authEmailTokens.consumedAt),
    gt(authEmailTokens.expiresAt, sql`clock_timestamp()`),
  );
}

export async function readEmailToken(
  database: Pick<DB, "select">,
  purpose: EmailTokenPurpose,
  token: string,
) {
  if (!emailTokenSchema.safeParse(token).success) throw invalidEmailToken();
  const [row] = await database
    .select(proofFields)
    .from(authEmailTokens)
    .where(liveToken(purpose, hashEmailToken(token)));
  if (!row) throw invalidEmailToken();
  return row;
}

/** Proof and the associated business mutation commit or roll back together. */
export async function consumeEmailTokenInTx(tx: TxDb, purpose: EmailTokenPurpose, token: string) {
  const row = await readEmailToken(tx, purpose, token);
  await lockAuthEmail(tx, row.email);
  const [consumed] = await tx
    .update(authEmailTokens)
    .set({ consumedAt: sql`clock_timestamp()` })
    .where(liveToken(purpose, row.tokenHash))
    .returning(proofFields);
  if (!consumed) throw invalidEmailToken();
  return consumed;
}

export async function purgeExpiredLocalAuth() {
  const [tokens, signups] = await Promise.all([
    db
      .delete(authEmailTokens)
      .where(
        and(
          lte(authEmailTokens.expiresAt, sql`clock_timestamp()`),
          lte(
            authEmailTokens.createdAt,
            sql`clock_timestamp() - ${Math.max(3600, readAuthEmailResendCooldown())} * interval '1 second'`,
          ),
        ),
      ),
    db.delete(authPendingSignups).where(lte(authPendingSignups.expiresAt, sql`clock_timestamp()`)),
  ]);
  return { authTokensRemoved: tokens.rowCount ?? 0, pendingSignupsRemoved: signups.rowCount ?? 0 };
}
