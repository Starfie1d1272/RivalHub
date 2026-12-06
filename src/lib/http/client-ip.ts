import "server-only";
import { isIP } from "node:net";

export function trustsCaddyClientIp() {
  return process.env.RIVALHUB_TRUST_CADDY_CLIENT_IP === "1";
}

export function resolveClientIp(headers: Headers): string | null {
  // Compose keeps Next private and Caddy overwrites this header at ingress.
  if (!trustsCaddyClientIp()) return null;
  const ip = headers.get("x-rivalhub-client-ip");
  return ip && isIP(ip) ? ip : null;
}
