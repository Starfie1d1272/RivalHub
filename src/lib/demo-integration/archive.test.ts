import { createHash } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PUBLIC_STATS_TAG } from "@/lib/cache/tags";
import { readDemoArchive, storeDemoArchive } from "./archive";

const {
  tx,
  selectImport,
  selectArchive,
  insertArchive,
  audit,
  pairing,
  attachLatePrismArchive,
  expirePublicTag,
} = vi.hoisted(() => ({
  tx: { select: vi.fn(), insert: vi.fn() },
  selectImport: vi.fn(),
  selectArchive: vi.fn(),
  insertArchive: vi.fn(),
  audit: vi.fn(),
  pairing: vi.fn(),
  attachLatePrismArchive: vi.fn(),
  expirePublicTag: vi.fn(),
}));

vi.mock("@/lib/stats/prism-archive", () => ({ attachLatePrismArchive }));
vi.mock("@/lib/revalidation", () => ({ expirePublicTag }));
vi.mock("@/db/client", () => ({
  db: { transaction: (run: (transaction: typeof tx) => unknown) => run(tx) },
}));
vi.mock("@/lib/audit/write", () => ({ writeAuditInTx: audit }));
vi.mock("./pairing", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./pairing")>()),
  requireCurrentDakPairingInTx: pairing,
}));

const importId = "f0511971-0350-4fe8-b71a-c993c5bb65a0";
const zip = Uint8Array.of(0x50, 0x4b, 0x03, 0x04, 1, 2, 3);
const demoSha256 = "a".repeat(64);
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
      "X-Schema-Version": "cs2-demo-format/3.1",
      "X-Exporter-Version": "cs2df/5.0.1",
      ...overrides,
    },
  } as RequestInit & { duplex: "half" });
}

describe("Research ZIP request", () => {
  it.each(["cs2-demo-format/3.0", "cs2-demo-format/3.1", "cs2-demo-format/3.2"])(
    "accepts %s with a matching ZIP body",
    async (schemaVersion) => {
      const body = new ReadableStream({
        start(controller) {
          controller.enqueue(zip.subarray(0, 2));
          controller.enqueue(zip.subarray(2));
          controller.close();
        },
      });
      await expect(
        readDemoArchive(upload(body, { "X-Schema-Version": schemaVersion })),
      ).resolves.toEqual({
        schemaVersion,
        exporterVersion: "cs2df/5.0.1",
        demoSha256,
        archiveSha256,
        byteSize: zip.length,
        bytes: Buffer.from(zip),
      });
    },
  );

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
    selectImport.mockResolvedValue([{ seasonId: "season", matchMapId: "map", demoSha256 }]);
    tx.select.mockImplementation((columns: object) => ({
      from: () => ({
        where: () => ("seasonId" in columns ? { for: selectImport } : selectArchive()),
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
    expect(expirePublicTag).toHaveBeenCalledWith(PUBLIC_STATS_TAG, "route");
    expect(selectArchive).not.toHaveBeenCalled();

    await expect(store()).resolves.toEqual({ status: "stored", ...receipt });
    expect(expirePublicTag).toHaveBeenCalledTimes(1);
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
      expect(expirePublicTag).not.toHaveBeenCalled();
    },
  );

  it("rejects missing imports, out-of-scope seasons and mismatched Demo hashes before inserting", async () => {
    selectImport.mockResolvedValueOnce([]);
    await expect(store()).rejects.toMatchObject({ code: "NOT_FOUND" });

    pairing.mockResolvedValueOnce({ id: "pairing", seasonIds: ["other-season"] });
    await expect(store()).rejects.toMatchObject({ code: "FORBIDDEN" });
    selectImport.mockResolvedValueOnce([
      { seasonId: "season", matchMapId: "map", demoSha256: "c".repeat(64) },
    ]);
    await expect(store()).rejects.toMatchObject({ status: 400 });
    expect(tx.insert).not.toHaveBeenCalled();
  });
});
