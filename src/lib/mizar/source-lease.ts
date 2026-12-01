import "server-only";
import { and, eq, gt, isNull, lte, sql } from "drizzle-orm";
import type { TxDb } from "@/db/client";
import { matchLiveSessions } from "@/db/schema";

export const renewedSourceDeadline = sql`statement_timestamp() + interval '60 seconds'`;

export const activeSource = and(
  isNull(matchLiveSessions.closedAt),
  gt(matchLiveSessions.leaseExpiresAt, sql`statement_timestamp()`),
)!;

/** Caller holds the match write lock. Use the deadline as the actual close time. */
export async function expireMizarSourceInTx(tx: TxDb, matchId: string) {
  await tx
    .update(matchLiveSessions)
    .set({
      closedAt: matchLiveSessions.leaseExpiresAt,
      closeReason: "lease_expired",
      autoCanonicalizationArmed: false,
    })
    .where(
      and(
        eq(matchLiveSessions.matchId, matchId),
        isNull(matchLiveSessions.closedAt),
        lte(matchLiveSessions.leaseExpiresAt, sql`statement_timestamp()`),
      ),
    );
}
