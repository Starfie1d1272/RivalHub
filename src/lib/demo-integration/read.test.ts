import { describe, expect, it } from "vitest";
import { currentImportReceipt } from "./read";
import { CURRENT_DAK_SEMANTIC_PROFILE } from "./semantic-profile";

describe("DAK current import receipt", () => {
  const row = {
    id: "import-id",
    matchMapId: "map-id",
    demoSha256: "a".repeat(64),
    evidenceRevision: "revision",
    validatedRevision: null,
    semanticProfile: CURRENT_DAK_SEMANTIC_PROFILE,
    issues: [],
  };

  it.each(["confirmed", "needs_attention"] as const)(
    "exposes a current %s import for receipt and archive lookup",
    (status) => {
      expect(currentImportReceipt({ ...row, status })).toMatchObject({
        id: row.id,
        demoSha256: row.demoSha256,
      });
    },
  );

  it.each(["pending", "rejected", "superseded", "stale"] as const)(
    "excludes %s imports",
    (status) => {
      expect(currentImportReceipt({ ...row, status })).toBeUndefined();
    },
  );

  it("excludes historical semantic profiles from archive lookup", () => {
    expect(
      currentImportReceipt({ ...row, status: "confirmed", semanticProfile: "dak-stable/2" }),
    ).toBeUndefined();
    expect(currentImportReceipt(undefined)).toBeUndefined();
  });
});
