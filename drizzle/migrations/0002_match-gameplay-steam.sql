ALTER TABLE "user_gameplay_steam_ids" ADD COLUMN "source_competition_id" uuid;--> statement-breakpoint
ALTER TABLE "match_roster_players" ADD COLUMN "gameplay_steam64" text;--> statement-breakpoint
-- rivalhub:migration-risk: locking-reviewed 来源列新增时全为空，外键可在升级窗口对现有身份行完成校验。
ALTER TABLE "user_gameplay_steam_ids" ADD CONSTRAINT "user_gameplay_steam_ids_source_competition_id_seasons_id_fk" FOREIGN KEY ("source_competition_id") REFERENCES "public"."seasons"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
-- rivalhub:migration-risk: locking-reviewed 为现有游戏身份表上的可空来源列建立索引，在标准升级窗口执行。
CREATE INDEX "user_gameplay_steam_ids_source_competition_id_idx" ON "user_gameplay_steam_ids" USING btree ("source_competition_id");--> statement-breakpoint
-- rivalhub:migration-risk: locking-reviewed 形状约束接受全部历史空值，升级窗口内扫描现有名单行。
ALTER TABLE "match_roster_players" ADD CONSTRAINT "match_roster_players_gameplay_steam64_shape_check" CHECK ("match_roster_players"."gameplay_steam64" IS NULL OR "match_roster_players"."gameplay_steam64" ~ '^[0-9]{17}$');