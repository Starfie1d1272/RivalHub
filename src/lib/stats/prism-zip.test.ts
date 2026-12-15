import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseRivalHubDemoEvidenceV1 } from "@/lib/demo-evidence/contract";
import { extractPrismZip } from "./prism-zip";

const evidence = parseRivalHubDemoEvidenceV1(
  JSON.parse(readFileSync("tests/fixtures/demo-evidence/normal-map-v1.json", "utf8")),
);
const syntheticZip = readFileSync("tests/fixtures/demo-evidence/prism-synthetic.zip");
const syntheticArchive = {
  bytes: syntheticZip,
  demoSha256: evidence.source.demoSha256,
  archiveSha256: createHash("sha256").update(syntheticZip).digest("hex"),
  schemaVersion: "cs2-demo-format/3.1",
};

describe("extractPrismZip", () => {
  it("extracts optional PRISM facts from a valid Research ZIP", async () => {
    const bySteam = await extractPrismZip(syntheticArchive);
    expect(bySteam.size).toBe(10);
    const firstPlayer = evidence.participants[0]!.steamId64;
    expect(bySteam.get(firstPlayer)).toMatchObject({
      maps: 1,
      rounds: 22,
      gunDamage: 32,
      effectiveFlashes: 1,
      responses: 1,
      contactSeconds: 1,
      lateDamageRounds: 1,
      sniperHeldRounds: 22,
    });
  });

  it("rejects mismatched digests, wrong demo hash and corrupt archives", async () => {
    await expect(
      extractPrismZip({ ...syntheticArchive, archiveSha256: "0".repeat(64) }),
    ).rejects.toThrow("Archive digest mismatch");

    await expect(
      extractPrismZip({ ...syntheticArchive, demoSha256: "1".repeat(64) }),
    ).rejects.toThrow("Archive demo mismatch");

    const corrupt = Buffer.from("not-a-zip");
    await expect(
      extractPrismZip({
        ...syntheticArchive,
        bytes: corrupt,
        archiveSha256: createHash("sha256").update(corrupt).digest("hex"),
      }),
    ).rejects.toThrow();
  });
});
