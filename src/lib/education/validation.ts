import { z } from "zod";
import { AppError, ErrorCode } from "@/lib/errors";

import { detectSupportedImage, type SupportedImage } from "@/lib/assets/image";
import { EDUCATION_EVIDENCE_MAX_BYTES, SUPPORTED_IMAGE_TYPES } from "@/lib/config/upload-limits";

export interface ValidatedEducationEvidenceFile extends SupportedImage {
  file: File;
}

const CURRENT_CHSI_CODE = /^[A-Z0-9]{16}$/;
// CHSI switched newly requested reports from the historical 12-digit code to
// 16 characters in 2019. Keep valid legacy reports reviewable without treating
// arbitrary strings or report URLs as evidence.
const LEGACY_CHSI_CODE = /^\d{12}$/;

/** Canonicalize display separators, then accept only CHSI's current or legacy code shapes. */
export function normalizeChsiEvidenceCode(value: string): string | null {
  const normalized = value
    .trim()
    .replace(/[\s-]+/g, "")
    .toUpperCase();
  return CURRENT_CHSI_CODE.test(normalized) || LEGACY_CHSI_CODE.test(normalized)
    ? normalized
    : null;
}

export const educationSubmissionSchema = z.object({
  institutionId: z.guid(),
  academicStatus: z.enum(["enrolled", "graduated"]),
  evidenceCode: z.string().trim().min(1).max(64),
});

export function emailDomain(email: string): string | null {
  const at = email.lastIndexOf("@");
  if (at <= 0 || at !== email.indexOf("@") || at === email.length - 1) return null;
  return email.slice(at + 1).toLowerCase();
}

/**
 * Validate the deliberately narrow manual-evidence image contract at the
 * server boundary. The browser may use the same constants for affordances,
 * but MIME and signature are always checked again here.
 */
export async function validateEducationEvidenceFile(
  value: unknown,
): Promise<ValidatedEducationEvidenceFile> {
  if (!(value instanceof File) || value.size <= 0) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, "请上传一张非空的录取通知书图片。 ");
  }
  if (value.size > EDUCATION_EVIDENCE_MAX_BYTES) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, "录取通知书图片不能超过 5 MiB。 ");
  }
  if (!(SUPPORTED_IMAGE_TYPES as readonly string[]).includes(value.type)) {
    throw new AppError(
      ErrorCode.VALIDATION_FAILED,
      "请上传 JPG、PNG 或 WebP 格式的录取通知书图片。 ",
    );
  }

  const bytes = new Uint8Array(await value.arrayBuffer());
  const detected = detectSupportedImage(bytes);
  if (!detected || detected.mimeType !== value.type) {
    throw new AppError(
      ErrorCode.VALIDATION_FAILED,
      "图片格式与文件内容不一致，请重新选择 JPG、PNG 或 WebP 图片。 ",
    );
  }

  return { file: value, ...detected };
}
