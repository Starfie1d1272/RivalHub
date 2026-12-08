CREATE TABLE "instance_settings" (
	"id" integer PRIMARY KEY DEFAULT 1 NOT NULL,
	"setup_claimed_at" timestamp with time zone,
	"setup_completed_at" timestamp with time zone,
	"setup_token_consumed_at" timestamp with time zone,
	"setup_restore_request_id" text,
	"organization_name" text,
	"organization_short_name" text,
	"site_description" text,
	"logo_asset_id" uuid,
	"public_registration_enabled" boolean DEFAULT false NOT NULL,
	"smtp_config" jsonb,
	"steam_config" jsonb,
	"ocr_config" jsonb,
	"turnstile_config" jsonb,
	"service_test_results" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "instance_settings_singleton_check" CHECK ("instance_settings"."id" = 1),
	CONSTRAINT "instance_settings_setup_shape_check" CHECK ("instance_settings"."setup_completed_at" IS NULL OR ("instance_settings"."setup_claimed_at" IS NOT NULL AND "instance_settings"."setup_completed_at" >= "instance_settings"."setup_claimed_at"))
);
--> statement-breakpoint
-- rivalhub:migration-risk: locking-reviewed 新表为空；仅为注册指向 stored_assets 的外键而短暂锁定该表。
ALTER TABLE "instance_settings" ADD CONSTRAINT "instance_settings_logo_asset_id_stored_assets_id_fk" FOREIGN KEY ("logo_asset_id") REFERENCES "public"."stored_assets"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
INSERT INTO "instance_settings" ("id") VALUES (1) ON CONFLICT ("id") DO NOTHING;
--> statement-breakpoint
-- 既有 v2.29.x 生产实例已有用户或赛季数据：升级即视为已完成初始化，永久关闭 /setup 认领与恢复分支，并保持公众自助注册开放。
UPDATE "instance_settings"
SET "setup_claimed_at" = now(),
    "setup_completed_at" = now(),
    "public_registration_enabled" = true,
    "updated_at" = now()
WHERE "id" = 1
  AND "setup_completed_at" IS NULL
  AND (EXISTS (SELECT 1 FROM "users") OR EXISTS (SELECT 1 FROM "seasons"));
--> statement-breakpoint
ALTER TABLE "stored_assets" DROP CONSTRAINT "stored_assets_visibility";--> statement-breakpoint
ALTER TABLE "auth_credentials" ADD COLUMN "setup_provisioned_at" timestamp with time zone;--> statement-breakpoint
-- rivalhub:migration-risk: locking-reviewed stored_assets 仅存 ≤5MiB 图片且本次只放宽 kind/visibility 组合，重建 CHECK 的校验扫描与 ACCESS EXCLUSIVE 锁窗口极短
ALTER TABLE "stored_assets" ADD CONSTRAINT "stored_assets_visibility" CHECK (
      ("stored_assets"."kind" = 'team-logos' AND "stored_assets"."visibility" = 'immutable') OR
      ("stored_assets"."kind" = 'site-logo' AND "stored_assets"."visibility" = 'immutable') OR
      ("stored_assets"."kind" = 'season-public-assets' AND "stored_assets"."visibility" IN ('immutable', 'revocable')) OR
      ("stored_assets"."kind" = 'education-evidence' AND "stored_assets"."visibility" = 'private')
    );
