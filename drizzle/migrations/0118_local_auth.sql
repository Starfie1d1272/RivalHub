CREATE TABLE "auth_credentials" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" text NOT NULL,
	"password_hash" text,
	"user_id" uuid,
	"email_confirmed_at" timestamp with time zone,
	"status" text DEFAULT 'active' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "auth_credentials_email_unique" UNIQUE("email"),
	CONSTRAINT "auth_credentials_normalized_email" CHECK ("auth_credentials"."email" = lower(trim("auth_credentials"."email"))),
	CONSTRAINT "auth_credentials_status" CHECK ("auth_credentials"."status" in ('active', 'revoked'))
);
--> statement-breakpoint
ALTER TABLE "auth_credentials" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE TABLE "auth_email_tokens" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"purpose" text NOT NULL,
	"token_hash" text NOT NULL,
	"email" text NOT NULL,
	"user_id" uuid,
	"credential_id" uuid,
	"link_request_id" uuid,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"consumed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "auth_email_tokens_token_hash_unique" UNIQUE("token_hash"),
	CONSTRAINT "auth_email_tokens_purpose" CHECK ("auth_email_tokens"."purpose" in ('signup', 'password_reset', 'reverify', 'link_identity')),
	CONSTRAINT "auth_email_tokens_sha256" CHECK ("auth_email_tokens"."token_hash" ~ '^[0-9a-f]{64}$')
);
--> statement-breakpoint
ALTER TABLE "auth_email_tokens" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE TABLE "auth_pending_signups" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" text NOT NULL,
	"password_hash" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "auth_pending_signups_email_unique" UNIQUE("email")
);
--> statement-breakpoint
ALTER TABLE "auth_pending_signups" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
-- rivalhub:migration-risk: locking-reviewed Adds a foreign key from a new empty authentication table.
ALTER TABLE "auth_credentials" ADD CONSTRAINT "auth_credentials_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
-- rivalhub:migration-risk: locking-reviewed Adds a foreign key from a new empty authentication table.
ALTER TABLE "auth_email_tokens" ADD CONSTRAINT "auth_email_tokens_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
-- rivalhub:migration-risk: locking-reviewed Adds a foreign key from a new empty authentication table.
ALTER TABLE "auth_email_tokens" ADD CONSTRAINT "auth_email_tokens_credential_id_auth_credentials_id_fk" FOREIGN KEY ("credential_id") REFERENCES "public"."auth_credentials"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
-- rivalhub:migration-risk: locking-reviewed Adds a foreign key from a new empty authentication table.
ALTER TABLE "auth_email_tokens" ADD CONSTRAINT "auth_email_tokens_link_request_id_identity_link_requests_id_fk" FOREIGN KEY ("link_request_id") REFERENCES "public"."identity_link_requests"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
-- rivalhub:migration-risk: locking-reviewed Builds an index on a new empty authentication table.
CREATE INDEX "auth_credentials_user_idx" ON "auth_credentials" USING btree ("user_id");
--> statement-breakpoint
-- rivalhub:migration-risk: locking-reviewed Builds an index on a new empty authentication table.
CREATE INDEX "auth_email_tokens_email_created_idx" ON "auth_email_tokens" USING btree ("email","created_at");
--> statement-breakpoint
-- rivalhub:migration-risk: locking-reviewed Builds an index on a new empty authentication table.
CREATE INDEX "auth_email_tokens_expiry_idx" ON "auth_email_tokens" USING btree ("expires_at");
--> statement-breakpoint
-- rivalhub:migration-risk: locking-reviewed Builds an index on a new empty authentication table.
CREATE INDEX "auth_pending_signups_expiry_idx" ON "auth_pending_signups" USING btree ("expires_at");
--> statement-breakpoint
REVOKE ALL ON TABLE public.auth_credentials, public.auth_pending_signups, public.auth_email_tokens FROM PUBLIC;
--> statement-breakpoint
DO $$
DECLARE browser_role text;
BEGIN
  FOR browser_role IN SELECT rolname FROM pg_roles WHERE rolname IN ('anon', 'authenticated') LOOP
    EXECUTE format(
      'REVOKE ALL ON TABLE public.auth_credentials, public.auth_pending_signups, public.auth_email_tokens FROM %I',
      browser_role
    );
  END LOOP;
END $$;
