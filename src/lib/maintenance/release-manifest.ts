import "server-only";

export const RELEASE_MANIFEST_SCHEMA_VERSION = 2;
export const RELEASE_MANIFEST_URL_ENV = "RIVALHUB_RELEASE_MANIFEST_URL";

export interface ReleaseManifestV2 {
  schemaVersion: 2;
  tag: string;
  commit: string;
  image: string;
  deployBundleUrl: string;
  deployBundleSha256: string;
  /** Conservative SemVer lower bound for automatic / web upgrades. */
  minAutoUpgradeFrom: string | null;
  /** Conservative SemVer lower bound for automatic rollback after a migration. */
  backwardCompatibleSince: string | null;
  upgradeNotice: string | null;
}

export interface Semver {
  major: number;
  minor: number;
  patch: number;
  prerelease: readonly string[];
}

export type UpgradeBlockReason =
  | "unknown_current_tag"
  | "min_auto_upgrade_from_missing"
  | "min_auto_upgrade_from_invalid"
  | "current_tag_below_min_auto_upgrade_from"
  | "backward_compatible_since_missing"
  | "backward_compatible_since_invalid"
  | "current_tag_below_backward_compatible_since";

export interface UpgradeEligibility {
  autoUpgradeAllowed: boolean;
  rollbackCompatible: boolean;
  autoUpgradeBlockReason: UpgradeBlockReason | null;
  rollbackBlockReason: UpgradeBlockReason | null;
  upgradeNotice: string | null;
}

export function parseSemver(tag: string | null | undefined): Semver | null {
  const match = /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/.exec(
    tag?.trim() ?? "",
  );
  if (!match) return null;
  return {
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: Number(match[3]),
    prerelease: match[4] ? match[4].split(".") : [],
  };
}

/** SemVer precedence, never lexicographic. Returns null when either side is not SemVer. */
export function compareSemver(a: string, b: string): number | null {
  const left = parseSemver(a);
  const right = parseSemver(b);
  if (!left || !right) return null;
  for (const key of ["major", "minor", "patch"] as const) {
    if (left[key] !== right[key]) return left[key] < right[key] ? -1 : 1;
  }
  return comparePrerelease(left.prerelease, right.prerelease);
}

function comparePrerelease(left: readonly string[], right: readonly string[]): number {
  if (left.length === 0 && right.length === 0) return 0;
  if (left.length === 0) return 1;
  if (right.length === 0) return -1;
  for (let index = 0; index < Math.max(left.length, right.length); index += 1) {
    const a = left[index];
    const b = right[index];
    if (a === undefined) return -1;
    if (b === undefined) return 1;
    if (a === b) continue;
    const numericA = /^\d+$/.test(a);
    const numericB = /^\d+$/.test(b);
    if (numericA && numericB) return Number(a) < Number(b) ? -1 : 1;
    if (numericA) return -1;
    if (numericB) return 1;
    return a < b ? -1 : 1;
  }
  return 0;
}

const STABLE_TAG_RE = /^v\d+\.\d+\.\d+$/;
const GIT_SHA_RE = /^[0-9a-f]{40}$/;
const SHA256_RE = /^[0-9a-f]{64}$/;
const IMAGE_DIGEST_RE = /^ghcr\.io\/[a-z0-9_.-]+\/[a-z0-9_.-]+@sha256:[0-9a-f]{64}$/;

/** Exact key set of manifest v2, matching `scripts/ops/update.sh`. */
const MANIFEST_V2_KEYS = [
  "backwardCompatibleSince",
  "commit",
  "deployBundleSha256",
  "deployBundleUrl",
  "image",
  "minAutoUpgradeFrom",
  "schemaVersion",
  "tag",
  "upgradeNotice",
] as const;

/** `null` stays `null`; any other non-tag value rejects the whole manifest. */
function strictOptionalStableTag(value: unknown): { valid: boolean; tag: string | null } {
  if (value === null) return { valid: true, tag: null };
  if (typeof value !== "string" || !STABLE_TAG_RE.test(value)) return { valid: false, tag: null };
  return { valid: true, tag: value };
}

export function parseReleaseManifest(
  raw: unknown,
  expectedRepo?: string,
): ReleaseManifestV2 | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const value = raw as Record<string, unknown>;
  const keys = Object.keys(value);
  if (
    keys.length !== MANIFEST_V2_KEYS.length ||
    !keys.every((key) => (MANIFEST_V2_KEYS as readonly string[]).includes(key))
  ) {
    return null;
  }
  if (value.schemaVersion !== RELEASE_MANIFEST_SCHEMA_VERSION) return null;
  if (
    typeof value.tag !== "string" ||
    !STABLE_TAG_RE.test(value.tag) ||
    typeof value.commit !== "string" ||
    !GIT_SHA_RE.test(value.commit) ||
    typeof value.image !== "string" ||
    !IMAGE_DIGEST_RE.test(value.image) ||
    typeof value.deployBundleUrl !== "string" ||
    !value.deployBundleUrl.startsWith("https://") ||
    typeof value.deployBundleSha256 !== "string" ||
    !SHA256_RE.test(value.deployBundleSha256)
  ) {
    return null;
  }
  if (expectedRepo && !value.image.startsWith(`ghcr.io/${expectedRepo.toLowerCase()}@sha256:`)) {
    return null;
  }
  const minAutoUpgradeFrom = strictOptionalStableTag(value.minAutoUpgradeFrom);
  const backwardCompatibleSince = strictOptionalStableTag(value.backwardCompatibleSince);
  if (!minAutoUpgradeFrom.valid || !backwardCompatibleSince.valid) return null;
  const upgradeNotice = value.upgradeNotice;
  if (upgradeNotice !== null && typeof upgradeNotice !== "string") return null;
  return {
    schemaVersion: RELEASE_MANIFEST_SCHEMA_VERSION,
    tag: value.tag,
    commit: value.commit,
    image: value.image,
    deployBundleUrl: value.deployBundleUrl,
    deployBundleSha256: value.deployBundleSha256,
    minAutoUpgradeFrom: minAutoUpgradeFrom.tag,
    backwardCompatibleSince: backwardCompatibleSince.tag,
    upgradeNotice,
  };
}

/**
 * `null`, missing and unrecognised lower bounds are all treated conservatively:
 * the corresponding automatic operation is refused and the maintainer is
 * pointed at the release notice instead.
 */
export function evaluateUpgradeEligibility(
  currentTag: string,
  manifest: ReleaseManifestV2,
): UpgradeEligibility {
  const current = parseSemver(currentTag);
  if (!current) {
    return {
      autoUpgradeAllowed: false,
      rollbackCompatible: false,
      autoUpgradeBlockReason: "unknown_current_tag",
      rollbackBlockReason: "unknown_current_tag",
      upgradeNotice: manifest.upgradeNotice,
    };
  }

  const autoUpgrade = evaluateBound(
    currentTag,
    manifest.minAutoUpgradeFrom,
    "min_auto_upgrade_from_missing",
    "min_auto_upgrade_from_invalid",
    "current_tag_below_min_auto_upgrade_from",
  );
  const rollback = evaluateBound(
    currentTag,
    manifest.backwardCompatibleSince,
    "backward_compatible_since_missing",
    "backward_compatible_since_invalid",
    "current_tag_below_backward_compatible_since",
  );

  return {
    autoUpgradeAllowed: autoUpgrade.allowed,
    rollbackCompatible: rollback.allowed,
    autoUpgradeBlockReason: autoUpgrade.reason,
    rollbackBlockReason: rollback.reason,
    upgradeNotice: manifest.upgradeNotice,
  };
}

function evaluateBound(
  currentTag: string,
  bound: string | null,
  missing: UpgradeBlockReason,
  invalid: UpgradeBlockReason,
  below: UpgradeBlockReason,
): { allowed: boolean; reason: UpgradeBlockReason | null } {
  if (bound === null) return { allowed: false, reason: missing };
  const comparison = compareSemver(currentTag, bound);
  if (comparison === null) return { allowed: false, reason: invalid };
  return comparison >= 0 ? { allowed: true, reason: null } : { allowed: false, reason: below };
}

export const DEFAULT_RELEASE_REPO = "Starfie1d1272/RivalHub";
export const RELEASE_REPO_ENV = "RIVALHUB_RELEASE_REPO";

/**
 * Public GitHub release transport mirrors shared with Mizar. Mirrors are opt-in
 * (`allowMirrors`) and limited to non-privileged version discovery in the admin
 * UI; actual root upgrades are executed by the host updater against the trusted
 * release source.
 */
export const DEFAULT_RELEASE_MANIFEST_PROXIES = [
  "https://gh-proxy.org/",
  "https://gh-proxy.com/",
  "https://ghproxy.net/",
] as const;

export function resolveReleaseManifestUrl(env: NodeJS.ProcessEnv = process.env): string | null {
  const explicit = env[RELEASE_MANIFEST_URL_ENV]?.trim();
  if (explicit) return explicit;
  const repo = env[RELEASE_REPO_ENV]?.trim() || DEFAULT_RELEASE_REPO;
  if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repo)) return null;
  return `https://github.com/${repo}/releases/latest/download/release-manifest.json`;
}

export function resolveReleaseManifestUrls(
  env: NodeJS.ProcessEnv = process.env,
  options: { allowMirrors?: boolean } = {},
): string[] {
  const explicit = env[RELEASE_MANIFEST_URL_ENV]?.trim();
  if (explicit) return [explicit];
  const canonical = resolveReleaseManifestUrl(env);
  if (!canonical) return [];
  if (options.allowMirrors !== true) return [canonical];
  return [canonical, ...DEFAULT_RELEASE_MANIFEST_PROXIES.map((proxy) => `${proxy}${canonical}`)];
}

export interface ReleaseManifestFetchOptions {
  /** 仅非特权 UI 版本展示允许并发回退到公共镜像；升级校验默认只使用可信源。 */
  allowMirrors?: boolean;
  timeoutMs?: number;
}

export async function fetchLatestReleaseManifest(
  env: NodeJS.ProcessEnv = process.env,
  options: ReleaseManifestFetchOptions = {},
): Promise<ReleaseManifestV2 | null> {
  const allowMirrors = options.allowMirrors === true;
  const timeoutMs = options.timeoutMs ?? 5_000;
  const urls = resolveReleaseManifestUrls(env, { allowMirrors });
  if (urls.length === 0) return null;
  const expectedRepo = env[RELEASE_REPO_ENV]?.trim() || DEFAULT_RELEASE_REPO;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await Promise.any(
      urls.map(async (url) => {
        const response = await fetch(url, {
          signal: controller.signal,
          cache: "no-store",
        });
        if (!response.ok) throw new Error(`manifest HTTP ${response.status}`);
        const manifest = parseReleaseManifest(await response.json(), expectedRepo);
        if (!manifest) throw new Error("invalid release manifest payload");
        return manifest;
      }),
    );
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
    controller.abort();
  }
}
