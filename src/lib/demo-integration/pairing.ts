import "server-only";

import { randomBytes } from "node:crypto";
import { inArray, lte, notExists, and, eq, isNull } from "drizzle-orm";

import { db, type DB, type TxDb } from "@/db/client";
import {
  dakPairingIntents,
  dakPairings,
  seasonAdminGrants,
  users,
  type DakPairing,
} from "@/db/schema";
import { AppError, ErrorCode } from "@/lib/errors";
import { writeAuditInTx } from "@/lib/audit/write";
import { DAK_SCOPES, type DakScope } from "./contracts";
import type { CurrentUserAuthorization } from "@/lib/auth/session";
import { hashOpaque, pairingProof, PAIRING_TTL_MS } from "@/lib/integrations/pairing-security";

export interface DakPairingStart {
  pairingId: string;
  pollToken: string;
  authorizeUrl: string;
  expiresAt: string;
}

export type DakPairingPoll =
  | { status: "pending"; expiresAt: string }
  | { status: "authorized"; expiresAt: string; accessToken: string; activePairingId?: string }
  | { status: "expired"; expiresAt: string };

export interface DakIntegrationPrincipal {
  pairing: DakPairing;
  userId: string;
}

function accessTokenFor(intentId: string, pollTokenHash: string): string {
  // pollToken is returned only to the waiting Studio process. The browser URL
  // contains pairingId alone, so the browser never receives the API credential.
  // HMAC also prevents a database reader from reconstructing the credential
  // from the stored poll-token hash.
  return `rh_dak_${intentId}_${pairingProof(intentId, pollTokenHash)}`;
}

function normalizeOrigin(origin: string): string {
  const parsed = new URL(origin);
  if (
    (parsed.protocol !== "http:" && parsed.protocol !== "https:") ||
    !parsed.hostname ||
    parsed.username ||
    parsed.password
  )
    throw new Error("Invalid RivalHub origin");
  return parsed.origin;
}

export async function startDakPairing(origin: string): Promise<DakPairingStart> {
  const safeOrigin = normalizeOrigin(origin);
  const pollToken = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + PAIRING_TTL_MS);
  await db.delete(dakPairingIntents).where(
    inArray(
      dakPairingIntents.id,
      db
        .select({ id: dakPairingIntents.id })
        .from(dakPairingIntents)
        .where(
          and(
            lte(dakPairingIntents.expiresAt, new Date()),
            notExists(
              db
                .select({ id: dakPairings.id })
                .from(dakPairings)
                .where(eq(dakPairings.pairingIntentId, dakPairingIntents.id)),
            ),
          ),
        )
        .orderBy(dakPairingIntents.expiresAt)
        .limit(50)
        .for("update", { skipLocked: true }),
    ),
  );
  const [intent] = await db
    .insert(dakPairingIntents)
    .values({
      pollTokenHash: hashOpaque(pollToken),
      expiresAt,
    })
    .returning({ id: dakPairingIntents.id });
  if (!intent) throw new AppError(ErrorCode.INTERNAL_ERROR, "无法创建 DAK 连接请求。");

  const authorizeUrl = new URL("/integrations/dak/connect", safeOrigin);
  authorizeUrl.searchParams.set("pairingId", intent.id);
  return {
    pairingId: intent.id,
    pollToken,
    authorizeUrl: authorizeUrl.toString(),
    expiresAt: expiresAt.toISOString(),
  };
}

async function currentDakSeasonIds(
  database: DB | TxDb,
  userId: string,
  lockOwner = false,
): Promise<string[]> {
  const query = database
    .select({ status: users.status, role: users.role })
    .from(users)
    .where(eq(users.id, userId));
  const [owner] = lockOwner ? await query.for("share") : await query;
  if (owner?.status !== "active") {
    throw new AppError(ErrorCode.UNAUTHORIZED, "DAK 连接所属账号已停用。");
  }
  if (owner.role === "super_admin") return ["*"];
  const grants = await database
    .select({ seasonId: seasonAdminGrants.seasonId })
    .from(seasonAdminGrants)
    .where(eq(seasonAdminGrants.userId, userId));
  return grants.map((grant) => grant.seasonId).sort();
}

function scopeCurrentDakPairing(pairing: DakPairing, currentSeasonIds: string[]): DakPairing {
  const seasonIds = currentSeasonIds.includes("*")
    ? pairing.seasonIds
    : currentSeasonIds.filter((seasonId) => pairingCanReadSeason(pairing, seasonId));
  if (!seasonIds.length) {
    throw new AppError(ErrorCode.FORBIDDEN, "当前账号没有该 DAK 连接的赛事管理员权限。");
  }
  return { ...pairing, seasonIds };
}

export async function requireCurrentDakPairingInTx(
  tx: TxDb,
  pairingId: string,
): Promise<DakPairing> {
  const [candidate] = await tx
    .select({ userId: dakPairings.userId })
    .from(dakPairings)
    .where(eq(dakPairings.id, pairingId));
  if (!candidate) throw new AppError(ErrorCode.UNAUTHORIZED, "DAK 连接凭据无效或已撤销。");
  const currentSeasonIds = await currentDakSeasonIds(tx, candidate.userId, true);
  const [pairing] = await tx
    .select()
    .from(dakPairings)
    .where(
      and(
        eq(dakPairings.id, pairingId),
        eq(dakPairings.userId, candidate.userId),
        eq(dakPairings.status, "active"),
      ),
    )
    .for("share");
  if (!pairing) throw new AppError(ErrorCode.UNAUTHORIZED, "DAK 连接凭据无效或已撤销。");
  return scopeCurrentDakPairing(pairing, currentSeasonIds);
}

export async function revokeUserDakPairingsInTx(tx: TxDb, userId: string): Promise<number> {
  const revoked = await tx
    .update(dakPairings)
    .set({ status: "revoked", revokedAt: new Date() })
    .where(and(eq(dakPairings.userId, userId), eq(dakPairings.status, "active")))
    .returning({ id: dakPairings.id });
  return revoked.length;
}

export async function authorizeDakPairing(
  pairingId: string,
  authorization: CurrentUserAuthorization,
): Promise<void> {
  await db.transaction(async (tx) => {
    const seasonIds = await currentDakSeasonIds(tx, authorization.userId, true);
    if (seasonIds.length === 0) {
      throw new AppError(ErrorCode.FORBIDDEN, "当前账号没有可连接的赛事管理员权限。");
    }
    const [intent] = await tx
      .select()
      .from(dakPairingIntents)
      .where(eq(dakPairingIntents.id, pairingId))
      .for("update");
    if (!intent || intent.expiresAt.getTime() <= Date.now()) {
      throw new AppError(ErrorCode.VALIDATION_FAILED, "连接请求已过期，请在 DAK Studio 重新发起。");
    }
    if (intent.status !== "pending")
      throw new AppError(ErrorCode.VALIDATION_FAILED, "连接请求已经处理过。");

    // The raw poll token is not persisted. The Studio derives the same access
    // token from its private poll token after this intent becomes authorized.
    // The authorization records the hash the polling credential must match.
    const tokenHash = hashOpaque(accessTokenFor(intent.id, intent.pollTokenHash));
    const [pairing] = await tx
      .insert(dakPairings)
      .values({
        pairingIntentId: intent.id,
        userId: authorization.userId,
        tokenHash,
        scopes: [...DAK_SCOPES],
        seasonIds,
      })
      .returning({ id: dakPairings.id });
    if (!pairing) throw new AppError(ErrorCode.INTERNAL_ERROR, "无法保存 DAK 连接。");

    const now = new Date();
    await tx
      .update(dakPairingIntents)
      .set({
        status: "authorized",
        authorizedByUserId: authorization.userId,
        authorizedAt: now,
      })
      .where(eq(dakPairingIntents.id, intent.id));
    await writeAuditInTx(tx, {
      action: "admin.dak.pair",
      actorId: authorization.userId,
      targetId: pairing.id,
      meta: { scopeCount: DAK_SCOPES.length, seasonCount: seasonIds.length },
    });
  });
}

export async function pollDakPairing(
  pairingId: string,
  pollToken: string,
  includeActivePairingId = false,
): Promise<DakPairingPoll> {
  const tokenHash = hashOpaque(pollToken);
  const [intent] = await db
    .select()
    .from(dakPairingIntents)
    .where(
      and(eq(dakPairingIntents.id, pairingId), eq(dakPairingIntents.pollTokenHash, tokenHash)),
    );
  if (!intent) throw new AppError(ErrorCode.UNAUTHORIZED, "连接请求无效。");

  if (intent.expiresAt.getTime() <= Date.now()) {
    await db
      .update(dakPairingIntents)
      .set({ status: "expired" })
      .where(and(eq(dakPairingIntents.id, pairingId), eq(dakPairingIntents.status, intent.status)));
    return { status: "expired", expiresAt: intent.expiresAt.toISOString() };
  }
  if (intent.status === "pending")
    return { status: "pending", expiresAt: intent.expiresAt.toISOString() };
  if (intent.status === "expired")
    return { status: "expired", expiresAt: intent.expiresAt.toISOString() };

  const [pairing] = await db
    .select()
    .from(dakPairings)
    .where(eq(dakPairings.pairingIntentId, intent.id));
  if (!pairing || pairing.status !== "active")
    throw new AppError(ErrorCode.FORBIDDEN, "DAK 连接已撤销。");

  const accessToken = accessTokenFor(intent.id, tokenHash);
  if (hashOpaque(accessToken) !== pairing.tokenHash) {
    return { status: "expired", expiresAt: intent.expiresAt.toISOString() };
  }

  // deliveredAt is audit metadata only. A lost authorized response must be
  // recoverable without an ACK protocol, so every valid poll inside the intent
  // TTL returns the same deterministic credential.
  if (!intent.deliveredAt) {
    await db
      .update(dakPairingIntents)
      .set({ deliveredAt: new Date() })
      .where(and(eq(dakPairingIntents.id, intent.id), isNull(dakPairingIntents.deliveredAt)));
  }

  return {
    status: "authorized",
    expiresAt: intent.expiresAt.toISOString(),
    accessToken,
    ...(includeActivePairingId ? { activePairingId: pairing.id } : {}),
  };
}

export async function authenticateDakRequest(
  request: Request,
  requiredScope: DakScope,
): Promise<DakIntegrationPrincipal> {
  const header = request.headers.get("authorization") ?? "";
  const token = /^Bearer\s+(.+)$/i.exec(header)?.[1]?.trim() ?? "";
  if (!token || token.length > 4096)
    throw new AppError(ErrorCode.UNAUTHORIZED, "缺少 DAK 连接凭据。");
  const [pairing] = await db
    .select()
    .from(dakPairings)
    .where(and(eq(dakPairings.tokenHash, hashOpaque(token)), eq(dakPairings.status, "active")));
  if (!pairing) throw new AppError(ErrorCode.UNAUTHORIZED, "DAK 连接凭据无效或已撤销。");
  if (!pairing.scopes.includes(requiredScope))
    throw new AppError(ErrorCode.FORBIDDEN, "DAK 连接没有此操作权限。");
  const scopedPairing = scopeCurrentDakPairing(
    pairing,
    await currentDakSeasonIds(db, pairing.userId),
  );
  const [activePairing] = await db
    .update(dakPairings)
    .set({ lastUsedAt: new Date() })
    .where(and(eq(dakPairings.id, pairing.id), eq(dakPairings.status, "active")))
    .returning({ id: dakPairings.id });
  if (!activePairing) throw new AppError(ErrorCode.UNAUTHORIZED, "DAK 连接凭据无效或已撤销。");
  return { pairing: scopedPairing, userId: pairing.userId };
}

export function pairingCanReadSeason(
  pairing: Pick<DakPairing, "seasonIds">,
  seasonId: string,
): boolean {
  return pairing.seasonIds.includes("*") || pairing.seasonIds.includes(seasonId);
}

export async function revokeDakPairing(pairingId: string, actorId: string): Promise<boolean> {
  const result = await db.transaction(async (tx) => {
    const [pairing] = await tx
      .select()
      .from(dakPairings)
      .where(eq(dakPairings.id, pairingId))
      .for("update");
    if (!pairing || pairing.status === "revoked") return false;
    await tx
      .update(dakPairings)
      .set({ status: "revoked", revokedAt: new Date() })
      .where(eq(dakPairings.id, pairing.id));
    await writeAuditInTx(tx, { action: "admin.dak.revoke_pairing", actorId, targetId: pairing.id });
    return true;
  });
  return result;
}

/** Test-only helper for contract tests; the production flow never stores raw tokens. */
export function deriveDakAccessTokenForTest(pairingId: string, pollToken: string): string {
  return accessTokenFor(pairingId, hashOpaque(pollToken));
}
