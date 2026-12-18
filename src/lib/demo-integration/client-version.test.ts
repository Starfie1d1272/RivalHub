import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { logEventMock, readUploaderDownloadsMock } = vi.hoisted(() => ({
  logEventMock: vi.fn(),
  readUploaderDownloadsMock: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/observability/server", () => ({
  logEvent: logEventMock,
  captureException: vi.fn(),
}));
vi.mock("@/lib/production/uploader", () => ({
  UPLOADER_PRODUCT_ID: "rivalhub-demo-uploader",
  UPLOADER_FALLBACK_INSTALL_URL:
    "https://github.com/Starfie1d1272/cs2-demo-analysis-kit/releases/latest",
  readUploaderDownloads: readUploaderDownloadsMock,
}));

import { AppError, ErrorCode } from "@/lib/errors";
import { integrationError, integrationHeaders } from "./http";
import {
  checkUploaderVersionGate,
  compareClientSemver,
  parseClientSemver,
} from "./client-version";

const diagnostics = {
  operation: "evidence.submit",
  phase: "validate",
  requestId: "req-test-1",
  route: "/api/integrations/dak/evidence",
};

function makeRequest(headers: Record<string, string> = {}) {
  return new Request("https://match.example.org/api/integrations/dak/evidence", {
    method: "POST",
    headers: {
      Authorization: "Bearer super-secret-token",
      ...headers,
    },
  });
}

describe("client-version SemVer helpers", () => {
  it("parses valid SemVer and rejects malformed values", () => {
    expect(parseClientSemver("0.8.14")).toEqual({
      major: 0,
      minor: 8,
      patch: 14,
      prerelease: [],
    });
    expect(parseClientSemver("1.2.3-rc.1")).toEqual({
      major: 1,
      minor: 2,
      patch: 3,
      prerelease: ["rc", "1"],
    });
    expect(parseClientSemver("v1.0.0")).toBeNull();
    expect(parseClientSemver("01.0.0")).toBeNull();
    expect(parseClientSemver("1.2")).toBeNull();
    expect(parseClientSemver("abc")).toBeNull();
    expect(parseClientSemver("")).toBeNull();
  });

  it("orders versions according to SemVer precedence", () => {
    const p = (v: string) => parseClientSemver(v)!;
    expect(compareClientSemver(p("0.8.14"), p("0.9.0"))).toBe(-1);
    expect(compareClientSemver(p("0.8.14"), p("0.8.14"))).toBe(0);
    expect(compareClientSemver(p("0.8.15"), p("0.8.14"))).toBe(1);
    expect(compareClientSemver(p("0.9.0-rc.1"), p("0.9.0"))).toBe(-1);
    expect(compareClientSemver(p("0.9.0-rc.2"), p("0.9.0-rc.10"))).toBe(-1);
  });
});

describe("checkUploaderVersionGate", () => {
  const originalEnv = process.env.DAK_UPLOADER_MIN_VERSION;

  beforeEach(() => {
    vi.clearAllMocks();
    delete process.env.DAK_UPLOADER_MIN_VERSION;
    readUploaderDownloadsMock.mockResolvedValue({
      windows:
        "https://dakupdate.starfie1d.top/releases/v0.9.0/RivalHub-Demo-Uploader-Setup-0.9.0.exe",
      macos: "https://dakupdate.starfie1d.top/releases/v0.9.0/rivalhub-demo-uploader-0.9.0.dmg",
    });
  });

  afterEach(() => {
    if (originalEnv === undefined) delete process.env.DAK_UPLOADER_MIN_VERSION;
    else process.env.DAK_UPLOADER_MIN_VERSION = originalEnv;
  });

  it("is disabled by default when DAK_UPLOADER_MIN_VERSION is unset or blank", async () => {
    expect(
      await checkUploaderVersionGate(makeRequest({ "X-Uploader-Version": "0.1.0" }), diagnostics),
    ).toBeNull();
    process.env.DAK_UPLOADER_MIN_VERSION = "   ";
    expect(
      await checkUploaderVersionGate(makeRequest({ "X-Uploader-Version": "0.1.0" }), diagnostics),
    ).toBeNull();
    expect(readUploaderDownloadsMock).not.toHaveBeenCalled();
    expect(logEventMock).not.toHaveBeenCalled();
  });

  it("allows requests without X-Uploader-Version when gating is enabled", async () => {
    process.env.DAK_UPLOADER_MIN_VERSION = "0.9.0";
    expect(await checkUploaderVersionGate(makeRequest(), diagnostics)).toBeNull();
    expect(readUploaderDownloadsMock).not.toHaveBeenCalled();
  });

  it("allows clients at or above the minimum version", async () => {
    process.env.DAK_UPLOADER_MIN_VERSION = "0.9.0";
    expect(
      await checkUploaderVersionGate(makeRequest({ "X-Uploader-Version": "0.9.0" }), diagnostics),
    ).toBeNull();
    expect(
      await checkUploaderVersionGate(makeRequest({ "X-Uploader-Version": "1.0.0" }), diagnostics),
    ).toBeNull();
    expect(readUploaderDownloadsMock).not.toHaveBeenCalled();
  });

  it("rejects older official Uploader clients with HTTP 409 CLIENT_UPDATE_REQUIRED", async () => {
    process.env.DAK_UPLOADER_MIN_VERSION = "0.9.0";
    const response = await checkUploaderVersionGate(
      makeRequest({ "X-Uploader-Version": "0.8.14" }),
      diagnostics,
    );
    expect(response).not.toBeNull();
    expect(response!.status).toBe(409);
    const body = (await response!.json()) as { error: Record<string, unknown> };
    expect(body.error).toMatchObject({
      code: "CLIENT_UPDATE_REQUIRED",
      product: "rivalhub-demo-uploader",
      currentVersion: "0.8.14",
      minimumVersion: "0.9.0",
      installUrl:
        "https://dakupdate.starfie1d.top/releases/v0.9.0/RivalHub-Demo-Uploader-Setup-0.9.0.exe",
    });

    expect(logEventMock).toHaveBeenCalledOnce();
    const logged = logEventMock.mock.calls[0]![0] as Record<string, unknown>;
    expect(logged).toMatchObject({
      level: "warn",
      event: "dak.uploader.update_required",
      errorClass: "expected",
      errorCode: "CLIENT_UPDATE_REQUIRED",
      safeContext: {
        httpStatus: 409,
        phase: "validate",
        clientProduct: "rivalhub-demo-uploader",
        clientVersion: "0.8.14",
        minVersion: "0.9.0",
      },
    });
    expect(JSON.stringify(logged)).not.toContain("super-secret-token");
  });

  it("falls back to GitHub latest release URL when manifest fetch returns null", async () => {
    process.env.DAK_UPLOADER_MIN_VERSION = "0.9.0";
    readUploaderDownloadsMock.mockResolvedValueOnce(null);
    const response = await checkUploaderVersionGate(
      makeRequest({ "X-Uploader-Version": "0.8.14" }),
      diagnostics,
    );
    expect(response!.status).toBe(409);
    const body = (await response!.json()) as { error: Record<string, unknown> };
    expect(body.error.installUrl).toBe(
      "https://github.com/Starfie1d1272/cs2-demo-analysis-kit/releases/latest",
    );
  });

  it("fails safe without blocking when header or config is malformed", async () => {
    process.env.DAK_UPLOADER_MIN_VERSION = "not-semver";
    expect(
      await checkUploaderVersionGate(makeRequest({ "X-Uploader-Version": "0.1.0" }), diagnostics),
    ).toBeNull();

    process.env.DAK_UPLOADER_MIN_VERSION = "0.9.0";
    expect(
      await checkUploaderVersionGate(
        makeRequest({ "X-Uploader-Version": "secret-token-value" }),
        diagnostics,
      ),
    ).toBeNull();
    expect(JSON.stringify(logEventMock.mock.calls)).not.toContain("secret-token-value");
  });

  it("allows X-Uploader-Version in CORS headers and maps CLIENT_UPDATE_REQUIRED to 409", () => {
    const headers = integrationHeaders(makeRequest());
    expect(headers.get("Access-Control-Allow-Headers")).toContain("X-Uploader-Version");
    const response = integrationError(
      makeRequest(),
      new AppError(ErrorCode.CLIENT_UPDATE_REQUIRED, "请更新客户端"),
    );
    expect(response.status).toBe(409);
  });
});
