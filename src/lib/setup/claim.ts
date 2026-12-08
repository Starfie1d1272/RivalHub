import "server-only";

import { randomUUID } from "node:crypto";

import { eq, sql } from "drizzle-orm";

import { db } from "@/db/client";
import { authCredentials, users } from "@/db/schema";
import { writeAuditInTx } from "@/lib/audit/write";
import { readCredentialByEmail } from "@/lib/auth/credentials";
import { lockAuthEmail } from "@/lib/auth/email-tokens";
import { hashNewPassword } from "@/lib/auth/password";
import { createUserSession } from "@/lib/auth/session";
import { beginAuthentication } from "@/lib/auth/session-registry";
import { AppError, ErrorCode } from "@/lib/errors";
import {
  claimInstanceSetupInTx,
  readInstanceSettingsStrict,
  SETUP_CLAIM_LOCK_KEY,
} from "@/lib/settings/service";
import { normalizeEmail } from "@/lib/utils/email";

export interface SetupAdminReceipt {
  userId: string;
  email: string;
}

/**
 * Creating the first super_admin and claiming the instance is one transaction:
 * either both commit or neither does, so the restore branch can never be
 * reopened by a half-finished attempt. The advisory lock serializes competing
 * claims because "no claim yet" cannot provide a row lock.
 */
export async function createFirstSuperAdmin(input: {
  email: string;
  password: string;
}): Promise<SetupAdminReceipt> {
  const email = normalizeEmail(input.email);
  const passwordHash = await hashNewPassword(input.password);
  const startedAt = await beginAuthentication(db);

  const { userId, credentialId } = await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${SETUP_CLAIM_LOCK_KEY}))`);
    await lockAuthEmail(tx, email);

    const existingSuperAdmins = await tx
      .select({ id: users.id })
      .from(users)
      .where(eq(users.role, "super_admin"))
      .limit(1);
    if (existingSuperAdmins.length > 0) {
      throw new AppError(ErrorCode.FORBIDDEN, "该实例已存在超级管理员。");
    }
    if (await readCredentialByEmail(tx, email)) {
      throw new AppError(ErrorCode.VALIDATION_FAILED, "该邮箱已存在账号，请更换邮箱。");
    }
    if ((await readInstanceSettingsStrict(tx))?.setupRestoreRequestId) {
      throw new AppError(
        ErrorCode.FORBIDDEN,
        "该实例已有待处理的恢复请求，恢复完成或失败后才能认领。",
      );
    }

    const now = new Date();
    if (!(await claimInstanceSetupInTx(tx, now))) {
      throw new AppError(ErrorCode.FORBIDDEN, "该实例已被认领，恢复入口已永久关闭。");
    }

    const userId = randomUUID();
    const credentialId = randomUUID();
    // Email ownership stays honestly unverified; only the password login is enabled.
    await tx.insert(users).values({ id: userId, email, authId: credentialId, role: "super_admin" });
    await tx.insert(authCredentials).values({
      id: credentialId,
      email,
      passwordHash,
      userId,
      setupProvisionedAt: now,
    });
    await writeAuditInTx(tx, {
      action: "instance.setup.claim",
      actorId: userId,
      targetId: userId,
      meta: { email, role: "super_admin" },
    });
    return { userId, credentialId };
  });

  await createUserSession({ userId, email }, startedAt, credentialId);
  return { userId, email };
}
