import { createHash } from "node:crypto";
import {
  EDUCATION_EVIDENCE_MAX_BYTES,
  LOGO_MAX_BYTES,
  type SUPPORTED_IMAGE_TYPES,
} from "@/lib/config/upload-limits";
import { AppError, ErrorCode } from "@/lib/errors";
import type { storedAssets } from "@/db/schema/stored-assets";

type Asset = typeof storedAssets.$inferInsert;
export type StoredImage = Pick<
  Asset,
  "kind" | "visibility" | "contentType" | "contentHash" | "bytes"
>;

export function prepareStoredImage(
  kind: Asset["kind"],
  visibility: Asset["visibility"],
  bytes: Buffer,
  mime: string,
): StoredImage {
  const limit = kind === "education-evidence" ? EDUCATION_EVIDENCE_MAX_BYTES : LOGO_MAX_BYTES;
  const detected = detectSupportedImage(bytes);
  if (!bytes.length || bytes.length > limit || mime !== detected?.mimeType)
    throw new AppError(ErrorCode.VALIDATION_FAILED, "图片格式、内容或大小无效。");
  return {
    kind,
    visibility,
    contentType: detected.mimeType,
    contentHash: createHash("sha256").update(bytes).digest("hex"),
    bytes,
  };
}

export interface SupportedImage {
  mimeType: (typeof SUPPORTED_IMAGE_TYPES)[number];
  extension: "jpg" | "png" | "webp";
}

export function detectSupportedImage(bytes: Uint8Array): SupportedImage | null {
  if (hasPrefix(bytes, [0xff, 0xd8, 0xff])) return { mimeType: "image/jpeg", extension: "jpg" };
  if (hasPrefix(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
    return { mimeType: "image/png", extension: "png" };
  if (
    hasPrefix(bytes, [0x52, 0x49, 0x46, 0x46]) &&
    hasPrefix(bytes.slice(8), [0x57, 0x45, 0x42, 0x50])
  ) {
    return { mimeType: "image/webp", extension: "webp" };
  }
  return null;
}

function hasPrefix(bytes: Uint8Array, prefix: readonly number[]): boolean {
  return bytes.length >= prefix.length && prefix.every((byte, index) => bytes[index] === byte);
}
