import "server-only";

import { lookup } from "node:dns/promises";

import { AppError, ErrorCode } from "@/lib/errors";

/**
 * Values typed into the web form end up in server-side outbound requests, so
 * they must never be able to reach the instance's own network. Deployment
 * environment variables are exempt: an operator may legitimately point at an
 * internal endpoint.
 */

function ipv4Blocked(address: string): boolean {
  const parts = address.split(".").map((part) => Number(part));
  if (parts.length !== 4 || parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255))
    return true;
  const [a, b] = parts as [number, number, number, number];
  if (a === 0 || a === 127) return true;
  if (a === 10) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 169 && b === 254) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  return false;
}

function ipv6Blocked(address: string): boolean {
  const normalized = address.toLowerCase();
  if (normalized === "::1" || normalized === "::") return true;
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(normalized);
  if (mapped) return ipv4Blocked(mapped[1]!);
  const head = normalized.split(":")[0] ?? "";
  if (/^f[cd]/.test(head)) return true;
  if (/^fe[89ab]/.test(head)) return true;
  return false;
}

export function isBlockedAddress(address: string): boolean {
  return address.includes(":") ? ipv6Blocked(address) : ipv4Blocked(address);
}

async function assertPublicHostName(hostname: string, label: string): Promise<void> {
  if (!hostname || hostname === "localhost" || hostname.endsWith(".localhost")) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, `${label}不能指向本机地址。`);
  }
  let addresses: { address: string }[];
  try {
    addresses = await lookup(hostname, { all: true });
  } catch {
    throw new AppError(ErrorCode.VALIDATION_FAILED, `${label}无法解析，请检查地址是否正确。`);
  }
  if (addresses.length === 0 || addresses.some(({ address }) => isBlockedAddress(address))) {
    throw new AppError(
      ErrorCode.VALIDATION_FAILED,
      `${label}解析到了回环、内网或链路本地地址，已拒绝保存。`,
    );
  }
}

/** OCR endpoints are fetched by the server, so only public HTTPS is accepted. */
export async function assertPublicHttpsEndpoint(value: string, label: string): Promise<void> {
  const url = URL.parse(value.trim());
  if (!url || url.protocol !== "https:" || url.username || url.password) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, `${label}必须是公开的 HTTPS 地址。`);
  }
  await assertPublicHostName(url.hostname, label);
}

/** SMTP hosts are dialled by the server, so private destinations are refused. */
export async function assertPublicSmtpHost(value: string, label: string): Promise<void> {
  const hostname = value.trim().replace(/^\[|\]$/g, "");
  if (/^\d+\.\d+\.\d+\.\d+$/.test(hostname) || hostname.includes(":")) {
    if (isBlockedAddress(hostname)) {
      throw new AppError(ErrorCode.VALIDATION_FAILED, `${label}不能指向回环、内网或链路本地地址。`);
    }
    return;
  }
  await assertPublicHostName(hostname, label);
}
