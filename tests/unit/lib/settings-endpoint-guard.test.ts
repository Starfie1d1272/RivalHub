import { beforeEach, describe, expect, it, vi } from "vitest";

const lookup = vi.hoisted(() => vi.fn());

vi.mock("node:dns/promises", () => ({ lookup }));

import {
  assertPublicHttpsEndpoint,
  assertPublicSmtpHost,
  isBlockedAddress,
} from "@/lib/settings/endpoint-guard";

const LABEL = "识别服务地址";

beforeEach(() => {
  // Literal addresses resolve to themselves, so no test needs the network.
  lookup.mockImplementation(async (hostname: string) => [{ address: hostname }]);
});

describe("custom endpoint network boundary", () => {
  it("treats loopback, private, link-local and carrier-grade NAT addresses as blocked", () => {
    for (const address of [
      "0.0.0.0",
      "127.0.0.1",
      "127.1.2.3",
      "10.0.0.1",
      "172.16.0.1",
      "172.31.255.254",
      "192.168.1.10",
      "169.254.169.254",
      "100.64.0.1",
      "::1",
      "::",
      "::ffff:127.0.0.1",
      "fd00::1",
      "fe80::1",
    ]) {
      expect(isBlockedAddress(address), address).toBe(true);
    }
  });

  it("allows public addresses", () => {
    for (const address of ["8.8.8.8", "1.1.1.1", "172.32.0.1", "2001:4860:4860::8888"]) {
      expect(isBlockedAddress(address), address).toBe(false);
    }
  });

  it("refuses OCR endpoints that resolve into the instance network", async () => {
    for (const value of [
      "https://127.0.0.1/v1/chat/completions",
      "https://10.0.0.1/v1",
      "https://192.168.1.10/v1",
      "https://169.254.169.254/latest/meta-data",
      "https://localhost/v1",
      "https://ocr.internal.localhost/v1",
    ]) {
      await expect(assertPublicHttpsEndpoint(value, LABEL), value).rejects.toThrow();
    }
  });

  it("refuses a hostname that resolves to a private address", async () => {
    lookup.mockResolvedValue([{ address: "10.1.2.3" }]);
    await expect(assertPublicHttpsEndpoint("https://ocr.example.com/v1", LABEL)).rejects.toThrow(
      "内网",
    );
  });

  it("refuses non-HTTPS endpoints and embedded credentials", async () => {
    await expect(assertPublicHttpsEndpoint("http://8.8.8.8/v1", LABEL)).rejects.toThrow("HTTPS");
    await expect(assertPublicHttpsEndpoint("https://user:pass@8.8.8.8/v1", LABEL)).rejects.toThrow(
      "HTTPS",
    );
  });

  it("accepts a public HTTPS endpoint", async () => {
    await expect(assertPublicHttpsEndpoint("https://8.8.8.8/v1", LABEL)).resolves.toBeUndefined();
  });

  it("applies the same boundary to SMTP hosts", async () => {
    await expect(assertPublicSmtpHost("127.0.0.1", "发信服务器")).rejects.toThrow();
    await expect(assertPublicSmtpHost("169.254.169.254", "发信服务器")).rejects.toThrow();
    await expect(assertPublicSmtpHost("[::1]", "发信服务器")).rejects.toThrow();
    await expect(assertPublicSmtpHost("smtp.internal", "发信服务器")).rejects.toThrow();
    await expect(assertPublicSmtpHost("8.8.8.8", "发信服务器")).resolves.toBeUndefined();
  });
});
