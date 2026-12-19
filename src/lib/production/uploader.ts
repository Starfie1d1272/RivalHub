import "server-only";
import { z } from "zod";
export const UPLOADER_PRODUCT_ID = "rivalhub-demo-uploader";
export const UPLOADER_MANIFEST_URL =
  "https://dakupdate.starfie1d.top/releases/uploader/latest.json";
export const UPLOADER_FALLBACK_INSTALL_URL =
  "https://github.com/Starfie1d1272/cs2-demo-analysis-kit/releases/latest";
const VERSION_TRIPLE = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
const POLICY_CACHE_MS = 5 * 60_000;
const POLICY_ERROR_CACHE_MS = 30_000;

let policyCache: { expiresAt: number; minVersion: string | null } | null = null;
const asset = z.object({ urls: z.array(z.string().url()).min(1) });
const manifest = z.object({
  schemaVersion: z.literal("cs2-demo-analysis-kit/uploader-distribution-1"),
  assets: z.object({ windows: asset, macos: asset, windowsInstaller: z.unknown().optional() }),
});
const versionPolicyManifest = z.object({
  schemaVersion: z.literal("cs2-demo-analysis-kit/uploader-distribution-1"),
  version: z.string().regex(VERSION_TRIPLE),
  minimumSupportedVersion: z.string().regex(VERSION_TRIPLE).optional(),
});

export function resetUploaderVersionPolicyCacheForTest(): void {
  policyCache = null;
}

/**
 * Reads the minimum required Uploader version from the public Uploader manifest.
 * Uses minimumSupportedVersion when declared; otherwise tracks the latest version.
 * Fails open (returns null) so CDN hiccups never block match submissions.
 */
export async function readUploaderVersionPolicy(): Promise<string | null> {
  const now = Date.now();
  if (policyCache && now < policyCache.expiresAt) return policyCache.minVersion;
  try {
    const response = await fetch(UPLOADER_MANIFEST_URL, {
      next: { revalidate: 300 },
      signal: AbortSignal.timeout(2500),
    });
    if (!response.ok) {
      policyCache = { expiresAt: now + POLICY_ERROR_CACHE_MS, minVersion: null };
      return null;
    }
    const parsed = versionPolicyManifest.safeParse(await response.json());
    if (!parsed.success) {
      policyCache = { expiresAt: now + POLICY_ERROR_CACHE_MS, minVersion: null };
      return null;
    }
    const minVersion = parsed.data.minimumSupportedVersion ?? parsed.data.version;
    policyCache = { expiresAt: now + POLICY_CACHE_MS, minVersion };
    return minVersion;
  } catch {
    policyCache = { expiresAt: now + POLICY_ERROR_CACHE_MS, minVersion: null };
    return null;
  }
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
    const safe = (urls: string[]) =>
      urls.find((value) => {
        const url = new URL(value);
        return (
          url.protocol === "https:" &&
          url.hostname === "dakupdate.starfie1d.top" &&
          url.pathname.startsWith("/releases/") &&
          !url.username &&
          !url.password
        );
      });
    const windows = safe(parsed.data.assets.windows.urls),
      macos = safe(parsed.data.assets.macos.urls);
    if (!windows || !macos) return null;
    // Optional new-release metadata must never invalidate the legacy ZIP/DMG pair.
    const installer = asset
      .extend({
        name: z.string().regex(/\.exe$/i),
        size: z.number().int().positive(),
        sha256: z.string().regex(/^[a-f0-9]{64}$/i),
      })
      .safeParse(parsed.data.assets.windowsInstaller);
    const windowsInstaller = installer.success ? safe(installer.data.urls) : undefined;
    return windowsInstaller
      ? { windows: windowsInstaller, windowsZip: windows, macos }
      : { windows, macos };
  } catch {
    return null;
  }
}
