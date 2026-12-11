import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ readiness: vi.fn() }));
vi.mock("@/lib/maintenance/readiness", () => ({ readMaintenanceReadiness: mocks.readiness }));

import { GET, MAINTENANCE_TOKEN_ENV } from "@/app/api/internal/maintenance/readiness/route";

const TOKEN = "fixture-maintenance-token-0123456789abcdef";

function request(headers: Record<string, string> = {}): Request {
  return new Request("http://127.0.0.1:3000/api/internal/maintenance/readiness", { headers });
}

beforeEach(() => {
  vi.stubEnv(MAINTENANCE_TOKEN_ENV, TOKEN);
  mocks.readiness.mockResolvedValue({ ready: true, drained: true });
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

describe("internal maintenance readiness route", () => {
  it("accepts the deployment token even when Next.js adds forwarding headers on loopback", async () => {
    const response = await GET(
      request({
        authorization: `Bearer ${TOKEN}`,
        "x-forwarded-for": "127.0.0.1",
        "x-forwarded-host": "match.example.org",
      }),
    );
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(await response.json()).toEqual({ ready: true, drained: true });
  });

  it("rejects a wrong token", async () => {
    const response = await GET(request({ authorization: "Bearer wrong-token" }));
    expect(response.status).toBe(401);
    expect(mocks.readiness).not.toHaveBeenCalled();
  });

  it("rejects a missing or non-Bearer authorization", async () => {
    expect((await GET(request())).status).toBe(401);
    expect((await GET(request({ authorization: TOKEN }))).status).toBe(401);
    expect(mocks.readiness).not.toHaveBeenCalled();
  });

  it("rejects every request when no deployment token is configured", async () => {
    vi.stubEnv(MAINTENANCE_TOKEN_ENV, "");
    const response = await GET(request({ authorization: "Bearer " }));
    expect(response.status).toBe(401);
    expect(mocks.readiness).not.toHaveBeenCalled();
  });

  it("reports 503 without leaking internals when readiness cannot be read", async () => {
    mocks.readiness.mockRejectedValue(new Error("db down"));
    const response = await GET(request({ authorization: `Bearer ${TOKEN}` }));
    expect(response.status).toBe(503);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
  });
});
