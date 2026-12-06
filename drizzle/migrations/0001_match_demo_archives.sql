CREATE TABLE "match_demo_archives" (
	"import_id" uuid PRIMARY KEY NOT NULL,
	"match_map_id" uuid NOT NULL,
	"demo_sha256" text NOT NULL,
	"archive_sha256" text NOT NULL,
	"schema_version" text NOT NULL,
	"exporter_version" text NOT NULL,
	"byte_size" integer NOT NULL,
	"bytes" "bytea" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "match_demo_archives_sha_shape_check" CHECK ("match_demo_archives"."demo_sha256" ~ '^[a-f0-9]{64}$' AND "match_demo_archives"."archive_sha256" ~ '^[a-f0-9]{64}$'),
	CONSTRAINT "match_demo_archives_schema_version_check" CHECK ("match_demo_archives"."schema_version" IN ('cs2-demo-format/3.0', 'cs2-demo-format/3.1')),
	CONSTRAINT "match_demo_archives_byte_size_check" CHECK ("match_demo_archives"."byte_size" BETWEEN 1 AND 10485760)
);
--> statement-breakpoint
ALTER TABLE "match_demo_archives" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
-- rivalhub:migration-risk: locking-reviewed Empty archive table; the referenced imports table is locked briefly to register the foreign key.
ALTER TABLE "match_demo_archives" ADD CONSTRAINT "match_demo_archives_import_id_match_demo_imports_id_fk" FOREIGN KEY ("import_id") REFERENCES "public"."match_demo_imports"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
-- rivalhub:migration-risk: locking-reviewed Empty archive table; the referenced maps table is locked briefly to register the foreign key.
ALTER TABLE "match_demo_archives" ADD CONSTRAINT "match_demo_archives_match_map_id_match_maps_id_fk" FOREIGN KEY ("match_map_id") REFERENCES "public"."match_maps"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
-- rivalhub:migration-risk: locking-reviewed The index is built on the new empty archive table.
CREATE INDEX "match_demo_archives_map_id_idx" ON "match_demo_archives" USING btree ("match_map_id");
