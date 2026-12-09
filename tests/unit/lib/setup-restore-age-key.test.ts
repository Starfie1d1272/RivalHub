import { describe, expect, it, vi } from "vitest";

vi.mock("@/db/client", () => ({ db: {} }));
vi.mock("@/lib/settings/service", () => ({
  readInstanceSettingsStrict: vi.fn(),
  SETUP_CLAIM_LOCK_KEY: "rivalhub.setup.claim",
}));

import { extractAgeSecretKey } from "@/lib/setup/restore";

const KEY = `AGE-SECRET-KEY-1${"Q".repeat(58)}`;

describe("restore private key extraction", () => {
  it("accepts a bare private key", () => {
    expect(extractAgeSecretKey(KEY)).toBe(KEY);
    expect(extractAgeSecretKey(`  ${KEY}  \n`)).toBe(KEY);
  });

  it("accepts a pasted handover document and ignores its explanation lines", () => {
    const document = [
      "# RivalHub 离线恢复密钥",
      "# ====================",
      "#",
      KEY,
      "#",
      "# 交接说明：",
      "# 1. 这把私钥是解密本站加密备份的唯一凭据。",
      "",
    ].join("\n");

    expect(extractAgeSecretKey(document)).toBe(KEY);
    expect(extractAgeSecretKey(document.replace(/\n/g, "\r\n"))).toBe(KEY);
  });

  it("refuses anything without a valid key line", () => {
    expect(extractAgeSecretKey("")).toBeNull();
    expect(extractAgeSecretKey("AGE-SECRET-KEY-1 lowercase not allowed")).toBeNull();
    expect(extractAgeSecretKey("AGE-SECRET-KEY-1")).toBeNull();
    expect(extractAgeSecretKey("age-secret-key-1qqqq")).toBeNull();
  });

  it("accepts the post-quantum identity line newer age versions generate", () => {
    const pq = `AGE-SECRET-KEY-PQ-1${"Q".repeat(58)}`;
    expect(extractAgeSecretKey(`# created: fixture\n${pq}`)).toBe(pq);
  });
});
