import { createClient } from "@supabase/supabase-js";
import { sql } from "drizzle-orm";
import { z } from "zod";
import { db, closeDatabasePool } from "../../src/db/client-runtime";
import {
  detectSupportedImage,
  prepareStoredImage,
  type StoredImage,
} from "../../src/lib/assets/image";
import { insertStoredAssetInTx } from "../../src/lib/assets/storage";
import { parsePublicAssetPath } from "../../src/lib/assets-reference";
import { requireHttpOrigin } from "../../src/lib/runtime/public-config";
import { legacyPublicStorageReference } from "./legacy-storage-reference";

type Scope =
  | "teams"
  | "competition_entries"
  | "seasons"
  | "community_groups"
  | "education_verifications"
  | "side_a"
  | "side_b";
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
  const target = URL.parse(process.env.DATABASE_URL?.trim() ?? "");
  if (!target?.hostname || !["postgres:", "postgresql:"].includes(target.protocol)) {
    throw new Error("Asset migration target requires a valid PostgreSQL DATABASE_URL.");
  }
  const host = target.hostname.toLowerCase().replace(/\.$/, "");
  if (/(^|\.)supabase\.(co|com)$/.test(host)) {
    throw new Error("Asset migration target cannot be a hosted Supabase database.");
  }

  const sourceUrl = requireHttpOrigin(
    process.env.RIVALHUB_ASSET_SOURCE_URL,
    "RIVALHUB_ASSET_SOURCE_URL",
  );
  const key = process.env.RIVALHUB_ASSET_SOURCE_SECRET_KEY?.trim();
  if (!key) throw new Error("RIVALHUB_ASSET_SOURCE_SECRET_KEY is required");
  const source = createClient(sourceUrl, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: {
      fetch: (input, init) =>
        fetch(input, { ...init, redirect: "error", signal: AbortSignal.timeout(20_000) }),
    },
  });

  const { rows } = await db.execute<Reference>(sql`
    SELECT 'teams' AS scope, id, logo_url AS value FROM teams WHERE logo_url IS NOT NULL
    UNION ALL SELECT 'competition_entries', id, logo_url FROM competition_entries WHERE logo_url IS NOT NULL
    UNION ALL SELECT 'seasons', id, logo_url FROM seasons WHERE logo_url IS NOT NULL
    UNION ALL SELECT 'community_groups', id, qr_image_path FROM community_groups WHERE qr_image_path IS NOT NULL
    UNION ALL SELECT 'education_verifications', id, evidence_object_key FROM education_verifications WHERE evidence_object_key IS NOT NULL
    UNION ALL SELECT 'side_a', id, execution_context #>> '{sides,a,logoUrl}' FROM matches WHERE execution_context #>> '{sides,a,logoUrl}' IS NOT NULL
    UNION ALL SELECT 'side_b', id, execution_context #>> '{sides,b,logoUrl}' FROM matches WHERE execution_context #>> '{sides,b,logoUrl}' IS NOT NULL
    ORDER BY scope, id
  `);

  const downloads = new Map<string, Buffer>();
  const images = new Map<string, StoredImage>();
  const references: { row: Reference; identity: string }[] = [];

  for (const row of rows) {
    const locator = findSource(row);
    if (!locator) continue;

    const identity = JSON.stringify(locator);
    if (!images.has(identity)) {
      const sourceIdentity = JSON.stringify([locator.kind, locator.path]);
      let bytes = downloads.get(sourceIdentity);
      if (!bytes) {
        if (
          locator.path
            .split("/")
            .some((part) => !part || part === "." || part === ".." || /[\\%?#\p{Cc}]/u.test(part))
        )
          throw new Error(`Invalid legacy reference at ${row.scope} ${row.id}`);
        const { data, error } = await source.storage.from(locator.kind).download(locator.path);
        if (error || !data) throw new Error(`Cannot read source object at ${row.scope} ${row.id}`);
        bytes = Buffer.from(await data.arrayBuffer());
        downloads.set(sourceIdentity, bytes);
      }
      const mime = detectSupportedImage(bytes)?.mimeType ?? "";
      images.set(identity, prepareStoredImage(locator.kind, locator.visibility, bytes, mime));
    }
    references.push({ row, identity });
  }

  if (!references.length) return { storedAssets: 0, updatedReferences: 0 };

  return db.transaction(async (tx) => {
    await tx.execute(sql`SET LOCAL lock_timeout = '5s'`);
    const assets = new Map<string, Awaited<ReturnType<typeof insertStoredAssetInTx>>>();
    for (const [identity, image] of images) {
      assets.set(identity, await insertStoredAssetInTx(tx, image));
    }
    for (const { row, identity } of references) {
      const asset = assets.get(identity)!;
      const unchanged = sql`id = ${row.id}`;
      let result;
      switch (row.scope) {
        case "teams":
        case "competition_entries":
        case "seasons":
          result =
            await tx.execute(sql`UPDATE ${sql.identifier(row.scope)} SET logo_url = ${asset.path}
            WHERE ${unchanged} AND logo_url = ${row.value}`);
          break;
        case "community_groups":
          result = await tx.execute(sql`UPDATE community_groups SET qr_image_path = ${asset.path}
            WHERE ${unchanged} AND qr_image_path = ${row.value}`);
          break;
        case "education_verifications":
          result =
            await tx.execute(sql`UPDATE education_verifications SET evidence_object_key = ${asset.id}
            WHERE ${unchanged} AND evidence_object_key = ${row.value}`);
          break;
        case "side_a":
        case "side_b": {
          const side = row.scope === "side_a" ? "a" : "b";
          const path = sql`ARRAY['sides', ${side}, 'logoUrl']::text[]`;
          result = await tx.execute(sql`UPDATE matches SET execution_context = jsonb_set(
            execution_context, ${path}, to_jsonb(${asset.path}::text)
          ) WHERE ${unchanged} AND execution_context #>> ${path} = ${row.value}`);
          break;
        }
      }
      if (result.rowCount !== 1)
        throw new Error(
          `Concurrent reference change at ${row.scope} ${row.id}; asset migration rolled back. Review the target and retry.`,
        );
    }
    return { storedAssets: assets.size, updatedReferences: references.length };
  });
}

if (process.argv.includes("--help")) {
  console.log(
    "pnpm db:migrate-stored-assets --apply (DATABASE_URL, RIVALHUB_ASSET_SOURCE_URL, RIVALHUB_ASSET_SOURCE_SECRET_KEY)",
  );
} else if (!process.argv.includes("--apply")) {
  console.error("Use --apply to migrate legacy asset references in DATABASE_URL.");
  process.exitCode = 1;
} else {
  void migrate()
    .then((summary) => console.log(JSON.stringify(summary)))
    .catch((error: unknown) => {
      // Driver errors can include bound parameters such as credentials or private bytes.
      const message = error instanceof Error ? error.message : "";
      console.error(
        /^(?:(?:Cannot read source object|Invalid legacy reference|Concurrent reference change) at |Asset migration target )/.test(
          message,
        )
          ? message
          : "Asset migration failed. Target transaction rolled back or commit status requires read-back.",
      );
      process.exitCode = 1;
    })
    .finally(closeDatabasePool);
}
