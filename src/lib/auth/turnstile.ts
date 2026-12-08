import "server-only";

import { captureException, logEvent } from "@/lib/observability/server";
import { readEffectiveTurnstileConfig } from "@/lib/settings/service";

const SITEVERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
const VERIFY_TIMEOUT_MS = 10_000;

export type TurnstileVerifyResult =
  | { status: "skipped" }
  | { status: "passed" }
  | { status: "rejected"; errorCodes: string[] }
  | { status: "unavailable" };

/**
 * Turnstile stays optional: without a configured secret the check is skipped.
 * Once configured, a missing or rejected token fails closed.
 */
export async function verifyTurnstileToken(
  token: string | undefined,
  operation: string,
): Promise<TurnstileVerifyResult> {
  const { secretKey } = await readEffectiveTurnstileConfig();
  if (!secretKey) return { status: "skipped" };
  if (typeof token !== "string" || !token)
    return { status: "rejected", errorCodes: ["missing_input_response"] };
  try {
    const response = await fetch(SITEVERIFY_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ secret: secretKey, response: token }),
      signal: AbortSignal.timeout(VERIFY_TIMEOUT_MS),
    });
    const data = (await response.json()) as {
      success?: boolean;
      "error-codes"?: string[];
      hostname?: string;
      action?: string;
    };
    if (data.success === true) return { status: "passed" };
    const errorCodes = (data["error-codes"] ?? []).slice(0, 3);
    logEvent({
      level: "warn",
      event: "auth.turnstile.rejected",
      scope: "security",
      operation,
      errorClass: "expected",
      safeContext: { errorCodes, hostname: data.hostname, action: data.action },
    });
    return { status: "rejected", errorCodes };
  } catch (error) {
    captureException("provider.turnstile.failure", error, {
      scope: "provider",
      operation: "turnstile.verify",
      errorClass: "dependency",
      retryable: true,
      safeContext: { provider: "turnstile" },
    });
    return { status: "unavailable" };
  }
}
