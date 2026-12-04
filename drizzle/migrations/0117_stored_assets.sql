CREATE TABLE "stored_assets" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"kind" text NOT NULL,
	"visibility" text NOT NULL,
	"content_hash" text NOT NULL,
	"content_type" text NOT NULL,
	"bytes" "bytea" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "stored_assets_hash" CHECK ("stored_assets"."content_hash" = encode(sha256("stored_assets"."bytes"), 'hex')),
	CONSTRAINT "stored_assets_visibility" CHECK (
      ("stored_assets"."kind" = 'team-logos' AND "stored_assets"."visibility" = 'immutable') OR
      ("stored_assets"."kind" = 'season-public-assets' AND "stored_assets"."visibility" IN ('immutable', 'revocable')) OR
      ("stored_assets"."kind" = 'education-evidence' AND "stored_assets"."visibility" = 'private')
    ),
	CONSTRAINT "stored_assets_image_type" CHECK ("stored_assets"."content_type" IN ('image/jpeg', 'image/png', 'image/webp')),
	CONSTRAINT "stored_assets_size" CHECK (
      octet_length("stored_assets"."bytes") BETWEEN 1 AND
        CASE WHEN "stored_assets"."kind" = 'education-evidence' THEN 5242880 ELSE 1048576 END
    )
);
--> statement-breakpoint
ALTER TABLE "stored_assets" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON TABLE public.stored_assets FROM PUBLIC;
--> statement-breakpoint
DO $$
DECLARE browser_role text;
BEGIN
  FOR browser_role IN SELECT rolname FROM pg_roles WHERE rolname IN ('anon', 'authenticated') LOOP
    EXECUTE format('REVOKE ALL ON TABLE public.stored_assets FROM %I', browser_role);
  END LOOP;
END $$;
