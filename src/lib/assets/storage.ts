import "server-only";
import { and, eq, ne, sql } from "drizzle-orm";
import { db, type TxDb } from "@/db/client";
import { communityGroups, seasons, storedAssets } from "@/db/schema";
import { parsePublicAssetPath, publicAssetPath } from "@/lib/assets-reference";
import type { StoredImage } from "./image";

export async function insertStoredAssetInTx(tx: TxDb, image: StoredImage) {
  const [asset] = await tx.insert(storedAssets).values(image).returning({ id: storedAssets.id });
  return { id: asset!.id, path: publicAssetPath(asset!.id, image.contentHash) };
}

function hasNoReferences() {
  // The execution context owns frozen historical logo references.
  return sql`NOT EXISTS (
    SELECT 1 FROM teams WHERE logo_url = '/api/assets/' || stored_assets.id || '/' || stored_assets.content_hash
    UNION ALL SELECT 1 FROM competition_entries WHERE logo_url = '/api/assets/' || stored_assets.id || '/' || stored_assets.content_hash
    UNION ALL SELECT 1 FROM seasons WHERE logo_url = '/api/assets/' || stored_assets.id || '/' || stored_assets.content_hash
    UNION ALL SELECT 1 FROM community_groups WHERE qr_image_path = '/api/assets/' || stored_assets.id || '/' || stored_assets.content_hash
    UNION ALL SELECT 1 FROM matches WHERE
      execution_context #>> '{sides,a,logoUrl}' = '/api/assets/' || stored_assets.id || '/' || stored_assets.content_hash OR
      execution_context #>> '{sides,b,logoUrl}' = '/api/assets/' || stored_assets.id || '/' || stored_assets.content_hash
    UNION ALL SELECT 1 FROM education_verifications WHERE evidence_object_key = stored_assets.id::text
    UNION ALL SELECT 1 FROM instance_settings WHERE logo_asset_id = stored_assets.id
  )`;
}

export async function deleteUnusedPublicAssetInTx(tx: TxDb, path: string | null) {
  const asset = parsePublicAssetPath(path);
  if (!asset) return;
  const version = and(
    eq(storedAssets.id, asset.id),
    eq(storedAssets.contentHash, asset.contentHash),
    ne(storedAssets.visibility, "private"),
  );
  // Serialize deletion checks when two business rows replace a shared version.
  const [locked] = await tx
    .select({ id: storedAssets.id })
    .from(storedAssets)
    .where(version)
    .for("update");
  if (locked) await tx.delete(storedAssets).where(and(version, hasNoReferences()));
}

export async function purgeOrphanedStoredAssets(now = new Date()): Promise<number> {
  const before = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const result = await db.execute(sql`
    DELETE FROM stored_assets WHERE created_at < ${before.toISOString()}::timestamptz
      AND ${hasNoReferences()}
  `);
  return result.rowCount ?? 0;
}

export async function readPublicStoredAsset(id: string, hash: string) {
  const path = publicAssetPath(id, hash);
  const [asset] = await db
    .select({
      bytes: storedAssets.bytes,
      contentType: storedAssets.contentType,
      visibility: storedAssets.visibility,
      draftSeasonId: sql<
        string | null
      >`CASE WHEN ${seasons.status} = 'draft' THEN ${seasons.id} END`,
    })
    .from(storedAssets)
    .leftJoin(
      communityGroups,
      and(eq(communityGroups.qrImagePath, path), eq(communityGroups.status, "active")),
    )
    .leftJoin(seasons, eq(seasons.id, communityGroups.seasonId))
    .where(
      and(
        eq(storedAssets.id, id),
        eq(storedAssets.contentHash, hash),
        ne(storedAssets.visibility, "private"),
        sql`(${storedAssets.visibility} = 'immutable' OR ${seasons.id} IS NOT NULL)`,
      ),
    )
    .orderBy(sql`${seasons.status} = 'draft'`)
    .limit(1);
  return asset ?? null;
}
