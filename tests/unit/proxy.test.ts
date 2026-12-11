import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";

import { proxy } from "@/proxy";

function request(path: string): NextRequest {
  return new NextRequest(new URL(path, "http://localhost:3000"));
}

describe("proxy match id gate", () => {
  it("returns a real 404 for a malformed match id", () => {
    const response = proxy(request("/s1/matches/null"));

    expect(response.status).toBe(404);
    expect(response.headers.get("x-robots-tag")).toBe("noindex");
  });

  it("decodes percent-encoded segments before validating", () => {
    const response = proxy(request("/s1/matches/%6Eull"));

    expect(response.status).toBe(404);
    expect(response.headers.get("x-robots-tag")).toBe("noindex");
  });

  it("lets a well-formed match id continue to the page", () => {
    const response = proxy(request("/s1/matches/123e4567-e89b-12d3-a456-426614174000"));

    expect(response.status).toBe(200);
    expect(response.headers.get("x-middleware-next")).toBe("1");
  });
});
