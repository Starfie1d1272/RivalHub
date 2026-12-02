ALTER TABLE "match_live_sessions" ADD COLUMN "lease_expires_at" timestamp with time zone DEFAULT statement_timestamp() + interval '24 hours' NOT NULL;
