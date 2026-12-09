import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { buildHandoverDocument } from "@/lib/setup/recovery-key";

const SECRET_KEY_LINE = /^AGE-SECRET-KEY-(?:PQ-)?1[0-9A-Z]+$/;

const hasAge = (() => {
  try {
    execFileSync("sh", ["-c", "command -v age && command -v age-keygen"], { stdio: "pipe" });
    return true;
  } catch {
    return false;
  }
})();

function uncommentedLines(document: string): string[] {
  return document
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith("#"));
}

describe("offline recovery key handover document", () => {
  it("keeps the secret key as the only uncommented line", () => {
    const key = `AGE-SECRET-KEY-1${"Q".repeat(58)}`;
    const document = buildHandoverDocument(key, "age1fingerprint");

    expect(uncommentedLines(document)).toEqual([key]);
    expect(document).toContain("交接说明：");
  });

  it("comments every explanation and separator line", () => {
    const key = `AGE-SECRET-KEY-1${"Q".repeat(58)}`;
    const document = buildHandoverDocument(key, null);

    for (const line of document.split("\n")) {
      if (SECRET_KEY_LINE.test(line.trim())) continue;
      expect(line.startsWith("#")).toBe(true);
    }
  });

  it("keeps a staged key file's own metadata commented", () => {
    const key = `AGE-SECRET-KEY-1${"Q".repeat(58)}`;
    const document = buildHandoverDocument(
      `# created: 2026-01-01T00:00:00Z\n# public key: age1example\n${key}`,
      null,
    );

    expect(uncommentedLines(document)).toEqual([key]);
  });

  it.skipIf(!hasAge)("decrypts a real age archive with the downloaded document", () => {
    const directory = mkdtempSync(join(tmpdir(), "rivalhub-handover-"));
    try {
      const keyPath = join(directory, "age-key.txt");
      execFileSync("age-keygen", ["-o", keyPath], { stdio: "pipe" });
      const recipient = execFileSync("age-keygen", ["-y", keyPath], {
        encoding: "utf8",
      }).trim();

      const identityPath = join(directory, "identity.txt");
      writeFileSync(
        identityPath,
        buildHandoverDocument(readFileSync(keyPath, "utf8").trim(), recipient),
      );
      const plainPath = join(directory, "plain.txt");
      writeFileSync(plainPath, "rivalhub backup payload");
      const cipherPath = join(directory, "cipher.age");
      execFileSync("age", ["-r", recipient, "-o", cipherPath, plainPath], { stdio: "pipe" });

      const decrypted = execFileSync("age", ["-d", "-i", identityPath, cipherPath], {
        encoding: "utf8",
      });
      expect(decrypted).toBe("rivalhub backup payload");
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });
});
