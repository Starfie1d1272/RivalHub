import "server-only";

import { isIP } from "node:net";
import { headers } from "next/headers";
import { AppError, ErrorCode, ERROR_MESSAGES } from "@/lib/errors";
import { normalizeEmail } from "@/lib/utils/email";

const minuteMs = 60_000;
const key = Symbol.for("rivalhub.auth-admission");
type State = {
  minute: number;
  attempts: Map<string, number>;
  bcryptInFlight: number;
  mailHour: number;
  mailCount: number;
};
const globals = globalThis as typeof globalThis & { [key]?: State };
const nodeProcess = process as NodeJS.Process & { [key]?: State };
const state =
  (globals[key] ??=
  nodeProcess[key] ??=
    {
      minute: -1,
      attempts: new Map(),
      bcryptInFlight: 0,
      mailHour: -1,
      mailCount: 0,
    });

function rejectAdmission(): never {
  throw new AppError(ErrorCode.AUTH_RATE_LIMITED, ERROR_MESSAGES.AUTH_RATE_LIMITED);
}

function countAttempts(buckets: ReadonlyArray<readonly [string, number]>) {
  const minute = Math.floor(Date.now() / minuteMs);
  if (state.minute !== minute) {
    state.minute = minute;
    state.attempts.clear();
  }
  const newKeys = buckets.filter(([bucket]) => !state.attempts.has(bucket)).length;
  if (
    state.attempts.size + newKeys > 4096 ||
    buckets.some(([bucket, limit]) => (state.attempts.get(bucket) ?? 0) >= limit)
  )
    rejectAdmission();

  for (const [bucket] of buckets) state.attempts.set(bucket, (state.attempts.get(bucket) ?? 0) + 1);
}

const emailBucket = (email: string) => [`email:${normalizeEmail(email)}`, 20] as const;

export async function admitAuthRequest(email?: string) {
  // Compose keeps Next private and Caddy overwrites this header at ingress.
  const ip =
    process.env.RIVALHUB_TRUST_CADDY_CLIENT_IP === "1"
      ? (await headers()).get("x-rivalhub-client-ip")
      : null;
  const sourceBucket = [`ip:${ip && isIP(ip) ? ip : "unknown"}`, 120] as const;
  countAttempts(email ? [sourceBucket, emailBucket(email)] : [sourceBucket]);
}

/** For actions whose email is resolved from a server-side credential or proof. */
export function admitAuthEmail(email: string) {
  countAttempts([emailBucket(email)]);
}

export async function withBcryptAdmission<T>(work: () => Promise<T>): Promise<T> {
  if (state.bcryptInFlight >= 6) rejectAdmission();
  state.bcryptInFlight++;
  try {
    return await work();
  } finally {
    state.bcryptInFlight--;
  }
}

export function reserveAuthEmailDelivery() {
  const hour = Math.floor(Date.now() / (60 * minuteMs));
  if (state.mailHour !== hour) {
    state.mailHour = hour;
    state.mailCount = 0;
  }
  if (state.mailCount >= 120) return false;
  state.mailCount++;
  return true;
}
