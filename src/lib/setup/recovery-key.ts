import "server-only";

import { readFileSync } from "node:fs";
import { isAbsolute, resolve, sep } from "node:path";

import { maintenanceStateDirectory, readMaintenanceProtocol } from "@/lib/maintenance/protocol";

export const RECOVERY_KEY_MAX_BYTES = 64 * 1024;
export const RECOVERY_KEY_FILE_NAME = "rivalhub-recovery-key.txt";

export type RecoveryKeyState =
  | { status: "ready"; document: string; fingerprint: string | null }
  | { status: "unavailable"; reason: "no_worker" | "no_pending_key" | "unreadable" };

/**
 * The host worker stages the `age` recovery private key exactly once. Only a
 * path inside the read-only state directory is ever read, and the key never
 * reaches a log or a JSON response.
 */
export function readPendingRecoveryKey(env: NodeJS.ProcessEnv = process.env): RecoveryKeyState {
  const protocol = readMaintenanceProtocol(env);
  const status = protocol.status;
  if (!status) return { status: "unavailable", reason: "no_worker" };

  const pendingPath = status.pendingSetupKeyPath;
  if (!pendingPath || !isAbsolute(pendingPath)) {
    return { status: "unavailable", reason: "no_pending_key" };
  }
  const stateDirectory = maintenanceStateDirectory(env);
  const resolved = resolve(pendingPath);
  if (!resolved.startsWith(stateDirectory + sep)) {
    return { status: "unavailable", reason: "unreadable" };
  }

  try {
    const content = readFileSync(resolved, "utf8");
    if (!content.trim() || Buffer.byteLength(content, "utf8") > RECOVERY_KEY_MAX_BYTES) {
      return { status: "unavailable", reason: "unreadable" };
    }
    return {
      status: "ready",
      document: buildHandoverDocument(content.trim(), status.ageKeyFingerprint),
      fingerprint: status.ageKeyFingerprint,
    };
  } catch {
    return { status: "unavailable", reason: "unreadable" };
  }
}

const AGE_SECRET_KEY_LINE = /^AGE-SECRET-KEY-(?:PQ-)?1[0-9A-Z]+$/;

/** age skips `#` lines and blank lines, so every explanation stays a comment. */
function comment(line: string): string {
  if (line.startsWith("#")) return line;
  return line.length === 0 ? "#" : `# ${line}`;
}

/**
 * The downloaded file doubles as an `age -d -i` identity file, so the secret
 * key line must stay the only uncommented line.
 */
export function buildHandoverDocument(key: string, fingerprint: string | null): string {
  const lines = [
    "RivalHub 离线恢复密钥",
    "====================",
    "",
    ...key.split(/\r?\n/),
    "",
    ...(fingerprint ? [`公钥指纹：${fingerprint}`, ""] : []),
    "交接说明：",
    "1. 这把私钥是解密本实例加密备份的唯一凭据，服务器只保留公钥。",
    "2. 请离线妥善保管（密码管理器、加密 U 盘或打印件），不要留在服务器、邮箱或聊天记录中。",
    "3. 换届交接时请连同云服务器账号、域名账号与外部服务账号一并移交。",
    "4. 丢失这把私钥将无法恢复任何历史备份；RivalHub 无法为你重新生成它。",
    "",
  ];
  return lines
    .map((line) => {
      const trimmed = line.trim();
      return AGE_SECRET_KEY_LINE.test(trimmed) ? trimmed : comment(line);
    })
    .join("\n");
}
