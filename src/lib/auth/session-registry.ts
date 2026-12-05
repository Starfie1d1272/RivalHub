import "server-only";

import { and, eq, gt, sql } from "drizzle-orm";
import type { DB, TxDb } from "@/db/client";
import {
  applicationSessionControls as controls,
  applicationSessions as sessions,
  users,
} from "@/db/schema";
import { AppError, ErrorCode } from "@/lib/errors";

export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30;
/** Captured on the DB clock BEFORE credential verification; never accepted from the browser. */
export async function beginAuthentication(database: Pick<DB, "execute">): Promise<string> {
  const result = await database.execute<{ started_at: string }>(
    sql`SELECT clock_timestamp()::text AS started_at`,
  );
  return result.rows[0]!.started_at;
}

async function lockUser(tx: TxDb, userId: string) {
  const [user] = await tx
    .select({ status: users.status })
    .from(users)
    .where(eq(users.id, userId))
    .for("update");
  if (user?.status !== "active")
    throw new AppError(ErrorCode.UNAUTHORIZED, "账号状态已改变，请重新登录。");
  await tx.insert(controls).values({ userId }).onConflictDoNothing();
}

export async function assertFreshAuthenticationInTx(tx: TxDb, userId: string, startedAt: string) {
  await lockUser(tx, userId);
  await assertAuthenticationFence(tx, userId, startedAt, { requireControl: true });
}

/** Read-only check for a recovery link. The mutation rechecks under the user lock. */
export async function assertAuthenticationFence(
  database: Pick<DB, "select">,
  userId: string,
  startedAt: string,
  { requireControl = false }: { requireControl?: boolean } = {},
): Promise<void> {
  const [control] = await database
    .select({
      stale: sql<boolean>`${controls.revokedBefore} >= ${startedAt}::timestamptz`,
    })
    .from(controls)
    .where(eq(controls.userId, userId));
  if (control?.stale || (requireControl && !control)) {
    throw new AppError(ErrorCode.UNAUTHORIZED, "账号安全状态已改变，请重新登录或稍后重试。");
  }
}

export async function issueApplicationSessionInTx(
  tx: TxDb,
  userId: string,
  startedAt: string,
): Promise<string> {
  await assertFreshAuthenticationInTx(tx, userId, startedAt);
  // Opportunistic per-user cleanup keeps expired sessions out of repeated-login growth.
  await tx
    .delete(sessions)
    .where(and(eq(sessions.userId, userId), sql`${sessions.expiresAt} <= clock_timestamp()`));
  const [session] = await tx
    .insert(sessions)
    .values({
      userId,
      expiresAt: sql`clock_timestamp() + ${SESSION_MAX_AGE_SECONDS} * interval '1 second'`,
    })
    .returning({ id: sessions.id });
  return session!.id;
}

export async function readApplicationSession(
  database: Pick<DB, "select">,
  sessionId: string,
  userId: string,
) {
  const [row] = await database
    .select({ userId: users.id, email: users.email })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(
      and(
        eq(sessions.id, sessionId),
        eq(sessions.userId, userId),
        eq(users.status, "active"),
        gt(sessions.expiresAt, sql`clock_timestamp()`),
      ),
    )
    .limit(1);
  return row ?? null;
}

export async function revokeApplicationSession(
  database: Pick<DB, "delete">,
  sessionId: string,
): Promise<void> {
  await database.delete(sessions).where(eq(sessions.id, sessionId));
}

export async function revokeAllApplicationSessionsInTx(tx: TxDb, userId: string): Promise<void> {
  await lockUser(tx, userId);
  await tx
    .update(controls)
    .set({ revokedBefore: sql`clock_timestamp()` })
    .where(eq(controls.userId, userId));
  await tx.delete(sessions).where(eq(sessions.userId, userId));
}
