import { afterEach, describe, expect, it, vi } from "vitest";

import {
  DEFAULT_RELEASE_MANIFEST_PROXIES,
  fetchLatestReleaseManifest,
  parseReleaseManifest,
  resolveReleaseManifestUrls,
  RELEASE_MANIFEST_URL_ENV,
  type ReleaseManifestV2,
} from "@/lib/maintenance/release-manifest";

const REPO = "Starfie1d1272/RivalHub";
const CANONICAL = `https://github.com/${REPO}/releases/latest/download/release-manifest.json`;

function manifest(overrides: Partial<Record<keyof ReleaseManifestV2, unknown>> = {}) {
  return {
    schemaVersion: 2,
    tag: "v2.30.0",
    commit: "a".repeat(40),
    image: `ghcr.io/starfie1d1272/rivalhub@sha256:${"b".repeat(64)}`,
    deployBundleUrl: "https://example.com/bundle.tar.gz",
    deployBundleSha256: "c".repeat(64),
    minAutoUpgradeFrom: "v2.29.0",
    backwardCompatibleSince: "v2.29.1",
    upgradeNotice: "请先备份。",
    ...overrides,
  };
}

function env(overrides: Record<string, string | undefined> = {}): NodeJS.ProcessEnv {
  const base: NodeJS.ProcessEnv = { ...process.env, RIVALHUB_RELEASE_REPO: REPO, ...overrides };
  if (!(RELEASE_MANIFEST_URL_ENV in overrides)) delete base[RELEASE_MANIFEST_URL_ENV];
  return base;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("parseReleaseManifest", () => {
  it("accepts a complete v2 manifest with populated compatibility bounds", () => {
    expect(parseReleaseManifest(manifest(), REPO)).toEqual(manifest());
  });

  it("accepts null compatibility bounds and a null notice", () => {
    const payload = manifest({
      minAutoUpgradeFrom: null,
      backwardCompatibleSince: null,
      upgradeNotice: null,
    });
    expect(parseReleaseManifest(payload, REPO)).toEqual(payload);
  });

  it("rejects an image from another repository", () => {
    const payload = manifest({
      image: `ghcr.io/someone-else/rivalhub@sha256:${"b".repeat(64)}`,
    });
    expect(parseReleaseManifest(payload, REPO)).toBeNull();
  });

  it("rejects a manifest with a missing field", () => {
    const payload = manifest();
    delete (payload as Record<string, unknown>).upgradeNotice;
    expect(parseReleaseManifest(payload, REPO)).toBeNull();
  });

  it("rejects a manifest with an extra field", () => {
    expect(parseReleaseManifest({ ...manifest(), extra: true }, REPO)).toBeNull();
  });

  it("rejects a non-null, non-tag minAutoUpgradeFrom", () => {
    expect(parseReleaseManifest(manifest({ minAutoUpgradeFrom: "2.29.0" }), REPO)).toBeNull();
  });

  it("rejects a non-null, non-tag backwardCompatibleSince", () => {
    expect(parseReleaseManifest(manifest({ backwardCompatibleSince: "v2.29" }), REPO)).toBeNull();
  });

  it("rejects a non-string upgradeNotice", () => {
    expect(parseReleaseManifest(manifest({ upgradeNotice: 42 }), REPO)).toBeNull();
  });
});

describe("resolveReleaseManifestUrls", () => {
  it("returns only the canonical URL by default", () => {
    expect(resolveReleaseManifestUrls(env())).toEqual([CANONICAL]);
    expect(resolveReleaseManifestUrls(env(), { allowMirrors: false })).toEqual([CANONICAL]);
  });

  it("appends the public mirrors when mirrors are allowed", () => {
    expect(resolveReleaseManifestUrls(env(), { allowMirrors: true })).toEqual([
      CANONICAL,
      ...DEFAULT_RELEASE_MANIFEST_PROXIES.map((proxy) => `${proxy}${CANONICAL}`),
    ]);
  });

  it("honours an explicit URL alone regardless of the mirror flag", () => {
    const explicit = "https://mirror.example.com/release-manifest.json";
    const configured = env({ [RELEASE_MANIFEST_URL_ENV]: explicit });
    expect(resolveReleaseManifestUrls(configured)).toEqual([explicit]);
    expect(resolveReleaseManifestUrls(configured, { allowMirrors: true })).toEqual([explicit]);
  });
});

describe("fetchLatestReleaseManifest", () => {
  const valid = manifest();

  it("falls back to a mirror when the canonical source fails and mirrors are allowed", async () => {
    const fetchMock = vi.fn(async (url: string) => {
      if (url === CANONICAL) throw new Error("canonical unreachable");
      return new Response(JSON.stringify(valid), { status: 200 });
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(fetchLatestReleaseManifest(env(), { allowMirrors: true })).resolves.toEqual(valid);
  });

  it("never requests a mirror when mirrors are disabled", async () => {
    const requested: string[] = [];
    const fetchMock = vi.fn(async (url: string) => {
      requested.push(url);
      return new Response(null, { status: 503 });
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(fetchLatestReleaseManifest(env(), { allowMirrors: false })).resolves.toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(requested).toEqual([CANONICAL]);
  });
});
