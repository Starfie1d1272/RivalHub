import { createClient } from "@supabase/supabase-js";
import { sql } from "drizzle-orm";
import { z } from "zod";
import { db, closeDatabasePool } from "../../src/db/client-runtime";
import { prepareStoredImage, type StoredImage } from "../../src/lib/assets/image";
import { insertStoredAssetInTx } from "../../src/lib/assets/storage";
import { parsePublicAssetPath } from "../../src/lib/assets-reference";
import { detectEducationEvidenceImage } from "../../src/lib/education/validation";
import { requireSupabaseOrigin } from "../../src/lib/runtime/public-config";
import { legacyPublicStorageReference } from "./legacy-storage-reference";

type Scope = "teams" | "competition_entries" | "seasons" | "community_groups" | "education_verifications" | "side_a" | "side_b";
type Reference = { scope: Scope; id: string; value: string };
type Source = Pick<StoredImage, "kind" | "visibility"> & { path: string };

function findSource({ scope, value }: Reference): Source | null {
  if (parsePublicAssetPath(value)) return null;
  if (scope === "education_verifications") {
    if (z.uuid().safeParse(value).success) return null;
    return { kind: "education-evidence", visibility: "private", path: value };
  }
  if (scope === "community_groups")
    return { kind: "season-public-assets", visibility: "revocable", path: value };
  const ref = legacyPublicStorageReference(value);
  return ref && { kind: ref.bucket, visibility: "immutable", path: ref.path };
}

async function migrate() {
  const sourceUrl = requireSupabaseOrigin(process.env.RIVALHUB_ASSET_SOURCE_URL);
  const key = process.env.RIVALHUB_ASSET_SOURCE_SECRET_KEY?.trim();
  if (!key) throw new Error("RIVALHUB_ASSET_SOURCE_SECRET_KEY is required");
  const source = createClient(sourceUrl, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { fetch: (input, init) => fetch(input, { ...init, redirect: "error", signal: AbortSignal.timeout(20_000) }) },
  });

  return db.transaction(async (tx) => {
    await tx.execute(sql`SET LOCAL lock_timeout = '5s'`);
    await tx.execute(sql`
      LOCK TABLE teams, competition_entries, seasons, community_groups, matches, education_verifications, stored_assets
      IN SHARE ROW EXCLUSIVE MODE
    `);
    const { rows } = await tx.execute<Reference>(sql`
      SELECT 'teams' AS scope, id, logo_url AS value FROM teams WHERE logo_url IS NOT NULL
      UNION ALL SELECT 'competition_entries', id, logo_url FROM competition_entries WHERE logo_url IS NOT NULL
      UNION ALL SELECT 'seasons', id, logo_url FROM seasons WHERE logo_url IS NOT NULL
      UNION ALL SELECT 'community_groups', id, qr_image_path FROM community_groups WHERE qr_image_path IS NOT NULL
      UNION ALL SELECT 'education_verifications', id, evidence_object_key FROM education_verifications WHERE evidence_object_key IS NOT NULL
      UNION ALL SELECT 'side_a', id, execution_context #>> '{sides,a,logoUrl}' FROM matches WHERE execution_context #>> '{sides,a,logoUrl}' IS NOT NULL
      UNION ALL SELECT 'side_b', id, execution_context #>> '{sides,b,logoUrl}' FROM matches WHERE execution_context #>> '{sides,b,logoUrl}' IS NOT NULL
      ORDER BY scope, id
    `);
    const assets = new Map<string, { id: string; path: string }>();
    let updated = 0;
    for (const row of rows) {
      const locator = findSource(row);
      if (!locator) continue;
      const identity = JSON.stringify(locator);
      let asset = assets.get(identity);
      if (!asset) {
        if (locator.path.split("/").some((part) => !part || part === "." || part === ".." || /[\\%?#\p{Cc}]/u.test(part)))
          throw new Error(`Invalid legacy reference at ${row.scope} ${row.id}`);
        const { data, error } = await source.storage.from(locator.kind).download(locator.path);
        if (error || !data)
          throw new Error(`Cannot read source object at ${row.scope} ${row.id}`);
        const bytes = Buffer.from(await data.arrayBuffer());
        const mime = detectEducationEvidenceImage(bytes)?.mimeType ?? "";
        asset = await insertStoredAssetInTx(tx, prepareStoredImage(locator.kind, locator.visibility, bytes, mime));
        assets.set(identity, asset);
      }
      switch (row.scope) {
        case "teams":
        case "competition_entries":
        case "seasons":
          await tx.execute(sql`UPDATE ${sql.identifier(row.scope)} SET logo_url = ${asset.path} WHERE id = ${row.id}`);
          break;
        case "community_groups":
          await tx.execute(sql`UPDATE community_groups SET qr_image_path = ${asset.path} WHERE id = ${row.id}`);
          break;
        case "education_verifications":
          await tx.execute(sql`UPDATE education_verifications SET evidence_object_key = ${asset.id} WHERE id = ${row.id}`);
          break;
        case "side_a":
        case "side_b": {
          const side = row.scope === "side_a" ? "a" : "b";
          await tx.execute(sql`UPDATE matches SET execution_context = jsonb_set(
            execution_context, ARRAY['sides', ${side}, 'logoUrl'], to_jsonb(${asset.path}::text)
          ) WHERE id = ${row.id}`);
          break;
        }
      }
      updated++;
    }
    return { storedAssets: assets.size, updatedReferences: updated };
  });
}

if (process.argv.includes("--help")) {
  console.log("pnpm db:migrate-stored-assets --apply (DATABASE_URL, RIVALHUB_ASSET_SOURCE_URL, RIVALHUB_ASSET_SOURCE_SECRET_KEY)");
} else if (!process.argv.includes("--apply")) {
  console.error("Use --apply to migrate legacy asset references in DATABASE_URL.");
  process.exitCode = 1;
} else {
  void migrate().then((summary) => console.log(JSON.stringify(summary))).catch((error: unknown) => {
    // Driver errors can include bound parameters such as credentials or private bytes.
    const message = error instanceof Error ? error.message : "";
    console.error(/^Cannot read source object at |^Invalid legacy reference at /.test(message)
      ? message
      : "Asset migration failed. Target transaction rolled back or commit status requires read-back.");
    process.exitCode = 1;
  }).finally(closeDatabasePool);
}
