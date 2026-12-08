import "server-only";

import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

import type { EncryptedSecret } from "@/db/schema";

const ALGORITHM = "aes-256-gcm";
const KEY_BYTES = 32;
const IV_BYTES = 12;
const AUTH_TAG_BYTES = 16;
export const CONFIG_MASTER_KEY_ENV = "RIVALHUB_CONFIG_MASTER_KEY";

/**
 * Deployment-layer master key. It never enters the database or the browser:
 * only AES-256-GCM envelopes derived from it are persisted.
 */
export function readConfigMasterKey(env: NodeJS.ProcessEnv = process.env): Buffer {
  const raw = env[CONFIG_MASTER_KEY_ENV]?.trim();
  if (!raw) {
    throw new Error(`${CONFIG_MASTER_KEY_ENV} 未配置，无法读写应用层加密配置。`);
  }
  const key = /^[0-9a-f]{64}$/i.test(raw) ? Buffer.from(raw, "hex") : Buffer.from(raw, "base64");
  if (key.byteLength !== KEY_BYTES) {
    throw new Error(`${CONFIG_MASTER_KEY_ENV} 必须是 32 字节密钥（64 位十六进制或 base64）。`);
  }
  return key;
}

export function isConfigMasterKeyAvailable(env: NodeJS.ProcessEnv = process.env): boolean {
  try {
    readConfigMasterKey(env);
    return true;
  } catch {
    return false;
  }
}

export function encryptSecret(
  plaintext: string,
  key: Buffer = readConfigMasterKey(),
): EncryptedSecret {
  if (!plaintext) throw new Error("待加密的配置值不能为空。");
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv(ALGORITHM, key, iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  return {
    algorithm: ALGORITHM,
    iv: iv.toString("base64"),
    authTag: cipher.getAuthTag().toString("base64"),
    ciphertext: ciphertext.toString("base64"),
  };
}

export function decryptSecret(value: EncryptedSecret, key: Buffer = readConfigMasterKey()): string {
  const iv = decodeFixed(value.iv, IV_BYTES, "iv");
  const authTag = decodeFixed(value.authTag, AUTH_TAG_BYTES, "authTag");
  const ciphertext = Buffer.from(value.ciphertext, "base64");
  const decipher = createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(authTag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString("utf8");
}

export function isEncryptedSecret(value: unknown): value is EncryptedSecret {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const candidate = value as Record<string, unknown>;
  return (
    candidate.algorithm === ALGORITHM &&
    typeof candidate.iv === "string" &&
    typeof candidate.authTag === "string" &&
    typeof candidate.ciphertext === "string"
  );
}

/** Front-end projection: never exposes plaintext, only whether a secret is stored. */
export interface MaskedSecret {
  configured: boolean;
  masked: true;
}

export function maskSecret(value: EncryptedSecret | null | undefined): MaskedSecret {
  return { configured: isEncryptedSecret(value), masked: true };
}

function decodeFixed(value: string, bytes: number, field: string): Buffer {
  const decoded = Buffer.from(value, "base64");
  if (decoded.byteLength !== bytes) {
    throw new Error(`加密配置字段 ${field} 长度非法。`);
  }
  return decoded;
}
