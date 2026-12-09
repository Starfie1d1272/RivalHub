export type PublicRuntimeConfig = {
  appOrigin: string;
  turnstileSiteKey: string;
  authEmailResendCooldownSeconds: number;
};

/**
 * Read only explicitly public values; never serialize the environment itself.
 * `turnstileSiteKey` defaults to the build-time variable and is overridden by
 * the caller with the effective (database + host override) site key.
 */
export function readPublicRuntimeConfig(
  env: NodeJS.ProcessEnv,
  turnstileSiteKey: string = env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() ?? "",
): PublicRuntimeConfig {
  return {
    appOrigin: requireApplicationOrigin(env),
    turnstileSiteKey,
    authEmailResendCooldownSeconds: readAuthEmailResendCooldown(env),
  };
}

export function readAuthEmailResendCooldown(env: NodeJS.ProcessEnv = process.env): number {
  const seconds = Number(env.NEXT_PUBLIC_AUTH_EMAIL_RESEND_COOLDOWN_SECONDS);
  return Number.isSafeInteger(seconds) && seconds > 0 ? seconds : 60;
}

export function requireApplicationOrigin(env: NodeJS.ProcessEnv = process.env): string {
  return requireHttpOrigin(env.NEXT_PUBLIC_APP_URL, "NEXT_PUBLIC_APP_URL");
}

export function requireHttpOrigin(value: string | undefined, name: string): string {
  const url = URL.parse(value?.trim() ?? "");
  if (!url) throw new Error(`${name} 必须是有效的 HTTP(S) origin。`);
  const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (
    (url.protocol !== "https:" && !(url.protocol === "http:" && loopback)) ||
    url.username ||
    url.password ||
    url.pathname !== "/" ||
    url.search ||
    url.hash
  ) {
    throw new Error(`${name} 必须是 HTTPS origin（本地 loopback 可用 HTTP）。`);
  }
  return url.origin;
}
