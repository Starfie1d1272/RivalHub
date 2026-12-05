import "server-only";

import { and, eq, inArray, isNotNull, lte, ne, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { educationVerifications, storedAssets } from "@/db/schema";
import { educationEvidenceReviewCutoff } from "./retention-policy";

/** Retain verification and audit facts while deleting expired evidence atomically. */
export async function purgeExpiredEducationEvidence(now = new Date()): Promise<number> {
  const reviewedBefore = educationEvidenceReviewCutoff(now);
  const expired = and(
    ne(educationVerifications.status, "pending"),
    lte(educationVerifications.reviewedAt, reviewedBefore),
  );
  return db.transaction(async (tx) => {
    const rows = await tx
      .select({
        id: educationVerifications.id,
        key: educationVerifications.evidenceObjectKey,
      })
      .from(educationVerifications)
      .where(
        and(
          expired,
          eq(educationVerifications.evidenceType, "manual_other"),
          isNotNull(educationVerifications.evidenceObjectKey),
        ),
      )
      .for("update");
    if (rows.length) {
      await tx
        .update(educationVerifications)
        .set({ evidenceObjectKey: null })
        .where(
          inArray(
            educationVerifications.id,
            rows.map((row) => row.id),
          ),
        );
      await tx.delete(storedAssets).where(
        and(
          eq(storedAssets.kind, "education-evidence"),
          inArray(
            sql<string>`${storedAssets.id}::text`,
            rows.flatMap(({ key }) => (key ? [key] : [])),
          ),
          sql`NOT EXISTS (
          SELECT 1 FROM ${educationVerifications}
          WHERE ${educationVerifications.evidenceObjectKey} = ${storedAssets.id}::text
        )`,
        ),
      );
    }
    const codes = await tx
      .update(educationVerifications)
      .set({ evidenceCode: null })
      .where(
        and(
          expired,
          ne(educationVerifications.evidenceType, "manual_other"),
          isNotNull(educationVerifications.evidenceCode),
        ),
      )
      .returning({ id: educationVerifications.id });
    return rows.length + codes.length;
  });
}
