"use server";

import { z } from "zod";
import { db } from "@/db/client";
import { actionError, failValidation } from "@/lib/action-utils";
import { requireSuperAdmin } from "@/lib/auth/session";
import { revokeAllApplicationSessionsInTx } from "@/lib/auth/session-registry";
import { writeAuditInTx } from "@/lib/audit/write";
import { ok, type ActionResult } from "@/types/action";

const revokeSchema = z.object({ userId: z.uuid() }).strict();

export async function revokeUserSessions(input: unknown): Promise<ActionResult<void>> {
  const parsed = revokeSchema.safeParse(input);
  if (!parsed.success) return failValidation("账号参数无效。");
  try {
    const actor = await requireSuperAdmin();
    const { userId } = parsed.data;
    await db.transaction(async (tx) => {
      await revokeAllApplicationSessionsInTx(tx, userId);
      await writeAuditInTx(tx, {
        action: "user.sessions_revoke",
        actorId: actor.userId,
        targetId: userId,
      });
    });
    return ok(undefined);
  } catch (error) {
    return actionError("revokeUserSessions", error);
  }
}
