import { generateKeyPairSync, sign } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import {
  readUploaderVersionPolicy,
  resetUploaderVersionPolicyCacheForTest,
  UPLOADER_FALLBACK_INSTALL_URL,
  UPLOADER_MANIFEST_SIG_URL,
  UPLOADER_MANIFEST_URL,
} from "./uploader";

function makeKeypair() {
  const { publicKey, privateKey } = generateKeyPairSync("ed25519");
  const spkiDer = publicKey.export({ format: "der", type: "spki" });
  const rawPub = spkiDer.subarray(spkiDer.length - 32).toString("base64");
  return { rawPub, privateKey };
}

function makeSignedManifest(
  privateKey: ReturnType<typeof makeKeypair>["privateKey"],
  overrides: Record<string, unknown> = {},
) {
  const payload = {
    schemaVersion: "cs2-demo-analysis-kit/uploader-distribution-1",
    version: "1.0.2",
    assets: {
      windowsInstaller: {
        name: "RivalHub-Demo-Uploader-Setup-1.0.2.exe",
        size: 1024,
        sha256: "a".repeat(64),
        urls: [
          "https://dakupdate.starfie1d.top/releases/uploader-v1.0.2/RivalHub-Demo-Uploader-Setup-1.0.2.exe",
        ],
      },
    },
    ...overrides,
  };
  const body = Buffer.from(JSON.stringify(payload), "utf8");
  const sig = sign(null, body, privateKey).toString("base64");
  return { body, sig };
}

describe("readUploaderVersionPolicy", () => {
  beforeEach(() => {
    resetUploaderVersionPolicyCacheForTest();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("points fallback install URL at the Uploader-scoped releases view", () => {
    expect(UPLOADER_FALLBACK_INSTALL_URL).toContain("q=uploader-v");
  });

  it("verifies signature and defaults to latest version when valid", async () => {
    const { rawPub, privateKey } = makeKeypair();
    const { body, sig } = makeSignedManifest(privateKey);
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url === UPLOADER_MANIFEST_URL) return new Response(body, { status: 200 });
      if (url === UPLOADER_MANIFEST_SIG_URL) return new Response(sig, { status: 200 });
      return new Response("not found", { status: 404 });
    });

    await expect(readUploaderVersionPolicy(rawPub)).resolves.toBe("1.0.2");
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[0]?.[1]).toMatchObject({ cache: "no-store" });
  });

  it("uses minimumSupportedVersion when declared and <= version", async () => {
    const { rawPub, privateKey } = makeKeypair();
    const { body, sig } = makeSignedManifest(privateKey, {
      version: "1.0.2",
      minimumSupportedVersion: "1.0.0",
    });
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) =>
      String(input) === UPLOADER_MANIFEST_URL
        ? new Response(body, { status: 200 })
        : new Response(sig, { status: 200 }),
    );
    await expect(readUploaderVersionPolicy(rawPub)).resolves.toBe("1.0.0");
  });

  it("fails open when signature is missing, invalid, or minimum > version", async () => {
    const { rawPub, privateKey } = makeKeypair();
    const { body } = makeSignedManifest(privateKey);

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) =>
      String(input) === UPLOADER_MANIFEST_URL
        ? new Response(body, { status: 200 })
        : new Response("missing", { status: 404 }),
    );
    await expect(readUploaderVersionPolicy(rawPub)).resolves.toBeNull();

    resetUploaderVersionPolicyCacheForTest();
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) =>
      String(input) === UPLOADER_MANIFEST_URL
        ? new Response(body, { status: 200 })
        : new Response(Buffer.alloc(64, 1).toString("base64"), { status: 200 }),
    );
    await expect(readUploaderVersionPolicy(rawPub)).resolves.toBeNull();

    resetUploaderVersionPolicyCacheForTest();
    const badRange = makeSignedManifest(privateKey, {
      version: "1.0.2",
      minimumSupportedVersion: "1.0.9",
    });
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) =>
      String(input) === UPLOADER_MANIFEST_URL
        ? new Response(badRange.body, { status: 200 })
        : new Response(badRange.sig, { status: 200 }),
    );
    await expect(readUploaderVersionPolicy(rawPub)).resolves.toBeNull();
  });

  it("coalesces concurrent refreshes and fails open after cache expiry", async () => {
    vi.useFakeTimers();
    const { rawPub, privateKey } = makeKeypair();
    const { body, sig } = makeSignedManifest(privateKey);
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async (input) =>
        String(input) === UPLOADER_MANIFEST_URL
          ? new Response(body, { status: 200 })
          : new Response(sig, { status: 200 }),
      );

    const [a, b] = await Promise.all([
      readUploaderVersionPolicy(rawPub),
      readUploaderVersionPolicy(rawPub),
    ]);
    expect([a, b]).toEqual(["1.0.2", "1.0.2"]);
    expect(fetchMock).toHaveBeenCalledTimes(2);

    vi.advanceTimersByTime(5 * 60_000 + 1);
    fetchMock.mockRejectedValue(new Error("network down"));
    await expect(readUploaderVersionPolicy(rawPub)).resolves.toBeNull();
  });
});
