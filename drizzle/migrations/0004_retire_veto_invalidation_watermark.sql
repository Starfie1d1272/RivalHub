DROP TRIGGER IF EXISTS "statistics_invalidation_import" ON "match_demo_imports";--> statement-breakpoint
DROP TRIGGER IF EXISTS "statistics_invalidation_projection" ON "match_demo_stat_projections";--> statement-breakpoint
DROP TRIGGER IF EXISTS "statistics_invalidation_result" ON "matches";--> statement-breakpoint
DROP TRIGGER IF EXISTS "statistics_invalidation_scoreboard_delete" ON "match_player_stats";--> statement-breakpoint
DROP TRIGGER IF EXISTS "statistics_invalidation_scoreboard_update" ON "match_player_stats";--> statement-breakpoint
DROP TRIGGER IF EXISTS "statistics_invalidation_scoreboard_write" ON "match_player_stats";--> statement-breakpoint
DROP TRIGGER IF EXISTS "veto_invalidation_delivery" ON "match_maps";--> statement-breakpoint
DROP TRIGGER IF EXISTS "veto_invalidation_delivery" ON "match_roster_players";--> statement-breakpoint
DROP TRIGGER IF EXISTS "veto_invalidation_delivery" ON "match_rosters";--> statement-breakpoint
DROP TRIGGER IF EXISTS "veto_invalidation_delivery" ON "match_veto_appeals";--> statement-breakpoint
DROP TRIGGER IF EXISTS "veto_invalidation_delivery" ON "match_veto_sessions";--> statement-breakpoint
DROP TRIGGER IF EXISTS "veto_invalidation_delivery" ON "match_veto_steps";--> statement-breakpoint
DROP TRIGGER IF EXISTS "veto_invalidation_delivery" ON "match_veto_timeout_incidents";--> statement-breakpoint
DROP FUNCTION IF EXISTS "enqueue_match_veto_invalidation"();--> statement-breakpoint
CREATE OR REPLACE FUNCTION "advance_lineup_population_revision"() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'public', 'pg_catalog'
    AS $$
DECLARE
  writer bigint := txid_current();
  affected_from timestamptz;
  mid uuid;
BEGIN
  IF TG_TABLE_NAME IN ('match_demo_imports', 'match_demo_stat_projections', 'match_player_stats', 'match_maps', 'match_rosters', 'match_roster_players')
     OR TG_NAME = 'lineup_population_match_facts' THEN
    -- Per-match facts resolve their match, then pass the finished-match gate at commit.
    IF TG_TABLE_NAME = 'matches' THEN
      mid := NEW.id;
    ELSIF TG_TABLE_NAME = 'match_roster_players' THEN
      SELECT match_id INTO mid FROM match_rosters
      WHERE id = CASE WHEN TG_OP = 'DELETE' THEN OLD.roster_id ELSE NEW.roster_id END;
    ELSIF TG_TABLE_NAME = 'match_demo_stat_projections' THEN
      SELECT match_id INTO mid FROM match_demo_imports
      WHERE id = CASE WHEN TG_OP = 'DELETE' THEN OLD.import_id ELSE NEW.import_id END;
    ELSE
      mid := CASE WHEN TG_OP = 'DELETE' THEN OLD.match_id ELSE NEW.match_id END;
    END IF;
    SELECT m.completed_at INTO affected_from
    FROM matches m JOIN seasons s ON s.id = m.season_id
    WHERE m.id = mid AND m.status = 'finished' AND m.test_config IS NULL AND s.status <> 'draft';
    IF affected_from IS NULL THEN RETURN NULL; END IF;
  ELSE
    CASE TG_TABLE_NAME
      WHEN 'matches' THEN
        affected_from := OLD.completed_at;
        IF affected_from IS NULL THEN RETURN NULL; END IF;
      WHEN 'seasons' THEN
        SELECT min(completed_at) INTO affected_from FROM matches
        WHERE season_id = NEW.id AND status = 'finished' AND test_config IS NULL;
        IF affected_from IS NULL THEN RETURN NULL; END IF;
      WHEN 'event_roster_members' THEN
        SELECT min(m.completed_at) INTO affected_from
        FROM match_roster_players p JOIN match_rosters r ON r.id = p.roster_id
        JOIN matches m ON m.id = r.match_id JOIN seasons s ON s.id = m.season_id
        WHERE p.event_roster_member_id = NEW.id AND p.is_starter
          AND m.status = 'finished' AND m.test_config IS NULL AND s.status <> 'draft';
        IF affected_from IS NULL THEN RETURN NULL; END IF;
      ELSE
        -- An identity change can reach any historical cutoff.
        affected_from := NULL;
    END CASE;
  END IF;
  IF TG_TABLE_NAME = 'user_gameplay_steam_ids' THEN
    IF TG_OP = 'INSERT' AND NEW.status <> 'active' THEN RETURN NULL; END IF;
    IF TG_OP = 'DELETE' AND OLD.status <> 'active' THEN RETURN NULL; END IF;
    IF TG_OP = 'UPDATE' AND (
      (OLD.status <> 'active' AND NEW.status <> 'active') OR
      ROW(OLD.user_id, OLD.steam64, OLD.status) IS NOT DISTINCT FROM ROW(NEW.user_id, NEW.steam64, NEW.status)
    ) THEN RETURN NULL; END IF;
  END IF;
  UPDATE lineup_population_state
  SET revision = CASE WHEN last_transaction_id = writer THEN revision ELSE gen_random_uuid() END,
      recent_changes = CASE WHEN last_transaction_id = writer THEN
        jsonb_set(recent_changes, '{0,affectedFrom}', coalesce(to_jsonb(affected_from), 'null'::jsonb))
        ELSE jsonb_build_array(jsonb_build_object('revision', revision, 'affectedFrom', affected_from))
          || (recent_changes - 15) END,
      last_transaction_id = writer
  WHERE id AND (
    last_transaction_id <> writer OR (
      recent_changes->0->>'affectedFrom' IS NOT NULL AND
      (affected_from IS NULL OR (recent_changes->0->>'affectedFrom')::timestamptz > affected_from)
    )
  );
  RETURN NULL;
END $$;--> statement-breakpoint
CREATE CONSTRAINT TRIGGER "lineup_population_match_facts" AFTER UPDATE OF status, score_a, score_b, entry_a_id, entry_b_id, season_id, stage, round, format, major_stage_run_id, is_forfeit, completed_at, test_config, mvp_winner_user_id ON "matches" DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN ((((old.status = ANY (ARRAY['in_progress'::public.match_status, 'finished'::public.match_status])) OR (new.status = ANY (ARRAY['in_progress'::public.match_status, 'finished'::public.match_status]))) AND ((((((((((((((old.status IS DISTINCT FROM new.status) OR (old.score_a IS DISTINCT FROM new.score_a)) OR (old.score_b IS DISTINCT FROM new.score_b)) OR (old.entry_a_id IS DISTINCT FROM new.entry_a_id)) OR (old.entry_b_id IS DISTINCT FROM new.entry_b_id)) OR (old.season_id IS DISTINCT FROM new.season_id)) OR (old.stage IS DISTINCT FROM new.stage)) OR (old.round IS DISTINCT FROM new.round)) OR (old.format IS DISTINCT FROM new.format)) OR (old.major_stage_run_id IS DISTINCT FROM new.major_stage_run_id)) OR (old.is_forfeit IS DISTINCT FROM new.is_forfeit)) OR (old.completed_at IS DISTINCT FROM new.completed_at)) OR ((old.test_config IS NULL) IS DISTINCT FROM (new.test_config IS NULL))) OR (old.mvp_winner_user_id IS DISTINCT FROM new.mvp_winner_user_id)))) EXECUTE FUNCTION "advance_lineup_population_revision"();--> statement-breakpoint
CREATE CONSTRAINT TRIGGER "lineup_population_demo_import_write" AFTER INSERT OR DELETE ON "match_demo_imports" DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION "advance_lineup_population_revision"();--> statement-breakpoint
-- A same-value rewrite of an import must not advance the revision.
CREATE CONSTRAINT TRIGGER "lineup_population_demo_import" AFTER UPDATE OF status, evidence_revision, validated_revision, demo_sha256, payload_sha256, semantic_profile, analysis_version, created_at, match_id, match_map_id ON "match_demo_imports" DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN (ROW(old.status, old.evidence_revision, old.validated_revision, old.demo_sha256, old.payload_sha256, old.semantic_profile, old.analysis_version, old.created_at, old.match_id, old.match_map_id) IS DISTINCT FROM ROW(new.status, new.evidence_revision, new.validated_revision, new.demo_sha256, new.payload_sha256, new.semantic_profile, new.analysis_version, new.created_at, new.match_id, new.match_map_id)) EXECUTE FUNCTION "advance_lineup_population_revision"();--> statement-breakpoint
CREATE CONSTRAINT TRIGGER "lineup_population_demo_projection_write" AFTER INSERT OR DELETE ON "match_demo_stat_projections" DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION "advance_lineup_population_revision"();--> statement-breakpoint
-- Transport sidecars are lossless encodings of the unchanged canonical facts.
CREATE CONSTRAINT TRIGGER "lineup_population_demo_projection" AFTER UPDATE ON "match_demo_stat_projections" DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN (old.import_id IS DISTINCT FROM new.import_id OR old.projection_version IS DISTINCT FROM new.projection_version OR old.payload_sha256 IS DISTINCT FROM new.payload_sha256 OR old.demo_sha256 IS DISTINCT FROM new.demo_sha256 OR old.semantic_profile IS DISTINCT FROM new.semantic_profile OR old.analysis_version IS DISTINCT FROM new.analysis_version OR old.evidence_revision IS DISTINCT FROM new.evidence_revision OR old.identity_bindings IS DISTINCT FROM new.identity_bindings OR (old.facts - ARRAY['performanceTransport'::text, 'tournamentTransport'::text]) IS DISTINCT FROM (new.facts - ARRAY['performanceTransport'::text, 'tournamentTransport'::text])) EXECUTE FUNCTION "advance_lineup_population_revision"();--> statement-breakpoint
CREATE CONSTRAINT TRIGGER "lineup_population_scoreboard_delete" AFTER DELETE ON "match_player_stats" DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN ((old.verified_by_admin IS NOT NULL)) EXECUTE FUNCTION "advance_lineup_population_revision"();--> statement-breakpoint
CREATE CONSTRAINT TRIGGER "lineup_population_scoreboard_update" AFTER UPDATE OF match_id, map_id, perfect_name, user_id, kills, deaths, assists, hs_percent, first_kills, first_deaths, multi_kills, trade_kills, kast_rounds, clutches, adr, rws, rating_pro, we, dak_import_id, verified_by_admin ON "match_player_stats" DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN ((((old.verified_by_admin IS NOT NULL) OR (new.verified_by_admin IS NOT NULL)) AND (ROW(old.match_id, old.map_id, old.perfect_name, old.user_id, old.kills, old.deaths, old.assists, old.hs_percent, old.first_kills, old.first_deaths, old.multi_kills, old.trade_kills, old.kast_rounds, old.clutches, old.adr, old.rws, old.rating_pro, old.we, old.dak_import_id) IS DISTINCT FROM ROW(new.match_id, new.map_id, new.perfect_name, new.user_id, new.kills, new.deaths, new.assists, new.hs_percent, new.first_kills, new.first_deaths, new.multi_kills, new.trade_kills, new.kast_rounds, new.clutches, new.adr, new.rws, new.rating_pro, new.we, new.dak_import_id) OR ((old.verified_by_admin IS NOT NULL) IS DISTINCT FROM (new.verified_by_admin IS NOT NULL))))) EXECUTE FUNCTION "advance_lineup_population_revision"();--> statement-breakpoint
CREATE CONSTRAINT TRIGGER "lineup_population_scoreboard_write" AFTER INSERT ON "match_player_stats" DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN ((new.verified_by_admin IS NOT NULL)) EXECUTE FUNCTION "advance_lineup_population_revision"();--> statement-breakpoint
CREATE CONSTRAINT TRIGGER "lineup_population_match_map_write" AFTER INSERT OR DELETE ON "match_maps" DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION "advance_lineup_population_revision"();--> statement-breakpoint
CREATE CONSTRAINT TRIGGER "lineup_population_match_map" AFTER UPDATE ON "match_maps" DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN (old.match_id IS DISTINCT FROM new.match_id OR old.map_order IS DISTINCT FROM new.map_order OR old.map_name IS DISTINCT FROM new.map_name OR old.picked_by_entry_id IS DISTINCT FROM new.picked_by_entry_id OR old.team_a_start_side IS DISTINCT FROM new.team_a_start_side OR old.score_a IS DISTINCT FROM new.score_a OR old.score_b IS DISTINCT FROM new.score_b OR old.started_at IS DISTINCT FROM new.started_at OR old.completed_at IS DISTINCT FROM new.completed_at) EXECUTE FUNCTION "advance_lineup_population_revision"();--> statement-breakpoint
CREATE CONSTRAINT TRIGGER "lineup_population_match_roster_write" AFTER INSERT OR DELETE ON "match_rosters" DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION "advance_lineup_population_revision"();--> statement-breakpoint
CREATE CONSTRAINT TRIGGER "lineup_population_match_roster" AFTER UPDATE ON "match_rosters" DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN (old.match_id IS DISTINCT FROM new.match_id OR old.entry_id IS DISTINCT FROM new.entry_id OR old.submitted_by IS DISTINCT FROM new.submitted_by OR old.source IS DISTINCT FROM new.source OR old.status IS DISTINCT FROM new.status OR old.confirmed_by IS DISTINCT FROM new.confirmed_by OR old.confirmed_at IS DISTINCT FROM new.confirmed_at) EXECUTE FUNCTION "advance_lineup_population_revision"();--> statement-breakpoint
CREATE CONSTRAINT TRIGGER "lineup_population_roster_player_write" AFTER INSERT OR DELETE ON "match_roster_players" DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION "advance_lineup_population_revision"();--> statement-breakpoint
CREATE CONSTRAINT TRIGGER "lineup_population_roster_player" AFTER UPDATE ON "match_roster_players" DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN ((old IS DISTINCT FROM new)) EXECUTE FUNCTION "advance_lineup_population_revision"();--> statement-breakpoint
-- rivalhub:migration-risk: contract-cleanup 缓存投递水位表已退役；旧镜像会读取该表，回滚下界由 backwardCompatibleSince 约束
DROP TABLE IF EXISTS "match_veto_invalidations";
