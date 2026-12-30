import "server-only";

import { createHash } from "node:crypto";
import { crc32 } from "node:zlib";
import { eq, inArray } from "drizzle-orm";
import { lockGameplayIdentityWriteInTx } from "@/lib/identity/write-lock";
import { canConfirmMapScoreboard } from "@/lib/matches/map-scoreboard";
import { fromBufferPromise } from "yauzl";
import { z } from "zod";
import { researchZipVersion } from "@/lib/demo-evidence/archive-format";

import { db, type TxDb } from "@/db/client";
import { matchDemoArchives, matchDemoImports } from "@/db/schema";
import { attachLatePrismArchive } from "@/lib/stats/prism-archive";
import { expirePublicStatsTags } from "@/lib/revalidation";
import { writeAuditInTx } from "@/lib/audit/write";
import { AppError, ErrorCode } from "@/lib/errors";
import { BoundedBodyError, readBoundedRequestBytes } from "@/lib/integrations/http-body";
import { requireCurrentDakPairingInTx } from "./pairing";
import { assertEvidenceSeasonInPairingScope } from "./submit";
import { lockDemoImportLineageInTx, resolveDemoImportLineageInTx } from "./promotion";
import { currentImportReceipt } from "./read";
import { buildEvidenceRevisionForTarget } from "./revision";
import { CanonicalTargetUnavailableError, loadCanonicalTarget } from "./validation";

const MAX_BYTES = 10 * 1024 * 1024;
// Match the CS2DF reader's entry and expansion budgets; only inflate the root manifest here.
const MAX_ENTRIES = 128;
const MAX_MANIFEST_BYTES = 256 * 1024;
const MAX_ENTRY_BYTES = 256 * 1024 * 1024;
const MAX_EXPANDED_BYTES = 512 * 1024 * 1024;
const ZIP_MAGIC = Buffer.from([0x50, 0x4b, 0x03, 0x04]);
const sha256 = z.string().regex(/^[a-f0-9]{64}$/);
const archiveHeaders = z.object({
  demoSha256: sha256,
  archiveSha256: sha256,
  schemaVersion: researchZipVersion,
  exporterVersion: z.string().min(1).max(64),
});

const archiveManifest = z.object({
  demo: z.object({ hash: z.string().regex(/^[a-f0-9]{64}$/i) }),
  schemaVersion: researchZipVersion,
  exporter: z.object({ name: z.string().min(1), version: z.string().min(1) }),
});

export class DemoArchiveError extends Error {
  constructor(
    public readonly status: 400 | 408 | 409 | 413,
    message: string,
  ) {
    super(message);
  }
}

const currentArchivePrecondition = z.object({
  matchMapId: z.guid().transform((id) => id.toLowerCase()),
  evidenceRevision: sha256,
});

export function readArchivePrecondition(request: Request) {
  const matchMapId = request.headers.get("x-archive-current-map");
  const evidenceRevision = request.headers.get("x-archive-current-revision");
  if (matchMapId === null && evidenceRevision === null) return undefined;
  const parsed = currentArchivePrecondition.safeParse({ matchMapId, evidenceRevision });
  if (!parsed.success)
    throw new DemoArchiveError(400, "Research ZIP 当前目标校验请求头格式不合法。");
  return parsed.data;
}

async function readArchiveManifest(bytes: Buffer) {
  try {
    const zip = await fromBufferPromise(bytes, { strictFileNames: true });
    try {
      if (zip.entryCount > MAX_ENTRIES) throw new DemoArchiveError(413, "Research ZIP 条目过多。");
      let expandedBytes = 0;
      let manifest: z.infer<typeof archiveManifest> | undefined;
      for await (const entry of zip.eachEntry()) {
        expandedBytes += entry.uncompressedSize;
        if (entry.uncompressedSize > MAX_ENTRY_BYTES || expandedBytes > MAX_EXPANDED_BYTES)
          throw new DemoArchiveError(413, "Research ZIP 展开大小超限。");
        if (entry.fileName !== "manifest.json") continue;
        if (manifest) throw new DemoArchiveError(400, "Research ZIP 包含重复的 manifest.json。");
        if (entry.uncompressedSize > MAX_MANIFEST_BYTES)
          throw new DemoArchiveError(413, "Research ZIP manifest.json 超限。");
        const stream = await zip.openReadStreamPromise(entry);
        const chunks: Buffer[] = [];
        let size = 0;
        for await (const chunk of stream) {
          size += chunk.length;
          if (size > MAX_MANIFEST_BYTES)
            throw new DemoArchiveError(413, "Research ZIP manifest.json 超限。");
          chunks.push(chunk);
        }
        const body = Buffer.concat(chunks);
        if (crc32(body) !== entry.crc32) throw new Error("Invalid manifest CRC");
        manifest = archiveManifest.parse(
          JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(body)),
        );
      }
      if (!manifest) throw new DemoArchiveError(400, "Research ZIP 缺少根目录 manifest.json。");
      return manifest;
    } finally {
      zip.close();
    }
  } catch (error) {
    if (error instanceof DemoArchiveError) throw error;
    throw new DemoArchiveError(400, "Research ZIP 或 manifest.json 格式不合法。");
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

  const manifest = await readArchiveManifest(bytes);
  if (
    manifest.demo.hash.toLowerCase() !== headers.data.demoSha256 ||
    manifest.schemaVersion !== headers.data.schemaVersion ||
    `${manifest.exporter.name}/${manifest.exporter.version}` !== headers.data.exporterVersion
  )
    throw new DemoArchiveError(400, "Research ZIP 的 manifest.json 与上传身份不匹配。");

  return { ...headers.data, byteSize: bytes.length, bytes };
}

export async function storeDemoArchive(
  importId: string,
  pairingId: string,
  archive: Awaited<ReturnType<typeof readDemoArchive>>,
  precondition?: z.infer<typeof currentArchivePrecondition>,
) {
  if (!z.guid().safeParse(importId).success)
    throw new AppError(ErrorCode.NOT_FOUND, "Demo 导入不存在。");

  const result = await db.transaction(async (tx) => {
    // Both versions must use the same lock order. A legacy archive also
    // takes a season FK key-share when writing its audit; locking an import first
    // would deadlock against a guarded archive's season fence and import lock.
    await lockGameplayIdentityWriteInTx(tx);
    const pairing = await requireCurrentDakPairingInTx(tx, pairingId);
    const query = tx
      .select({
        seasonId: matchDemoImports.seasonId,
        matchId: matchDemoImports.matchId,
        matchMapId: matchDemoImports.matchMapId,
        demoSha256: matchDemoImports.demoSha256,
        payloadSha256: matchDemoImports.payloadSha256,
      })
      .from(matchDemoImports)
      .where(eq(matchDemoImports.id, importId));
    const [candidate] = await query;
    if (!candidate) throw new AppError(ErrorCode.NOT_FOUND, "Demo 导入不存在。");
    assertEvidenceSeasonInPairingScope(pairing, candidate.seasonId);
    if (candidate.demoSha256 !== archive.demoSha256)
      throw new DemoArchiveError(400, "Research ZIP 对应的 Demo SHA-256 与导入记录不匹配。");
    const conflict = () =>
      new DemoArchiveError(409, "Research ZIP 的当前导入或比赛资料已变化，请重新读取赛事目录。");
    if (precondition && candidate.matchMapId !== precondition.matchMapId) throw conflict();
    await lockDemoImportLineageInTx(tx, candidate.matchMapId);
    const [row] = await query.for("no key update");
    if (!row) throw new AppError(ErrorCode.NOT_FOUND, "Demo 导入不存在。");

    if (precondition) {
      const target = await loadCanonicalTarget(tx, row).catch((error: unknown) => {
        if (error instanceof CanonicalTargetUnavailableError) throw conflict();
        throw error;
      });
      const revision = buildEvidenceRevisionForTarget(target);
      if (
        target.match.status === "cancelled" ||
        !canConfirmMapScoreboard(target.map) ||
        revision !== precondition.evidenceRevision
      )
        throw conflict();
      const { current } = await resolveDemoImportLineageInTx(tx, row);
      if (currentImportReceipt(current)?.id !== importId.toLowerCase()) throw conflict();
    }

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
      return {
        scope: updated ? { seasonId: row.seasonId, matchId: row.matchId } : null,
        receipt: { status: "stored" as const, ...stored },
      };
    }

    const [existing] = await tx
      .select(receipt)
      .from(matchDemoArchives)
      .where(eq(matchDemoArchives.importId, importId));
    if (existing?.archiveSha256 !== archive.archiveSha256)
      throw new DemoArchiveError(409, "该 Demo 导入已保存不同的 Research ZIP。");
    return { scope: null, receipt: { status: "already_stored" as const, ...existing } };
  });
  if (result.scope) expirePublicStatsTags(result.scope, "route", "stats.projection_rebuild");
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
