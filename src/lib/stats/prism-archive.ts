import "server-only";
import { and, eq, sql } from "drizzle-orm";
import type { PrismFacts } from "@rivalhub/prism";
import type { TxDb } from "@/db/client";
import {
  matchDemoArchives,
  matchDemoStatProjections as projections,
  type StatisticsProjectionBinding,
} from "@/db/schema";
import { captureException } from "@/lib/observability/server";
import { extractPrismZip, type PrismArchive } from "./prism-zip";
import { STATISTICS_PROJECTION_VERSION } from "./projection-version";

type MapFacts = Record<string, PrismFacts>;

// The archive is supplemental. Never attach partial rosters or expose ZIP contents in logs.
async function attachArchive(
  archive: PrismArchive,
  bindings: StatisticsProjectionBinding[],
  facts: MapFacts,
) {
  try {
    const bySteam = await extractPrismZip(archive);
    const result: MapFacts = {};
    for (const { userId, steam64 } of bindings) {
      const core = facts[userId];
      const zip = bySteam.get(steam64);
      if (!core || !zip || zip.rounds !== core.rounds || zip.tRounds !== core.tRounds)
        throw new Error("PRISM archive sample mismatch");
      result[userId] = { ...core, zip };
    }
    return result;
  } catch (error) {
    const reason =
      error instanceof Error && error.message && error.name !== "ZodError"
        ? error.message
        : "Invalid PRISM archive or mismatched sample";
    captureException("stats.prism.archive_invalid", new Error(reason), {
      scope: "stats",
      operation: "prism.archive",
    });
    return null;
  }
}

// Both paths hold the import row lock, so a concurrent PUT cannot miss a newly built projection.
export async function withStoredPrismArchive(
  tx: TxDb,
  importId: string,
  demoSha256: string,
  bindings: StatisticsProjectionBinding[],
  facts: MapFacts,
) {
  const [archive] = await tx
    .select({
      bytes: matchDemoArchives.bytes,
      archiveSha256: matchDemoArchives.archiveSha256,
      schemaVersion: matchDemoArchives.schemaVersion,
    })
    .from(matchDemoArchives)
    .where(
      and(eq(matchDemoArchives.importId, importId), eq(matchDemoArchives.demoSha256, demoSha256)),
    );
  if (!archive) return facts;
  return (await attachArchive({ ...archive, demoSha256 }, bindings, facts)) ?? facts;
}

export async function attachLatePrismArchive(tx: TxDb, importId: string, archive: PrismArchive) {
  const target = and(
    eq(projections.importId, importId),
    eq(projections.demoSha256, archive.demoSha256),
    eq(projections.projectionVersion, STATISTICS_PROJECTION_VERSION),
  );
  const [row] = await tx
    .select({
      bindings: projections.identityBindings,
      prism: sql<MapFacts>`${projections.facts}->'prism'`,
    })
    .from(projections)
    .where(target);
  if (!row?.prism) return false;
  const prism = await attachArchive(archive, row.bindings, row.prism);
  if (!prism) return false;
  await tx
    .update(projections)
    .set({
      facts: sql`jsonb_set(${projections.facts}, '{prism}', ${JSON.stringify(prism)}::jsonb)`,
    })
    .where(target);
  return true;
}
