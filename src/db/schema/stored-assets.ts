import { sql } from "drizzle-orm";
import { check, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

import { bytea } from "./column-types";

export const storedAssets = pgTable(
  "stored_assets",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    kind: text("kind", {
      enum: ["team-logos", "season-public-assets", "education-evidence", "site-logo"],
    }).notNull(),
    visibility: text("visibility", { enum: ["immutable", "revocable", "private"] }).notNull(),
    contentHash: text("content_hash").notNull(),
    contentType: text("content_type").notNull(),
    bytes: bytea("bytes").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (asset) => [
    check("stored_assets_hash", sql`${asset.contentHash} = encode(sha256(${asset.bytes}), 'hex')`),
    check(
      "stored_assets_visibility",
      sql`
      (${asset.kind} = 'team-logos' AND ${asset.visibility} = 'immutable') OR
      (${asset.kind} = 'site-logo' AND ${asset.visibility} = 'immutable') OR
      (${asset.kind} = 'season-public-assets' AND ${asset.visibility} IN ('immutable', 'revocable')) OR
      (${asset.kind} = 'education-evidence' AND ${asset.visibility} = 'private')
    `,
    ),
    check(
      "stored_assets_image_type",
      sql`${asset.contentType} IN ('image/jpeg', 'image/png', 'image/webp')`,
    ),
    check(
      "stored_assets_size",
      sql`
      octet_length(${asset.bytes}) BETWEEN 1 AND
        CASE WHEN ${asset.kind} = 'education-evidence' THEN 5242880 ELSE 1048576 END
    `,
    ),
  ],
).enableRLS();
