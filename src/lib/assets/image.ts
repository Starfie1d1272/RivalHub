import { createHash } from "node:crypto";
import { LOGO_MAX_BYTES } from "@/lib/config/upload-limits";
import { detectEducationEvidenceImage, EDUCATION_EVIDENCE_MAX_BYTES } from "@/lib/education/validation";
import { AppError, ErrorCode } from "@/lib/errors";
import type { storedAssets } from "@/db/schema/stored-assets";

type Asset = typeof storedAssets.$inferInsert;
export type StoredImage = Pick<Asset, "kind" | "visibility" | "contentType" | "contentHash" | "bytes">;

export function prepareStoredImage(
  kind: Asset["kind"],
  visibility: Asset["visibility"],
  bytes: Buffer,
  mime: string,
): StoredImage {
  const limit = kind === "education-evidence" ? EDUCATION_EVIDENCE_MAX_BYTES : LOGO_MAX_BYTES;
  const detected = detectEducationEvidenceImage(bytes);
  if (!bytes.length || bytes.length > limit || mime !== detected?.mimeType)
    throw new AppError(ErrorCode.VALIDATION_FAILED, "图片格式、内容或大小无效。");
  return { kind, visibility, contentType: detected.mimeType, contentHash: createHash("sha256").update(bytes).digest("hex"), bytes };
}
