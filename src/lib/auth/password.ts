import "server-only";

import bcrypt from "bcryptjs";
import { MAX_PASSWORD_BYTES } from "@/lib/config/auth-config";
import { AppError, ErrorCode } from "@/lib/errors";
import { withBcryptAdmission } from "./admission";

const BCRYPT_ROUNDS = 10;
const DUMMY_HASH = "$2b$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2uheWG/igi.";

export async function hashNewPassword(password: string): Promise<string> {
  if (Buffer.byteLength(password, "utf8") > MAX_PASSWORD_BYTES)
    throw new AppError(ErrorCode.VALIDATION_FAILED, `密码最多 ${MAX_PASSWORD_BYTES} 个 UTF-8 字节`);
  return withBcryptAdmission(() => bcrypt.hash(password, BCRYPT_ROUNDS));
}

export async function verifyPassword(password: string, hash: string | null): Promise<boolean> {
  const validHash = hash && /^\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}$/.test(hash);
  const matches = await withBcryptAdmission(() =>
    bcrypt.compare(password, validHash ? hash : DUMMY_HASH),
  );
  return Boolean(validHash && matches);
}
