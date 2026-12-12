ALTER TABLE "match_demo_archives" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "free_prediction_choices" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "free_prediction_locks" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "free_prediction_requests" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "mizar_claim_receipts" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "mizar_legacy_claim_fences" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "operator_scoreboard_receipts" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "stored_assets" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "auth_credentials" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "auth_email_tokens" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "auth_pending_signups" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
-- rivalhub:migration-risk: contract-cleanup 统计投影修复游标表已退役，旧镜像不再读取该表，回滚下界由 backwardCompatibleSince 约束
DROP TABLE IF EXISTS "statistics_projection_repair_cursors";
