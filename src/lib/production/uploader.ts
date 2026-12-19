import "server-only";
import { createPublicKey, verify } from "node:crypto";
import { z } from "zod";

export const UPLOADER_PRODUCT_ID = "rivalhub-demo-uploader";
export const UPLOADER_MANIFEST_URL =
  "https://dakupdate.starfie1d.top/releases/uploader/latest.json";
export const UPLOADER_MANIFEST_SIG_URL = `${UPLOADER_MANIFEST_URL}.sig`;
export const UPLOADER_FALLBACK_INSTALL_URL =
  "https://github.com/Starfie1d1272/cs2-demo-analysis-kit/releases?q=uploader-v";
// Must match UPLOADER_MANIFEST_PUBLIC_KEY in cs2-demo-analysis-kit/python/src/cs2dak/uploader_update.py.
export const UPLOADER_MANIFEST_PUBLIC_KEY = "5mVTYMd5EKq1z5lys29WI7HcSHagzrTPtZhjdMSpLwA=";

const ED25519_SPKI_PREFIX = Buffer.from("302a300506032b6570032100", "hex");
const VERSION_TRIPLE = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
const POLICY_CACHE_MS = 5 * 60_000;
const POLICY_ERROR_CACHE_MS = 30_000;

let policyCache: { expiresAt: number; minVersion: string | null } | null = null;
let inflightPolicy: Promise<string | null> | null = null;

function compareVersionTriple(a: string, b: string): number {
  const left = a.split(".").map(Number);
  const right = b.split(".").map(Number);
  for (let i = 0; i < 3; i++) {
    if (left[i] !== right[i]) return left[i]! < right[i]! ? -1 : 1;
  }
  return 0;
}

function isAllowedAssetUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return (
      url.protocol === "https:" &&
      url.hostname === "dakupdate.starfie1d.top" &&
      url.pathname.startsWith("/releases/") &&
      !url.username &&
      !url.password
    );
  } catch {
    return false;
  }
}

export function verifyUploaderManifestSignature(
  manifestBytes: Uint8Array,
  signatureB64Text: string,
  publicKeyB64: string = UPLOADER_MANIFEST_PUBLIC_KEY,
): boolean {
  try {
    const rawKey = Buffer.from(publicKeyB64.replace(/\s+/g, ""), "base64");
    const rawSig = Buffer.from(signatureB64Text.replace(/\s+/g, ""), "base64");
    if (rawKey.length !== 32 || rawSig.length !== 64) return false;
    const key = createPublicKey({
      key: Buffer.concat([ED25519_SPKI_PREFIX, rawKey]),
      format: "der",
      type: "spki",
    });
    return verify(null, manifestBytes, key, rawSig);
  } catch {
    return false;
  }
}

const asset = z.object({ urls: z.array(z.string().url()).min(1) });
const installerAsset = asset.extend({
  name: z.string().regex(/\.exe$/i),
  size: z.number().int().positive(),
  sha256: z.string().regex(/^[a-f0-9]{64}$/i),
});
const manifest = z.object({
  schemaVersion: z.literal("cs2-demo-analysis-kit/uploader-distribution-1"),
  assets: z.object({ windows: asset, macos: asset, windowsInstaller: z.unknown().optional() }),
});
const versionPolicyManifest = z.object({
  schemaVersion: z.literal("cs2-demo-analysis-kit/uploader-distribution-1"),
  version: z.string().regex(VERSION_TRIPLE),
  minimumSupportedVersion: z.string().regex(VERSION_TRIPLE).optional(),
  assets: z.object({ windowsInstaller: installerAsset }),
});

export function resetUploaderVersionPolicyCacheForTest(): void {
  policyCache = null;
  inflightPolicy = null;
}

async function fetchVerifiedVersionPolicy(publicKeyB64: string): Promise<string | null> {
  const signal = AbortSignal.timeout(2500);
  const [manifestRes, sigRes] = await Promise.all([
    fetch(UPLOADER_MANIFEST_URL, { cache: "no-store", signal }),
    fetch(UPLOADER_MANIFEST_SIG_URL, { cache: "no-store", signal }),
  ]);
  if (!manifestRes.ok || !sigRes.ok) return null;

  const manifestBytes = new Uint8Array(await manifestRes.arrayBuffer());
  const sigText = await sigRes.text();
  if (!verifyUploaderManifestSignature(manifestBytes, sigText, publicKeyB64)) return null;

  const parsed = versionPolicyManifest.safeParse(
    JSON.parse(Buffer.from(manifestBytes).toString("utf8")),
  );
  if (!parsed.success) return null;
  if (!parsed.data.assets.windowsInstaller.urls.some(isAllowedAssetUrl)) return null;

  const minVersion = parsed.data.minimumSupportedVersion ?? parsed.data.version;
  if (compareVersionTriple(minVersion, parsed.data.version) > 0) return null;
  return minVersion;
}

/**
 * Reads the minimum required Uploader version from the signed public Uploader
 * manifest pair using a single in-process TTL cache with in-flight coalescing.
 * Fails open (returns null) if unsigned, invalid, mismatched, or unreachable.
 */
export async function readUploaderVersionPolicy(
  publicKeyB64: string = UPLOADER_MANIFEST_PUBLIC_KEY,
): Promise<string | null> {
  const now = Date.now();
  if (policyCache && now < policyCache.expiresAt) return policyCache.minVersion;
  if (inflightPolicy) return inflightPolicy;

  inflightPolicy = (async () => {
    try {
      const minVersion = await fetchVerifiedVersionPolicy(publicKeyB64);
      policyCache = {
        expiresAt: Date.now() + (minVersion ? POLICY_CACHE_MS : POLICY_ERROR_CACHE_MS),
        minVersion,
      };
      return minVersion;
    } catch {
      policyCache = { expiresAt: Date.now() + POLICY_ERROR_CACHE_MS, minVersion: null };
      return null;
    } finally {
      inflightPolicy = null;
    }
  })();
  return inflightPolicy;
}

export async function readUploaderDownloads(): Promise<{
  windows: string;
  macos: string;
  windowsZip?: string;
} | null> {
  try {
    const response = await fetch(UPLOADER_MANIFEST_URL, {
      next: { revalidate: 300 },
      signal: AbortSignal.timeout(2500),
    });
    if (!response.ok) return null;
    const parsed = manifest.safeParse(await response.json());
    if (!parsed.success) return null;
    const safe = (urls: string[]) => urls.find(isAllowedAssetUrl);
    const windows = safe(parsed.data.assets.windows.urls),
      macos = safe(parsed.data.assets.macos.urls);
    if (!windows || !macos) return null;
    // Optional new-release metadata must never invalidate the legacy ZIP/DMG pair.
    const installer = installerAsset.safeParse(parsed.data.assets.windowsInstaller);
    const windowsInstaller = installer.success ? safe(installer.data.urls) : undefined;
    return windowsInstaller
      ? { windows: windowsInstaller, windowsZip: windows, macos }
      : { windows, macos };
  } catch {
    return null;
  }
}
