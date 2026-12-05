import "server-only";

import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/client";
import { educationVerifications, storedAssets } from "@/db/schema";
import { writeAuditInTx } from "@/lib/audit/write";
import { requireSuperAdmin } from "@/lib/auth/session";
import { AppError, ErrorCode } from "@/lib/errors";
import { isEducationEvidenceExpired } from "./retention-policy";

/** Authorize and audit direct application delivery of a private education image. */
export async function readManualEducationEvidence(input: unknown) {
  const parsed = z.object({ id: z.uuid() }).strict().safeParse(input);
  if (!parsed.success) throw new AppError(ErrorCode.VALIDATION_FAILED, "教育材料标识无效。");

  const admin = await requireSuperAdmin();
  const [verification] = await db
    .select({
      evidenceType: educationVerifications.evidenceType,
      status: educationVerifications.status,
      reviewedAt: educationVerifications.reviewedAt,
      asset: {
        id: storedAssets.id,
        bytes: storedAssets.bytes,
        contentType: storedAssets.contentType,
      },
    })
    .from(educationVerifications)
    .leftJoin(
      storedAssets,
      and(
        sql`${storedAssets.id}::text = ${educationVerifications.evidenceObjectKey}`,
        eq(storedAssets.kind, "education-evidence"),
        eq(storedAssets.visibility, "private"),
      ),
    )
    .where(eq(educationVerifications.id, parsed.data.id));
  if (!verification) throw new AppError(ErrorCode.NOT_FOUND, "教育认证记录不存在。 ");
  if (verification.evidenceType !== "manual_other" || !verification.asset) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, "录取通知书材料当前不可查看。 ");
  }
  if (isEducationEvidenceExpired(verification)) {
    throw new AppError(
      ErrorCode.VALIDATION_FAILED,
      "教育材料已过保留期，不能再查看；审核结论仍保留。如需核对认证结果，请查看教育认证记录。",
    );
  }
  await writeAuditInTx(db, {
    action: "education_verification.evidence_accessed",
    actorId: admin.userId,
    targetId: parsed.data.id,
  });
  return verification.asset;
}
