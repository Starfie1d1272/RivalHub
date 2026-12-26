import "server-only";

import { createHash } from "node:crypto";
import { eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { researchZipVersion } from "@/lib/demo-evidence/archive-format";

import { db, type TxDb } from "@/db/client";
import { matchDemoArchives, matchDemoImports } from "@/db/schema";
import { attachLatePrismArchive } from "@/lib/stats/prism-archive";
import { expirePublicTag } from "@/lib/revalidation";
import { PUBLIC_STATS_TAG } from "@/lib/cache/tags";
import { writeAuditInTx } from "@/lib/audit/write";
import { AppError, ErrorCode } from "@/lib/errors";
import { BoundedBodyError, readBoundedRequestBytes } from "@/lib/integrations/http-body";
import { requireCurrentDakPairingInTx } from "./pairing";
import { assertEvidenceSeasonInPairingScope } from "./submit";

const MAX_BYTES = 10 * 1024 * 1024;
const ZIP_MAGIC = Buffer.from([0x50, 0x4b, 0x03, 0x04]);
const sha256 = z.string().regex(/^[a-f0-9]{64}$/);
const archiveHeaders = z.object({
  demoSha256: sha256,
  archiveSha256: sha256,
  schemaVersion: researchZipVersion,
  exporterVersion: z.string().min(1).max(64),
});

export class DemoArchiveError extends Error {
  constructor(
    public readonly status: 400 | 408 | 409 | 413,
    message: string,
  ) {
    super(message);
  }
}

export async function readDemoArchive(request: Request) {
  if (request.headers.get("content-type")?.toLowerCase() !== "application/zip")
    throw new DemoArchiveError(400, "Research ZIP 的 Content-Type 必须是 application/zip。");

  const headers = archiveHeaders.safeParse({
    demoSha256: request.headers.get("x-demo-sha256"),
    archiveSha256: request.headers.get("x-archive-sha256"),
    schemaVersion: request.headers.get("x-schema-version"),
    exporterVersion: request.headers.get("x-exporter-version")?.trim(),
  });
  if (!headers.success) throw new DemoArchiveError(400, "Research ZIP 请求头格式不合法。");

  let body: Uint8Array;
  try {
    body = await readBoundedRequestBytes(request, MAX_BYTES, 30_000);
  } catch (error) {
    if (!(error instanceof BoundedBodyError)) throw error;
    if (error.code === "body_timeout") throw new DemoArchiveError(408, "读取 Research ZIP 超时。");
    if (error.code === "payload_too_large")
      throw new DemoArchiveError(413, "Research ZIP 超过 10 MiB 限制。");
    throw new DemoArchiveError(400, "缺少 Research ZIP 请求体。");
  }

  const bytes = Buffer.from(body.buffer, body.byteOffset, body.byteLength);
  if (!bytes.subarray(0, ZIP_MAGIC.length).equals(ZIP_MAGIC))
    throw new DemoArchiveError(400, "Research ZIP 文件头不合法。");
  if (createHash("sha256").update(bytes).digest("hex") !== headers.data.archiveSha256)
    throw new DemoArchiveError(400, "Research ZIP 的 SHA-256 不匹配。");

  return { ...headers.data, byteSize: bytes.length, bytes };
}

export async function storeDemoArchive(
  importId: string,
  pairingId: string,
  archive: Awaited<ReturnType<typeof readDemoArchive>>,
) {
  if (!z.guid().safeParse(importId).success)
    throw new AppError(ErrorCode.NOT_FOUND, "Demo 导入不存在。");

  const result = await db.transaction(async (tx) => {
    const pairing = await requireCurrentDakPairingInTx(tx, pairingId);
    const [row] = await tx
      .select({
        seasonId: matchDemoImports.seasonId,
        matchMapId: matchDemoImports.matchMapId,
        demoSha256: matchDemoImports.demoSha256,
      })
      .from(matchDemoImports)
      .where(eq(matchDemoImports.id, importId))
      .for("no key update");
    if (!row) throw new AppError(ErrorCode.NOT_FOUND, "Demo 导入不存在。");
    assertEvidenceSeasonInPairingScope(pairing, row.seasonId);
    if (row.demoSha256 !== archive.demoSha256)
      throw new DemoArchiveError(400, "Research ZIP 对应的 Demo SHA-256 与导入记录不匹配。");

    const receipt = {
      importId: matchDemoArchives.importId,
      archiveSha256: matchDemoArchives.archiveSha256,
      byteSize: matchDemoArchives.byteSize,
    };
    const [stored] = await tx
      .insert(matchDemoArchives)
      .values({ ...archive, importId, matchMapId: row.matchMapId })
      .onConflictDoNothing({ target: matchDemoArchives.importId })
      .returning(receipt);
    if (stored) {
      await writeAuditInTx(tx, {
        seasonId: row.seasonId,
        action: "match.demo.archive_store",
        actorId: `dak:${pairing.id}`,
        targetId: importId,
        meta: { archiveSha256: stored.archiveSha256, byteSize: stored.byteSize },
      });
      const updated = await attachLatePrismArchive(tx, importId, archive);
      return { updated, receipt: { status: "stored" as const, ...stored } };
    }

    const [existing] = await tx
      .select(receipt)
      .from(matchDemoArchives)
      .where(eq(matchDemoArchives.importId, importId));
    if (existing?.archiveSha256 !== archive.archiveSha256)
      throw new DemoArchiveError(409, "该 Demo 导入已保存不同的 Research ZIP。");
    return { updated: false, receipt: { status: "already_stored" as const, ...existing } };
  });
  if (result.updated) expirePublicTag(PUBLIC_STATS_TAG, "route");
  return result.receipt;
}

/** Batch existence lookup for already-selected confirmed imports; never reads match_demo_archives.bytes. */
export async function loadArchivedMapIds(
  database: Pick<TxDb, "select">,
  confirmedImportIds: readonly string[],
): Promise<Set<string>> {
  if (confirmedImportIds.length === 0) return new Set();
  const rows = await database
    .select({ matchMapId: matchDemoArchives.matchMapId })
    .from(matchDemoArchives)
    .where(inArray(matchDemoArchives.importId, [...confirmedImportIds]));
  return new Set(rows.map(({ matchMapId }) => matchMapId));
}
