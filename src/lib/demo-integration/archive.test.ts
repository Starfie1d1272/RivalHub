import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { eventStatsTag, matchStatsTag, PUBLIC_STATS_TAG } from "@/lib/cache/tags";
import { readDemoArchive, storeDemoArchive } from "./archive";

const {
  tx,
  selectImport,
  selectArchive,
  insertArchive,
  audit,
  pairing,
  attachLatePrismArchive,
  revalidateTag,
} = vi.hoisted(() => ({
  tx: { select: vi.fn(), insert: vi.fn() },
  selectImport: vi.fn(),
  selectArchive: vi.fn(),
  insertArchive: vi.fn(),
  audit: vi.fn(),
  pairing: vi.fn(),
  attachLatePrismArchive: vi.fn(),
  revalidateTag: vi.fn(),
}));

vi.mock("@/lib/stats/prism-archive", () => ({ attachLatePrismArchive }));
// The shared transaction locking owner is exercised against actual concurrent
// PostgreSQL transactions in demo-import-egress.test.ts.
vi.mock("@/lib/identity/write-lock", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/identity/write-lock")>()),
  lockGameplayIdentityWriteInTx: vi.fn(),
}));
vi.mock("./promotion", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./promotion")>()),
  lockDemoImportLineageInTx: vi.fn(),
}));
vi.mock("next/cache", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/cache")>()),
  revalidateTag,
}));
vi.mock("@/db/client", () => ({
  db: { transaction: (run: (transaction: typeof tx) => unknown) => run(tx) },
}));
vi.mock("@/lib/audit/write", () => ({ writeAuditInTx: audit }));
vi.mock("./pairing", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./pairing")>()),
  requireCurrentDakPairingInTx: pairing,
}));

const importId = "f0511971-0350-4fe8-b71a-c993c5bb65a0";
const zip = Uint8Array.from(readFileSync("tests/fixtures/demo-evidence/prism-synthetic.zip"));
const demoSha256 = "8234ad42b78986af12ea2a8a72641b81dd3e85f5cfe0dab2d130f0cc0278c215";
const archiveSha256 = createHash("sha256").update(zip).digest("hex");
const receipt = { importId, archiveSha256, byteSize: zip.length };

function upload(body: Uint8Array<ArrayBuffer> | ReadableStream = zip, overrides = {}) {
  return new Request("http://localhost/archive", {
    method: "PUT",
    body,
    duplex: "half",
    headers: {
      "Content-Type": "application/zip",
      "X-Demo-Sha256": demoSha256,
      "X-Archive-Sha256": archiveSha256,
      "X-Schema-Version": "cs2-demo-format/3.2",
      "X-Exporter-Version": "cs2df/6.2.0",
      ...overrides,
    },
  } as RequestInit & { duplex: "half" });
}

describe("Research ZIP request", () => {
  it("accepts a matching 3.2 / cs2df 6.2 archive streamed in chunks", async () => {
    const body = new ReadableStream({
      start(controller) {
        controller.enqueue(zip.subarray(0, 2));
        controller.enqueue(zip.subarray(2));
        controller.close();
      },
    });
    await expect(readDemoArchive(upload(body))).resolves.toEqual({
      schemaVersion: "cs2-demo-format/3.2",
      exporterVersion: "cs2df/6.2.0",
      demoSha256,
      archiveSha256,
      byteSize: zip.length,
      bytes: Buffer.from(zip),
    });
  });

  it("still accepts a 3.1 archive with its original cs2df 5.x exporter identity", async () => {
    const body = Uint8Array.from(
      readFileSync("tests/fixtures/demo-evidence/research-ingress-synthetic-31.zip"),
    );
    const digest = createHash("sha256").update(body).digest("hex");
    await expect(
      readDemoArchive(
        upload(body, {
          "X-Schema-Version": "cs2-demo-format/3.1",
          "X-Exporter-Version": "cs2df/5.0.1",
          "X-Archive-Sha256": digest,
        }),
      ),
    ).resolves.toMatchObject({
      schemaVersion: "cs2-demo-format/3.1",
      exporterVersion: "cs2df/5.0.1",
      archiveSha256: digest,
      bytes: Buffer.from(body),
    });
  });

  it.each([
    { "X-Demo-Sha256": "a".repeat(64) },
    { "X-Schema-Version": "cs2-demo-format/3.1" },
    { "X-Exporter-Version": "cs2df/6.1.0" },
  ])("rejects manifest/header identity drift before persistence: %o", async (headers) => {
    await expect(readDemoArchive(upload(zip, headers))).rejects.toMatchObject({ status: 400 });
  });

  it("rejects truncated ZIP bytes even with valid magic and digest", async () => {
    const body = zip.subarray(0, 6);
    await expect(
      readDemoArchive(
        upload(body, { "X-Archive-Sha256": createHash("sha256").update(body).digest("hex") }),
      ),
    ).rejects.toMatchObject({ status: 400 });
  });

  it("rejects a duplicate root manifest without announcing archive success", async () => {
    const body = Buffer.from(zip);
    // The equally long name appears in the local and central ZIP headers.
    const name = "grenades.json";
    const localName = body.indexOf(name);
    const centralName = body.lastIndexOf(name);
    body.write("manifest.json", localName);
    body.write("manifest.json", centralName);
    await expect(
      readDemoArchive(
        upload(Uint8Array.from(body), {
          "X-Archive-Sha256": createHash("sha256").update(body).digest("hex"),
        }),
      ),
    ).rejects.toMatchObject({ status: 400, message: expect.stringContaining("重复") });
  });

  it("rejects oversized manifest expansion before inflating it", async () => {
    const body = Buffer.from(zip);
    const centralName = body.lastIndexOf("manifest.json");
    // Declared uncompressed size is 22 bytes before the name in a central-directory entry.
    body.writeUInt32LE(256 * 1024 + 1, centralName - 22);
    await expect(
      readDemoArchive(
        upload(Uint8Array.from(body), {
          "X-Archive-Sha256": createHash("sha256").update(body).digest("hex"),
        }),
      ),
    ).rejects.toMatchObject({ status: 413 });
  });

  it.each([
    { "Content-Type": "application/json" },
    { "X-Demo-Sha256": "A".repeat(64) },
    { "X-Archive-Sha256": "bad" },
    { "X-Schema-Version": "cs2-demo-format/3.99" },
    { "X-Schema-Version": "cs2-demo-format/4.0" },
    { "X-Exporter-Version": " " },
    { "X-Exporter-Version": "a".repeat(65) },
  ])("rejects invalid headers %o", async (headers) => {
    await expect(readDemoArchive(upload(zip, headers))).rejects.toMatchObject({ status: 400 });
  });

  it("rejects invalid ZIP magic and a digest mismatch", async () => {
    await expect(readDemoArchive(upload(zip.subarray(1)))).rejects.toMatchObject({ status: 400 });
    await expect(
      readDemoArchive(upload(zip, { "X-Archive-Sha256": "b".repeat(64) })),
    ).rejects.toMatchObject({
      status: 400,
      message: expect.stringContaining("SHA-256"),
    });
  });

  it("enforces the streaming byte limit regardless of Content-Length", async () => {
    const cancel = vi.fn();
    const body = new ReadableStream({
      start(controller) {
        controller.enqueue(new Uint8Array(10 * 1024 * 1024));
        controller.enqueue(Uint8Array.of(1));
      },
      cancel,
    });
    await expect(readDemoArchive(upload(body, { "Content-Length": "1" }))).rejects.toMatchObject({
      status: 413,
    });
    expect(cancel).toHaveBeenCalledOnce();
  });

  it("cancels a stalled upload after 30 seconds", async () => {
    vi.useFakeTimers();
    try {
      const cancel = vi.fn();
      const result = expect(
        readDemoArchive(upload(new ReadableStream({ cancel }))),
      ).rejects.toMatchObject({ status: 408 });
      await vi.advanceTimersByTimeAsync(30_000);
      await result;
      expect(cancel).toHaveBeenCalledOnce();
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("Research ZIP storage", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    pairing.mockResolvedValue({ id: "pairing", seasonIds: ["season"] });
    selectImport.mockResolvedValue([
      { seasonId: "season", matchMapId: "map", matchId: "match", demoSha256 },
    ]);
    tx.select.mockImplementation((columns: object) => ({
      from: () => ({
        where: () =>
          "seasonId" in columns
            ? Object.assign(selectImport(), { for: selectImport })
            : selectArchive(),
      }),
    }));
    tx.insert.mockReturnValue({
      values: () => ({ onConflictDoNothing: () => ({ returning: insertArchive }) }),
    });
  });

  async function store() {
    return storeDemoArchive(importId, "pairing", await readDemoArchive(upload()));
  }

  it("audits the first insert and expires stats cache only when PRISM projection updates", async () => {
    insertArchive.mockResolvedValue([receipt]);
    attachLatePrismArchive.mockResolvedValueOnce(true).mockResolvedValueOnce(false);

    await expect(store()).resolves.toEqual({ status: "stored", ...receipt });
    expect(audit).toHaveBeenCalledOnce();
    expect(attachLatePrismArchive).toHaveBeenCalledOnce();
    expect(revalidateTag.mock.calls).toEqual([
      [PUBLIC_STATS_TAG, { expire: 0 }],
      [eventStatsTag("season"), { expire: 0 }],
      [matchStatsTag("match"), { expire: 0 }],
    ]);
    expect(selectArchive).not.toHaveBeenCalled();

    await expect(store()).resolves.toEqual({ status: "stored", ...receipt });
    expect(revalidateTag).toHaveBeenCalledTimes(3);
  });

  it.each([archiveSha256, "b".repeat(64)])(
    "compares the stored digest after losing the insert race (%s)",
    async (existingSha256) => {
      insertArchive.mockResolvedValue([]);
      selectArchive.mockResolvedValue([{ ...receipt, archiveSha256: existingSha256 }]);
      if (existingSha256 === archiveSha256) {
        await expect(store()).resolves.toEqual({ status: "already_stored", ...receipt });
      } else {
        await expect(store()).rejects.toMatchObject({ status: 409 });
      }
      expect(audit).not.toHaveBeenCalled();
      expect(attachLatePrismArchive).not.toHaveBeenCalled();
      expect(revalidateTag).not.toHaveBeenCalled();
    },
  );

  it("rejects missing imports, out-of-scope seasons and mismatched Demo hashes before inserting", async () => {
    selectImport.mockResolvedValueOnce([]);
    await expect(store()).rejects.toMatchObject({ code: "NOT_FOUND" });

    pairing.mockResolvedValueOnce({ id: "pairing", seasonIds: ["other-season"] });
    await expect(store()).rejects.toMatchObject({ code: "FORBIDDEN" });
    selectImport.mockResolvedValueOnce([
      { seasonId: "season", matchMapId: "map", matchId: "match", demoSha256: "c".repeat(64) },
    ]);
    await expect(store()).rejects.toMatchObject({ status: 400 });
    expect(tx.insert).not.toHaveBeenCalled();
  });
});
