import "server-only";

import { timingSafeEqual } from "node:crypto";

import { getIronSession, type IronSession } from "iron-session";
import { cookies } from "next/headers";

export const SETUP_TOKEN_ENV = "RIVALHUB_SETUP_TOKEN";
/** Optional absolute expiry of the one-time token, as an ISO-8601 instant. */
export const SETUP_TOKEN_EXPIRES_AT_ENV = "RIVALHUB_SETUP_TOKEN_EXPIRES_AT";
export const SETUP_SESSION_COOKIE_NAME = "rivalhub-setup";
/** Short-lived: the wizard is either finished in one sitting or resumed by the admin login. */
export const SETUP_SESSION_MAX_AGE_SECONDS = 2 * 60 * 60;

interface SetupSessionPayload {
  authorizedAt?: number;
}

function setupSessionOptions() {
  const password = process.env.ADMIN_SESSION_SECRET;
  if (!password || password.length < 32) {
    throw new Error("ADMIN_SESSION_SECRET must be at least 32 characters");
  }
  return {
    password,
    cookieName: SETUP_SESSION_COOKIE_NAME,
    ttl: SETUP_SESSION_MAX_AGE_SECONDS,
    cookieOptions: {
      secure: process.env.NODE_ENV === "production",
      httpOnly: true,
      sameSite: "lax" as const,
      maxAge: SETUP_SESSION_MAX_AGE_SECONDS,
      path: "/",
    },
  };
}

export function isSetupTokenConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
  return Boolean(env[SETUP_TOKEN_ENV]?.trim());
}

/** Constant-time comparison against the deployment-layer one-time token. */
export function verifySetupToken(
  provided: string | null | undefined,
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  const expected = env[SETUP_TOKEN_ENV]?.trim();
  if (!expected || !provided) return false;
  const left = Buffer.from(provided.trim());
  const right = Buffer.from(expected);
  return left.byteLength === right.byteLength && timingSafeEqual(left, right);
}

/**
 * An unset or unparsable expiry never rejects the token; only a configured
 * instant that has already passed does.
 */
export function isSetupTokenExpired(
  env: NodeJS.ProcessEnv = process.env,
  now: number = Date.now(),
): boolean {
  const raw = env[SETUP_TOKEN_EXPIRES_AT_ENV]?.trim();
  if (!raw) return false;
  const expiresAt = Date.parse(raw);
  return Number.isFinite(expiresAt) && now >= expiresAt;
}

async function readSetupSessionCookie(): Promise<IronSession<SetupSessionPayload>> {
  return getIronSession<SetupSessionPayload>(await cookies(), setupSessionOptions());
}

export async function isSetupSessionAuthorized(now: number = Date.now()): Promise<boolean> {
  const session = await readSetupSessionCookie();
  const authorizedAt = session.authorizedAt;
  if (typeof authorizedAt !== "number" || !Number.isFinite(authorizedAt)) return false;
  return now - authorizedAt < SETUP_SESSION_MAX_AGE_SECONDS * 1000;
}

export async function createSetupSession(now: number = Date.now()): Promise<void> {
  const session = await readSetupSessionCookie();
  session.authorizedAt = now;
  await session.save();
}

export async function destroySetupSession(): Promise<void> {
  const session = await readSetupSessionCookie();
  session.destroy();
}
