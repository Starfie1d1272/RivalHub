import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { logEventMock, readUploaderVersionPolicyMock } = vi.hoisted(() => ({
  logEventMock: vi.fn(),
  readUploaderVersionPolicyMock: vi.fn<() => Promise<string | null>>(async () => null),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/observability/server", () => ({
  logEvent: logEventMock,
  captureException: vi.fn(),
}));
vi.mock("@/lib/production/uploader", () => ({
  UPLOADER_PRODUCT_ID: "rivalhub-demo-uploader",
  UPLOADER_FALLBACK_INSTALL_URL:
    "https://github.com/Starfie1d1272/cs2-demo-analysis-kit/releases?q=uploader-v",
  readUploaderVersionPolicy: readUploaderVersionPolicyMock,
}));

import { ErrorCode } from "@/lib/errors";
import { integrationError, integrationHeaders } from "./http";
import {
  compareClientVersion,
  evaluateUploaderVersionGate,
  parseClientVersion,
  resolveUploaderMinVersion,
} from "./client-version";

const diagnostics = {
  operation: "evidence.submit",
  requestId: "req-test-1",
  route: "/api/integrations/dak/evidence",
};

function makeRequest() {
  return new Request("https://match.example.org/api/integrations/dak/evidence", {
    method: "POST",
    headers: { Authorization: "Bearer super-secret-token" },
  });
}

describe("client-version X.Y.Z helpers", () => {
  it("parses valid X.Y.Z versions and rejects malformed values", () => {
    expect(parseClientVersion("0.8.14")).toEqual([0, 8, 14]);
    expect(parseClientVersion("1.2.3-rc.1")).toBeNull();
    expect(parseClientVersion("v1.0.0")).toBeNull();
    expect(parseClientVersion("01.0.0")).toBeNull();
    expect(parseClientVersion("1.2")).toBeNull();
    expect(parseClientVersion("abc")).toBeNull();
    expect(parseClientVersion("")).toBeNull();
  });

  it("orders versions numerically", () => {
    expect(compareClientVersion([0, 8, 14], [0, 9, 0])).toBe(-1);
    expect(compareClientVersion([0, 8, 14], [0, 8, 14])).toBe(0);
    expect(compareClientVersion([0, 8, 15], [0, 8, 14])).toBe(1);
    expect(compareClientVersion([0, 9, 2], [0, 9, 10])).toBe(-1);
  });
});

describe("evaluateUploaderVersionGate", () => {
  const originalEnv = process.env.DAK_UPLOADER_MIN_VERSION;

  beforeEach(() => {
    vi.clearAllMocks();
    delete process.env.DAK_UPLOADER_MIN_VERSION;
  });

  afterEach(() => {
    if (originalEnv === undefined) delete process.env.DAK_UPLOADER_MIN_VERSION;
    else process.env.DAK_UPLOADER_MIN_VERSION = originalEnv;
  });

  it("is disabled by default when DAK_UPLOADER_MIN_VERSION is unset or blank", () => {
    expect(evaluateUploaderVersionGate("0.1.0", diagnostics)).toBeNull();
    process.env.DAK_UPLOADER_MIN_VERSION = "   ";
    expect(evaluateUploaderVersionGate("0.1.0", diagnostics)).toBeNull();
    expect(logEventMock).not.toHaveBeenCalled();
  });

  it("prefers explicit DAK_UPLOADER_MIN_VERSION over remote manifest", async () => {
    process.env.DAK_UPLOADER_MIN_VERSION = "1.2.0";
    readUploaderVersionPolicyMock.mockResolvedValue("1.0.0");
    await expect(resolveUploaderMinVersion(diagnostics)).resolves.toBe("1.2.0");
    expect(readUploaderVersionPolicyMock).not.toHaveBeenCalled();
    readUploaderVersionPolicyMock.mockResolvedValue(null);
  });

  it("falls back to remote uploader manifest policy and fails open when null", async () => {
    readUploaderVersionPolicyMock.mockResolvedValueOnce("1.0.1");
    await expect(resolveUploaderMinVersion(diagnostics)).resolves.toBe("1.0.1");
    const err = evaluateUploaderVersionGate("1.0.0", diagnostics, "1.0.1");
    expect(err?.code).toBe(ErrorCode.CLIENT_UPDATE_REQUIRED);

    readUploaderVersionPolicyMock.mockResolvedValueOnce(null);
    await expect(resolveUploaderMinVersion(diagnostics)).resolves.toBeNull();
    expect(evaluateUploaderVersionGate("0.8.14", diagnostics, null)).toBeNull();
  });

  it("allows requests without X-Uploader-Version when gating is enabled", () => {
    process.env.DAK_UPLOADER_MIN_VERSION = "0.9.0";
    expect(evaluateUploaderVersionGate(null, diagnostics)).toBeNull();
    expect(evaluateUploaderVersionGate("  ", diagnostics)).toBeNull();
  });

  it("allows clients at or above the minimum version", () => {
    process.env.DAK_UPLOADER_MIN_VERSION = "0.9.0";
    expect(evaluateUploaderVersionGate("0.9.0", diagnostics)).toBeNull();
    expect(evaluateUploaderVersionGate("1.0.0", diagnostics)).toBeNull();
  });

  it("returns structured CLIENT_UPDATE_REQUIRED error with stable release URL and safe logs", async () => {
    process.env.DAK_UPLOADER_MIN_VERSION = "0.9.0";
    const err = evaluateUploaderVersionGate("0.8.14", diagnostics);
    expect(err).not.toBeNull();
    expect(err!.code).toBe(ErrorCode.CLIENT_UPDATE_REQUIRED);

    const response = integrationError(makeRequest(), err);
    expect(response.status).toBe(409);
    const body = (await response.json()) as { error: Record<string, unknown> };
    expect(body.error).toMatchObject({
      code: "CLIENT_UPDATE_REQUIRED",
      product: "rivalhub-demo-uploader",
      currentVersion: "0.8.14",
      minimumVersion: "0.9.0",
      installUrl: "https://github.com/Starfie1d1272/cs2-demo-analysis-kit/releases?q=uploader-v",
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

  it("fails safe without blocking when header or config is malformed", () => {
    process.env.DAK_UPLOADER_MIN_VERSION = "not-version";
    expect(evaluateUploaderVersionGate("0.1.0", diagnostics)).toBeNull();

    process.env.DAK_UPLOADER_MIN_VERSION = "0.9.0";
    expect(evaluateUploaderVersionGate("secret-token-value", diagnostics)).toBeNull();
    expect(JSON.stringify(logEventMock.mock.calls)).not.toContain("secret-token-value");
  });

  it("allows X-Uploader-Version in CORS headers", () => {
    const headers = integrationHeaders(makeRequest());
    expect(headers.get("Access-Control-Allow-Headers")).toContain("X-Uploader-Version");
  });
});
