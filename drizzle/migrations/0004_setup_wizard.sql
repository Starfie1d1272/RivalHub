ALTER TABLE "stored_assets" DROP CONSTRAINT "stored_assets_visibility";--> statement-breakpoint
ALTER TABLE "auth_credentials" ADD COLUMN "setup_provisioned_at" timestamp with time zone;--> statement-breakpoint
-- rivalhub:migration-risk: locking-reviewed stored_assets 仅存 ≤5MiB 图片且本次只放宽 kind/visibility 组合，重建 CHECK 的校验扫描与 ACCESS EXCLUSIVE 锁窗口极短
ALTER TABLE "stored_assets" ADD CONSTRAINT "stored_assets_visibility" CHECK (
      ("stored_assets"."kind" = 'team-logos' AND "stored_assets"."visibility" = 'immutable') OR
      ("stored_assets"."kind" = 'site-logo' AND "stored_assets"."visibility" = 'immutable') OR
      ("stored_assets"."kind" = 'season-public-assets' AND "stored_assets"."visibility" IN ('immutable', 'revocable')) OR
      ("stored_assets"."kind" = 'education-evidence' AND "stored_assets"."visibility" = 'private')
    );
