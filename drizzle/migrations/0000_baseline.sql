-- PostgreSQL 17 baseline from the replayed application schema.
-- Load built-in reference data before creating business triggers.
SET LOCAL check_function_bodies = false;

CREATE TYPE public.academic_status AS ENUM (
    'enrolled',
    'graduated'
);


CREATE TYPE public.adjudication_impact AS ENUM (
    'canonical_matches',
    'final_result',
    'official_placements',
    'honors',
    'none'
);


CREATE TYPE public.adjudication_kind AS ENUM (
    'team_sanction',
    'result_statement',
    'placement_statement',
    'honor_directive'
);


CREATE TYPE public.adjudication_status AS ENUM (
    'active',
    'revoked'
);


CREATE TYPE public.adjudication_target AS ENUM (
    'season',
    'entry',
    'user',
    'match'
);


CREATE TYPE public.admin_invite_role AS ENUM (
    'season_admin',
    'super_admin'
);


CREATE TYPE public.announcement_scope AS ENUM (
    'site',
    'season'
);


CREATE TYPE public.announcement_status AS ENUM (
    'draft',
    'published'
);


CREATE TYPE public.announcement_type AS ENUM (
    'notice',
    'product_update',
    'important_alert'
);


CREATE TYPE public.community_award_status AS ENUM (
    'pending_review',
    'rejected',
    'approved',
    'withdrawn',
    'awarded',
    'not_awarded',
    'cancelled'
);


CREATE TYPE public.community_group_status AS ENUM (
    'active',
    'closed'
);


CREATE TYPE public.competition_entry_participant_status AS ENUM (
    'invited',
    'confirmed',
    'declined',
    'withdrawn'
);


CREATE TYPE public.competition_entry_registration_status AS ENUM (
    'draft',
    'submitted',
    'changes_requested',
    'waitlisted',
    'approved',
    'rejected',
    'withdrawn'
);


CREATE TYPE public.competition_entry_roster_revision_origin AS ENUM (
    'initial',
    'admin_remediation',
    'self_roster_change'
);


CREATE TYPE public.competition_entry_roster_revision_status AS ENUM (
    'draft',
    'submitted',
    'approved',
    'superseded'
);


CREATE TYPE public.competition_entry_source AS ENUM (
    'linked_team',
    'event_native'
);


CREATE TYPE public.competition_entry_submission_decision AS ENUM (
    'submitted',
    'changes_requested',
    'waitlisted',
    'approved',
    'rejected',
    'withdrawn'
);


CREATE TYPE public.competition_qualification_format AS ENUM (
    'direct_bo3',
    'short_swiss_2w2l'
);


CREATE TYPE public.competition_template AS ENUM (
    'rivals',
    'major',
    'custom'
);


CREATE TYPE public.competitive_fact_kind AS ENUM (
    'historical_peak',
    'season_peak'
);


CREATE TYPE public.competitive_fact_provenance AS ENUM (
    'self_declared'
);


CREATE TYPE public.competitive_fact_status AS ENUM (
    'ranked',
    'unranked'
);


CREATE TYPE public.conversion_policy_status AS ENUM (
    'draft',
    'approved',
    'retired'
);


CREATE TYPE public.cs2_role AS ENUM (
    'igl',
    'awper',
    'opener',
    'closer',
    'anchor'
);


CREATE TYPE public.dak_pairing_intent_status AS ENUM (
    'pending',
    'authorized',
    'expired'
);


CREATE TYPE public.dak_pairing_status AS ENUM (
    'active',
    'revoked'
);


CREATE TYPE public.demo_economy_type AS ENUM (
    'pistol',
    'eco',
    'semi',
    'force',
    'full'
);


CREATE TYPE public.demo_round_phase AS ENUM (
    'regulation',
    'overtime'
);


CREATE TYPE public.education_evidence_type AS ENUM (
    'institutional_email',
    'chsi_enrollment_report',
    'chsi_education_report',
    'manual_other'
);


CREATE TYPE public.education_verification_status AS ENUM (
    'pending',
    'approved',
    'rejected'
);


CREATE TYPE public.email_verification_source AS ENUM (
    'signup_confirmation',
    'existing_account_reverification',
    'admin_migration'
);


CREATE TYPE public.event_roster_status AS ENUM (
    'preparing',
    'confirmed',
    'frozen'
);


CREATE TYPE public.feedback_category AS ENUM (
    'problem',
    'question',
    'feature_suggestion',
    'content_correction',
    'other'
);


CREATE TYPE public.feedback_status AS ENUM (
    'new',
    'triaged',
    'resolved'
);


CREATE TYPE public.gameplay_steam_identity_provenance AS ENUM (
    'profile_change',
    'admin_confirmed_alternate'
);


CREATE TYPE public.gameplay_steam_identity_status AS ENUM (
    'active',
    'retired'
);


CREATE TYPE public.honor_basis AS ENUM (
    'final_result',
    'manual',
    'adjudication'
);


CREATE TYPE public.honor_state AS ENUM (
    'valid',
    'revoked',
    'vacant',
    'not_awarded'
);


CREATE TYPE public.honor_type AS ENUM (
    'champion',
    'runner_up',
    'placement',
    'manual_award'
);


CREATE TYPE public.identity_link_request_status AS ENUM (
    'pending',
    'completed',
    'merge_required',
    'blocked',
    'cancelled'
);


CREATE TYPE public.institution_source AS ENUM (
    'moe',
    'manual',
    'other_official'
);


CREATE TYPE public.major_prestart_issue_category AS ENUM (
    'qualification',
    'administration'
);


CREATE TYPE public.major_result_status AS ENUM (
    'pending_confirmation',
    'confirmed'
);


CREATE TYPE public.match_demo_import_status AS ENUM (
    'pending',
    'confirmed',
    'rejected',
    'stale',
    'superseded',
    'needs_attention'
);


CREATE TYPE public.match_format AS ENUM (
    'bo1',
    'bo3',
    'bo5'
);


CREATE TYPE public.match_ownership AS ENUM (
    'manual',
    'major_stage'
);


CREATE TYPE public.match_roster_source AS ENUM (
    'participant',
    'system_default',
    'admin_select'
);


CREATE TYPE public.match_roster_status AS ENUM (
    'submitted',
    'confirmed'
);


CREATE TYPE public.match_status AS ENUM (
    'scheduled',
    'in_progress',
    'finished',
    'cancelled'
);


CREATE TYPE public.match_time_resolution AS ENUM (
    'participant_accept',
    'auto_timeout',
    'auto_cutoff',
    'admin_force'
);


CREATE TYPE public.match_veto_appeal_status AS ENUM (
    'pending',
    'accepted',
    'rejected',
    'closed'
);


CREATE TYPE public.match_veto_resolution_scope AS ENUM (
    'platform_or_organizer',
    'participant_or_unverified'
);


CREATE TYPE public.match_veto_step_source AS ENUM (
    'participant',
    'admin',
    'timeout',
    'system'
);


CREATE TYPE public.mizar_pairing_intent_status AS ENUM (
    'pending',
    'authorized',
    'expired'
);


CREATE TYPE public.recruitment_intent_kind AS ENUM (
    'team_recruiting',
    'player_lft'
);


CREATE TYPE public.recruitment_intent_status AS ENUM (
    'open',
    'closed'
);


CREATE TYPE public.registration_mode AS ENUM (
    'solo',
    'team'
);


CREATE TYPE public.registration_status AS ENUM (
    'pending',
    'approved',
    'rejected',
    'waitlisted'
);


CREATE TYPE public.sanction_effect AS ENUM (
    'registration_block',
    'roster_block',
    'match_participation_block'
);


CREATE TYPE public.sanction_status AS ENUM (
    'draft',
    'active',
    'expired',
    'revoked'
);


CREATE TYPE public.season_status AS ENUM (
    'draft',
    'registration',
    'voting',
    'drafting',
    'playing',
    'finished',
    'archived'
);


CREATE TYPE public.side AS ENUM (
    't',
    'ct'
);


CREATE TYPE public.team_invitation_kind AS ENUM (
    'direct',
    'share_link'
);


CREATE TYPE public.team_invitation_status AS ENUM (
    'pending',
    'accepted',
    'declined',
    'revoked',
    'expired'
);


CREATE TYPE public.team_lifecycle AS ENUM (
    'active',
    'disbanded'
);


CREATE TYPE public.team_membership_end_reason AS ENUM (
    'left',
    'kicked',
    'disbanded'
);


CREATE TYPE public.team_membership_status AS ENUM (
    'active',
    'benched',
    'left'
);


CREATE TYPE public.user_identity_kind AS ENUM (
    'email',
    'auth',
    'oauth',
    'external'
);


CREATE TYPE public.user_identity_link_provenance AS ENUM (
    'signup_confirmation',
    'existing_account_reverification',
    'user_verified_link',
    'merge',
    'admin_migration'
);


CREATE TYPE public.user_identity_status AS ENUM (
    'active',
    'revoked',
    'retired'
);


CREATE TYPE public.user_merge_authorization_status AS ENUM (
    'available',
    'consumed',
    'cancelled'
);


CREATE TYPE public.user_merge_evidence_class AS ENUM (
    'dual_identity_control',
    'super_admin_review'
);


CREATE TYPE public.user_role AS ENUM (
    'user',
    'super_admin'
);


CREATE TYPE public.user_status AS ENUM (
    'active',
    'merged'
);


CREATE FUNCTION public.advance_lineup_population_revision() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'public', 'pg_catalog'
    AS $$
DECLARE
  writer bigint := txid_current();
  affected_from timestamptz;
BEGIN
  CASE TG_TABLE_NAME
    WHEN 'match_veto_invalidations' THEN
      SELECT m.completed_at INTO affected_from
      FROM matches m JOIN seasons s ON s.id = m.season_id
      WHERE m.id = NEW.match_id AND m.status = 'finished' AND m.test_config IS NULL AND s.status <> 'draft';
      IF affected_from IS NULL THEN RETURN NULL; END IF;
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
END $$;


CREATE FUNCTION public.capture_free_prediction_start() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'public', 'pg_catalog'
    AS $$
DECLARE m public.matches%ROWTYPE; result_at timestamptz; bp_at timestamptz;
BEGIN
  IF TG_TABLE_NAME = 'matches' THEN
    m := NEW;
    result_at := NEW.gameplay_started_at;
    IF NEW.status IN ('finished','cancelled') OR NEW.is_forfeit THEN result_at := COALESCE(result_at, clock_timestamp()); END IF;
  ELSE
    -- Parent lock serializes even direct canonical fact writes with prediction submission.
    SELECT * INTO m FROM public.matches WHERE id = NEW.match_id FOR UPDATE;
    IF TG_TABLE_NAME = 'match_veto_sessions' THEN
      bp_at := COALESCE(NEW.started_at, NEW.completed_at);
    ELSE
      result_at := COALESCE(NEW.started_at, NEW.completed_at);
    END IF;
  END IF;
  IF m.season_id IS NULL OR m.test_config IS NOT NULL THEN RETURN NEW; END IF;
  IF result_at IS NOT NULL OR bp_at IS NOT NULL THEN
    INSERT INTO public.free_prediction_locks(match_id, season_id, result_locked_at, bp_locked_at)
      VALUES(m.id,m.season_id,result_at,COALESCE(bp_at,result_at))
      ON CONFLICT (match_id) DO UPDATE SET
        result_locked_at = COALESCE(free_prediction_locks.result_locked_at, EXCLUDED.result_locked_at),
        bp_locked_at = COALESCE(free_prediction_locks.bp_locked_at, EXCLUDED.bp_locked_at);
  END IF;
  RETURN NEW;
END $$;


CREATE FUNCTION public.close_recruitment_intents_for_deleted_target_season() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'pg_catalog', 'public', 'pg_temp'
    AS $$
BEGIN
  UPDATE "recruitment_intents"
  SET "status" = 'closed', "updated_at" = now()
  WHERE "target_season_id" = OLD."id" AND "status" = 'open';
  RETURN OLD;
END;
$$;


CREATE FUNCTION public.community_award_recipients_lock() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'pg_catalog', 'public', 'pg_temp'
    AS $$
BEGIN
  IF TG_OP <> 'INSERT' THEN PERFORM 1 FROM community_awards WHERE id = OLD.award_id FOR UPDATE; END IF;
  IF TG_OP <> 'DELETE' THEN PERFORM 1 FROM community_awards WHERE id = NEW.award_id FOR UPDATE; END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END $$;


CREATE FUNCTION public.community_awards_advance_result_version() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'pg_catalog', 'pg_temp'
    AS $$
BEGIN
  NEW.result_version := OLD.result_version + 1;
  RETURN NEW;
END $$;


CREATE FUNCTION public.community_awards_check_recipient_trigger() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'pg_catalog', 'public', 'pg_temp'
    AS $$
BEGIN
  IF TG_TABLE_NAME = 'community_awards' THEN
    PERFORM community_awards_check_recipients(NEW.id);
  ELSE
    IF TG_OP <> 'INSERT' THEN PERFORM community_awards_check_recipients(OLD.award_id); END IF;
    IF TG_OP <> 'DELETE' THEN PERFORM community_awards_check_recipients(NEW.award_id); END IF;
  END IF;
  RETURN NULL;
END $$;


CREATE FUNCTION public.community_awards_check_recipients(target uuid) RETURNS void
    LANGUAGE plpgsql
    SET search_path TO 'pg_catalog', 'public', 'pg_temp'
    AS $$
DECLARE a community_awards; n integer;
BEGIN
  SELECT * INTO a FROM community_awards WHERE id = target;
  IF NOT FOUND THEN RETURN; END IF;
  SELECT count(*) INTO n FROM community_award_recipients WHERE award_id = target;
  IF (a.status = 'awarded' AND (n < 1 OR NOT EXISTS (SELECT 1 FROM community_award_recipients WHERE award_id = target AND user_id = a.recipient_user_id)))
    OR (a.status <> 'awarded' AND n <> 0)
    OR (a.recipient_policy <> 'all_ties' AND n > a.recipient_limit) THEN
    RAISE EXCEPTION 'Community award outcome and recipient relation disagree' USING ERRCODE = '23514';
  END IF;
END $$;


CREATE FUNCTION public.enforce_post_match_scope() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'public', 'pg_temp'
    AS $$
DECLARE match_season_id uuid; match_status text;
BEGIN
  IF TG_TABLE_NAME = 'match_commentators' AND TG_OP = 'DELETE' THEN
    IF EXISTS (SELECT 1 FROM post_match_reports WHERE match_id = OLD.match_id) THEN RAISE EXCEPTION 'submitted commentator roster is immutable' USING ERRCODE = '23514'; END IF;
    RETURN OLD;
  END IF;
  SELECT season_id, status INTO match_season_id, match_status FROM matches WHERE id = NEW.match_id;
  IF match_season_id IS NULL THEN RAISE EXCEPTION 'match does not exist' USING ERRCODE = '23503'; END IF;
  IF TG_TABLE_NAME = 'match_commentators' THEN
    IF match_status = 'cancelled' THEN RAISE EXCEPTION 'cancelled match cannot have commentators' USING ERRCODE = '23514'; END IF;
    IF EXISTS (SELECT 1 FROM post_match_reports WHERE match_id = NEW.match_id) THEN RAISE EXCEPTION 'submitted commentator roster is immutable' USING ERRCODE = '23514'; END IF;
    IF NOT EXISTS (SELECT 1 FROM season_admin_grants WHERE season_id = match_season_id AND user_id = NEW.user_id)
       AND NOT EXISTS (SELECT 1 FROM users WHERE id = NEW.user_id AND role = 'super_admin') THEN RAISE EXCEPTION 'commentator must be a season admin' USING ERRCODE = '23514'; END IF;
    IF (SELECT count(*) FROM match_commentators WHERE match_id = NEW.match_id) >= 2 THEN RAISE EXCEPTION 'a match has at most two commentators' USING ERRCODE = '23514'; END IF;
  ELSE
    IF match_status <> 'finished' THEN RAISE EXCEPTION 'post-match reports require a finished match' USING ERRCODE = '23514'; END IF;
    -- A non-commentator can only create an explicitly reopened correction as a real platform super-admin.
    -- UPDATE must not replace an existing confirmation's submitter with an administrator.
    IF NOT EXISTS (SELECT 1 FROM match_commentators WHERE match_id = NEW.match_id AND user_id = NEW.submitted_by_user_id)
       AND NOT (
         TG_OP = 'INSERT'
         AND EXISTS (SELECT 1 FROM users WHERE id = NEW.submitted_by_user_id AND role = 'super_admin')
         AND EXISTS (SELECT 1 FROM match_commentators WHERE match_id = NEW.match_id)
         AND EXISTS (SELECT 1 FROM audit_logs WHERE target_id = NEW.match_id::text AND action = 'postmatch.report.revoke')
         AND NOT EXISTS (SELECT 1 FROM post_match_reports WHERE match_id = NEW.match_id)
       ) THEN RAISE EXCEPTION 'confirmation requires a registered commentator or a super-admin correcting a reopened nonempty roster' USING ERRCODE = '23514'; END IF;
  END IF;
  RETURN NEW;
END $$;


CREATE FUNCTION public.enqueue_match_veto_invalidation() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'public', 'pg_catalog'
    AS $$
DECLARE
  mid uuid;
  category jsonb;
  current_tx bigint;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    CASE TG_TABLE_NAME
      WHEN 'match_demo_imports' THEN
        IF ROW(OLD.status, OLD.evidence_revision, OLD.validated_revision, OLD.demo_sha256,
               OLD.payload_sha256, OLD.semantic_profile, OLD.analysis_version, OLD.created_at,
               OLD.match_id, OLD.match_map_id)
           IS NOT DISTINCT FROM
           ROW(NEW.status, NEW.evidence_revision, NEW.validated_revision, NEW.demo_sha256,
               NEW.payload_sha256, NEW.semantic_profile, NEW.analysis_version, NEW.created_at,
               NEW.match_id, NEW.match_map_id) THEN RETURN NEW; END IF;
      WHEN 'match_demo_stat_projections' THEN
        -- Transport sidecars are lossless encodings of the unchanged canonical facts.
        IF ROW(OLD.import_id, OLD.projection_version, OLD.payload_sha256, OLD.demo_sha256,
               OLD.semantic_profile, OLD.analysis_version, OLD.evidence_revision, OLD.identity_bindings)
           IS NOT DISTINCT FROM
           ROW(NEW.import_id, NEW.projection_version, NEW.payload_sha256, NEW.demo_sha256,
               NEW.semantic_profile, NEW.analysis_version, NEW.evidence_revision, NEW.identity_bindings)
           AND (OLD.facts - ARRAY['performanceTransport', 'tournamentTransport'])
             IS NOT DISTINCT FROM (NEW.facts - ARRAY['performanceTransport', 'tournamentTransport'])
           THEN RETURN NEW; END IF;
      WHEN 'match_maps' THEN
        IF ROW(OLD.match_id, OLD.map_order, OLD.map_name, OLD.picked_by_entry_id, OLD.team_a_start_side,
               OLD.score_a, OLD.score_b, OLD.started_at, OLD.completed_at)
           IS NOT DISTINCT FROM
           ROW(NEW.match_id, NEW.map_order, NEW.map_name, NEW.picked_by_entry_id, NEW.team_a_start_side,
               NEW.score_a, NEW.score_b, NEW.started_at, NEW.completed_at) THEN RETURN NEW; END IF;
      WHEN 'match_rosters' THEN
        IF ROW(OLD.match_id, OLD.entry_id, OLD.submitted_by, OLD.source, OLD.status, OLD.confirmed_by, OLD.confirmed_at)
           IS NOT DISTINCT FROM
           ROW(NEW.match_id, NEW.entry_id, NEW.submitted_by, NEW.source, NEW.status, NEW.confirmed_by, NEW.confirmed_at)
           THEN RETURN NEW; END IF;
      ELSE
        IF OLD IS NOT DISTINCT FROM NEW THEN RETURN NEW; END IF;
    END CASE;
  END IF;
  IF TG_TABLE_NAME = 'match_veto_appeals' THEN
    SELECT match_id INTO mid FROM match_veto_timeout_incidents
    WHERE id = CASE WHEN TG_OP = 'DELETE' THEN OLD.timeout_incident_id ELSE NEW.timeout_incident_id END;
  ELSIF TG_TABLE_NAME = 'match_roster_players' THEN
    SELECT match_id INTO mid FROM match_rosters
    WHERE id = CASE WHEN TG_OP = 'DELETE' THEN OLD.roster_id ELSE NEW.roster_id END;
  ELSIF TG_TABLE_NAME = 'match_demo_stat_projections' THEN
    SELECT match_id INTO mid FROM match_demo_imports
    WHERE id = CASE WHEN TG_OP = 'DELETE' THEN OLD.import_id ELSE NEW.import_id END;
  ELSIF TG_TABLE_NAME = 'matches' THEN
    mid := NEW.id;
  ELSE
    mid := CASE WHEN TG_OP = 'DELETE' THEN OLD.match_id ELSE NEW.match_id END;
  END IF;
  IF mid IS NULL OR NOT EXISTS (SELECT 1 FROM matches WHERE id = mid AND season_id IS NOT NULL) THEN
    RETURN COALESCE(NEW, OLD);
  END IF;
  category := CASE
    WHEN TG_NARGS = 1 THEN jsonb_build_array(TG_ARGV[0])
    WHEN TG_TABLE_NAME = 'match_maps' THEN '["map_plan"]'::jsonb
    WHEN TG_TABLE_NAME = 'match_veto_appeals' THEN '["appeals"]'::jsonb
    WHEN TG_TABLE_NAME IN ('match_rosters', 'match_roster_players') THEN '["lineups"]'::jsonb
    ELSE '["veto_step"]'::jsonb
  END;
  current_tx := txid_current();
  INSERT INTO match_veto_invalidations(match_id,generation,published_generation,affected_facts,last_transaction_id)
    VALUES(mid,1,0,category,current_tx)
    ON CONFLICT(match_id) DO UPDATE SET
      generation=match_veto_invalidations.generation + CASE WHEN match_veto_invalidations.last_transaction_id=current_tx THEN 0 ELSE 1 END,
      affected_facts=CASE WHEN match_veto_invalidations.published_generation=match_veto_invalidations.generation THEN category
        ELSE (SELECT jsonb_agg(DISTINCT fact) FROM jsonb_array_elements(match_veto_invalidations.affected_facts || category) fact) END,
      last_transaction_id=current_tx,updated_at=clock_timestamp()
    WHERE match_veto_invalidations.last_transaction_id<>current_tx OR NOT match_veto_invalidations.affected_facts @> category;
  RETURN COALESCE(NEW,OLD);
END $$;


CREATE FUNCTION public.prediction_reconciliation_is_due(target_season_id uuid) RETURNS boolean
    LANGUAGE sql STABLE
    SET search_path TO 'public', 'pg_catalog'
    AS $$
  SELECT EXISTS (SELECT 1 FROM public.prediction_jobs WHERE season_id = target_season_id AND dirty)
    OR EXISTS (SELECT 1 FROM public.prediction_contests WHERE season_id = target_season_id AND locked_at IS NULL AND deadline <= clock_timestamp())
    OR EXISTS (SELECT 1 FROM public.prediction_markets WHERE season_id = target_season_id AND locked_at IS NULL AND deadline <= clock_timestamp());
$$;


CREATE FUNCTION public.rivalhub_assert_competition_entry_aggregate() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'pg_catalog', 'public', 'pg_temp'
    AS $$
DECLARE valid boolean;
BEGIN
  IF TG_TABLE_NAME = 'competition_entry_roster_members' THEN
    SELECT EXISTS (
      SELECT 1 FROM competition_entry_roster_revisions revision
      JOIN competition_entry_participants participant ON participant.id = NEW.participant_id
      WHERE revision.id = NEW.revision_id AND revision.entry_id = participant.entry_id
        AND participant.user_id = NEW.user_id
    ) INTO valid;
  ELSIF TG_TABLE_NAME = 'competition_entry_active_claims' THEN
    SELECT EXISTS (
      SELECT 1 FROM competition_entries entry
      JOIN competition_entry_participants participant ON participant.id = NEW.participant_id
      WHERE entry.id = NEW.entry_id AND entry.competition_id = NEW.competition_id
        AND participant.entry_id = NEW.entry_id AND participant.user_id = NEW.user_id
    ) INTO valid;
  ELSIF TG_TABLE_NAME = 'event_rosters' THEN
    SELECT NEW.source_roster_revision_id IS NULL OR EXISTS (
      SELECT 1 FROM competition_entry_roster_revisions revision
      WHERE revision.id = NEW.source_roster_revision_id AND revision.entry_id = NEW.entry_id
    ) INTO valid;
  ELSIF TG_TABLE_NAME = 'event_roster_members' THEN
    SELECT NEW.participant_id IS NULL OR EXISTS (
      SELECT 1 FROM event_rosters roster
      JOIN competition_entry_participants participant ON participant.id = NEW.participant_id
      WHERE roster.id = NEW.event_roster_id AND roster.entry_id = participant.entry_id
        AND participant.user_id = NEW.user_id
    ) INTO valid;
  ELSIF TG_TABLE_NAME = 'match_rosters' THEN
    SELECT EXISTS (
      SELECT 1 FROM matches match
      WHERE match.id = NEW.match_id AND NEW.entry_id IN (match.entry_a_id, match.entry_b_id)
    ) INTO valid;
  ELSIF TG_TABLE_NAME = 'match_roster_players' THEN
    SELECT EXISTS (
      SELECT 1 FROM match_rosters match_roster
      JOIN event_roster_members member ON member.id = NEW.event_roster_member_id
      JOIN event_rosters event_roster ON event_roster.id = member.event_roster_id
      WHERE match_roster.id = NEW.roster_id
        AND match_roster.entry_id = event_roster.entry_id
    ) INTO valid;
  END IF;
  IF NOT COALESCE(valid, false) THEN
    RAISE EXCEPTION 'CompetitionEntry cross-aggregate invariant violated for %', TG_TABLE_NAME USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END $$;


CREATE FUNCTION public.rivalhub_assert_competition_entry_current_state() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'pg_catalog', 'public', 'pg_temp'
    AS $$
DECLARE
  affected_entry_id uuid;
  entry_row record;
  current_revision record;
  approved_revision record;
  latest_representative record;
  previous_representative record;
BEGIN
  IF TG_TABLE_NAME = 'competition_entries' THEN
    affected_entry_id := CASE WHEN TG_OP = 'DELETE' THEN OLD.id ELSE NEW.id END;
  ELSIF TG_TABLE_NAME IN ('competition_entry_roster_revisions', 'competition_entry_representative_changes') THEN
    affected_entry_id := CASE WHEN TG_OP = 'DELETE' THEN OLD.entry_id ELSE NEW.entry_id END;
  END IF;

  SELECT * INTO entry_row FROM competition_entries WHERE id = affected_entry_id;
  IF NOT FOUND THEN
    RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
  END IF;

  SELECT * INTO current_revision
  FROM competition_entry_roster_revisions
  WHERE id = entry_row.current_roster_revision_id
    AND entry_id = affected_entry_id;
  IF current_revision IS NULL OR current_revision.revision_number <> (
    SELECT max(revision_number) FROM competition_entry_roster_revisions WHERE entry_id = affected_entry_id
  ) THEN
    RAISE EXCEPTION 'CompetitionEntry current roster pointer must target its latest revision' USING ERRCODE = '23514';
  END IF;

  IF entry_row.approved_roster_revision_id IS NOT NULL THEN
    SELECT * INTO approved_revision
    FROM competition_entry_roster_revisions
    WHERE id = entry_row.approved_roster_revision_id
      AND entry_id = affected_entry_id;
    IF approved_revision IS NULL OR approved_revision.status <> 'approved' THEN
      RAISE EXCEPTION 'CompetitionEntry approved roster pointer must target an approved revision in the same Entry' USING ERRCODE = '23514';
    END IF;
  END IF;

  SELECT * INTO latest_representative
  FROM competition_entry_representative_changes
  WHERE entry_id = affected_entry_id
  ORDER BY changed_at DESC, id DESC
  LIMIT 1;
  IF latest_representative IS NULL OR latest_representative.to_user_id <> entry_row.representative_user_id THEN
    RAISE EXCEPTION 'CompetitionEntry representative pointer must match the latest representative change' USING ERRCODE = '23514';
  END IF;

  IF TG_OP = 'INSERT' AND TG_TABLE_NAME = 'competition_entry_representative_changes' THEN
    SELECT * INTO previous_representative
    FROM competition_entry_representative_changes
    WHERE entry_id = NEW.entry_id
      AND (changed_at, id) < (NEW.changed_at, NEW.id)
    ORDER BY changed_at DESC, id DESC
    LIMIT 1;
    IF (previous_representative IS NULL AND NEW.from_user_id IS NOT NULL)
      OR (previous_representative IS NOT NULL AND NEW.from_user_id IS DISTINCT FROM previous_representative.to_user_id) THEN
      RAISE EXCEPTION 'Representative change from_user_id must continue the append-only chain' USING ERRCODE = '23514';
    END IF;
  END IF;

  RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
END $$;


CREATE FUNCTION public.rivalhub_assert_event_roster_approved_source() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'pg_catalog', 'public', 'pg_temp'
    AS $$
DECLARE
  affected_entry_id uuid;
  roster record;
BEGIN
  IF TG_TABLE_NAME = 'event_rosters' THEN
    affected_entry_id := CASE WHEN TG_OP = 'DELETE' THEN OLD.entry_id ELSE NEW.entry_id END;
  ELSIF TG_TABLE_NAME = 'competition_entries' THEN
    affected_entry_id := CASE WHEN TG_OP = 'DELETE' THEN OLD.id ELSE NEW.id END;
  ELSE
    affected_entry_id := CASE WHEN TG_OP = 'DELETE' THEN OLD.entry_id ELSE NEW.entry_id END;
  END IF;

  FOR roster IN SELECT * FROM event_rosters WHERE entry_id = affected_entry_id LOOP
    IF roster.status IN ('confirmed', 'frozen') THEN
      IF roster.source_roster_revision_id IS NULL
        OR NOT EXISTS (
          SELECT 1 FROM competition_entries entry
          WHERE entry.id = affected_entry_id
            AND entry.approved_roster_revision_id = roster.source_roster_revision_id
        )
        OR NOT EXISTS (
          SELECT 1 FROM competition_entry_roster_revisions revision
          WHERE revision.id = roster.source_roster_revision_id
            AND revision.entry_id = affected_entry_id
            AND revision.status = 'approved'
        ) THEN
        RAISE EXCEPTION 'Confirmed or frozen EventRoster must source the approved Entry roster revision' USING ERRCODE = '23514';
      END IF;
    END IF;
  END LOOP;

  RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
END $$;


CREATE FUNCTION public.rivalhub_assert_event_roster_mutable() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'pg_catalog', 'public', 'pg_temp'
    AS $$
DECLARE roster_id uuid;
BEGIN
  IF current_setting('rivalhub.identity_merge_reparent', true) = 'on' THEN
    RETURN COALESCE(NEW, OLD);
  END IF;

  roster_id := COALESCE(NEW.event_roster_id, OLD.event_roster_id);
  IF EXISTS (SELECT 1 FROM event_rosters WHERE id = roster_id AND status = 'frozen') THEN
    RAISE EXCEPTION 'frozen event roster members are immutable' USING ERRCODE = '23514';
  END IF;
  RETURN COALESCE(NEW, OLD);
END $$;


CREATE FUNCTION public.rivalhub_assert_event_roster_not_thawed() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'public', 'pg_catalog'
    AS $$
BEGIN
  IF OLD.status = 'frozen' AND NEW.status <> 'frozen' THEN
    IF current_setting('rivalhub.major_entrant_rollback', true) IS DISTINCT FROM 'on'
       OR NEW.status <> 'confirmed'
       OR NEW.entry_id IS DISTINCT FROM OLD.entry_id
       OR NEW.source_roster_revision_id IS DISTINCT FROM OLD.source_roster_revision_id
       OR NEW.confirmed_at IS DISTINCT FROM OLD.confirmed_at
       OR NEW.confirmed_by IS DISTINCT FROM OLD.confirmed_by
       OR NEW.frozen_at IS NOT NULL
       OR NEW.frozen_by IS NOT NULL
       OR NOT EXISTS (
         SELECT 1
           FROM public.competition_entries ce
           JOIN public.major_prestart_states ps ON ps.season_id = ce.competition_id
          WHERE ce.id = OLD.entry_id
            AND ps.entrants_locked_at IS NULL
            AND ps.entrants_locked_by IS NULL
            AND ps.seeds_locked_at IS NULL
            AND ps.seeds_confirmed_at IS NULL
            AND NOT EXISTS (SELECT 1 FROM public.major_tournament_seeds sd WHERE sd.season_id = ce.competition_id)
            AND NOT EXISTS (SELECT 1 FROM public.major_stage_runs sr WHERE sr.season_id = ce.competition_id)
       )
    THEN
      RAISE EXCEPTION 'frozen event roster cannot be reopened without a guarded pre-seeding Major rollback'
        USING ERRCODE = '23514';
    END IF;
  END IF;
  RETURN NEW;
END $$;


CREATE FUNCTION public.rivalhub_assert_team_current_state() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'pg_catalog', 'public', 'pg_temp'
    AS $$
DECLARE
  affected_team_id uuid;
  team_row record;
  latest_captain record;
  latest_name record;
  previous_captain record;
  previous_name record;
BEGIN
  IF TG_TABLE_NAME = 'teams' THEN
    affected_team_id := CASE WHEN TG_OP = 'DELETE' THEN OLD.id ELSE NEW.id END;
  ELSIF TG_TABLE_NAME IN ('team_memberships', 'team_captain_changes', 'team_name_changes') THEN
    affected_team_id := CASE WHEN TG_OP = 'DELETE' THEN OLD.team_id ELSE NEW.team_id END;
  END IF;

  SELECT * INTO team_row FROM teams WHERE id = affected_team_id;
  IF NOT FOUND THEN
    RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
  END IF;

  SELECT * INTO latest_captain
  FROM team_captain_changes
  WHERE team_id = affected_team_id
  ORDER BY changed_at DESC, id DESC
  LIMIT 1;
  IF latest_captain IS NULL OR latest_captain.to_user_id <> team_row.captain_user_id THEN
    RAISE EXCEPTION 'Team captain pointer must match the latest captain change' USING ERRCODE = '23514';
  END IF;

  SELECT * INTO latest_name
  FROM team_name_changes
  WHERE team_id = affected_team_id
  ORDER BY changed_at DESC, id DESC
  LIMIT 1;
  IF latest_name IS NULL OR latest_name.new_name <> team_row.name THEN
    RAISE EXCEPTION 'Team name must match the latest name change' USING ERRCODE = '23514';
  END IF;

  IF team_row.status = 'active' AND NOT EXISTS (
    SELECT 1 FROM team_memberships membership
    WHERE membership.team_id = affected_team_id
      AND membership.user_id = team_row.captain_user_id
      AND membership.status = 'active'
      AND membership.ended_at IS NULL
  ) THEN
    RAISE EXCEPTION 'Active Team captain must have an active current membership' USING ERRCODE = '23514';
  END IF;

  IF TG_OP = 'INSERT' AND TG_TABLE_NAME = 'team_captain_changes' THEN
    SELECT * INTO previous_captain
    FROM team_captain_changes
    WHERE team_id = NEW.team_id
      AND (changed_at, id) < (NEW.changed_at, NEW.id)
    ORDER BY changed_at DESC, id DESC
    LIMIT 1;
    IF (previous_captain IS NULL AND NEW.from_user_id IS NOT NULL)
      OR (previous_captain IS NOT NULL AND NEW.from_user_id IS DISTINCT FROM previous_captain.to_user_id) THEN
      RAISE EXCEPTION 'Captain change from_user_id must continue the append-only chain' USING ERRCODE = '23514';
    END IF;
  ELSIF TG_OP = 'INSERT' AND TG_TABLE_NAME = 'team_name_changes' THEN
    SELECT * INTO previous_name
    FROM team_name_changes
    WHERE team_id = NEW.team_id
      AND (changed_at, id) < (NEW.changed_at, NEW.id)
    ORDER BY changed_at DESC, id DESC
    LIMIT 1;
    IF (previous_name IS NULL AND NEW.old_name IS NOT NULL)
      OR (previous_name IS NOT NULL AND NEW.old_name IS DISTINCT FROM previous_name.new_name) THEN
      RAISE EXCEPTION 'Name change old_name must continue the append-only chain' USING ERRCODE = '23514';
    END IF;
  END IF;

  RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
END $$;


CREATE FUNCTION public.rivalhub_assert_team_entry_history_append_only() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'pg_catalog', 'public', 'pg_temp'
    AS $$
BEGIN
  RAISE EXCEPTION '% is append-only', TG_TABLE_NAME USING ERRCODE = '23514';
END $$;


CREATE FUNCTION public.rivalhub_bet_frozen_market() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'public', 'pg_catalog'
    AS $$
BEGIN
  IF TG_OP = 'DELETE' OR (to_jsonb(NEW) - ARRAY['locked_at','voided_at','void_reason']) IS DISTINCT FROM (to_jsonb(OLD) - ARRAY['locked_at','voided_at','void_reason'])
    OR (OLD.locked_at IS NOT NULL AND NEW.locked_at IS DISTINCT FROM OLD.locked_at)
    OR (OLD.voided_at IS NOT NULL AND (NEW.voided_at IS DISTINCT FROM OLD.voided_at OR NEW.void_reason IS DISTINCT FROM OLD.void_reason)) THEN
    RAISE EXCEPTION 'bet market identity, line and terminal locks are immutable' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END $$;


CREATE FUNCTION public.rivalhub_bet_official_outbox() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'public', 'pg_catalog'
    AS $$
DECLARE rowdata jsonb := CASE WHEN TG_OP='DELETE' THEN to_jsonb(OLD) ELSE to_jsonb(NEW) END;
  sid uuid; mid uuid; matchrow public.matches;
BEGIN
  IF TG_TABLE_NAME IN ('matches','major_stage_runs','major_prestart_states','major_tournament_entrants','major_tournament_seeds','major_final_results','match_demo_imports') THEN
    sid := (rowdata->>'season_id')::uuid;
    IF TG_TABLE_NAME='matches' THEN mid := (rowdata->>'id')::uuid; END IF;
  ELSIF TG_TABLE_NAME IN ('match_maps','match_veto_sessions','match_player_stats','match_veto_timeout_incidents') THEN
    mid := (rowdata->>'match_id')::uuid;
    SELECT * INTO matchrow FROM matches WHERE id=mid; sid := matchrow.season_id;
  ELSIF TG_TABLE_NAME='match_veto_appeals' THEN
    SELECT m.* INTO matchrow FROM matches m JOIN match_veto_timeout_incidents i ON i.match_id=m.id WHERE i.id=(rowdata->>'timeout_incident_id')::uuid;
    sid:=matchrow.season_id; mid:=matchrow.id;
  ELSIF TG_TABLE_NAME='event_rosters' THEN
    SELECT competition_id INTO sid FROM competition_entries WHERE id=(rowdata->>'entry_id')::uuid;
  ELSIF TG_TABLE_NAME='event_roster_members' THEN
    SELECT e.competition_id INTO sid FROM event_rosters r JOIN competition_entries e ON e.id=r.entry_id WHERE r.id=(rowdata->>'event_roster_id')::uuid;
  END IF;
  IF sid IS NULL THEN RETURN COALESCE(NEW,OLD); END IF;
  -- Serialize before touching market rows, matching workers and administrative operations.
  -- Workers never lock official rows, so an official writer can safely wait here.
  PERFORM 1 FROM bet_programs WHERE season_id=sid FOR UPDATE;
  -- Lock financial admission in the official transaction, never wait for settlement.
  IF TG_TABLE_NAME='matches' THEN
    IF TG_OP='DELETE' OR rowdata->>'status' IN ('finished','cancelled') OR (rowdata->>'is_forfeit')::boolean
      OR (TG_OP='UPDATE' AND (NEW.entry_a_id IS DISTINCT FROM OLD.entry_a_id OR NEW.entry_b_id IS DISTINCT FROM OLD.entry_b_id OR NEW.format IS DISTINCT FROM OLD.format OR NEW.major_stage_run_id IS DISTINCT FROM OLD.major_stage_run_id OR NEW.qualification_run_id IS DISTINCT FROM OLD.qualification_run_id)) THEN
      UPDATE bet_markets SET locked_at=COALESCE(locked_at,clock_timestamp()) WHERE locked_at IS NULL AND match_id=mid;
    ELSIF rowdata->>'gameplay_started_at' IS NOT NULL THEN
      UPDATE bet_markets SET locked_at=COALESCE(locked_at,clock_timestamp()) WHERE locked_at IS NULL AND match_id=mid AND (subject->>'kind'='match' OR subject->>'mapOrder'='1');
    END IF;
  ELSIF TG_TABLE_NAME='match_veto_sessions' AND rowdata->>'started_at' IS NOT NULL THEN
    UPDATE bet_markets SET locked_at=COALESCE(locked_at,clock_timestamp()) WHERE locked_at IS NULL AND match_id=mid AND type LIKE 'veto_%';
    IF matchrow.major_stage_run_id IS NOT NULL THEN
      UPDATE bet_markets SET locked_at=COALESCE(locked_at,clock_timestamp()) WHERE locked_at IS NULL AND season_id=sid AND subject->>'kind'='event';
    END IF;
  ELSIF TG_TABLE_NAME='match_maps' AND (rowdata->>'started_at' IS NOT NULL OR rowdata->>'completed_at' IS NOT NULL) THEN
    -- A confirmed map start/result proves the series has begun, even when the
    -- operator did not separately record gameplay_started_at.
    UPDATE bet_markets SET locked_at=COALESCE(locked_at,clock_timestamp()) WHERE locked_at IS NULL AND match_id=mid AND (subject->>'kind'='match' OR subject->>'mapId'=rowdata->>'id' OR (subject->>'kind'='map_slot' AND (subject->>'mapOrder')::integer <= (rowdata->>'map_order')::integer));
    IF matchrow.major_stage_run_id IS NOT NULL THEN
      UPDATE bet_markets SET locked_at=COALESCE(locked_at,clock_timestamp()) WHERE locked_at IS NULL AND season_id=sid AND subject->>'kind'='event';
    END IF;
  END IF;
  -- Lock remaining map pools at confirmed clinch even before match.finished.
  -- Corrections may change winners/refunds, but never erase a financial lock.
  IF TG_TABLE_NAME='match_maps' AND EXISTS (
    SELECT 1 FROM match_maps mm WHERE mm.match_id=mid AND mm.completed_at IS NOT NULL
    GROUP BY mm.match_id HAVING
      count(*) FILTER (WHERE mm.score_a > mm.score_b) >= CASE matchrow.format WHEN 'bo1' THEN 1 WHEN 'bo3' THEN 2 ELSE 3 END
      OR count(*) FILTER (WHERE mm.score_b > mm.score_a) >= CASE matchrow.format WHEN 'bo1' THEN 1 WHEN 'bo3' THEN 2 ELSE 3 END
  ) THEN
    UPDATE bet_markets SET locked_at=COALESCE(locked_at,clock_timestamp())
      WHERE locked_at IS NULL AND match_id=mid AND subject->>'kind' IN ('map','map_slot');
  END IF;
  IF TG_TABLE_NAME='matches' AND rowdata->>'gameplay_started_at' IS NOT NULL AND rowdata->>'major_stage_run_id' IS NOT NULL THEN
    UPDATE bet_markets SET locked_at=COALESCE(locked_at,clock_timestamp()) WHERE locked_at IS NULL AND season_id=sid AND subject->>'kind'='event';
  END IF;
  UPDATE bet_programs SET dirty=true,updated_at=clock_timestamp() WHERE season_id=sid;
  IF TG_TABLE_NAME='major_stage_runs' AND TG_OP='INSERT' AND EXISTS(SELECT 1 FROM bet_programs WHERE season_id=sid) THEN
    INSERT INTO bet_stage_milestones(season_id,stage_key,opened_at) VALUES(sid,NEW.stage_key,NEW.started_at) ON CONFLICT DO NOTHING;
  END IF;
  RETURN COALESCE(NEW,OLD);
END $$;


CREATE FUNCTION public.rivalhub_enqueue_predictions() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'public'
    AS $$
DECLARE sid uuid; point_cutoff timestamptz;
BEGIN
  sid := COALESCE(NEW.season_id, OLD.season_id);
  IF NOT EXISTS (SELECT 1 FROM prediction_programs WHERE season_id = sid) THEN RETURN COALESCE(NEW,OLD); END IF;
  INSERT INTO prediction_jobs(season_id,dirty,updated_at) VALUES(sid,true,clock_timestamp()) ON CONFLICT(season_id) DO UPDATE SET dirty=true,updated_at=clock_timestamp();
  IF TG_TABLE_NAME = 'major_stage_runs' AND TG_OP = 'INSERT' THEN
    INSERT INTO prediction_stage_milestones(season_id,stage_key,opened_at)
    VALUES(NEW.season_id,NEW.stage_key,NEW.started_at) ON CONFLICT(season_id,stage_key) DO NOTHING;
  END IF;
  UPDATE prediction_contests SET locked_at=COALESCE(locked_at,clock_timestamp()) WHERE season_id=sid AND deadline <= clock_timestamp();
  IF TG_TABLE_NAME = 'matches' THEN
    IF TG_OP = 'DELETE' THEN
      UPDATE prediction_markets SET locked_at=COALESCE(locked_at,clock_timestamp()) WHERE match_id=OLD.id;
    ELSE
      IF NEW.status <> 'scheduled' THEN
        UPDATE prediction_markets SET locked_at=COALESCE(locked_at,clock_timestamp()) WHERE match_id=NEW.id;
      END IF;
      IF NEW.status IN ('in_progress','finished') THEN
        UPDATE prediction_contests SET locked_at=COALESCE(locked_at,clock_timestamp()) WHERE season_id=sid AND stage_key=NEW.stage;
      END IF;
      IF TG_OP = 'UPDATE' AND (NEW.entry_a_id <> OLD.entry_a_id OR NEW.entry_b_id <> OLD.entry_b_id) THEN
        UPDATE prediction_markets SET locked_at=COALESCE(locked_at,clock_timestamp()) WHERE match_id=NEW.id;
      END IF;
      IF NEW.scheduled_at IS NOT NULL THEN
        SELECT NEW.scheduled_at - make_interval(mins => (rules->>'cutoffMinutes')::int) INTO point_cutoff FROM prediction_programs WHERE season_id=sid;
        UPDATE prediction_markets SET deadline=LEAST(deadline,point_cutoff) WHERE match_id=NEW.id;

      END IF;
    END IF;
  END IF;
  IF TG_TABLE_NAME = 'matches' THEN
    UPDATE prediction_contests c SET deadline=(
      SELECT min(m.scheduled_at) FROM matches m
      WHERE m.season_id=sid AND m.stage=c.stage_key AND m.ownership='major_stage' AND m.status <> 'cancelled'
    ) WHERE c.season_id=sid AND c.locked_at IS NULL;
    UPDATE prediction_contests SET locked_at=COALESCE(locked_at,clock_timestamp()) WHERE season_id=sid AND deadline <= clock_timestamp();
  END IF;
  RETURN COALESCE(NEW,OLD);
END $$;


CREATE FUNCTION public.rivalhub_gameplay_start_is_permanent() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'public', 'pg_catalog'
    AS $$
BEGIN
  IF TG_TABLE_NAME='matches' THEN
    IF OLD.gameplay_started_at IS NOT NULL AND NEW.gameplay_started_at IS DISTINCT FROM OLD.gameplay_started_at THEN RAISE EXCEPTION 'gameplay start is permanent' USING ERRCODE='23514'; END IF;
  ELSE
    IF OLD.started_at IS NOT NULL AND NEW.started_at IS DISTINCT FROM OLD.started_at THEN RAISE EXCEPTION 'map start is permanent' USING ERRCODE='23514'; END IF;
  END IF;
  RETURN NEW;
END $$;


CREATE FUNCTION public.rivalhub_prediction_append_only() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'public'
    AS $$
BEGIN RAISE EXCEPTION 'prediction history is append-only' USING ERRCODE = '23514'; END $$;


CREATE FUNCTION public.rivalhub_prediction_frozen_config() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'public'
    AS $$
BEGIN
  IF TG_TABLE_NAME = 'prediction_programs' THEN
    IF (to_jsonb(NEW) - 'paused') IS DISTINCT FROM (to_jsonb(OLD) - 'paused') THEN RAISE EXCEPTION 'prediction rules are frozen' USING ERRCODE='23514'; END IF;
  ELSIF TG_TABLE_NAME = 'prediction_markets' THEN
    IF (to_jsonb(NEW)-'locked_at'-'deadline') IS DISTINCT FROM (to_jsonb(OLD)-'locked_at'-'deadline') OR NEW.deadline > OLD.deadline OR (OLD.locked_at IS NOT NULL AND NEW.locked_at IS DISTINCT FROM OLD.locked_at) THEN RAISE EXCEPTION 'market identity and lock are frozen' USING ERRCODE='23514'; END IF;
  ELSE
    IF (to_jsonb(NEW)-'stage_run_id'-'locked_at'-'deadline'-'voided_at'-'void_reason') IS DISTINCT FROM (to_jsonb(OLD)-'stage_run_id'-'locked_at'-'deadline'-'voided_at'-'void_reason') OR (OLD.stage_run_id IS NOT NULL AND NEW.stage_run_id IS DISTINCT FROM OLD.stage_run_id) OR (OLD.locked_at IS NOT NULL AND NEW.deadline IS DISTINCT FROM OLD.deadline) OR (OLD.locked_at IS NOT NULL AND NEW.locked_at IS DISTINCT FROM OLD.locked_at) OR (OLD.voided_at IS NOT NULL AND NEW.voided_at IS DISTINCT FROM OLD.voided_at) THEN RAISE EXCEPTION 'contest identity and lock are frozen' USING ERRCODE='23514'; END IF;
  END IF;
  RETURN NEW;
END $$;


CREATE FUNCTION public.rivalhub_test_match_identity() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'public', 'pg_catalog'
    AS $$
BEGIN
  IF (OLD.test_config IS NULL) IS DISTINCT FROM (NEW.test_config IS NULL) THEN
    RAISE EXCEPTION 'Match test purpose is immutable';
  END IF;
  IF OLD.test_config IS NOT NULL AND (
    OLD.season_id IS DISTINCT FROM NEW.season_id OR
    OLD.entry_a_id IS DISTINCT FROM NEW.entry_a_id OR
    OLD.entry_b_id IS DISTINCT FROM NEW.entry_b_id OR
    OLD.test_config->'mapPool' IS DISTINCT FROM NEW.test_config->'mapPool' OR
    OLD.test_config->'eligibility' IS DISTINCT FROM NEW.test_config->'eligibility'
  ) THEN
    RAISE EXCEPTION 'Test match affiliation, participants and map pool are frozen';
  END IF;
  RETURN NEW;
END $$;


CREATE FUNCTION public.validate_major_final_result() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'pg_catalog', 'public', 'pg_temp'
    AS $_$
DECLARE
  group_value jsonb;
  entry_value jsonb;
  expected_from integer := 1;
  placement_count integer := 0;
  entrant_count integer := 0;
  first_entry uuid;
  entry_id uuid;
BEGIN
  SELECT count(*) INTO entrant_count
  FROM "public"."major_tournament_entrants"
  WHERE "season_id" = NEW.season_id;

  IF jsonb_typeof(NEW.placement_groups) <> 'array' THEN
    RAISE EXCEPTION 'major_final_results placement_groups must be an array';
  END IF;

  FOR group_value IN SELECT value FROM jsonb_array_elements(NEW.placement_groups) LOOP
    IF jsonb_typeof(group_value) <> 'object'
      OR NOT (group_value ? 'from' AND group_value ? 'to' AND group_value ? 'entryIds')
      OR jsonb_typeof(group_value->'entryIds') <> 'array' THEN
      RAISE EXCEPTION 'major_final_results placement group shape invalid';
    END IF;
    IF (group_value->>'from') !~ '^[0-9]+$' OR (group_value->>'to') !~ '^[0-9]+$' THEN
      RAISE EXCEPTION 'major_final_results placement range invalid';
    END IF;
    IF (group_value->>'from')::integer <> expected_from
      OR (group_value->>'to')::integer < expected_from
      OR jsonb_array_length(group_value->'entryIds') <> (group_value->>'to')::integer - expected_from + 1 THEN
      RAISE EXCEPTION 'major_final_results placement groups not contiguous';
    END IF;
    FOR entry_value IN SELECT value FROM jsonb_array_elements(group_value->'entryIds') LOOP
      BEGIN
        entry_id := trim(both '"' from entry_value::text)::uuid;
      EXCEPTION WHEN invalid_text_representation THEN
        RAISE EXCEPTION 'major_final_results entry id invalid';
      END;
      IF placement_count = 0 THEN first_entry := entry_id; END IF;
      IF NOT EXISTS (
        SELECT 1 FROM "public"."competition_entries"
        WHERE id = entry_id AND competition_id = NEW.season_id
      ) THEN
        RAISE EXCEPTION 'major_final_results entry outside season';
      END IF;
      IF NOT EXISTS (
        SELECT 1 FROM "public"."major_tournament_entrants"
        WHERE season_id = NEW.season_id AND competition_entry_id = entry_id
      ) THEN
        RAISE EXCEPTION 'major_final_results entry outside materialized entrants';
      END IF;
      IF EXISTS (
        SELECT 1
        FROM jsonb_array_elements(NEW.placement_groups) g,
             jsonb_array_elements(g.value->'entryIds') e
        WHERE trim(both '"' from e.value::text)::uuid = entry_id
      ) AND placement_count > 0 THEN
        IF (
          SELECT count(*)
          FROM jsonb_array_elements(NEW.placement_groups) g,
               jsonb_array_elements(g.value->'entryIds') e
          WHERE trim(both '"' from e.value::text)::uuid = entry_id
        ) > 1 THEN
          RAISE EXCEPTION 'major_final_results duplicate entry';
        END IF;
      END IF;
      placement_count := placement_count + 1;
    END LOOP;
    expected_from := (group_value->>'to')::integer + 1;
  END LOOP;

  IF expected_from <> entrant_count + 1
    OR placement_count <> entrant_count
    OR first_entry IS DISTINCT FROM NEW.champion_entry_id THEN
    RAISE EXCEPTION 'major_final_results champion/placement mismatch';
  END IF;
  RETURN NEW;
END $_$;


CREATE TABLE public.admin_invite_claims (
    invite_id uuid NOT NULL,
    user_id uuid NOT NULL,
    claimed_at timestamp with time zone DEFAULT now() NOT NULL
);


CREATE TABLE public.admin_invites (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    code text NOT NULL,
    created_by text NOT NULL,
    role public.admin_invite_role DEFAULT 'season_admin'::public.admin_invite_role NOT NULL,
    season_id uuid,
    max_uses integer DEFAULT 1 NOT NULL,
    expires_at timestamp with time zone,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT admin_invites_max_uses_positive CHECK ((max_uses > 0)),
    CONSTRAINT admin_invites_role_season_scope CHECK ((((role = 'season_admin'::public.admin_invite_role) AND (season_id IS NOT NULL)) OR ((role = 'super_admin'::public.admin_invite_role) AND (season_id IS NULL))))
);


CREATE TABLE public.announcements (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    scope public.announcement_scope NOT NULL,
    season_id uuid,
    type public.announcement_type DEFAULT 'notice'::public.announcement_type NOT NULL,
    title text NOT NULL,
    body text NOT NULL,
    status public.announcement_status DEFAULT 'draft'::public.announcement_status NOT NULL,
    requires_attention boolean DEFAULT false NOT NULL,
    attention_until timestamp with time zone,
    published_at timestamp with time zone,
    created_by uuid,
    updated_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT announcements_scope_season_shape_check CHECK ((((scope = 'site'::public.announcement_scope) AND (season_id IS NULL)) OR ((scope = 'season'::public.announcement_scope) AND (season_id IS NOT NULL))))
);


CREATE TABLE public.application_session_controls (
    user_id uuid NOT NULL,
    revoked_before timestamp with time zone DEFAULT '1970-01-01 09:00:00+09'::timestamp with time zone NOT NULL
);


CREATE TABLE public.application_sessions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    expires_at timestamp with time zone NOT NULL
);


CREATE TABLE public.audit_logs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    season_id uuid,
    action text NOT NULL,
    actor_id text,
    target_id text,
    target_type text,
    meta jsonb,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


CREATE TABLE public.auth_credentials (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    email text NOT NULL,
    password_hash text,
    user_id uuid,
    email_confirmed_at timestamp with time zone,
    status text DEFAULT 'active'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT auth_credentials_normalized_email CHECK ((email = lower(TRIM(BOTH FROM email)))),
    CONSTRAINT auth_credentials_status CHECK ((status = ANY (ARRAY['active'::text, 'revoked'::text])))
);


CREATE TABLE public.auth_email_tokens (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    purpose text NOT NULL,
    token_hash text NOT NULL,
    email text NOT NULL,
    user_id uuid,
    credential_id uuid,
    link_request_id uuid,
    started_at timestamp with time zone DEFAULT now() NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    consumed_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT auth_email_tokens_purpose CHECK ((purpose = ANY (ARRAY['signup'::text, 'password_reset'::text, 'reverify'::text, 'link_identity'::text]))),
    CONSTRAINT auth_email_tokens_sha256 CHECK ((token_hash ~ '^[0-9a-f]{64}$'::text))
);


CREATE TABLE public.auth_pending_signups (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    email text NOT NULL,
    password_hash text NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


CREATE TABLE public.bet_accounts (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    season_id uuid NOT NULL,
    user_id uuid NOT NULL,
    joined_at timestamp with time zone DEFAULT clock_timestamp() NOT NULL
);


CREATE TABLE public.bet_ledger (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    season_id uuid NOT NULL,
    account_id uuid NOT NULL,
    amount bigint NOT NULL,
    profit bigint DEFAULT 0 NOT NULL,
    kind text NOT NULL,
    source text NOT NULL,
    created_at timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
    CONSTRAINT bet_ledger_kind CHECK ((kind = ANY (ARRAY['initial'::text, 'stage'::text, 'relief'::text, 'stake'::text, 'settlement'::text, 'reversal'::text]))),
    CONSTRAINT bet_relief_grant CHECK (((kind <> 'relief'::text) OR (((amount >= 1) AND (amount <= 10)) AND (profit = 0) AND (source ~ '^relief/[0-9]{4}-[0-9]{2}-[0-9]{2}$'::text))))
);


CREATE TABLE public.bet_markets (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    season_id uuid NOT NULL,
    match_id uuid,
    market_key text NOT NULL,
    type text NOT NULL,
    subject jsonb NOT NULL,
    line_twice integer,
    locked_at timestamp with time zone,
    voided_at timestamp with time zone,
    void_reason text,
    created_at timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
    CONSTRAINT bet_line_half CHECK (((line_twice IS NULL) OR ((line_twice > 0) AND ((line_twice % 2) = 1))))
);


CREATE TABLE public.bet_options (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    market_id uuid NOT NULL,
    key text NOT NULL,
    label text NOT NULL,
    "position" integer NOT NULL
);


CREATE TABLE public.bet_programs (
    season_id uuid NOT NULL,
    paused boolean DEFAULT false NOT NULL,
    dirty boolean DEFAULT true NOT NULL,
    updated_at timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
    created_at timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
    catalog_version integer DEFAULT 1 NOT NULL
);


CREATE TABLE public.bet_settlements (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    market_id uuid NOT NULL,
    revision integer NOT NULL,
    fingerprint text NOT NULL,
    state text NOT NULL,
    winning_option_ids jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
    CONSTRAINT bet_settlement_state CHECK ((state = ANY (ARRAY['pending'::text, 'settled'::text, 'refunded'::text])))
);


CREATE TABLE public.bet_stage_milestones (
    season_id uuid NOT NULL,
    stage_key text NOT NULL,
    opened_at timestamp with time zone NOT NULL
);


CREATE TABLE public.bet_stakes (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    season_id uuid NOT NULL,
    market_id uuid NOT NULL,
    account_id uuid NOT NULL,
    option_id uuid NOT NULL,
    amount bigint NOT NULL,
    request_id uuid NOT NULL,
    all_in boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
    CONSTRAINT bet_stake_positive CHECK ((amount > 0))
);


CREATE TABLE public.captain_votes (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    voter_registration_id uuid NOT NULL,
    candidate_registration_id uuid NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


CREATE TABLE public.community_award_evidence (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    award_id uuid NOT NULL,
    submitted_by_user_id uuid NOT NULL,
    candidate_user_id uuid,
    match_id uuid,
    explanation text NOT NULL,
    video_url text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    verification_status text DEFAULT 'pending'::text NOT NULL,
    verified_by_user_id uuid,
    verified_at timestamp with time zone,
    verification_note text,
    CONSTRAINT community_award_evidence_non_blank_explanation_check CHECK ((length(TRIM(BOTH FROM explanation)) > 0)),
    CONSTRAINT community_award_evidence_verification_check CHECK ((((verification_status = 'pending'::text) AND (verified_by_user_id IS NULL) AND (verified_at IS NULL) AND (verification_note IS NULL)) OR ((verification_status = ANY (ARRAY['eligible'::text, 'ineligible'::text])) AND (verified_by_user_id IS NOT NULL) AND (verified_at IS NOT NULL) AND (verification_note IS NOT NULL) AND (length(TRIM(BOTH FROM verification_note)) > 0))))
);


CREATE TABLE public.community_award_recipients (
    award_id uuid NOT NULL,
    user_id uuid NOT NULL,
    "position" integer NOT NULL,
    CONSTRAINT community_award_recipients_position_check CHECK (("position" >= 0))
);


CREATE TABLE public.community_awards (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    season_id uuid NOT NULL,
    submitted_by_user_id uuid NOT NULL,
    name text NOT NULL,
    condition text NOT NULL,
    prize text NOT NULL,
    supplementary_note text,
    public_note text,
    status public.community_award_status DEFAULT 'pending_review'::public.community_award_status NOT NULL,
    reviewed_by_user_id uuid,
    reviewed_at timestamp with time zone,
    review_note text,
    recipient_user_id uuid,
    outcome_note text,
    outcome_by_user_id uuid,
    outcome_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    recipient_policy text DEFAULT 'single'::text NOT NULL,
    recipient_limit integer DEFAULT 1,
    settlement_policy text DEFAULT 'season_complete'::text NOT NULL,
    settlement_stage_key text,
    result_version integer DEFAULT 0 NOT NULL,
    CONSTRAINT community_awards_non_blank_fields_check CHECK (((length(TRIM(BOTH FROM name)) > 0) AND (length(TRIM(BOTH FROM condition)) > 0) AND (length(TRIM(BOTH FROM prize)) > 0))),
    CONSTRAINT community_awards_outcome_check CHECK ((((status = 'awarded'::public.community_award_status) AND (recipient_user_id IS NOT NULL) AND (outcome_by_user_id IS NOT NULL) AND (outcome_at IS NOT NULL)) OR ((status = ANY (ARRAY['not_awarded'::public.community_award_status, 'cancelled'::public.community_award_status, 'withdrawn'::public.community_award_status])) AND (recipient_user_id IS NULL) AND (outcome_by_user_id IS NOT NULL) AND (outcome_at IS NOT NULL)) OR ((status = ANY (ARRAY['pending_review'::public.community_award_status, 'rejected'::public.community_award_status, 'approved'::public.community_award_status])) AND (recipient_user_id IS NULL) AND (outcome_by_user_id IS NULL) AND (outcome_at IS NULL)))),
    CONSTRAINT community_awards_recipient_policy_check CHECK ((((recipient_policy = 'single'::text) AND (recipient_limit IS NOT NULL) AND (recipient_limit = 1)) OR ((recipient_policy = 'limited'::text) AND (recipient_limit IS NOT NULL) AND (recipient_limit >= 2)) OR ((recipient_policy = 'all_ties'::text) AND (recipient_limit IS NULL)))),
    CONSTRAINT community_awards_review_check CHECK ((((status = 'pending_review'::public.community_award_status) AND (((reviewed_by_user_id IS NULL) AND (reviewed_at IS NULL)) OR ((reviewed_by_user_id IS NOT NULL) AND (reviewed_at IS NOT NULL)))) OR ((status = ANY (ARRAY['rejected'::public.community_award_status, 'approved'::public.community_award_status, 'awarded'::public.community_award_status, 'not_awarded'::public.community_award_status, 'cancelled'::public.community_award_status])) AND (reviewed_by_user_id IS NOT NULL) AND (reviewed_at IS NOT NULL)) OR (status = 'withdrawn'::public.community_award_status))),
    CONSTRAINT community_awards_settlement_policy_check CHECK ((((settlement_policy = ANY (ARRAY['event_verified'::text, 'play_in_complete'::text, 'season_complete'::text])) AND (settlement_stage_key IS NULL)) OR ((settlement_policy = 'stage_complete'::text) AND (settlement_stage_key IS NOT NULL) AND (length(TRIM(BOTH FROM settlement_stage_key)) > 0))))
);


CREATE TABLE public.community_groups (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    season_id uuid NOT NULL,
    label text NOT NULL,
    audience text,
    group_number text,
    qr_image_path text,
    join_url text,
    note text,
    status public.community_group_status DEFAULT 'active'::public.community_group_status NOT NULL,
    sort_order integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT community_groups_active_join_method_check CHECK (((status = 'closed'::public.community_group_status) OR (qr_image_path IS NOT NULL) OR (group_number IS NOT NULL) OR (join_url IS NOT NULL)))
);


CREATE TABLE public.competition_entries (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    competition_id uuid NOT NULL,
    source public.competition_entry_source NOT NULL,
    team_id uuid,
    source_registration_id uuid,
    formation_order integer,
    name text NOT NULL,
    logo_url text,
    representative_user_id uuid NOT NULL,
    registration_status public.competition_entry_registration_status DEFAULT 'draft'::public.competition_entry_registration_status NOT NULL,
    perfect_team_id text,
    submitted_at timestamp with time zone,
    reviewed_at timestamp with time zone,
    review_reason text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    current_roster_revision_id uuid NOT NULL,
    approved_roster_revision_id uuid,
    CONSTRAINT competition_entries_source_shape_check CHECK ((((source = 'linked_team'::public.competition_entry_source) AND (team_id IS NOT NULL)) OR ((source = 'event_native'::public.competition_entry_source) AND (team_id IS NULL))))
);


CREATE TABLE public.competition_entry_active_claims (
    competition_id uuid NOT NULL,
    user_id uuid NOT NULL,
    entry_id uuid NOT NULL,
    participant_id uuid NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


CREATE TABLE public.competition_entry_legacy_identities (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    entry_id uuid NOT NULL,
    legacy_type text NOT NULL,
    legacy_id uuid NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


CREATE TABLE public.competition_entry_participants (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    entry_id uuid NOT NULL,
    user_id uuid NOT NULL,
    status public.competition_entry_participant_status DEFAULT 'invited'::public.competition_entry_participant_status NOT NULL,
    invited_by_user_id uuid,
    confirmed_at timestamp with time zone,
    withdrawn_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT competition_entry_participants_confirmation_shape_check CHECK ((((status = 'confirmed'::public.competition_entry_participant_status) AND (confirmed_at IS NOT NULL) AND (withdrawn_at IS NULL)) OR ((status = 'withdrawn'::public.competition_entry_participant_status) AND (withdrawn_at IS NOT NULL)) OR ((status = ANY (ARRAY['invited'::public.competition_entry_participant_status, 'declined'::public.competition_entry_participant_status])) AND (confirmed_at IS NULL) AND (withdrawn_at IS NULL))))
);


CREATE TABLE public.competition_entry_representative_changes (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    entry_id uuid NOT NULL,
    from_user_id uuid,
    to_user_id uuid NOT NULL,
    changed_at timestamp with time zone DEFAULT now() NOT NULL,
    changed_by_actor_id text NOT NULL
);


CREATE TABLE public.competition_entry_restriction_overrides (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    competition_id uuid NOT NULL,
    entry_id uuid NOT NULL,
    roster_revision_id uuid NOT NULL,
    restriction_code text NOT NULL,
    finding_snapshot jsonb NOT NULL,
    reason text NOT NULL,
    granted_by text NOT NULL,
    granted_at timestamp with time zone DEFAULT now() NOT NULL,
    revoked_by text,
    revoked_at timestamp with time zone,
    CONSTRAINT competition_entry_restriction_overrides_code_non_empty_check CHECK ((length(TRIM(BOTH FROM restriction_code)) > 0)),
    CONSTRAINT competition_entry_restriction_overrides_reason_non_empty_check CHECK ((length(TRIM(BOTH FROM reason)) > 0)),
    CONSTRAINT competition_entry_restriction_overrides_revoke_shape_check CHECK ((((revoked_at IS NULL) AND (revoked_by IS NULL)) OR ((revoked_at IS NOT NULL) AND (revoked_by IS NOT NULL))))
);


CREATE TABLE public.competition_entry_roster_members (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    revision_id uuid NOT NULL,
    participant_id uuid NOT NULL,
    user_id uuid NOT NULL,
    team_membership_id uuid,
    is_primary_starter boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


CREATE TABLE public.competition_entry_roster_revisions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    entry_id uuid NOT NULL,
    revision_number integer NOT NULL,
    status public.competition_entry_roster_revision_status DEFAULT 'draft'::public.competition_entry_roster_revision_status NOT NULL,
    created_by text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    submitted_at timestamp with time zone,
    approved_at timestamp with time zone,
    origin public.competition_entry_roster_revision_origin DEFAULT 'initial'::public.competition_entry_roster_revision_origin NOT NULL,
    CONSTRAINT competition_entry_roster_revisions_positive_check CHECK ((revision_number >= 1))
);


CREATE TABLE public.competition_entry_submissions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    entry_id uuid NOT NULL,
    roster_revision_id uuid NOT NULL,
    sequence integer NOT NULL,
    decision public.competition_entry_submission_decision DEFAULT 'submitted'::public.competition_entry_submission_decision NOT NULL,
    submitted_by text NOT NULL,
    submitted_at timestamp with time zone DEFAULT now() NOT NULL,
    decided_by text,
    decided_at timestamp with time zone,
    reason text,
    CONSTRAINT competition_entry_submissions_positive_check CHECK ((sequence >= 1))
);


CREATE TABLE public.competition_qualification_drafts (
    season_id uuid NOT NULL,
    "order" jsonb NOT NULL,
    format public.competition_qualification_format NOT NULL,
    target_entrant_count integer NOT NULL,
    version integer NOT NULL,
    updated_by text NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT competition_qualification_drafts_version_check CHECK ((version > 0))
);


CREATE TABLE public.competition_qualification_entrants (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    run_id uuid NOT NULL,
    season_id uuid NOT NULL,
    competition_entry_id uuid NOT NULL,
    preliminary_seed integer NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT competition_qualification_entrants_seed_check CHECK ((preliminary_seed >= 1))
);


CREATE TABLE public.competition_qualification_runs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    season_id uuid NOT NULL,
    format public.competition_qualification_format NOT NULL,
    target_entrant_count integer NOT NULL,
    candidate_count integer NOT NULL,
    direct_entry_count integer NOT NULL,
    play_in_entry_count integer NOT NULL,
    qualifier_count integer NOT NULL,
    configured_at timestamp with time zone DEFAULT now() NOT NULL,
    configured_by text NOT NULL,
    started_at timestamp with time zone,
    started_by text,
    completed_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    eligibility_policy jsonb,
    CONSTRAINT competition_qualification_runs_completed_after_start_check CHECK (((completed_at IS NULL) OR (started_at IS NOT NULL))),
    CONSTRAINT competition_qualification_runs_counts_check CHECK (((candidate_count = (direct_entry_count + play_in_entry_count)) AND (target_entrant_count = (direct_entry_count + qualifier_count)) AND (play_in_entry_count = (qualifier_count * 2)) AND (play_in_entry_count >= 2) AND (candidate_count > target_entrant_count))),
    CONSTRAINT competition_qualification_runs_positive_counts_check CHECK (((target_entrant_count > 0) AND (direct_entry_count >= 0) AND (qualifier_count > 0))),
    CONSTRAINT competition_qualification_runs_started_by_shape_check CHECK (((started_at IS NULL) = (started_by IS NULL)))
);


CREATE TABLE public.competition_stage_bracket_states (
    competition_id uuid NOT NULL,
    stage_key text NOT NULL,
    data jsonb NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


CREATE TABLE public.competitive_platform_ranks (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    platform_key text NOT NULL,
    rank_key text NOT NULL,
    label text NOT NULL,
    sort_order integer NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    star_min integer,
    star_max integer,
    CONSTRAINT competitive_platform_ranks_star_max_non_negative CHECK (((star_max IS NULL) OR (star_max >= 0))),
    CONSTRAINT competitive_platform_ranks_star_min_non_negative CHECK (((star_min IS NULL) OR (star_min >= 0))),
    CONSTRAINT competitive_platform_ranks_star_range_ordered CHECK (((star_max IS NULL) OR (star_max >= star_min))),
    CONSTRAINT competitive_platform_ranks_star_range_shape CHECK ((((star_min IS NULL) AND (star_max IS NULL)) OR (star_min IS NOT NULL)))
);


CREATE TABLE public.competitive_platform_seasons (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    platform text NOT NULL,
    season_key text NOT NULL,
    label text NOT NULL,
    active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    sort_order integer DEFAULT 0 NOT NULL,
    is_current boolean DEFAULT false NOT NULL,
    CONSTRAINT competitive_platform_seasons_current_must_be_active CHECK (((NOT is_current) OR active))
);


CREATE TABLE public.competitive_platforms (
    key text NOT NULL,
    display_name text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    rating_label text NOT NULL
);


CREATE TABLE public.competitive_rank_facts (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    platform text NOT NULL,
    kind public.competitive_fact_kind NOT NULL,
    platform_season_key text,
    rank text,
    rating numeric(8,2),
    provenance public.competitive_fact_provenance DEFAULT 'self_declared'::public.competitive_fact_provenance NOT NULL,
    declared_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    stars integer,
    status public.competitive_fact_status DEFAULT 'ranked'::public.competitive_fact_status NOT NULL,
    achieved_season_key text,
    CONSTRAINT competitive_rank_facts_achieved_season_shape CHECK (((kind = 'historical_peak'::public.competitive_fact_kind) OR (achieved_season_key IS NULL))),
    CONSTRAINT competitive_rank_facts_stars_non_negative CHECK (((stars IS NULL) OR (stars >= 0))),
    CONSTRAINT competitive_rank_facts_valid_fact_shape CHECK ((((kind = 'historical_peak'::public.competitive_fact_kind) AND (status = 'ranked'::public.competitive_fact_status) AND (platform_season_key IS NULL) AND (rank IS NOT NULL) AND (rating IS NOT NULL)) OR ((kind = 'season_peak'::public.competitive_fact_kind) AND (platform_season_key IS NOT NULL) AND (((status = 'ranked'::public.competitive_fact_status) AND (rank IS NOT NULL) AND (rating IS NOT NULL)) OR ((status = 'unranked'::public.competitive_fact_status) AND (rank IS NULL) AND (stars IS NULL))))))
);


CREATE TABLE public.conversion_policies (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    source_platform text NOT NULL,
    target_platform text NOT NULL,
    version text NOT NULL,
    status public.conversion_policy_status DEFAULT 'draft'::public.conversion_policy_status NOT NULL,
    mapping jsonb NOT NULL,
    is_current boolean DEFAULT false NOT NULL,
    approved_at timestamp with time zone,
    approved_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    source_note text,
    rationale text,
    change_summary text,
    internal_note text,
    CONSTRAINT conversion_policies_current_must_be_approved CHECK (((NOT is_current) OR (status = 'approved'::public.conversion_policy_status)))
);


CREATE TABLE public.coverage_allocations (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    slot_id uuid NOT NULL,
    match_id uuid NOT NULL,
    scheduled_at timestamp with time zone NOT NULL,
    released_at timestamp with time zone
);


CREATE TABLE public.coverage_holds (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    slot_id uuid NOT NULL,
    match_id uuid NOT NULL,
    proposed_scheduled_at timestamp with time zone NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    released_at timestamp with time zone
);


CREATE TABLE public.dak_pairing_intents (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    poll_token_hash text NOT NULL,
    status public.dak_pairing_intent_status DEFAULT 'pending'::public.dak_pairing_intent_status NOT NULL,
    authorized_by_user_id uuid,
    expires_at timestamp with time zone NOT NULL,
    authorized_at timestamp with time zone,
    delivered_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT dak_pairing_intents_status_shape_check CHECK ((((status = 'pending'::public.dak_pairing_intent_status) AND (authorized_by_user_id IS NULL) AND (authorized_at IS NULL)) OR ((status = 'authorized'::public.dak_pairing_intent_status) AND (authorized_by_user_id IS NOT NULL) AND (authorized_at IS NOT NULL)) OR (status = 'expired'::public.dak_pairing_intent_status)))
);


CREATE TABLE public.dak_pairings (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    pairing_intent_id uuid NOT NULL,
    user_id uuid NOT NULL,
    token_hash text NOT NULL,
    scopes text[] NOT NULL,
    season_ids text[] NOT NULL,
    status public.dak_pairing_status DEFAULT 'active'::public.dak_pairing_status NOT NULL,
    revoked_at timestamp with time zone,
    last_used_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT dak_pairings_status_shape_check CHECK ((((status = 'active'::public.dak_pairing_status) AND (revoked_at IS NULL)) OR ((status = 'revoked'::public.dak_pairing_status) AND (revoked_at IS NOT NULL))))
);


CREATE TABLE public.disciplinary_case_idempotency (
    client_request_id uuid NOT NULL,
    case_id uuid NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


CREATE TABLE public.disciplinary_cases (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    season_id uuid NOT NULL,
    subject_user_id uuid NOT NULL,
    status public.sanction_status DEFAULT 'draft'::public.sanction_status NOT NULL,
    effects jsonb DEFAULT '[]'::jsonb NOT NULL,
    internal_evidence text,
    public_explanation text,
    effective_from timestamp with time zone DEFAULT now() NOT NULL,
    effective_until timestamp with time zone,
    issued_by text NOT NULL,
    revoked_at timestamp with time zone,
    revoked_by text,
    revocation_reason text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT disciplinary_cases_revocation_consistent_check CHECK (((status = 'revoked'::public.sanction_status) = (revoked_at IS NOT NULL))),
    CONSTRAINT disciplinary_cases_window_sane_check CHECK (((effective_until IS NULL) OR (effective_until > effective_from)))
);


CREATE TABLE public.draft_picks (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    season_id uuid NOT NULL,
    registration_id uuid NOT NULL,
    round integer NOT NULL,
    pick_number integer NOT NULL,
    auto_picked boolean DEFAULT false NOT NULL,
    client_request_id text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    entry_id uuid NOT NULL
);


CREATE TABLE public.draft_state (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    season_id uuid NOT NULL,
    current_round integer DEFAULT 1 NOT NULL,
    round_deadline timestamp with time zone,
    is_active boolean DEFAULT false NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    current_entry_id uuid
);


CREATE TABLE public.education_verifications (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    institution_id uuid NOT NULL,
    academic_status public.academic_status NOT NULL,
    evidence_type public.education_evidence_type NOT NULL,
    status public.education_verification_status DEFAULT 'pending'::public.education_verification_status NOT NULL,
    submitted_at timestamp with time zone DEFAULT now() NOT NULL,
    reviewed_by text,
    reviewed_at timestamp with time zone,
    review_note text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    evidence_code text,
    evidence_object_key text,
    CONSTRAINT education_verifications_evidence_code_contract CHECK ((((evidence_type = ANY (ARRAY['chsi_enrollment_report'::public.education_evidence_type, 'chsi_education_report'::public.education_evidence_type])) AND (evidence_code ~ '^(?:[A-Z0-9]{16}|[0-9]{12})$'::text)) OR ((evidence_type <> ALL (ARRAY['chsi_enrollment_report'::public.education_evidence_type, 'chsi_education_report'::public.education_evidence_type])) AND (evidence_code IS NULL)))),
    CONSTRAINT education_verifications_evidence_object_type_shape_check CHECK (((evidence_object_key IS NULL) OR (evidence_type = 'manual_other'::public.education_evidence_type))),
    CONSTRAINT education_verifications_manual_evidence_code_shape_check CHECK (((evidence_type <> 'manual_other'::public.education_evidence_type) OR (evidence_code IS NULL))),
    CONSTRAINT education_verifications_manual_pending_object_shape_check CHECK (((NOT ((evidence_type = 'manual_other'::public.education_evidence_type) AND (status = 'pending'::public.education_verification_status))) OR (evidence_object_key IS NOT NULL)))
);


CREATE TABLE public.event_roster_members (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    event_roster_id uuid NOT NULL,
    user_id uuid NOT NULL,
    participant_id uuid,
    education_verification_id uuid,
    is_primary_starter boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    is_current boolean DEFAULT true NOT NULL
);


CREATE TABLE public.event_rosters (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    entry_id uuid NOT NULL,
    source_roster_revision_id uuid,
    status public.event_roster_status DEFAULT 'preparing'::public.event_roster_status NOT NULL,
    frozen_at timestamp with time zone,
    frozen_by text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    confirmed_at timestamp with time zone,
    confirmed_by text,
    eligibility_snapshot jsonb,
    CONSTRAINT event_rosters_freeze_shape_check CHECK ((((status = 'preparing'::public.event_roster_status) AND (confirmed_at IS NULL) AND (confirmed_by IS NULL) AND (frozen_at IS NULL) AND (frozen_by IS NULL)) OR ((status = 'confirmed'::public.event_roster_status) AND (confirmed_at IS NOT NULL) AND (confirmed_by IS NOT NULL) AND (frozen_at IS NULL) AND (frozen_by IS NULL)) OR ((status = 'frozen'::public.event_roster_status) AND (confirmed_at IS NOT NULL) AND (confirmed_by IS NOT NULL) AND (frozen_at IS NOT NULL) AND (frozen_by IS NOT NULL))))
);


CREATE TABLE public.feedback_reports (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid,
    season_id uuid,
    category public.feedback_category NOT NULL,
    body text NOT NULL,
    body_fingerprint text NOT NULL,
    pathname text NOT NULL,
    release_version text NOT NULL,
    status public.feedback_status DEFAULT 'new'::public.feedback_status NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT feedback_reports_body_shape_check CHECK (((char_length(body) >= 1) AND (char_length(body) <= 4000)))
);


CREATE TABLE public.free_prediction_choices (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    season_id uuid NOT NULL,
    match_id uuid NOT NULL,
    user_id uuid NOT NULL,
    kind text NOT NULL,
    subject jsonb NOT NULL,
    selection jsonb NOT NULL,
    updated_at timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
    CONSTRAINT free_prediction_kind CHECK ((kind = ANY (ARRAY['result'::text, 'bp'::text])))
);


CREATE TABLE public.free_prediction_locks (
    match_id uuid NOT NULL,
    season_id uuid NOT NULL,
    result_locked_at timestamp with time zone,
    bp_locked_at timestamp with time zone
);


CREATE TABLE public.free_prediction_requests (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    request_id uuid NOT NULL,
    choice_id uuid NOT NULL,
    selection jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT clock_timestamp() NOT NULL
);


CREATE TABLE public.identity_link_requests (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    normalized_email text NOT NULL,
    state_token_hash text NOT NULL,
    status public.identity_link_request_status DEFAULT 'pending'::public.identity_link_request_status NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    completed_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT identity_link_requests_status_shape_check CHECK ((((status = 'pending'::public.identity_link_request_status) AND (completed_at IS NULL)) OR ((status <> 'pending'::public.identity_link_request_status) AND (completed_at IS NOT NULL))))
);


CREATE TABLE public.institution_email_domains (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    institution_id uuid NOT NULL,
    domain text NOT NULL,
    credential_type text NOT NULL,
    auto_verify boolean DEFAULT false NOT NULL,
    active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


CREATE TABLE public.institutions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    moe_institution_code text,
    name text NOT NULL,
    province text,
    education_level text,
    category text,
    source public.institution_source NOT NULL,
    source_version text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


CREATE TABLE public.lineup_population_state (
    id boolean DEFAULT true NOT NULL,
    revision uuid DEFAULT gen_random_uuid() NOT NULL,
    recent_changes jsonb DEFAULT '[]'::jsonb NOT NULL,
    last_transaction_id bigint DEFAULT 0 NOT NULL,
    CONSTRAINT lineup_population_state_singleton CHECK (id)
);


CREATE TABLE public.major_final_results (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    season_id uuid NOT NULL,
    playoff_stage_run_id uuid NOT NULL,
    placement_groups jsonb NOT NULL,
    status public.major_result_status DEFAULT 'pending_confirmation'::public.major_result_status NOT NULL,
    finalized_at timestamp with time zone DEFAULT now() NOT NULL,
    finalized_by text NOT NULL,
    confirmed_at timestamp with time zone,
    confirmed_by text,
    champion_entry_id uuid NOT NULL,
    CONSTRAINT major_final_results_confirmation_shape_check CHECK ((((status = 'pending_confirmation'::public.major_result_status) AND (confirmed_at IS NULL) AND (confirmed_by IS NULL)) OR ((status = 'confirmed'::public.major_result_status) AND (confirmed_at IS NOT NULL) AND (confirmed_by IS NOT NULL))))
);


CREATE TABLE public.major_prestart_issues (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    season_id uuid NOT NULL,
    category public.major_prestart_issue_category NOT NULL,
    label text NOT NULL,
    resolved_at timestamp with time zone,
    resolved_by text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


CREATE TABLE public.major_prestart_states (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    season_id uuid NOT NULL,
    entrants_locked_at timestamp with time zone,
    entrants_locked_by text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    seeds_locked_at timestamp with time zone,
    seeds_locked_by text,
    seeds_confirmed_at timestamp with time zone,
    seeds_confirmed_by text,
    seed_override_reason text,
    main_event_planned_start_at timestamp with time zone,
    CONSTRAINT major_prestart_states_entrant_lock_shape_check CHECK (((entrants_locked_at IS NULL) = (entrants_locked_by IS NULL))),
    CONSTRAINT major_prestart_states_seed_confirmation_shape_check CHECK (((seeds_confirmed_at IS NULL) = (seeds_confirmed_by IS NULL))),
    CONSTRAINT major_prestart_states_seed_lock_shape_check CHECK (((seeds_locked_at IS NULL) = (seeds_locked_by IS NULL)))
);


CREATE TABLE public.major_seed_recommendation_snapshots (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    season_id uuid NOT NULL,
    entrant_set_fingerprint text NOT NULL,
    generated_at timestamp with time zone DEFAULT now() NOT NULL,
    context jsonb NOT NULL,
    recommendations jsonb NOT NULL
);


CREATE TABLE public.major_stage_entrants (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    stage_run_id uuid NOT NULL,
    stage_seed integer NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    season_id uuid NOT NULL,
    tournament_entrant_id uuid NOT NULL,
    CONSTRAINT major_stage_entrants_stage_seed_range_check CHECK (((stage_seed >= 1) AND (stage_seed <= 16)))
);


CREATE TABLE public.major_stage_runs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    season_id uuid NOT NULL,
    stage_key text NOT NULL,
    rule_snapshot jsonb NOT NULL,
    started_at timestamp with time zone DEFAULT now() NOT NULL,
    started_by text NOT NULL,
    finalized_round integer DEFAULT 0 NOT NULL,
    CONSTRAINT major_stage_runs_finalized_round_range_check CHECK (((finalized_round >= 0) AND (finalized_round <= 5)))
);


CREATE TABLE public.major_tournament_entrants (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    season_id uuid NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    competition_entry_id uuid NOT NULL
);


CREATE TABLE public.major_tournament_seeds (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    season_id uuid NOT NULL,
    tournament_entrant_id uuid NOT NULL,
    seed integer NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT major_tournament_seeds_seed_range_check CHECK (((seed >= 1) AND (seed <= 32)))
);


CREATE TABLE public.match_commentators (
    match_id uuid NOT NULL,
    user_id uuid NOT NULL,
    added_by_user_id uuid NOT NULL,
    added_at timestamp with time zone DEFAULT now() NOT NULL
);


CREATE TABLE public.match_demo_imports (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    season_id uuid NOT NULL,
    match_id uuid NOT NULL,
    match_map_id uuid NOT NULL,
    stage_key text NOT NULL,
    stage_run_id uuid,
    demo_sha256 text NOT NULL,
    payload_sha256 text NOT NULL,
    contract_version text NOT NULL,
    semantic_profile text NOT NULL,
    analysis_version text NOT NULL,
    evidence_revision text NOT NULL,
    status public.match_demo_import_status DEFAULT 'pending'::public.match_demo_import_status NOT NULL,
    payload jsonb NOT NULL,
    submitted_by_pairing_id uuid NOT NULL,
    idempotency_key text,
    supersedes_import_id uuid,
    issues jsonb DEFAULT '[]'::jsonb NOT NULL,
    submitted_at timestamp with time zone DEFAULT now() NOT NULL,
    confirmed_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    validated_revision text,
    CONSTRAINT match_demo_imports_contract_shape_check CHECK ((contract_version = 'rivalhub-demo-evidence/1'::text)),
    CONSTRAINT match_demo_imports_sha_shape_check CHECK (((demo_sha256 ~ '^[a-f0-9]{64}$'::text) AND (payload_sha256 ~ '^[a-f0-9]{64}$'::text)))
);


CREATE TABLE public.match_demo_stat_projections (
    import_id uuid NOT NULL,
    projection_version text NOT NULL,
    payload_sha256 text NOT NULL,
    demo_sha256 text NOT NULL,
    semantic_profile text NOT NULL,
    analysis_version text NOT NULL,
    evidence_revision text NOT NULL,
    identity_bindings jsonb NOT NULL,
    facts jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT match_demo_stat_projections_bindings_shape_check CHECK (((jsonb_typeof(identity_bindings) = 'array'::text) AND (jsonb_array_length(identity_bindings) = 10))),
    CONSTRAINT match_demo_stat_projections_facts_shape_check CHECK (((jsonb_typeof(facts) = 'object'::text) AND (facts ? 'tournament'::text) AND (facts ? 'performance'::text))),
    CONSTRAINT match_demo_stat_projections_sha_shape_check CHECK (((payload_sha256 ~ '^[a-f0-9]{64}$'::text) AND (demo_sha256 ~ '^[a-f0-9]{64}$'::text)))
);


CREATE TABLE public.match_lineup_incidents (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    match_id uuid NOT NULL,
    entry_id uuid NOT NULL,
    actor_id text NOT NULL,
    reason text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


CREATE TABLE public.match_live_sessions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    match_id uuid NOT NULL,
    installation_id uuid NOT NULL,
    producer_instance_id text NOT NULL,
    live_session_id text NOT NULL,
    context_revision text NOT NULL,
    authority_revision integer NOT NULL,
    program_source_generation integer NOT NULL,
    map_epoch integer NOT NULL,
    last_reliable_seq integer DEFAULT '-1'::integer NOT NULL,
    last_reliable_event_at timestamp with time zone,
    opened_at timestamp with time zone DEFAULT now() NOT NULL,
    closed_at timestamp with time zone,
    close_reason text,
    identity_health text DEFAULT 'unknown'::text NOT NULL,
    lineup_health text DEFAULT 'unknown'::text NOT NULL,
    continuity_health text DEFAULT 'unknown'::text NOT NULL,
    auto_canonicalization_armed boolean DEFAULT false NOT NULL,
    manual_takeover_map_epoch integer,
    current_map_id uuid,
    map_execution_phase text DEFAULT 'waiting'::text NOT NULL,
    lease_expires_at timestamp with time zone DEFAULT (statement_timestamp() + '24:00:00'::interval) NOT NULL
);


CREATE TABLE public.match_maps (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    match_id uuid NOT NULL,
    map_order integer NOT NULL,
    map_name text NOT NULL,
    team_a_start_side public.side,
    score_a integer,
    score_b integer,
    completed_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    picked_by_entry_id uuid,
    started_at timestamp with time zone,
    provisional_players jsonb,
    CONSTRAINT match_maps_order_range CHECK (((map_order >= 1) AND (map_order <= 5))),
    CONSTRAINT match_maps_score_a_nonneg CHECK (((score_a IS NULL) OR (score_a >= 0))),
    CONSTRAINT match_maps_score_b_nonneg CHECK (((score_b IS NULL) OR (score_b >= 0))),
    CONSTRAINT match_maps_score_pair_complete CHECK ((((score_a IS NULL) AND (score_b IS NULL)) OR ((score_a IS NOT NULL) AND (score_b IS NOT NULL))))
);


CREATE TABLE public.match_mvp_votes (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    match_id uuid NOT NULL,
    player_user_id uuid,
    player_name text NOT NULL,
    voter_user_id uuid NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


CREATE TABLE public.match_player_stats (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    match_id uuid NOT NULL,
    map_id uuid NOT NULL,
    perfect_name text NOT NULL,
    user_id uuid,
    kills integer,
    deaths integer,
    assists integer,
    hs_percent integer,
    first_kills integer,
    multi_kills integer,
    clutches integer,
    adr real,
    rws real,
    rating_pro real,
    we real,
    verified_by_admin text,
    verified_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    first_deaths integer,
    trade_kills integer,
    kast_rounds integer,
    dak_import_id uuid
);


CREATE TABLE public.match_roster_players (
    roster_id uuid NOT NULL,
    is_starter boolean DEFAULT true NOT NULL,
    event_roster_member_id uuid NOT NULL,
    is_veto_representative boolean DEFAULT false NOT NULL,
    CONSTRAINT match_roster_players_veto_representative_is_starter_check CHECK (((NOT is_veto_representative) OR is_starter))
);


CREATE TABLE public.match_rosters (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    match_id uuid NOT NULL,
    submitted_by uuid,
    status public.match_roster_status DEFAULT 'submitted'::public.match_roster_status NOT NULL,
    locked_at timestamp with time zone DEFAULT now() NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    source public.match_roster_source DEFAULT 'participant'::public.match_roster_source NOT NULL,
    confirmed_at timestamp with time zone,
    confirmed_by text,
    entry_id uuid NOT NULL,
    CONSTRAINT match_rosters_confirmation_shape_check CHECK ((((status = 'submitted'::public.match_roster_status) AND (confirmed_at IS NULL) AND (confirmed_by IS NULL)) OR ((status = 'confirmed'::public.match_roster_status) AND (confirmed_at IS NOT NULL) AND (confirmed_by IS NOT NULL)))),
    CONSTRAINT match_rosters_metadata_shape_check CHECK ((((source = 'participant'::public.match_roster_source) AND (submitted_by IS NOT NULL)) OR ((source = ANY (ARRAY['admin_select'::public.match_roster_source, 'system_default'::public.match_roster_source])) AND (submitted_by IS NULL))))
);


CREATE TABLE public.match_round_facts (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    import_id uuid NOT NULL,
    round_seq integer NOT NULL,
    source_round_number integer NOT NULL,
    phase public.demo_round_phase NOT NULL,
    start_tick integer NOT NULL,
    freeze_end_tick integer NOT NULL,
    end_tick integer NOT NULL,
    team_a_side public.side NOT NULL,
    team_b_side public.side NOT NULL,
    team_a_score_before integer NOT NULL,
    team_b_score_before integer NOT NULL,
    team_a_economy public.demo_economy_type NOT NULL,
    team_b_economy public.demo_economy_type NOT NULL,
    winner_team_key text NOT NULL,
    winner_side public.side NOT NULL,
    end_reason text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT match_round_facts_nonnegative_ticks_check CHECK (((start_tick >= 0) AND (freeze_end_tick >= 0) AND (end_tick >= 0))),
    CONSTRAINT match_round_facts_positive_round_check CHECK (((round_seq > 0) AND (source_round_number > 0))),
    CONSTRAINT match_round_facts_winner_shape_check CHECK ((winner_team_key = ANY (ARRAY['teamA'::text, 'teamB'::text])))
);


CREATE TABLE public.match_time_proposals (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    match_id uuid NOT NULL,
    proposed_by uuid NOT NULL,
    force_assigned_by uuid,
    status text DEFAULT 'pending'::text NOT NULL,
    proposed_time timestamp with time zone NOT NULL,
    response_at timestamp with time zone,
    reject_reason text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    resolution public.match_time_resolution,
    proposed_by_entry_id uuid
);


CREATE TABLE public.match_veto_appeals (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    timeout_incident_id uuid NOT NULL,
    submitted_by uuid NOT NULL,
    reason text NOT NULL,
    status public.match_veto_appeal_status DEFAULT 'pending'::public.match_veto_appeal_status NOT NULL,
    resolution_scope public.match_veto_resolution_scope,
    resolved_by uuid,
    resolution_note text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    resolved_at timestamp with time zone,
    CONSTRAINT match_veto_appeals_reason_check CHECK ((length(btrim(reason)) > 0)),
    CONSTRAINT match_veto_appeals_resolution_shape_check CHECK ((((status = 'pending'::public.match_veto_appeal_status) AND (resolution_scope IS NULL) AND (resolved_by IS NULL) AND (resolved_at IS NULL)) OR ((status = ANY (ARRAY['accepted'::public.match_veto_appeal_status, 'rejected'::public.match_veto_appeal_status])) AND (resolution_scope IS NOT NULL) AND (resolved_by IS NOT NULL) AND (resolved_at IS NOT NULL)) OR (((status)::text = 'closed'::text) AND (resolution_scope IS NULL) AND (resolved_by IS NULL) AND (resolved_at IS NOT NULL) AND (resolution_note IS NOT NULL))))
);


CREATE TABLE public.match_veto_invalidations (
    match_id uuid NOT NULL,
    generation bigint DEFAULT 1 NOT NULL,
    published_generation bigint DEFAULT 0 NOT NULL,
    affected_facts jsonb DEFAULT '[]'::jsonb NOT NULL,
    last_transaction_id bigint NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT match_veto_invalidations_facts_check CHECK (((jsonb_typeof(affected_facts) = 'array'::text) AND (affected_facts <@ '["lineups", "appeals", "veto_step", "map_plan", "veto", "statistics"]'::jsonb) AND (jsonb_array_length(affected_facts) <= 6))),
    CONSTRAINT match_veto_invalidations_generation_check CHECK (((generation > 0) AND (published_generation >= 0) AND (published_generation <= generation)))
);


CREATE TABLE public.match_veto_sessions (
    match_id uuid NOT NULL,
    privileged_entry_id uuid,
    veto_team_a_entry_id uuid,
    entry_a_start_requested_at timestamp with time zone,
    entry_a_start_requested_by uuid,
    entry_b_start_requested_at timestamp with time zone,
    entry_b_start_requested_by uuid,
    map_pool_snapshot jsonb,
    started_at timestamp with time zone,
    completed_at timestamp with time zone,
    current_turn_key text,
    turn_started_at timestamp with time zone,
    turn_deadline_at timestamp with time zone,
    paused_at timestamp with time zone,
    paused_by uuid,
    pause_reason text,
    revision integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT match_veto_sessions_entry_a_request_shape_check CHECK (((entry_a_start_requested_at IS NULL) = (entry_a_start_requested_by IS NULL))),
    CONSTRAINT match_veto_sessions_entry_b_request_shape_check CHECK (((entry_b_start_requested_at IS NULL) = (entry_b_start_requested_by IS NULL))),
    CONSTRAINT match_veto_sessions_pause_shape_check CHECK ((((paused_at IS NULL) AND (paused_by IS NULL) AND (pause_reason IS NULL)) OR ((paused_at IS NOT NULL) AND (paused_by IS NOT NULL) AND (pause_reason IS NOT NULL)))),
    CONSTRAINT match_veto_sessions_revision_check CHECK ((revision >= 0))
);


CREATE TABLE public.match_veto_steps (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    match_id uuid NOT NULL,
    step_order integer NOT NULL,
    action_type text NOT NULL,
    map_name text NOT NULL,
    side public.side,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    entry_id uuid,
    source public.match_veto_step_source,
    actor_user_id uuid,
    client_request_id text,
    turn_key text,
    CONSTRAINT match_veto_steps_source_actor_shape_check CHECK (((source IS NULL) OR ((source = ANY (ARRAY['participant'::public.match_veto_step_source, 'admin'::public.match_veto_step_source])) AND (actor_user_id IS NOT NULL)) OR ((source = ANY (ARRAY['timeout'::public.match_veto_step_source, 'system'::public.match_veto_step_source])) AND (actor_user_id IS NULL))))
);


CREATE TABLE public.match_veto_timeout_incidents (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    match_id uuid NOT NULL,
    turn_key text NOT NULL,
    entry_id uuid,
    representative_user_id uuid,
    deadline_at timestamp with time zone NOT NULL,
    resolved_at timestamp with time zone NOT NULL,
    eligible_options jsonb NOT NULL,
    selected_options jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


CREATE TABLE public.matches (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    season_id uuid,
    stage text,
    round integer,
    format public.match_format DEFAULT 'bo1'::public.match_format NOT NULL,
    entry_round text,
    score_a integer,
    score_b integer,
    status public.match_status DEFAULT 'scheduled'::public.match_status NOT NULL,
    is_forfeit boolean DEFAULT false NOT NULL,
    bracket_node_id text,
    scheduled_at timestamp with time zone,
    completion_deadline timestamp with time zone,
    completed_at timestamp with time zone,
    mvp_winner_user_id uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    ownership public.match_ownership DEFAULT 'manual'::public.match_ownership NOT NULL,
    major_stage_run_id uuid,
    managed_key text,
    entry_a_id uuid,
    entry_b_id uuid,
    video_url text,
    qualification_run_id uuid,
    started_at timestamp with time zone,
    gameplay_started_at timestamp with time zone,
    execution_context jsonb,
    result_disposition text,
    test_config jsonb,
    recordings jsonb DEFAULT '[]'::jsonb NOT NULL,
    CONSTRAINT matches_entries_different CHECK ((entry_a_id <> entry_b_id)),
    CONSTRAINT matches_execution_context_shape CHECK ((((season_id IS NOT NULL) AND (entry_a_id IS NOT NULL) AND (entry_b_id IS NOT NULL) AND (stage IS NOT NULL) AND (execution_context IS NULL)) OR ((season_id IS NULL) AND (entry_a_id IS NULL) AND (entry_b_id IS NULL) AND (stage IS NULL) AND (execution_context IS NOT NULL) AND (major_stage_run_id IS NULL) AND (qualification_run_id IS NULL) AND (bracket_node_id IS NULL)))),
    CONSTRAINT matches_independent_result_shape CHECK (((season_id IS NOT NULL) OR (((status <> 'finished'::public.match_status) AND (result_disposition IS NULL) AND (score_a IS NULL) AND (score_b IS NULL)) OR ((status = 'finished'::public.match_status) AND (result_disposition IS NOT NULL))))),
    CONSTRAINT matches_managed_major_match_shape CHECK ((((ownership = 'manual'::public.match_ownership) AND (major_stage_run_id IS NULL) AND (managed_key IS NULL)) OR ((ownership = 'major_stage'::public.match_ownership) AND (major_stage_run_id IS NOT NULL) AND (managed_key IS NOT NULL)))),
    CONSTRAINT matches_qualification_match_shape CHECK (((qualification_run_id IS NULL) OR ((ownership = 'manual'::public.match_ownership) AND (stage = 'play-in'::text) AND (major_stage_run_id IS NULL) AND (managed_key IS NULL) AND (bracket_node_id IS NULL)))),
    CONSTRAINT matches_recordings_array CHECK ((jsonb_typeof(recordings) = 'array'::text)),
    CONSTRAINT matches_result_disposition_shape CHECK (((result_disposition IS NULL) OR ((result_disposition = ANY (ARRAY['pending'::text, 'recorded'::text, 'omitted'::text])) AND (status = 'finished'::public.match_status) AND (((result_disposition = 'recorded'::text) AND (score_a IS NOT NULL) AND (score_b IS NOT NULL)) OR ((result_disposition = ANY (ARRAY['pending'::text, 'omitted'::text])) AND (score_a IS NULL) AND (score_b IS NULL)))))),
    CONSTRAINT matches_score_a_nonneg CHECK (((score_a IS NULL) OR (score_a >= 0))),
    CONSTRAINT matches_score_b_nonneg CHECK (((score_b IS NULL) OR (score_b >= 0))),
    CONSTRAINT matches_score_pair_complete CHECK ((((score_a IS NULL) AND (score_b IS NULL)) OR ((score_a IS NOT NULL) AND (score_b IS NOT NULL)))),
    CONSTRAINT matches_series_score_shape CHECK ((((score_a IS NULL) AND (score_b IS NULL)) OR ((format = 'bo1'::public.match_format) AND (GREATEST(score_a, score_b) = 1) AND (LEAST(score_a, score_b) = 0)) OR ((format = 'bo3'::public.match_format) AND (GREATEST(score_a, score_b) = 2) AND ((LEAST(score_a, score_b) >= 0) AND (LEAST(score_a, score_b) <= 1))) OR ((format = 'bo5'::public.match_format) AND (GREATEST(score_a, score_b) = 3) AND ((LEAST(score_a, score_b) >= 0) AND (LEAST(score_a, score_b) <= 2))))),
    CONSTRAINT matches_test_shape CHECK (((test_config IS NULL) OR (((season_id IS NOT NULL) AND (stage = 'test'::text) AND (ownership = 'manual'::public.match_ownership) AND (major_stage_run_id IS NULL) AND (qualification_run_id IS NULL) AND (bracket_node_id IS NULL) AND (managed_key IS NULL) AND (jsonb_typeof(test_config) = 'object'::text) AND (jsonb_typeof((test_config -> 'mapPool'::text)) = 'array'::text) AND (jsonb_array_length((test_config -> 'mapPool'::text)) = 7) AND (jsonb_typeof((test_config -> 'operatorAId'::text)) = 'string'::text) AND (jsonb_typeof((test_config -> 'operatorBId'::text)) = 'string'::text) AND ((test_config ->> 'operatorAId'::text) <> (test_config ->> 'operatorBId'::text))) IS TRUE)))
);


CREATE TABLE public.mizar_claim_receipts (
    installation_id uuid NOT NULL,
    match_id uuid NOT NULL,
    request_id uuid NOT NULL,
    source_id uuid
);


CREATE TABLE public.mizar_installations (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    competition_id uuid NOT NULL,
    pairing_intent_id uuid NOT NULL,
    authorized_by_user_id uuid NOT NULL,
    credential_hash text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    last_seen_at timestamp with time zone,
    revoked_at timestamp with time zone
);


CREATE TABLE public.mizar_legacy_claim_fences (
    installation_id uuid NOT NULL,
    match_id uuid NOT NULL,
    producer_instance_id text NOT NULL,
    live_session_id text NOT NULL
);


CREATE TABLE public.mizar_pairing_intents (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    poll_token_hash text NOT NULL,
    status public.mizar_pairing_intent_status DEFAULT 'pending'::public.mizar_pairing_intent_status NOT NULL,
    competition_id uuid,
    authorized_by_user_id uuid,
    expires_at timestamp with time zone NOT NULL,
    authorized_at timestamp with time zone,
    delivered_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT mizar_pairing_intents_status_shape_check CHECK ((((status = 'pending'::public.mizar_pairing_intent_status) AND (competition_id IS NULL) AND (authorized_by_user_id IS NULL) AND (authorized_at IS NULL)) OR ((status = 'authorized'::public.mizar_pairing_intent_status) AND (competition_id IS NOT NULL) AND (authorized_by_user_id IS NOT NULL) AND (authorized_at IS NOT NULL)) OR (status = 'expired'::public.mizar_pairing_intent_status)))
);


CREATE TABLE public.mizar_reliable_receipts (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    session_id uuid NOT NULL,
    idempotency_key text NOT NULL,
    event_hash text NOT NULL,
    kind text NOT NULL,
    outcome text NOT NULL,
    accepted_at timestamp with time zone DEFAULT now() NOT NULL,
    parent_event_key text,
    map_end_scope jsonb
);


CREATE TABLE public.official_coverage_slots (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    season_id uuid NOT NULL,
    starts_at timestamp with time zone NOT NULL,
    ends_at timestamp with time zone NOT NULL,
    capacity integer NOT NULL,
    allocation_policy text DEFAULT 'first_confirmed'::text NOT NULL,
    note text,
    CONSTRAINT coverage_slot_window CHECK (((ends_at > starts_at) AND (capacity > 0)))
);


CREATE TABLE public.operator_scoreboard_receipts (
    actor_user_id uuid NOT NULL,
    operation_id uuid NOT NULL,
    map_id uuid NOT NULL,
    operation text NOT NULL,
    payload_digest text NOT NULL,
    base_version text NOT NULL,
    result_version text NOT NULL,
    result_count integer NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT operator_scoreboard_receipts_count_check CHECK ((result_count >= 0)),
    CONSTRAINT operator_scoreboard_receipts_digest_check CHECK (((payload_digest ~ '^[0-9a-f]{64}$'::text) AND (base_version ~ '^[0-9a-f]{64}$'::text) AND (result_version ~ '^[0-9a-f]{64}$'::text))),
    CONSTRAINT operator_scoreboard_receipts_operation_check CHECK ((operation = ANY (ARRAY['save'::text, 'clear'::text])))
);


CREATE TABLE public.post_event_adjudications (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    season_id uuid NOT NULL,
    client_request_id uuid NOT NULL,
    status public.adjudication_status DEFAULT 'active'::public.adjudication_status NOT NULL,
    kind public.adjudication_kind NOT NULL,
    target public.adjudication_target NOT NULL,
    impacts jsonb DEFAULT '[]'::jsonb NOT NULL,
    target_user_id uuid,
    target_match_id uuid,
    reason text NOT NULL,
    public_explanation text NOT NULL,
    internal_evidence text,
    created_by text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    revoked_by text,
    revoked_at timestamp with time zone,
    revocation_reason text,
    target_entry_id uuid,
    CONSTRAINT post_event_adjudications_impacts_array_check CHECK ((jsonb_typeof(impacts) = 'array'::text)),
    CONSTRAINT post_event_adjudications_revocation_check CHECK (((status = 'revoked'::public.adjudication_status) = (revoked_at IS NOT NULL))),
    CONSTRAINT post_event_adjudications_target_check CHECK ((((target = 'season'::public.adjudication_target) AND (target_entry_id IS NULL) AND (target_user_id IS NULL) AND (target_match_id IS NULL)) OR ((target = 'entry'::public.adjudication_target) AND (target_entry_id IS NOT NULL) AND (target_user_id IS NULL) AND (target_match_id IS NULL)) OR ((target = 'user'::public.adjudication_target) AND (target_entry_id IS NULL) AND (target_user_id IS NOT NULL) AND (target_match_id IS NULL)) OR ((target = 'match'::public.adjudication_target) AND (target_entry_id IS NULL) AND (target_user_id IS NULL) AND (target_match_id IS NOT NULL))))
);


CREATE TABLE public.post_match_reports (
    match_id uuid NOT NULL,
    submitted_by_user_id uuid NOT NULL,
    submitted_at timestamp with time zone DEFAULT now() NOT NULL
);


CREATE TABLE public.prediction_accounts (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    season_id uuid NOT NULL,
    user_id uuid NOT NULL,
    joined_at timestamp with time zone DEFAULT clock_timestamp() NOT NULL
);


CREATE TABLE public.prediction_contests (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    season_id uuid NOT NULL,
    stage_key text NOT NULL,
    kind text NOT NULL,
    stage_run_id uuid,
    entrants jsonb NOT NULL,
    deadline timestamp with time zone,
    locked_at timestamp with time zone,
    voided_at timestamp with time zone,
    void_reason text,
    created_at timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
    CONSTRAINT prediction_contest_kind CHECK ((kind = ANY (ARRAY['swiss'::text, 'single_elim'::text])))
);


CREATE TABLE public.prediction_jobs (
    season_id uuid NOT NULL,
    dirty boolean DEFAULT true NOT NULL,
    updated_at timestamp with time zone DEFAULT clock_timestamp() NOT NULL
);


CREATE TABLE public.prediction_judgements (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    contest_id uuid NOT NULL,
    fingerprint text NOT NULL,
    actual jsonb,
    created_at timestamp with time zone DEFAULT clock_timestamp() NOT NULL
);


CREATE TABLE public.prediction_ledger (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    season_id uuid NOT NULL,
    account_id uuid NOT NULL,
    amount bigint NOT NULL,
    profit bigint DEFAULT 0 NOT NULL,
    kind text NOT NULL,
    source text NOT NULL,
    created_at timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
    CONSTRAINT prediction_ledger_kind CHECK ((kind = ANY (ARRAY['initial'::text, 'stage'::text, 'participation'::text, 'stake'::text, 'settlement'::text, 'reversal'::text])))
);


CREATE TABLE public.prediction_market_options (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    market_id uuid NOT NULL,
    key text NOT NULL,
    label text NOT NULL,
    entry_id uuid,
    "position" integer NOT NULL
);


CREATE TABLE public.prediction_markets (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    season_id uuid NOT NULL,
    match_id uuid NOT NULL,
    resolver text NOT NULL,
    title text NOT NULL,
    subject jsonb NOT NULL,
    stage_key text NOT NULL,
    deadline timestamp with time zone NOT NULL,
    locked_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT clock_timestamp() NOT NULL
);


CREATE TABLE public.prediction_picks (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    season_id uuid NOT NULL,
    contest_id uuid NOT NULL,
    account_id uuid NOT NULL,
    version integer NOT NULL,
    request_id uuid NOT NULL,
    submitted boolean NOT NULL,
    pick jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
    CONSTRAINT prediction_pick_version CHECK ((version > 0))
);


CREATE TABLE public.prediction_programs (
    season_id uuid NOT NULL,
    rules jsonb NOT NULL,
    paused boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT clock_timestamp() NOT NULL
);


CREATE TABLE public.prediction_settlements (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    market_id uuid NOT NULL,
    fingerprint text NOT NULL,
    state text NOT NULL,
    winning_option_ids jsonb NOT NULL,
    fact_revision text NOT NULL,
    created_at timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
    CONSTRAINT prediction_settlement_state CHECK ((state = ANY (ARRAY['pending'::text, 'settled'::text, 'refunded'::text])))
);


CREATE TABLE public.prediction_stage_milestones (
    season_id uuid NOT NULL,
    stage_key text NOT NULL,
    opened_at timestamp with time zone NOT NULL
);


CREATE TABLE public.prediction_stakes (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    season_id uuid NOT NULL,
    market_id uuid NOT NULL,
    account_id uuid NOT NULL,
    option_id uuid NOT NULL,
    amount bigint NOT NULL,
    request_id uuid NOT NULL,
    created_at timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
    CONSTRAINT prediction_stake_positive CHECK ((amount > 0))
);


CREATE TABLE public.recruitment_intents (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    kind public.recruitment_intent_kind NOT NULL,
    team_id uuid,
    user_id uuid,
    positions public.cs2_role[] DEFAULT ARRAY[]::public.cs2_role[] NOT NULL,
    target_season_id uuid,
    note text,
    status public.recruitment_intent_status DEFAULT 'open'::public.recruitment_intent_status NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT recruitment_intents_owner_shape_check CHECK ((((kind = 'team_recruiting'::public.recruitment_intent_kind) AND (team_id IS NOT NULL) AND (user_id IS NULL)) OR ((kind = 'player_lft'::public.recruitment_intent_kind) AND (user_id IS NOT NULL) AND (team_id IS NULL))))
);


CREATE TABLE public.recruitment_interests (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    recruitment_intent_id uuid NOT NULL,
    user_id uuid NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


CREATE TABLE public.registration_drafts (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    season_id uuid NOT NULL,
    email text NOT NULL,
    payload json DEFAULT '{}'::json NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


CREATE TABLE public.scheduled_job_health (
    job_key text NOT NULL,
    last_primary_triggered_at timestamp with time zone,
    last_primary_endpoint_started_at timestamp with time zone,
    last_primary_endpoint_succeeded_at timestamp with time zone,
    last_watchdog_succeeded_at timestamp with time zone,
    last_manual_succeeded_at timestamp with time zone,
    last_business_transition_at timestamp with time zone,
    last_failure_at timestamp with time zone,
    last_failure_source text,
    last_failure_code text,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    last_primary_dispatch_requested_at timestamp with time zone
);


CREATE TABLE public.season_admin_grants (
    user_id uuid NOT NULL,
    season_id uuid NOT NULL,
    granted_at timestamp with time zone DEFAULT now() NOT NULL,
    granted_by_user_id uuid
);


CREATE TABLE public.season_contacts (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    season_id uuid NOT NULL,
    label text NOT NULL,
    public_name text,
    value text NOT NULL,
    href text,
    note text,
    sort_order integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


CREATE TABLE public.season_public_info (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    season_id uuid NOT NULL,
    rules_label text DEFAULT '赛事规则'::text NOT NULL,
    rules_href text DEFAULT '/rules'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


CREATE TABLE public.season_registrations (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    season_id uuid NOT NULL,
    player_type text DEFAULT 'enrolled'::text NOT NULL,
    primary_position text NOT NULL,
    secondary_position text NOT NULL,
    peak_rank text NOT NULL,
    peak_rank_season text NOT NULL,
    peak_rating real NOT NULL,
    peak_we real,
    current_season_peak_rank text NOT NULL,
    current_rating real NOT NULL,
    current_we real,
    screenshot_urls text[] DEFAULT '{}'::text[] NOT NULL,
    map_preferences jsonb DEFAULT '[]'::jsonb NOT NULL,
    gameplay_style text NOT NULL,
    competition_history text,
    highlight_video_url text,
    status public.registration_status DEFAULT 'pending'::public.registration_status NOT NULL,
    willing_to_be_captain boolean DEFAULT false NOT NULL,
    notes text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


CREATE TABLE public.seasons (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    slug text NOT NULL,
    name text NOT NULL,
    kind text NOT NULL,
    status public.season_status DEFAULT 'draft'::public.season_status NOT NULL,
    theme_color text,
    registration_mode public.registration_mode DEFAULT 'solo'::public.registration_mode NOT NULL,
    has_captain_voting boolean DEFAULT true NOT NULL,
    has_draft boolean DEFAULT true NOT NULL,
    stage_plan json DEFAULT '[]'::json NOT NULL,
    registration_config json DEFAULT '{}'::json NOT NULL,
    team_registration_config json DEFAULT '{}'::json NOT NULL,
    min_team_size integer DEFAULT 5 NOT NULL,
    max_team_size integer DEFAULT 9 NOT NULL,
    starter_count integer DEFAULT 5 NOT NULL,
    positions text[] DEFAULT ARRAY['igl'::text, 'awper'::text, 'opener'::text, 'closer'::text, 'anchor'::text] NOT NULL,
    registration_opens_at timestamp with time zone,
    registration_closes_at timestamp with time zone,
    end_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    affiliation_rules json DEFAULT '[]'::json NOT NULL,
    competition_template public.competition_template DEFAULT 'custom'::public.competition_template NOT NULL,
    registration_opened_at timestamp with time zone,
    roster_change_closes_at timestamp with time zone,
    has_community_awards boolean DEFAULT true NOT NULL,
    logo_url text
);


CREATE TABLE public.statistics_projection_repair_cursors (
    projection_version text NOT NULL,
    after_map_id uuid,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


CREATE TABLE public.steam_profiles (
    steam64 text NOT NULL,
    persona_name text NOT NULL,
    profile_url text NOT NULL,
    avatar_url text,
    fetched_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT steam_profiles_steam64_shape_check CHECK ((steam64 ~ '^[0-9]{17}$'::text))
);


CREATE TABLE public.stored_assets (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    kind text NOT NULL,
    visibility text NOT NULL,
    content_hash text NOT NULL,
    content_type text NOT NULL,
    bytes bytea NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT stored_assets_hash CHECK ((content_hash = encode(sha256(bytes), 'hex'::text))),
    CONSTRAINT stored_assets_image_type CHECK ((content_type = ANY (ARRAY['image/jpeg'::text, 'image/png'::text, 'image/webp'::text]))),
    CONSTRAINT stored_assets_size CHECK (((octet_length(bytes) >= 1) AND (octet_length(bytes) <=
CASE
    WHEN (kind = 'education-evidence'::text) THEN 5242880
    ELSE 1048576
END))),
    CONSTRAINT stored_assets_visibility CHECK ((((kind = 'team-logos'::text) AND (visibility = 'immutable'::text)) OR ((kind = 'season-public-assets'::text) AND (visibility = ANY (ARRAY['immutable'::text, 'revocable'::text]))) OR ((kind = 'education-evidence'::text) AND (visibility = 'private'::text))))
);


CREATE TABLE public.team_captain_changes (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    team_id uuid NOT NULL,
    from_user_id uuid,
    to_user_id uuid NOT NULL,
    changed_at timestamp with time zone DEFAULT now() NOT NULL,
    changed_by_actor_id text NOT NULL
);


CREATE TABLE public.team_invitations (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    team_id uuid NOT NULL,
    kind public.team_invitation_kind NOT NULL,
    invited_user_id uuid,
    token_hash text,
    status public.team_invitation_status DEFAULT 'pending'::public.team_invitation_status NOT NULL,
    invited_by_user_id uuid NOT NULL,
    responded_by_user_id uuid,
    expires_at timestamp with time zone NOT NULL,
    responded_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT team_invitations_kind_shape_check CHECK ((((kind = 'direct'::public.team_invitation_kind) AND (invited_user_id IS NOT NULL) AND (token_hash IS NULL)) OR ((kind = 'share_link'::public.team_invitation_kind) AND (invited_user_id IS NULL) AND (token_hash IS NOT NULL)))),
    CONSTRAINT team_invitations_response_shape_check CHECK ((((status = ANY (ARRAY['accepted'::public.team_invitation_status, 'declined'::public.team_invitation_status])) AND (responded_at IS NOT NULL) AND (responded_by_user_id IS NOT NULL)) OR ((status = ANY (ARRAY['pending'::public.team_invitation_status, 'revoked'::public.team_invitation_status, 'expired'::public.team_invitation_status])) AND (responded_at IS NULL) AND (responded_by_user_id IS NULL))))
);


CREATE TABLE public.team_memberships (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    team_id uuid NOT NULL,
    user_id uuid NOT NULL,
    status public.team_membership_status DEFAULT 'active'::public.team_membership_status NOT NULL,
    started_at timestamp with time zone DEFAULT now() NOT NULL,
    ended_at timestamp with time zone,
    ended_reason public.team_membership_end_reason,
    invited_by_user_id uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT team_memberships_period_shape_check CHECK ((((ended_at IS NULL) AND (ended_reason IS NULL) AND (status <> 'left'::public.team_membership_status)) OR ((ended_at IS NOT NULL) AND (ended_reason IS NOT NULL) AND (status = 'left'::public.team_membership_status))))
);


CREATE TABLE public.team_name_changes (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    team_id uuid NOT NULL,
    old_name text,
    new_name text NOT NULL,
    changed_at timestamp with time zone DEFAULT now() NOT NULL,
    changed_by_actor_id text NOT NULL
);


CREATE TABLE public.team_slug_aliases (
    slug text NOT NULL,
    team_id uuid NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


CREATE TABLE public.teams (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    slug text NOT NULL,
    name text NOT NULL,
    logo_url text,
    description text,
    status public.team_lifecycle DEFAULT 'active'::public.team_lifecycle NOT NULL,
    creator_user_id uuid NOT NULL,
    captain_user_id uuid NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    disbanded_at timestamp with time zone,
    disbanded_by text,
    CONSTRAINT teams_lifecycle_shape_check CHECK ((((status = 'active'::public.team_lifecycle) AND (disbanded_at IS NULL)) OR ((status = 'disbanded'::public.team_lifecycle) AND (disbanded_at IS NOT NULL))))
);


CREATE TABLE public.tournament_honors (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    season_id uuid NOT NULL,
    client_request_id uuid NOT NULL,
    honor_key text NOT NULL,
    type public.honor_type NOT NULL,
    label text NOT NULL,
    state public.honor_state DEFAULT 'valid'::public.honor_state NOT NULL,
    basis public.honor_basis NOT NULL,
    placement_from integer,
    placement_to integer,
    user_id uuid,
    source_final_result_id uuid,
    adjudication_id uuid,
    awarded_by text NOT NULL,
    awarded_at timestamp with time zone DEFAULT now() NOT NULL,
    revoked_by text,
    revoked_at timestamp with time zone,
    revocation_reason text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    entry_id uuid,
    CONSTRAINT tournament_honors_non_blank_key_check CHECK ((length(TRIM(BOTH FROM honor_key)) > 0)),
    CONSTRAINT tournament_honors_placement_check CHECK ((((type = 'placement'::public.honor_type) AND (placement_from IS NOT NULL) AND (placement_to IS NOT NULL) AND (placement_from > 0) AND (placement_to >= placement_from)) OR ((type <> 'placement'::public.honor_type) AND (placement_from IS NULL) AND (placement_to IS NULL)))),
    CONSTRAINT tournament_honors_recipient_check CHECK ((((state = ANY (ARRAY['valid'::public.honor_state, 'revoked'::public.honor_state])) AND ((((entry_id IS NOT NULL))::integer + ((user_id IS NOT NULL))::integer) = 1)) OR ((state = ANY (ARRAY['vacant'::public.honor_state, 'not_awarded'::public.honor_state])) AND (entry_id IS NULL) AND (user_id IS NULL)))),
    CONSTRAINT tournament_honors_revocation_check CHECK (((state = 'revoked'::public.honor_state) = (revoked_at IS NOT NULL)))
);


CREATE TABLE public.user_competitive_roles (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    role public.cs2_role NOT NULL,
    is_primary boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


CREATE TABLE public.user_gameplay_steam_ids (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    steam64 text NOT NULL,
    status public.gameplay_steam_identity_status DEFAULT 'active'::public.gameplay_steam_identity_status NOT NULL,
    provenance public.gameplay_steam_identity_provenance NOT NULL,
    source_import_id uuid,
    confirmed_by_user_id uuid NOT NULL,
    confirmed_at timestamp with time zone DEFAULT now() NOT NULL,
    reason text NOT NULL,
    retired_by_user_id uuid,
    retired_at timestamp with time zone,
    retired_reason text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT user_gameplay_steam_ids_status_shape_check CHECK ((((status = 'active'::public.gameplay_steam_identity_status) AND (retired_by_user_id IS NULL) AND (retired_at IS NULL) AND (retired_reason IS NULL)) OR ((status = 'retired'::public.gameplay_steam_identity_status) AND (retired_by_user_id IS NOT NULL) AND (retired_at IS NOT NULL) AND (length(TRIM(BOTH FROM retired_reason)) > 0)))),
    CONSTRAINT user_gameplay_steam_ids_steam64_shape_check CHECK ((steam64 ~ '^[0-9]{17}$'::text))
);


CREATE TABLE public.user_identities (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    kind public.user_identity_kind NOT NULL,
    provider text NOT NULL,
    provider_subject text NOT NULL,
    normalized_value text,
    verified_at timestamp with time zone,
    linked_at timestamp with time zone DEFAULT now() NOT NULL,
    provenance public.user_identity_link_provenance NOT NULL,
    status public.user_identity_status DEFAULT 'active'::public.user_identity_status NOT NULL,
    is_primary boolean DEFAULT false NOT NULL,
    retired_at timestamp with time zone,
    retired_reason text,
    CONSTRAINT user_identities_provider_non_blank_check CHECK ((length(TRIM(BOTH FROM provider)) > 0)),
    CONSTRAINT user_identities_status_shape_check CHECK ((((status = 'active'::public.user_identity_status) AND (retired_at IS NULL) AND (retired_reason IS NULL)) OR ((status <> 'active'::public.user_identity_status) AND (is_primary = false) AND (retired_at IS NOT NULL) AND (length(TRIM(BOTH FROM retired_reason)) > 0)))),
    CONSTRAINT user_identities_subject_non_blank_check CHECK ((length(TRIM(BOTH FROM provider_subject)) > 0))
);


CREATE TABLE public.user_map_preferences (
    user_id uuid NOT NULL,
    map_preferences jsonb DEFAULT '[]'::jsonb NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


CREATE TABLE public.user_merge_authorizations (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    initiating_user_id uuid NOT NULL,
    counterparty_user_id uuid NOT NULL,
    proven_identity_id uuid NOT NULL,
    status public.user_merge_authorization_status DEFAULT 'available'::public.user_merge_authorization_status NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    consumed_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT user_merge_authorizations_distinct_users_check CHECK ((initiating_user_id <> counterparty_user_id)),
    CONSTRAINT user_merge_authorizations_status_shape_check CHECK ((((status = 'available'::public.user_merge_authorization_status) AND (consumed_at IS NULL)) OR ((status <> 'available'::public.user_merge_authorization_status) AND (consumed_at IS NOT NULL))))
);


CREATE TABLE public.user_merge_ledger (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    canonical_user_id uuid NOT NULL,
    merged_user_id uuid NOT NULL,
    executed_by_user_id uuid NOT NULL,
    evidence_class public.user_merge_evidence_class NOT NULL,
    reason text NOT NULL,
    plan_fingerprint text NOT NULL,
    authorization_id uuid,
    domain_summary jsonb NOT NULL,
    merged_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT user_merge_ledger_distinct_users_check CHECK ((canonical_user_id <> merged_user_id)),
    CONSTRAINT user_merge_ledger_fingerprint_shape_check CHECK ((plan_fingerprint ~ '^[a-f0-9]{64}$'::text)),
    CONSTRAINT user_merge_ledger_reason_non_blank_check CHECK ((length(TRIM(BOTH FROM reason)) > 0))
);


CREATE TABLE public.user_sessions (
    user_id uuid NOT NULL,
    last_active_at timestamp with time zone DEFAULT now() NOT NULL
);


CREATE TABLE public.users (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    auth_id uuid,
    email text NOT NULL,
    role public.user_role DEFAULT 'user'::public.user_role NOT NULL,
    student_id text,
    qq text,
    perfect_name text,
    display_name text,
    steam64 text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    email_verified_at timestamp with time zone,
    email_verification_source public.email_verification_source,
    live_stream_url text,
    status public.user_status DEFAULT 'active'::public.user_status NOT NULL,
    merged_into_user_id uuid,
    merged_at timestamp with time zone,
    gameplay_style text,
    competition_history text,
    CONSTRAINT users_merge_shape_check CHECK ((((status = 'active'::public.user_status) AND (merged_into_user_id IS NULL) AND (merged_at IS NULL)) OR ((status = 'merged'::public.user_status) AND (merged_into_user_id IS NOT NULL) AND (merged_into_user_id <> id) AND (merged_at IS NOT NULL)))),
    CONSTRAINT users_steam64_shape_check CHECK (((steam64 IS NULL) OR (steam64 ~ '^[0-9]{17}$'::text)))
);

INSERT INTO public.competitive_platforms (key, display_name, created_at, updated_at, rating_label) VALUES
	('perfect_world', '完美世界竞技平台', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09', 'Rating Pro'),
	('fivee', '5E', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09', 'Rating+');


INSERT INTO public.competitive_platform_ranks (id, platform_key, rank_key, label, sort_order, created_at, updated_at, star_min, star_max) VALUES
	('674b698e-d385-4fde-8385-16b6355d0fc9', 'perfect_world', 'D', 'D', 0, '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09', NULL, NULL),
	('3e8fc5b6-51ed-4f7c-8864-20c5313a5aa4', 'perfect_world', 'C', 'C', 1, '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09', NULL, NULL),
	('aefe6fb6-2565-4a07-97d6-fa19c52c5043', 'perfect_world', 'C+', 'C+', 2, '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09', NULL, NULL),
	('0f1468a9-cb56-4abc-9f3c-f6dc691bf289', 'perfect_world', 'C++', 'C++', 3, '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09', NULL, NULL),
	('155df484-90e9-4504-8623-f41cf4ac847b', 'perfect_world', 'B', 'B', 4, '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09', NULL, NULL),
	('0c42cc4b-9237-4c8e-bd0f-ad7cb073c3a4', 'perfect_world', 'B+', 'B+', 5, '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09', NULL, NULL),
	('a303dc06-717e-404d-af8d-c9fce243ea6e', 'perfect_world', 'B++', 'B++', 6, '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09', NULL, NULL),
	('69e3da75-0d7a-47fd-80d1-5912fee726a6', 'perfect_world', 'A', 'A', 7, '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09', NULL, NULL),
	('3b4b4238-4f82-45ba-9d2e-ede84ab82285', 'perfect_world', 'A+', 'A+', 8, '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09', NULL, NULL),
	('ea5a5912-382f-4149-b436-8a3f2c90f662', 'perfect_world', 'A++', 'A++', 9, '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09', NULL, NULL),
	('98e92a70-797b-4cd2-8fc6-50de0ae60bdb', 'perfect_world', '青铜S', '青铜S', 10, '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09', 0, 9),
	('1bf30066-e669-4ef6-9310-f56dbae6640a', 'perfect_world', '黄金S', '黄金S', 11, '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09', 10, 24),
	('b435db0a-6341-44f3-8a46-9bbda59b8f8c', 'perfect_world', '钻石S', '钻石S', 12, '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09', 25, 49),
	('dced1a83-667d-4b75-9017-3bb648ddc521', 'perfect_world', '魔王S', '魔王S', 13, '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09', 50, NULL),
	('7caa788d-d9de-46c9-a2c5-b8ab95e4f7ae', 'fivee', 'D', 'D', 0, '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09', NULL, NULL),
	('49dbf09d-66c8-4e2e-a8c4-bbd4be84dda4', 'fivee', 'C', 'C', 1, '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09', NULL, NULL),
	('a58a2c92-4e24-4e4c-a990-c146ca9e371a', 'fivee', 'C+', 'C+', 2, '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09', NULL, NULL),
	('094b03ee-4d03-4bb5-a756-2f5476f6e2d2', 'fivee', 'C++', 'C++', 3, '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09', NULL, NULL),
	('f977738d-15eb-4f89-b6c6-109d06e01fb1', 'fivee', 'B', 'B', 4, '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09', NULL, NULL),
	('d0bcbdc1-fa43-4997-ad40-e91b7888e848', 'fivee', 'B+', 'B+', 5, '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09', NULL, NULL),
	('89b06cf7-453a-424c-9921-871990f312a2', 'fivee', 'B++', 'B++', 6, '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09', NULL, NULL),
	('7d953053-0834-40ca-b293-3e945151aec2', 'fivee', 'A', 'A', 7, '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09', NULL, NULL),
	('5d41247b-d911-44ed-84f2-c88b1332bd39', 'fivee', 'A+', 'A+', 8, '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09', NULL, NULL),
	('007fc4df-447c-4640-b9af-3c03add3f924', 'fivee', 'A++', 'A++', 9, '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09', NULL, NULL),
	('94ab58c7-fc42-42a8-b0e1-83b060a7bbba', 'fivee', 'S', 'S', 10, '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09', 0, 19),
	('277fb391-9bb2-46ff-ac84-c890d5a90b18', 'fivee', 'SS', 'SS', 11, '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09', 20, 39),
	('fe9edb43-1154-496a-bc7e-7c0233c45181', 'fivee', 'SSS', 'SSS', 12, '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09', 40, NULL);


INSERT INTO public.competitive_platform_seasons (id, platform, season_key, label, active, created_at, updated_at, sort_order, is_current) VALUES
	('4dd8d08d-f6fd-4e70-86fd-6601274d1c07', 'perfect_world', '2026s1', '2026S1', true, '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09', 202601, false),
	('6b304377-db5b-4e06-af00-e9bc8f3251f3', 'perfect_world', '2026s2', '2026S2', true, '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09', 202602, true),
	('9bb06a01-2632-4337-9f43-f453f0339087', 'fivee', '2026s3', '2026S3', true, '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09', 202603, false),
	('8c47050e-3593-457a-981b-75a60b08040c', 'fivee', '2026s4', '2026S4', true, '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09', 202604, true);


INSERT INTO public.conversion_policies (id, source_platform, target_platform, version, status, mapping, is_current, approved_at, approved_by, created_at, updated_at, source_note, rationale, change_summary, internal_note) VALUES
	('f1042262-c86c-427c-8712-c84b60a3fe4f', 'fivee', 'perfect_world', '2026.09', 'approved', '{"starSegments": [{"maxStar": 5, "minStar": 0, "slopeDen": 1, "slopeNum": 0, "targetRank": "A++", "targetStarFloor": null}, {"maxStar": 12, "minStar": 6, "slopeDen": 6, "slopeNum": 9, "targetRank": "青铜S", "targetStarFloor": 0}, {"maxStar": 25, "minStar": 13, "slopeDen": 12, "slopeNum": 14, "targetRank": "黄金S", "targetStarFloor": 10}, {"maxStar": 45, "minStar": 26, "slopeDen": 19, "slopeNum": 24, "targetRank": "钻石S", "targetStarFloor": 25}, {"maxStar": null, "minStar": 46, "slopeDen": 1, "slopeNum": 1, "targetRank": "魔王S", "targetStarFloor": 50}], "belowSRankMap": {"A": "B++", "B": "B", "C": "C", "D": "D", "A+": "A", "B+": "B", "C+": "C+", "A++": "A+", "B++": "B+", "C++": "C++"}, "relativeSeasonAlignment": true}', true, '2026-12-05 14:36:58.703002+09', NULL, '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09', '2026 NJU Major 赛委会确认的 5E → Perfect World 等效换算标准。', '将 5E 竞技事实转换到 Perfect World 等效尺度，供赛事冻结后的跨平台竞技证据比较使用。', '首个正式版本。', NULL);


INSERT INTO public.institutions (id, moe_institution_code, name, province, education_level, category, source, source_version, created_at, updated_at) VALUES
	('6eb6c15a-1cc9-576f-ae04-3c822afdf2f2', '4111010001', '北京大学', '北京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('8d903ee4-5d5d-5627-bc6e-9b8172ba4ad3', '4111010002', '中国人民大学', '北京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('129a1a2e-09b6-53ef-bc9a-5a2d10b4d5ce', '4111010003', '清华大学', '北京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('5b0c2f4f-6ec6-5d8b-9f28-d1173d9ce0a2', '4111010004', '北京交通大学', '北京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('4bb9e170-30e4-599e-8642-b8321c746058', '4111010005', '北京工业大学', '北京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1daca8b2-8c5a-5b86-b6b1-9236635c4322', '4111010006', '北京航空航天大学', '北京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c08d7acc-edee-5a8f-8ae8-766eb7996dbd', '4111010007', '北京理工大学', '北京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('40db5012-6a22-5497-922d-d32ed5071a4c', '4111010008', '北京科技大学', '北京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('087243c7-b955-51c8-be73-7b3b6ede5675', '4111010009', '北方工业大学', '北京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('de3c3cc8-a80e-554b-9c4c-e5105b8ee6e2', '4111010010', '北京化工大学', '北京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('21647f68-bd6e-5c0d-bde1-882f8d9276a9', '4111010011', '北京工商大学', '北京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d50dee18-5135-5aaa-861d-c53123ed002a', '4111010012', '北京服装学院', '北京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1d936b1a-cbff-55e6-86da-d0121d5d93ff', '4111010013', '北京邮电大学', '北京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('bcfd562e-a6b6-5b85-852c-cd261458a003', '4111010015', '北京印刷学院', '北京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('8e1162a6-26ba-53d9-a97c-896212228323', '4111010016', '北京建筑大学', '北京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('40a846c3-9d33-5e69-a90a-3503bd071715', '4111010017', '北京石油化工学院', '北京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('9ca66db9-5bb2-592d-8ada-810eb0a03afb', '4111010018', '北京电子科技学院', '北京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('833e8a0e-f7d1-554c-89cd-7734c1f5f35c', '4111010019', '中国农业大学', '北京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f2c5ca58-e66c-510b-bec1-eea26c720435', '4111010020', '北京农学院', '北京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e2a8333e-ab6f-53e7-a5c8-19c1228258a1', '4111010022', '北京林业大学', '北京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('21e09c39-b8b2-5327-a889-4b2d1e0d5b2a', '4111010023', '北京协和医学院', '北京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7f325245-5633-5864-9e33-e6d46f5ed77c', '4111010025', '首都医科大学', '北京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b7d2ce79-bbf9-5c56-9ffd-431378521e1f', '4111010026', '北京中医药大学', '北京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('9cebe116-dcee-5f29-8ae4-adb27d58d303', '4111010027', '北京师范大学', '北京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('cfa55215-b291-5930-9f38-c029c4cfd1a8', '4111010028', '首都师范大学', '北京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('eeb0c76b-b138-57b4-9b18-552a21d5439d', '4111010029', '首都体育学院', '北京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a416dc9b-c571-5b5b-bbc0-411b65451679', '4111010030', '北京外国语大学', '北京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b9d6f385-fea5-5edd-8833-46152cbec986', '4111010031', '北京第二外国语学院', '北京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('fe12b9ce-4269-5752-9057-2fb61e7a08aa', '4111010032', '北京语言大学', '北京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('49232e9a-c1b9-5637-ba39-3bf2b4d92f01', '4111010033', '中国传媒大学', '北京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('febdbde7-a5b1-59c3-bd70-ef584633b59a', '4111010034', '中央财经大学', '北京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c23355f4-4e0e-5981-aafd-422bbfbe11cf', '4111010036', '对外经济贸易大学', '北京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('3e4c6a28-e8a9-57a3-abb1-43cc986699a6', '4111010037', '北京物资学院', '北京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('57e3fe63-17cf-554d-a048-9b5eace48ffc', '4111010038', '首都经济贸易大学', '北京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('27a5315d-fb48-5ac4-88ea-5810cf4d6eaa', '4111010039', '中国消防救援学院', '北京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7bb21a17-de8c-5b69-9d46-c8ae8ab5004a', '4111010040', '外交学院', '北京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c8b48995-f92f-578c-af11-8729b3e6b1c9', '4111010041', '中国人民公安大学', '北京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('eeb60bf3-e70c-5ce7-9b34-eee6c747387b', '4111010042', '国际关系学院', '北京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1b3155b0-ee4d-5c21-9496-3da84f7f5d2f', '4111010043', '北京体育大学', '北京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('da3cd6dd-d6c3-59f0-9c1f-dbdf9ecd4a09', '4111010045', '中央音乐学院', '北京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('9bcee313-d067-512c-b1d9-f911f03b224b', '4111010046', '中国音乐学院', '北京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b25a7cc0-5921-5215-aa03-12f18b4346c8', '4111010047', '中央美术学院', '北京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('2f72a180-a653-5c3e-b17a-1b7743bd2bfc', '4111010048', '中央戏剧学院', '北京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7ecdc260-fea6-5d0b-b307-79ca3084c3a9', '4111010049', '中国戏曲学院', '北京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('cf098a57-11ce-5967-8ea6-92ede4e5fa37', '4111010050', '北京电影学院', '北京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a045ce96-a7e0-5de9-949c-1a1ba3adf6bd', '4111010051', '北京舞蹈学院', '北京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a3876748-a404-5a50-9e63-b928df11532f', '4111010052', '中央民族大学', '北京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('766dcb54-7fd3-5834-9dd6-74aad01d9c71', '4111010053', '中国政法大学', '北京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('2c38b9d3-8c6d-51e0-961d-a2b9fc463dfb', '4111010054', '华北电力大学', '北京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e96bbbc5-b892-5acc-b138-f0802b5368f3', '4111011149', '中华女子学院', '北京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('471650d6-7191-57ac-a491-31a309567c91', '4111011232', '北京信息科技大学', '北京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7df195a4-321e-5932-afa2-5e5503b1943e', '4111011413', '中国矿业大学（北京）', '北京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b76627ad-a103-5e82-9488-7beeef8adb27', '4111011414', '中国石油大学（北京）', '北京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('3a3f5a78-e6e7-52ed-bf89-460d21a00747', '4111011415', '中国地质大学（北京）', '北京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b70045b5-8e40-55ef-9547-3ff4d9ca718a', '4111011417', '北京联合大学', '北京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e62dae40-67ef-588f-b24a-f969b8620d78', '4111011418', '北京城市学院', '北京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('05e37113-54ae-51b6-bf0a-f0dbad55b40a', '4111011625', '中国青年政治学院', '北京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('5f62abca-0f72-5ac2-b808-80b5e6100567', '4111011831', '首钢工学院', '北京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('95e20346-a384-55f0-a4a7-2da9164b6915', '4111012453', '中国劳动关系学院', '北京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c873d1e4-34b2-5f8b-83bf-c6b9e11f524e', '4111013629', '首都师范大学科德学院', '北京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a834a7a8-dd47-5161-ae5e-ef0f839fcd1f', '4111013630', '北京金融科技学院', '北京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('cbd34478-39e9-5dd1-aa47-65ae71d8b828', '4111013901', '北京邮电大学世纪学院', '北京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d6d6de7a-d7b5-5408-bcd7-55d658b756cd', '4111013904', '北京工业大学耿丹学院', '北京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('545c1569-d228-5181-bc94-da47ad89a773', '4111014019', '北京警察学院', '北京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('0215fa21-eb17-5129-ae68-63c9aebff48d', '4111014201', '北京第二外国语学院中瑞酒店管理学院', '北京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('9e271c0d-dddd-5a49-87ec-e19b1cd70cb0', '4111014430', '中国科学院大学', '北京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('8fccb638-3b61-53c1-8531-37542e129de5', '4111014596', '中国社会科学院大学', '北京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('2e41785d-b4a0-5c16-9e5c-c0494b7b8210', '4111014139', '民政职业大学', '北京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('72610d6c-f2dc-5e53-bb4b-94df2c261f97', '4111010858', '北京科技职业大学', '北京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e1adfb4e-23e3-566e-b90a-1c3a60d8f79a', '4111010853', '北京工业职业技术学院', '北京市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('77350a7f-2613-5de1-95cc-c33bc0b17d8c', '4111010857', '北京信息职业技术学院', '北京市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('4932a062-ba2d-59ff-a3e6-6ee025684bea', '4111011090', '北京京北职业技术学院', '北京市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('caf7cd8d-b201-5d79-b42a-a6992f8112ea', '4111011092', '北京交通职业技术学院', '北京市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('652f5b51-c570-5c63-abc2-e59aaa426b02', '4111011626', '北京青年政治学院', '北京市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('04daeda2-02aa-58ba-8cec-dd1d7db087af', '4111012448', '北京农业职业学院', '北京市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('626d8eea-db55-5d81-be7e-b3c2b8f89b8e', '4111012451', '北京政法职业学院', '北京市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('0d986d38-d7f2-5929-9ef3-3c54e885367a', '4111012561', '北京财贸职业学院', '北京市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a55a9d66-7f6a-5de2-9931-d7869796d8a5', '4111012564', '北京北大方正软件职业技术学院', '北京市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('25a96342-f075-5e05-b17f-11656e538939', '4111012565', '北京经贸职业学院', '北京市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('342b597d-92c4-54ac-9cb1-e12add01f967', '4111012566', '北京经济技术职业学院', '北京市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f9efe848-7de4-56a5-acac-38976f2f793e', '4111012567', '北京戏曲艺术职业学院', '北京市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('cd59980b-7202-5cc0-9b14-0c54d96fc865', '4111012568', '北京汇佳职业学院', '北京市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('9f13b82b-5cf0-5dbd-9d2c-8d73e054de86', '4111012733', '北京科技经营管理学院', '北京市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('4834a854-c71c-537b-9103-6e269f5a17f0', '4111013703', '北京科技职业学院', '北京市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('8df9b4e1-1887-5ec3-aea9-3c85dde26824', '4111013728', '北京培黎职业学院', '北京市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('36fe4660-3398-5f23-93e3-205b4902a253', '4111014073', '北京经济管理职业学院', '北京市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e829f9c4-f0b2-5845-b489-016e699d7525', '4111014075', '北京劳动保障职业学院', '北京市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('2d964b7c-8e24-58df-965f-bc311a276d53', '4111014140', '北京艺术传媒职业学院', '北京市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('aecdc9f2-ac5c-5d15-a58f-95d0c0189c78', '4111014215', '北京体育职业学院', '北京市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('9bb44c8e-ab47-51ce-b005-bd24d3003c1e', '4111014279', '北京交通运输职业学院', '北京市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d6f489de-b937-5371-a436-6e6e906e91be', '4111014395', '北京卫生职业学院', '北京市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7ff3f279-4cdc-51e3-87bc-8411d017c1ba', '4111014588', '北京网络职业学院', '北京市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c37190e8-8c35-557d-a56c-feb01ec3fee6', '4112010055', '南开大学', '天津市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('8b7659a2-6631-538a-869c-5e65d73d30e9', '4112010056', '天津大学', '天津市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d9e6fd7d-b0c2-5846-ba4c-671891bdfc06', '4112010057', '天津科技大学', '天津市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('27fb40c2-3a46-5be4-b082-4ff397eb23a7', '4112010058', '天津工业大学', '天津市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a901961f-a18f-5144-92b5-e6b7d65e844b', '4112010059', '中国民航大学', '天津市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('bad7f46e-b663-520e-b4ec-9b0012f572a2', '4112010060', '天津理工大学', '天津市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('932807c8-dcbe-53e2-aef5-2fd2577e9e54', '4112010061', '天津农学院', '天津市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('53146863-15e3-530f-a8b7-c1321ce3fc92', '4112010062', '天津医科大学', '天津市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f86a48cf-3265-556e-8008-cd28e94b236c', '4112010063', '天津中医药大学', '天津市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f9c37e37-2006-5dc3-9279-359d92b78226', '4112010065', '天津师范大学', '天津市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1a6b75e1-7142-5116-bdd8-a51abca2b8eb', '4112010066', '天津职业技术师范大学', '天津市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('3d1909ec-cc24-5d32-aa97-09cd4853057c', '4112010068', '天津外国语大学', '天津市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('efdf116f-9a4a-5b78-984e-1f1a22a34c46', '4112010069', '天津商业大学', '天津市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('190477fc-d133-5964-a382-e37e519e0ccf', '4112010070', '天津财经大学', '天津市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('190955e4-f370-5527-a460-1dc09ad44ae9', '4112010071', '天津体育学院', '天津市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c427d712-ae91-54dd-be6b-9de054adee2f', '4112010072', '天津音乐学院', '天津市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a284b01b-fac6-5da2-bead-279142356dda', '4112010073', '天津美术学院', '天津市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b1ae969b-b9d2-522a-8a32-cafc0b180dec', '4112010792', '天津城建大学', '天津市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b2f30554-8450-552b-8909-c0551aeb46a4', '4112010859', '天津天狮学院', '天津市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b4dedc96-41fd-5a4d-b8b9-1294f9604948', '4112012105', '天津中德应用技术大学', '天津市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ef54d046-f7e8-5f1d-9a37-1fe71c42b876', '4112013658', '天津外国语大学滨海外事学院', '天津市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('497c0635-f7f4-53a6-b55c-34f3e818cc84', '4112013659', '天津传媒学院', '天津市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('fa8dee5a-b8e7-56d7-9088-3cb022448f62', '4112013660', '天津商业大学宝德学院', '天津市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b874d2e9-bab0-52df-bee6-6b2ef7958e6c', '4112013661', '天津医科大学临床医学院', '天津市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('021c9215-f026-568c-839d-c49aba73875b', '4112013663', '南开大学滨海学院', '天津市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('52271a89-feef-5c73-ab76-623c691a3289', '4112013896', '天津师范大学津沽学院', '天津市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f62317b4-263d-5ad5-8db1-80214f6c03a0', '4112013897', '天津理工大学中环信息学院', '天津市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('54c08253-4457-5248-82a3-1b073485126c', '4112013898', '北京科技大学天津学院', '天津市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f8b6e221-c9ef-5497-974a-e0f4cde1f15f', '4112014038', '天津仁爱学院', '天津市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('306fd833-b741-5d82-9303-f8e551611652', '4112014087', '天津财经大学珠江学院', '天津市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e72e19cc-bc75-57cb-9466-346564ed9f35', '4112012723', '天津警察学院', '天津市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1327997b-3319-5a4f-a90e-66052f1e1f5a', '4112011032', '天津职业大学', '天津市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('469749ff-56d2-5478-a784-4f28666265d7', '4112012484', '天津滨海职业学院', '天津市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('9e1b3e56-39ea-5314-ab24-318ff9250739', '4112012487', '天津工程职业技术学院', '天津市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e86dc6ea-d754-5511-a919-6575b569280f', '4112012719', '天津渤海职业技术学院', '天津市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('684430b1-2b69-5220-83c8-3644dfd3c5fd', '4112012720', '天津电子信息职业技术学院', '天津市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('587a9d3b-fb49-5059-81c7-f13e7f0d36ee', '4112012721', '天津机电职业技术学院', '天津市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c4fee581-a710-5b74-a9be-7b585cd3edd6', '4112012722', '天津现代职业技术学院', '天津市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d2aece50-1f06-5074-a2bc-1c6741d24dd2', '4112012732', '天津轻工职业技术学院', '天津市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('6b87b9b2-f25c-558c-8c4f-78f1f01fa0a0', '4112012788', '天津商务职业学院', '天津市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('222c5fd3-45bc-5473-b33d-b2b5b9e03904', '4112012803', '天津国土资源和房屋职业学院', '天津市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('2e2d722a-edb6-5ddf-b288-306a465cc840', '4112012880', '天津医学高等专科学校', '天津市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('70dea7bd-9c33-5fc6-b2c6-04ce6445e216', '4112012881', '天津开发区职业技术学院', '天津市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('9cfaff17-d7b2-5bbb-8926-cfaeae9151e5', '4112012882', '天津艺术职业学院', '天津市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('0bcaa3e8-2f3b-51ce-82b1-beadd5c3d3ae', '4112012883', '天津交通职业学院', '天津市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('9cd32fd6-9939-5e12-a230-c76322f4e07a', '4112013700', '天津工业职业学院', '天津市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('fa453959-e951-55fd-8c17-291be2570323', '4112013701', '天津石油职业技术学院', '天津市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7f974c51-8abf-5f8d-8ee8-a6f0ff44e3b3', '4112013702', '天津城市职业学院', '天津市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('61bf76d1-1c7c-558a-8817-47b344b6768e', '4112013863', '天津铁道职业技术学院', '天津市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f3fbcb43-beb4-53fc-86ca-adaaeda29093', '4112013911', '天津工艺美术职业学院', '天津市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('5b4eb9b6-d98a-5c18-bc73-8609582fd327', '4112014020', '天津城市建设管理职业技术学院', '天津市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('aa402923-f5e8-5c5d-be04-e8e8570d34d8', '4112014021', '天津生物工程职业技术学院', '天津市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c2f5aea7-22db-5643-9d0f-ee863a1a2b16', '4112014022', '天津海运职业学院', '天津市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('2563f812-18de-5a0d-b6a1-02015062bdb7', '4112014102', '天津广播影视职业学院', '天津市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('52a78400-e5f1-559c-904e-38ee7119d525', '4112014599', '天津体育职业学院', '天津市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e7d27273-5f75-5820-a1b7-f93214fd4912', '4112014600', '天津滨海汽车工程职业学院', '天津市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('24b3ad95-b51d-5820-89a3-719dfc71001d', '4113010075', '河北大学', '保定市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('deb9c9e3-eefb-5cdb-b3e7-c4462198a387', '4113010076', '河北工程大学', '邯郸市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('20de27cc-dd51-57e6-aa60-979310dacf40', '4113010077', '河北地质大学', '石家庄市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f757287f-3564-51ef-b01d-c5b789978f7a', '4113010080', '河北工业大学', '天津市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('29b79351-b9d6-5f6b-993e-da3d344dc2da', '4113010081', '华北理工大学', '唐山市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e5e1986b-16a2-59a8-a61f-e30dfcf76cb0', '4113010082', '河北科技大学', '石家庄市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a6fa20fc-bf90-52b3-9d9c-ee74538f596d', '4113010084', '河北建筑工程学院', '张家口市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('34a62e2c-50ca-553f-867e-1aa25d655360', '4113010085', '河北水利电力学院', '沧州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b0d9c634-9866-55a2-bc7a-c41d9d66a9a0', '4113010086', '河北农业大学', '保定市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('8a6599a3-74a1-5cf8-9fca-fd564a2fa3d7', '4113010089', '河北医科大学', '石家庄市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('548c3433-83c4-5f73-aa29-185fb8c226b2', '4113010092', '河北北方学院', '张家口市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d4c7030f-75f8-52f8-89b0-275024f6085c', '4113010093', '承德医学院', '承德市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('42e27403-8ee0-529c-8b54-52c9e50a33e2', '4113010094', '河北师范大学', '石家庄市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('450a771e-e523-51bf-b72a-b46d769035e2', '4113010096', '保定学院', '保定市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e1d71249-a222-5f56-9d22-e4dd194d4699', '4113010098', '河北民族师范学院', '承德市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1fcab670-e8cf-524e-8953-ef36528e6306', '4113010099', '唐山师范学院', '唐山市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('fd673964-a066-538c-9a87-1b8721f935c7', '4113010100', '廊坊师范学院', '廊坊市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7d8e21e8-85ce-5a0d-bb92-af9e0dac58af', '4113010101', '衡水学院', '衡水市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('6120fba7-c89e-56df-bd64-9c442beacadc', '4113010102', '石家庄学院', '石家庄市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('35c4f264-a8e1-583b-ab0a-b91676bc6edf', '4113010103', '邯郸学院', '邯郸市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('fe0b9074-59a3-53d0-9b20-6a23b49d770d', '4113010104', '邢台学院', '邢台市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('475268b9-fb08-5eac-a3db-152bbf8b5a3f', '4113010105', '沧州师范学院', '沧州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f11fc7b4-757e-5887-9110-cfd5f627a52e', '4113010107', '石家庄铁道大学', '石家庄市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e55a5a68-56d1-5acf-aeac-daaf97b6c092', '4113010216', '燕山大学', '秦皇岛市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('306e6b7c-0d02-53d2-9f84-8aa42f8a3367', '4113010798', '河北科技师范学院', '秦皇岛市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('3814225e-ebb2-53b8-be0c-6f7e5f2b39dd', '4113011033', '唐山学院', '唐山市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7e1f1440-f86d-5ac0-a7d3-0f203a12b61b', '4113011104', '应急管理大学', '廊坊市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('5a7586db-1451-53da-99db-8423f1fac28c', '4113011105', '中国人民警察大学', '廊坊市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('39155f2a-ae47-5b18-80df-dc7a9feaed1c', '4113011236', '河北体育学院', '石家庄市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ec2d6e49-bb86-5f3c-b373-2a17f3f45161', '4113011420', '河北金融学院', '保定市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ffb7e62f-c476-58d6-8c1a-a99e63d217b6', '4113011629', '北华航天工业学院', '廊坊市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7e9913b7-8d51-5009-8f74-eff90ea3e0be', '4113011832', '河北经贸大学', '石家庄市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1b0535fb-596c-5b54-9971-05d44ae06d99', '4113011903', '中央司法警官学院', '保定市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('9f11a4af-f9a6-5a33-af88-ca5c25150bde', '4113012784', '河北传媒学院', '石家庄市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b9f389e5-ae50-5fc7-bfda-037c7f268005', '4113012796', '河北工程技术学院', '石家庄市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b7c3e7c4-9797-5846-b273-51f3141247b5', '4113013075', '河北美术学院', '石家庄市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('0b8cae5d-02fd-5f5c-978d-415ea7edca32', '4113013391', '河北科技学院', '保定市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('0e8ff809-5163-5004-8154-b0bc2615a701', '4113013402', '河北外国语学院', '石家庄市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b1f3a2bf-5d0f-5020-9e7c-10d2bcbb4009', '4113013404', '河北大学工商学院', '保定市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d86007ff-1470-5c3e-b9b6-1483f086f859', '4113013408', '华北理工大学轻工学院', '唐山市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('285be171-758a-5a9d-b916-02dbbd424a61', '4113016204', '河北工业职业技术大学', '石家庄市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('5fb1dd1b-0535-5589-9919-7490cbf38e73', '4113013411', '河北师范大学汇华学院', '石家庄市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('18620d35-1f96-58c1-80a7-cc26d2323eda', '4113013414', '河北经贸大学经济管理学院', '石家庄市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a3ea2995-8a83-5caa-a5ef-820f85c57fb4', '4113013415', '河北医科大学临床学院', '石家庄市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('10267bfb-9b9b-5388-96f1-a8c8bdfe6c5c', '4113016203', '河北科技工程职业技术大学', '邢台市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('4295db3b-b026-5013-8f85-f85b7e578ddb', '4113013578', '河北工程大学科信学院', '邯郸市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('0254d41d-5c01-53c9-865e-b40dbe8b277a', '4113016202', '河北石油职业技术大学', '承德市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('783d3ec5-14c0-5438-b056-bfd629e0dda4', '4113013592', '燕山大学里仁学院', '秦皇岛市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7bb81534-b92c-5fc7-ae94-962b5f88dc7a', '4113013593', '石家庄铁道大学四方学院', '石家庄市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7c8e54ed-44ef-5c2f-b766-ff43fc8e8195', '4113013594', '河北地质大学华信学院', '石家庄市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7ae59851-ff3a-5c1b-a30c-d70318dfdff7', '4113013595', '河北农业大学现代科技学院', '保定市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1718a6fc-c6ef-520b-9527-f9b43fc42dd3', '4113013596', '华北理工大学冀唐学院', '唐山市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('41390dc1-a5e2-512f-8afc-8306076ffabe', '4113013891', '保定理工学院', '保定市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('9ab0437d-d9ff-5614-a02c-c99e96b47d7c', '4113013895', '燕京理工学院', '廊坊市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ac122113-e5d1-5b9b-8f3d-88eb3646a915', '4113013899', '北京中医药大学东方学院', '廊坊市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c72d2109-3478-5ec0-8bf3-06f17c8e0211', '4113014202', '沧州交通学院', '沧州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ef6217f4-b0c4-5595-b5e2-88686dc92e69', '4113014225', '河北东方学院', '廊坊市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c767ed8a-5fe1-5a6a-accf-5f24e2e8d9bd', '4113014432', '河北中医药大学', '石家庄市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a0ae555f-5654-5c6f-bc41-d0e149532cf6', '4113014458', '张家口学院', '张家口市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('bf68cbbf-e728-5c82-82b6-6837729654a0', '4213051721', '河北环境工程学院', '秦皇岛市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('91c3e9e0-329d-553c-8987-b4a91ead2ace', '4113012787', '唐山工业职业技术大学', '唐山市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('54af68e9-715e-5ee0-b6db-87698b770670', '4113012884', '邢台医学院', '邢台市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('02edcce0-009f-50dd-8702-8ea6c7ea6b2c', '4113011034', '邯郸职业技术学院', '邯郸市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('83cd8215-9222-5fe0-8630-164d10761f8f', '4113011238', '石家庄职业技术学院', '石家庄市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d07b7597-9f6a-54e7-b804-df3d41463861', '4113011423', '张家口职业技术学院', '张家口市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('27f9704f-7d9a-5b37-a1b3-d5678c7827ed', '4113012352', '河北软件职业技术学院', '保定市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c033ae65-607e-5ca9-99e9-019e11ef74c2', '4113012367', '河北石油职业技术学院', '廊坊市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('bd7e476a-bce4-5d2c-99c5-3dd31ab71d48', '4113012389', '河北建材职业技术学院', '秦皇岛市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('114ab413-228b-560f-9541-4f9b301610a1', '4113012408', '河北政法职业学院', '石家庄市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('295c6b5e-b89e-5558-ab83-26c1cb83b71f', '4113012415', '沧州职业技术学院', '沧州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('37224dbf-6393-55fe-a83d-565d6762e8ad', '4113012418', '河北能源职业技术学院', '唐山市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('29c3e9b8-433c-57c3-bdc6-38eba9405307', '4113012424', '石家庄铁路职业技术学院', '石家庄市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ae77a2bd-21c7-5041-83c0-13838eab1c5b', '4113012543', '保定职业技术学院', '保定市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('3c0d303e-a643-598b-ab0f-4379083d373e', '4113012773', '秦皇岛职业技术学院', '秦皇岛市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('58167c45-2ee7-5d6f-bde9-75229bb4b17e', '4113012782', '石家庄工程职业学院', '石家庄市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('6522444e-5432-539a-b834-1ed52887ddd2', '4113012783', '石家庄城市经济职业学院', '石家庄市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('8f3c1ad4-c992-541c-868c-4a35ceea2b1f', '4113012785', '唐山职业技术学院', '唐山市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('dc665dfd-d236-5248-8728-3fe49405993b', '4113012786', '衡水职业技术学院', '衡水市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('222be919-31c8-59ee-8af8-6d286afd5d16', '4113012885', '河北艺术职业学院', '石家庄市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('890a80ae-0762-54e1-902c-b78f13c9d9cb', '4113012887', '河北旅游职业学院', '承德市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('5137b25d-2a65-5ad9-9a91-c8ac2262a133', '4113013070', '石家庄财经职业学院', '石家庄市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1ce6d7e5-308d-50b8-901c-bd2be4edddf4', '4113013071', '河北交通职业技术学院', '石家庄市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('6a5ac699-ba5a-52f0-9acf-411fca7dacda', '4113013072', '河北化工医药职业技术学院', '石家庄市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('fc7badb3-445a-5a8d-8275-e89e0c582e51', '4113013073', '石家庄信息工程职业学院', '石家庄市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('3491b03b-baca-52ba-acd0-1aeef094c36e', '4113013074', '河北对外经贸职业学院', '秦皇岛市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('cb2d8fa0-36c1-596a-a1b5-245c04aa321b', '4113013392', '保定电力职业技术学院', '保定市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('53c7a2df-0945-5b15-ba9d-5a955953fd39', '4113013393', '河北机电职业技术学院', '邢台市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('278dd94b-515e-5d78-9d61-68427aef3aba', '4113013394', '渤海石油职业学院', '沧州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('9818ef08-b887-503c-853f-8d02e9eee9d9', '4113013395', '廊坊职业技术学院', '廊坊市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('440c674d-4be0-5ec8-bc9f-39c58e67ae4c', '4113013396', '唐山科技职业技术学院', '唐山市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('542c5e39-939b-58bf-a2fd-e45dbc042c90', '4113013397', '石家庄邮电职业技术学院', '石家庄市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b0af912d-8456-53f2-8e6f-c514d58a2f0c', '4113013398', '河北公安警察职业学院', '石家庄市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('03bb93c1-7bd3-561d-bf58-17b6017f809c', '4113013399', '石家庄工商职业学院', '石家庄市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('55c3bbbc-aa52-5382-97d0-2c1f152f4e13', '4113013400', '石家庄理工职业学院', '石家庄市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('97c9c9ed-1d19-5784-a650-d4f0d7ebb1d9', '4113013403', '石家庄科技信息职业学院', '石家庄市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e9d5a4d7-43a2-5d20-bf22-a0951fdd0e99', '4113013690', '河北司法警官职业学院', '邯郸市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7a24805d-b54d-562d-812a-b04c36695806', '4113013779', '沧州医学高等专科学校', '沧州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('675268ed-8341-560f-b9a1-cd71caa1d687', '4113013822', '河北女子职业技术学院', '石家庄市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1eede37e-5d5f-5db0-b96a-5b31dba62aed', '4113014018', '石家庄医学高等专科学校', '石家庄市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e779a23e-9053-5827-8717-8fdc1d08cabe', '4113014047', '石家庄经济职业学院', '石家庄市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e25d430a-bdca-5f2c-b77d-708cdd1d565c', '4113014103', '冀中职业学院', '保定市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('95a24ead-d0b8-51fa-bbf4-cccaa569d707', '4113014158', '石家庄人民医学高等专科学校', '石家庄市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09');
INSERT INTO public.institutions (id, moe_institution_code, name, province, education_level, category, source, source_version, created_at, updated_at) VALUES
	('41a2c38e-bd11-5533-ac2d-60036de702b7', '4113014185', '河北正定师范高等专科学校', '石家庄市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1675d7f9-5395-54a3-9d77-697f3e883405', '4113014208', '河北劳动关系职业学院', '石家庄市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('9f0041da-d612-566a-b8df-25d7b5e9c82f', '4113014213', '石家庄科技职业学院', '石家庄市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('140b0762-4932-5386-8195-99e29825ab0c', '4113014259', '沧州幼儿师范高等专科学校', '沧州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7035089d-bc1e-563b-9602-7904d32435fd', '4113014260', '宣化科技职业学院', '张家口市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('cbd9b655-7131-57d4-9de2-f4307a4b0139', '4113014280', '廊坊燕京职业技术学院', '廊坊市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('21381045-ba21-508e-a3d9-121375fbb343', '4113014281', '承德护理职业学院', '承德市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('227b7f96-7dc7-50cc-8f0e-e922ed34b3dd', '4113014328', '石家庄幼儿师范高等专科学校', '石家庄市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('53624120-f03b-5341-a947-63d50fff344a', '4113014335', '廊坊卫生职业学院', '廊坊市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('04cb3a10-b89a-5edc-b818-71e3e2b5a5c1', '4113014396', '河北轨道运输职业技术学院', '石家庄市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('aa4265b3-4800-57b2-8c06-91ed9742adc8', '4113014460', '保定幼儿师范高等专科学校', '保定市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('3c67c452-aa7d-59c6-b7d5-0e09a315c7f1', '4113014471', '河北工艺美术职业学院', '保定市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('5d0b9818-92f7-5a39-98a8-042a07c93259', '4113014472', '渤海理工职业学院', '沧州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7e6f4306-3e39-52e1-928b-e36e800da139', '4113014586', '唐山幼儿师范高等专科学校', '唐山市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('19509857-9f0b-50c7-bdac-70c9fc2088ea', '4113014601', '曹妃甸职业技术学院', '唐山市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7c10df29-3046-5c3d-82ff-62bc036b1067', '4113014632', '承德应用技术职业学院', '承德市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c67ed08a-4cd1-5446-8495-55f202a79cb8', '4113014686', '邯郸幼儿师范高等专科学校', '邯郸市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a56e9014-9a5a-5a57-a033-72f55ea41bc9', '4113014695', '邯郸科技职业学院', '邯郸市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('58014005-f22f-517d-bb4e-e67d0a77cd21', '4113014696', '唐山海运职业学院', '唐山市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('39b1ca6a-9488-5cf8-a1a6-9224098ec14e', '4113014742', '邢台应用技术职业学院', '邢台市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('fe93d5c6-c491-5ecb-8917-68eb0c5314d6', '4213050139', '河北资源环境职业技术学院', '石家庄市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('18ca0091-3556-5169-b5f2-96a98a3e9324', '4113014785', '衡水健康科技职业学院', '衡水市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('11f64aa0-88ff-532a-9247-1d89d2c51bed', '4113014786', '沧州航空职业学院', '沧州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('74b4a1d2-72aa-5d55-bfbc-66e15852873d', '4113014787', '邯郸应用技术职业学院', '邯郸市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('2a13bf22-9333-5af6-b229-01b0ed0b1f73', '4113014788', '秦皇岛工业职业技术学院', '秦皇岛市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1234fbcb-21e5-54d9-931d-2831487e1b7e', '4113014852', '邢台新能源职业学院', '邢台市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b428dc8e-0c39-570e-bd6b-11ebe1d802a4', '4113014908', '石家庄金融职业学院', '石家庄市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a818ba5a-5ca2-5798-83b9-14f62150590d', '4113014909', '石家庄农林职业学院', '石家庄市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a4b8d5d6-c651-56f2-83ca-d1c2afd4dd9d', '4113014951', '张家口应用技术职业学院', '张家口市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7a898355-e9a2-59e2-9b5e-9d8fd89ab08f', '4113014952', '石家庄康养职业学院', '石家庄市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c3826a1e-c896-5302-af21-ce03d059d1f3', '4113014953', '辛集应用技术职业学院', '石家庄市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('486b3d9f-c1a9-5d15-bda6-be009edcdc8a', '4114010108', '山西大学', '太原市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('542de2fe-272a-5fd3-827e-60abdc730e27', '4114010109', '太原科技大学', '太原市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('902f0fc4-3b2a-5bb7-9407-772eea41456f', '4114010110', '中北大学', '太原市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('57839e7d-70da-59be-993e-840971d17d65', '4114010112', '太原理工大学', '太原市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('564b0939-cb04-559b-be5d-465c9aaa1c3c', '4114010113', '山西农业大学', '晋中市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('0b0e887e-3456-5c38-853a-9e1f8f41faf2', '4114010114', '山西医科大学', '太原市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7a3b9aaf-e3b0-5b04-a3d6-23a5c551a92e', '4114010117', '长治医学院', '长治市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('270980b6-b7e4-52c2-b709-aa5370f9c5a3', '4114010118', '山西师范大学', '太原市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('06a80e4a-2739-5ca6-95d1-fa3ac7ebfa97', '4114010119', '太原师范学院', '太原市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e75fd573-8d92-5985-aa66-02f5781efb12', '4114010120', '山西大同大学', '大同市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('4f128719-f6ee-54ad-8a91-7985fb4cf432', '4114010121', '晋中学院', '晋中市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ad4e8f40-51f7-5d07-a0e4-b275592c4e33', '4114010122', '长治学院', '长治市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('4a802f15-ec1f-508f-b07a-1afe4d2ff6f0', '4114010123', '运城学院', '运城市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('5050678c-6d1f-573d-8a36-89075e092d16', '4114010124', '忻州师范学院', '忻州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('077bed3b-37dc-5900-81fc-7496a89bb31d', '4114010125', '山西财经大学', '太原市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e8972f9f-8555-5b06-8cd1-b5027fb09dfd', '4114010809', '山西中医药大学', '太原市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1a55e40d-c4ed-542f-8847-97d3001eb397', '4114010812', '吕梁学院', '吕梁市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a37d2070-0e1b-53d4-903f-1a139984332c', '4114011242', '太原学院', '太原市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e9605f1d-f675-5779-b319-935a8863b3ab', '4114012111', '山西警察学院', '太原市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('5a2ea719-1e37-5924-acde-c5c9edb68d1f', '4114012779', '山西应用科技学院', '太原市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1ea92796-2bf9-56b9-a382-89ec5a598210', '4114016201', '山西工程科技职业大学', '太原市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('03cd6acb-c054-5a9a-bf0f-74a3b6197a2d', '4114013534', '山西工学院', '朔州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('3c17441a-dc60-5d6e-9ebf-c6fe94c2174d', '4114013535', '晋中信息学院', '晋中市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7ce234bb-8481-56e6-88ef-c841d962effe', '4114013537', '山西电子科技学院', '临汾市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c3bf32c8-5178-5bbd-b645-b9c77cfec7aa', '4114013538', '山西晋中理工学院', '晋中市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('4026fce9-42c6-537b-a0c2-326b0a8cec59', '4114013597', '山西科技学院', '晋城市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('213f76e3-ddf6-5f52-8467-2631d55763ad', '4114013598', '晋中健康学院', '晋中市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('9fcae54d-4f16-5b1e-bef0-5da23c645e7b', '4114013608', '山西财经大学华商学院', '太原市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('07d8cdf3-9636-59cd-ac98-f0a824721c6b', '4114013691', '山西工商学院', '太原市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('69c260ed-bbaa-526b-9c85-86566b495012', '4114014101', '太原工业学院', '太原市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7c791911-0843-5c4f-b7e3-56669f6cc658', '4114014226', '运城职业技术大学', '运城市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('fc0fe1ab-661d-544e-9ec5-4250c1749aa8', '4114014434', '山西传媒学院', '太原市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('9a393ab5-5f33-5164-9725-07c5629e6825', '4114014527', '山西工程技术学院', '阳泉市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1a1eb054-cbdb-53e1-8a38-f4047a06aa67', '4214051189', '山西能源学院', '晋中市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c26787b3-e222-581a-9726-921710ed1adc', '4114014898', '山西医药学院', '吕梁市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('8cabb398-b4a7-540c-a470-24947d572e5a', '4114013696', '山西文化旅游职业大学', '太原市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('874db784-7981-50c8-920f-c42a59c8348c', '4114011630', '山西省财政税务专科学校', '太原市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b50efb1c-3d77-51c4-918d-82c7e52bf9b3', '4114012388', '长治职业技术学院', '长治市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e85d42cb-200c-58a0-a1b7-a28a3521f227', '4114012774', '晋城职业技术学院', '晋城市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b5d12769-8c10-5286-adae-c1480d18d667', '4114012776', '山西药科职业学院', '太原市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('35b9917b-cc41-5d1a-881d-f07e6191ce22', '4114012780', '大同煤炭职业技术学院', '大同市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7b82990e-c896-53b8-a374-de1f1755b586', '4114012888', '山西机电职业技术学院', '长治市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('9d77daeb-e85e-5574-a202-8ca05863d3d9', '4114012890', '山西财贸职业技术学院', '太原市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c40161f8-c1ea-5278-92ee-e8cb5a37fa1b', '4114012891', '山西林业职业技术学院', '太原市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('62b2d070-00de-59a4-9cdf-be67cc6e50af', '4114012892', '山西水利职业技术学院', '运城市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7ac9d727-2993-5794-9160-8e7935111295', '4114012893', '阳泉职业技术学院', '阳泉市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7ece1cef-1949-515a-a621-0d059f695c9b', '4114013171', '临汾职业技术学院', '临汾市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('cdeca0af-c42c-5a2a-b41d-818ca796f6c3', '4114013528', '山西职业技术学院', '太原市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('6411b3ff-f7a0-535f-9ab7-336b18d3c8b7', '4114013530', '山西金融职业学院', '太原市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b1fe3cf4-acee-5836-aeec-f906b5eca2ce', '4114013532', '太原城市职业技术学院', '太原市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('2be1e2f2-9f9d-5e63-9234-1aa39a9c801a', '4114013541', '山西信息职业技术学院', '临汾市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('4655c3b5-9d09-5dac-b436-39b5719b5200', '4114013692', '山西体育职业学院', '太原市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e2720254-1176-5140-956f-7d143c66bb12', '4114013693', '山西警官职业学院', '太原市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('3eb67030-064d-5f0a-81d6-bf11942d785d', '4114013694', '山西国际商务职业学院', '太原市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('86499808-f606-5c80-8821-5e5eb1387bf3', '4114013695', '潞安职业技术学院', '长治市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('6a38be84-4c4c-5498-9dc2-583b3f0e5a4d', '4114013698', '山西管理职业学院', '临汾市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a054e579-1352-5d0b-a9a3-6a1dc3357df8', '4114013745', '山西电力职业技术学院', '太原市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f0a34fff-3950-5645-85e5-22949c51a925', '4114013821', '忻州职业技术学院', '忻州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('93800a36-c8d9-58c9-aae6-1a8b984266f9', '4114013862', '山西同文职业技术学院', '晋中市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('941dccf5-04cf-5f75-8a57-456de9f00b19', '4114013913', '晋中职业技术学院', '晋中市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('240a3cdd-24cd-59d7-8891-8014848bcb5b', '4114013914', '山西华澳商贸职业学院', '晋中市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7bba49e6-10f7-5ba6-be04-809d4fb288f7', '4114013934', '山西运城农业职业技术学院', '运城市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e40f55f6-29f9-5d93-9a62-43eff9419b69', '4114014093', '运城幼儿师范高等专科学校', '运城市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('bcc6c040-0650-5b13-9a72-fd30992296b3', '4114014105', '山西老区职业技术学院', '太原市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('9c9ff361-2913-5764-8b60-681826a97ee3', '4114014177', '山西经贸职业学院', '太原市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1245df55-98c3-5a45-94a2-bbe18e7be9c2', '4114014186', '朔州职业技术学院', '朔州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('56fcef38-b883-5ce3-abaa-4d59d2f4d9f8', '4114014247', '山西铁道职业技术学院', '太原市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('eafa0c73-8db5-5b44-bb08-08cda56588a0', '4114014270', '晋中师范高等专科学校', '晋中市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7e76b169-bafa-56c3-9499-594f092e5c1a', '4114014271', '阳泉师范高等专科学校', '阳泉市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('6a25c3cc-2191-519e-a4c7-f03fa96c39df', '4114014397', '运城护理职业学院', '运城市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('30438f10-073d-52de-a6d9-e2a2715c96d7', '4114014461', '运城师范高等专科学校', '运城市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d84b7b6c-0907-5cd7-a053-24d2e7c195d2', '4114014462', '朔州师范高等专科学校', '朔州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f58423d5-d97c-5b2b-a400-7cb99fc625f0', '4114014500', '吕梁职业技术学院', '吕梁市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('37f5840f-d292-552f-9f0b-079008aba058', '4114014627', '大同师范高等专科学校', '大同市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('6228c480-296f-586b-9e60-58789b66570b', '4114014628', '太原幼儿师范高等专科学校', '太原市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('9e416534-eedc-5cdb-8838-cb5de68fee6b', '4114014681', '山西工程职业学院', '太原市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('4e7eece6-7a5a-5d40-9bc1-332a0cf6be5b', '4114014687', '长治幼儿师范高等专科学校', '长治市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('6b62efb9-505c-5f7c-8133-a2f31ab0e709', '4114014697', '山西通用航空职业技术学院', '大同市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('fb0cf2f6-36ed-5e2b-959a-506018bda133', '4114014698', '朔州陶瓷职业技术学院', '朔州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('97b28e8a-1991-521d-9cda-8ec2aba3e7e6', '4214050166', '山西卫生健康职业学院', '太原市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('4c4f285b-b2ff-539e-aea1-d8d85eb28850', '4114014777', '吕梁师范高等专科学校', '吕梁市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('393d21e9-f800-5c08-99da-e1d49fcf5b45', '4114014901', '大同数据科技职业学院', '大同市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e6c02959-8434-58b3-be60-bc482719070f', '4114014954', '太原卫生职业学院', '太原市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('2c87bd98-214b-58b4-84a1-c383382e37a5', '4114014955', '忻州现代康养职业学院', '忻州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('70347eef-69e4-5af6-894e-c9eef9840df1', '4115010126', '内蒙古大学', '呼和浩特市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e68c72f0-7b5b-5d35-87ff-a9466c0fc382', '4115010127', '内蒙古科技大学', '包头市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('5bf13027-bf9d-560a-8fd0-05a56e92121d', '4115010128', '内蒙古工业大学', '呼和浩特市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('5c17bcbe-b152-55b8-ab12-d8382d26812f', '4115010129', '内蒙古农业大学', '呼和浩特市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('420616e3-5a98-5c67-b6e4-7df0c5513bcb', '4115010132', '内蒙古医科大学', '呼和浩特市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1994b25b-499d-5028-a07a-3fe43b3a36cc', '4115010135', '内蒙古师范大学', '呼和浩特市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d133a565-1300-57dd-a13e-a93df6c3f2fe', '4115010136', '内蒙古民族大学', '通辽市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c5f9e246-90b6-5df0-9480-3005964bd832', '4115010138', '赤峰大学', '赤峰市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('2d2813d9-8e1d-5d18-b12e-6ebc159fd320', '4115010139', '内蒙古财经大学', '呼和浩特市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('2d2e9ba9-6f68-56b8-a308-8a6108c2d580', '4115010819', '呼伦贝尔学院', '呼伦贝尔市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('6ad19e69-2732-5cb3-b1b3-61dc94354234', '4115011427', '集宁师范学院', '乌兰察布市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1571cc96-4ea3-5d69-87dc-e21c46859d3e', '4115011631', '河套学院', '巴彦淖尔市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('9b41a134-f1cf-5f0c-b67e-2bb10e798029', '4115011709', '呼和浩特民族学院', '呼和浩特市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a4a4afd2-26f1-532f-a690-294e92034352', '4115014199', '内蒙古大学创业学院', '呼和浩特市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('41b06523-539f-503a-97fc-98e8b6fa177d', '4115014205', '内蒙古鸿德文理学院', '呼和浩特市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('cfa74b9c-8e8a-53ae-a79c-fd34fb39f1c0', '4115014531', '内蒙古艺术学院', '呼和浩特市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('4f75c4cd-4bbf-5321-838f-f0ed72c47b7c', '4115014532', '鄂尔多斯应用技术学院', '鄂尔多斯市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('82eb14b9-dbe2-540e-8e4e-e3791a7afd42', '4115012797', '内蒙古警察学院', '呼和浩特市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c920ebb2-50b1-5e1d-9e91-7fc8b1070585', '4115010871', '内蒙古建筑职业技术大学', '呼和浩特市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('05fb0f04-c7b5-5e50-99b5-a449faf572c9', '4115012443', '兴安职业技术大学', '兴安盟', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('fb877880-f868-5bd4-bd78-60ccaae9366f', '4115012670', '呼和浩特职业技术大学', '呼和浩特市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('15435f07-e139-5ce7-8c79-3825158c522f', '4115011429', '内蒙古丰州职业学院', '呼和浩特市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('3f451676-b774-5fc6-b6ee-656a05fe011c', '4115012057', '包头职业技术学院', '包头市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('065ba651-5c11-5fcc-bc67-d41f4eeb4776', '4115012671', '包头轻工职业技术学院', '包头市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('02648e83-c200-5a4c-bfda-2850517343c5', '4115012673', '内蒙古电子信息职业技术学院', '呼和浩特市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d9e20aa4-2af6-562e-9249-97318e2616e6', '4115012674', '内蒙古机电职业技术学院', '呼和浩特市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('5ac82ec3-485c-562a-9eab-bd14c664cd68', '4115012675', '内蒙古化工职业学院', '呼和浩特市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('fdb3bfbc-926f-56d2-99b1-903db0ba50cb', '4115012676', '内蒙古商贸职业学院', '呼和浩特市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('be573e7a-58d3-5e44-8df4-b4567fe893b7', '4115012677', '锡林郭勒职业学院', '锡林郭勒盟', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('4f6609f4-8c2a-587a-ba04-c653cadc3985', '4115012894', '内蒙古体育职业学院', '呼和浩特市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ba1583d6-3aa6-597a-b143-3bf94a8e8e73', '4115013699', '乌兰察布职业学院', '乌兰察布市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('5f4c489c-0c0d-509f-aeeb-670924cd32cc', '4115013740', '通辽职业学院', '通辽市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e5098ff6-001b-562d-a878-b5c72810f1c6', '4115013741', '科尔沁艺术职业学院', '通辽市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('29ac9012-a2d7-5b4b-874c-1b2c307c671f', '4115013824', '内蒙古交通职业技术学院', '赤峰市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('5e5b3a44-9b0f-5014-8aa4-ba0c1599ee2b', '4115013864', '包头钢铁职业技术学院', '包头市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ec71f0d0-0bce-58d9-ac16-1dee290802ef', '4115013915', '乌海职业技术学院', '乌海市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('829ecc1c-5126-5a1f-8c7c-3c78f3bc52a2', '4115014048', '内蒙古科技职业学院', '呼和浩特市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('17bfa85b-b728-5478-a274-bccce63d2692', '4115014049', '内蒙古北方职业技术学院', '呼和浩特市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('4ff2f064-c270-5822-9a0d-675241462aaf', '4115014050', '赤峰职业技术学院', '赤峰市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1a4cc7ea-f4c6-5213-9409-c1143f3fd557', '4115014051', '内蒙古经贸外语职业学院', '呼和浩特市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('2e38978a-b5c3-53d1-a4e6-ae75250d7558', '4115014187', '包头铁道职业技术学院', '包头市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('705c4ef0-0519-5035-b2db-8614511e888c', '4115014219', '乌兰察布医学高等专科学校', '乌兰察布市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('19e8081c-09ba-5451-8f2f-243e53e5f389', '4115014248', '鄂尔多斯职业学院', '鄂尔多斯市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('483c442a-84a0-5cc1-aace-fd59fe572a18', '4115014282', '内蒙古工业职业学院', '呼和浩特市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b66f5b54-6b62-56a1-a99f-96409826fa4c', '4115014283', '呼伦贝尔职业技术学院', '呼伦贝尔市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ac964276-4af4-55ba-83c0-8588e28e204b', '4115014285', '满洲里俄语职业学院', '呼伦贝尔市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('617de4b6-73cf-58f4-ba47-d28df51bb933', '4115014337', '内蒙古能源职业学院', '呼和浩特市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('8e40fbb2-d453-54fc-929f-479fa05baf87', '4115014338', '赤峰工业职业技术学院', '赤峰市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('3ea0b6e5-a218-5054-a03a-e8bcffd6fb67', '4115014339', '阿拉善职业技术学院', '阿拉善盟', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('16c50fcf-8cd7-58fb-99c2-01e39c93c02f', '4115014387', '内蒙古美术职业学院', '巴彦淖尔市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('8ff7d056-4967-536a-bc0f-f6c68888fdbf', '4115014463', '内蒙古民族幼儿师范高等专科学校', '鄂尔多斯市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('decdbb04-405a-5da5-a938-73208d29313f', '4115014501', '鄂尔多斯生态环境职业学院', '鄂尔多斯市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('0fc26a3d-fbab-5f10-96e9-134bc3332825', '4115014539', '扎兰屯职业学院', '呼伦贝尔市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1182e50c-6715-5e03-b96d-dbb2f66052c4', '4115014699', '赤峰应用技术职业学院', '赤峰市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a07a13ad-4e0c-5d1a-a734-57d53db34d87', '4121010140', '辽宁大学', '沈阳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('dd3a16fe-05b9-59b2-a719-acf5154fcd3f', '4121010141', '大连理工大学', '大连市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('eb4831dc-93db-5b7d-9a17-d801487503e2', '4121010142', '沈阳工业大学', '沈阳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('3b10db64-f847-5107-82b2-91e7f845092c', '4121010143', '沈阳航空航天大学', '沈阳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a9624c09-c97f-5dec-b376-79031e9dda3e', '4121010144', '沈阳理工大学', '沈阳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ac049686-382e-5e37-a887-3d0caba09aa7', '4121010145', '东北大学', '沈阳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('3099cfbc-f926-5402-96ea-2070e1bca7a9', '4121010146', '辽宁科技大学', '鞍山市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('cdc9e21c-499b-520f-a01d-b5663158e886', '4121010147', '辽宁工程技术大学', '阜新市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('51f0650a-99c0-58e3-85cf-0431eb3506e1', '4121010148', '辽宁石油化工大学', '抚顺市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('46e08510-937a-54eb-b3ca-fba6436b9750', '4121010149', '沈阳化工大学', '沈阳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('6e61f328-0c57-5f3e-8cc1-c91875dbd0a8', '4121010150', '大连交通大学', '大连市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d24a6ba7-74fd-5698-9f6c-f8615e7b601c', '4121010151', '大连海事大学', '大连市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1ece392e-1f5b-5e17-a819-fd4b1edf205a', '4121010152', '大连工业大学', '大连市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a3942855-f7c7-52e0-aa7c-dbf36bcb6b28', '4121010153', '沈阳建筑大学', '沈阳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('93fec4b9-d286-51ee-84d3-94c0197e7a79', '4121010154', '辽宁工业大学', '锦州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('79553a3b-7520-5eb5-bbb1-a8af17327897', '4121010157', '沈阳农业大学', '沈阳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('78d0cb96-9d28-5da6-8353-84c3c2c4af72', '4121010158', '大连海洋大学', '大连市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ae95a875-86b9-5543-8fcd-4f3478ef2a8f', '4121010159', '中国医科大学', '沈阳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e6c66a41-a073-5030-b8da-df5ff95f0e2f', '4121010160', '锦州医科大学', '锦州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('69cb551f-0ab4-56ef-8397-a70f46036a2f', '4121010161', '大连医科大学', '大连市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c106ae60-4c4d-5921-8802-e69fad141d0f', '4121010162', '辽宁中医药大学', '沈阳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('87f948cb-b1e1-5866-b2c8-beb81c28f2de', '4121010163', '沈阳药科大学', '沈阳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('50b285ea-54c9-55aa-98ea-5060bc460074', '4121010164', '沈阳医学院', '沈阳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('0804359a-960c-5a9b-a14a-8980671cdfb0', '4121010165', '辽宁师范大学', '大连市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('05dbf8da-9951-547d-a972-1616ab6d6dea', '4121010166', '沈阳师范大学', '沈阳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('310ab084-077d-599a-b699-7b18b163118d', '4121010167', '渤海大学', '锦州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('aba19a1f-b8b6-51e0-8e69-89b8bdee9e01', '4121010169', '鞍山师范学院', '鞍山市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('9dd21e53-8de2-51eb-a6f9-c9f9f5b56c82', '4121010172', '大连外国语大学', '大连市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('29f94729-901c-54ea-88b8-51f10bfc289a', '4121010173', '东北财经大学', '大连市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('32f38891-0fa9-522a-8a73-d2db70bddbc3', '4121010175', '中国刑事警察学院', '沈阳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d6162c18-97be-5245-b623-332d6d2fa1d1', '4121010176', '沈阳体育学院', '沈阳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('86af63bc-4d81-5b5e-a012-aa381fcdfe6c', '4121010177', '沈阳音乐学院', '沈阳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('602a63ad-1999-5d6a-872e-0b830eeefaca', '4121010178', '鲁迅美术学院', '沈阳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('54a5a353-2412-5cc7-989b-5f69c5f01fc8', '4121010841', '辽宁对外经贸学院', '大连市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('decdb61d-78dc-59b6-a444-42f7cc8f4d8a', '4121011035', '沈阳大学', '沈阳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b7e76b35-d5f8-5b6f-bd75-be579e92fb9a', '4121011258', '大连大学', '大连市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f6acbbc6-11e8-531e-960f-b4bb21efcf5f', '4121011430', '辽宁科技学院', '本溪市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('10fffd1e-764d-553c-8da2-b437b9b9b6cb', '4121011432', '辽宁警察学院', '大连市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('11b08eec-d466-54eb-843d-e662d0f0603a', '4121011632', '沈阳工程学院', '沈阳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b579c043-4a06-51b3-bb4e-e508b3f36460', '4121011779', '辽东学院', '丹东市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a34f1ed4-1102-5cfa-9b35-f3df8bad47f6', '4121012026', '大连民族大学', '大连市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('bc6868bd-41a4-565f-8442-3893ed88f7fc', '4121012595', '辽宁理工职业大学', '锦州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('5da6ef16-c732-5a5e-b802-52b6c3be31b8', '4121013198', '大连工程学院', '大连市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('6aa42b9b-7426-559e-9768-3cf499acb0d7', '4121013199', '沈阳工业大学工程学院', '辽阳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('eb7f9dc3-58ed-5e86-a440-a3190fdb0b5a', '4121013200', '沈阳航空航天大学北方科技学院', '沈阳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a93ae61a-28ad-5cc4-94c7-f9c11da4c8a6', '4121013201', '沈阳工学院', '抚顺市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('66d8c5c3-6794-5ef4-9509-d17579c032b0', '4121013203', '大连工业大学艺术与信息工程学院', '大连市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('54c10d2e-7631-5eff-8ea1-f99c9031e5f3', '4121013207', '大连科技学院', '大连市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('87b0822b-ff76-5323-a7da-d7441109aa69', '4121013208', '沈阳城市建设学院', '沈阳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('0b447ace-e6a0-5e25-81cc-9b86773008f2', '4121013212', '大连医科大学中山学院', '大连市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7dd8829f-b5f0-5a2b-b349-f1fae86b4c3b', '4121013213', '锦州医科大学医疗学院', '锦州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('fedbc4e6-ed93-5e21-a17c-87539d84c085', '4121013215', '辽宁师范大学海华学院', '大连市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('fa0cbcd7-e558-58d2-8b68-f83ca5c6c083', '4121013217', '辽宁理工学院', '锦州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('67a0b157-9d87-5971-bead-de6c1cd3abf7', '4121013218', '大连财经学院', '大连市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('6e6656e5-f8a6-5c91-8c86-cb466438b0f8', '4121013220', '沈阳城市学院', '沈阳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('55243499-2659-5076-95d5-8cba82872793', '4121013599', '大连艺术学院', '大连市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('0d4b41c0-4436-5c90-ad7c-497c1e2d933a', '4121013609', '辽宁中医药大学杏林学院', '沈阳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('aca40562-728d-58ef-9dc5-373d4e6fdedf', '4121013610', '辽宁何氏医学院', '沈阳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d7bfacd4-509c-5856-b830-b6ef196c205a', '4121013621', '沈阳科技学院', '沈阳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7c527021-6956-56bf-bc14-69a72ed6b0b5', '4121013631', '大连东软信息学院', '大连市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d9d816c6-992e-59b6-8e1f-f960b947e7b0', '4121013900', '辽宁财贸学院', '葫芦岛市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('4a176918-de51-519f-adbe-489351562c0c', '4121013957', '辽宁传媒学院', '沈阳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7499bcde-9f30-5507-ba2e-ea637c2166cf', '4121014435', '营口理工学院', '营口市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('760c165b-9a1a-54c3-af6c-b7665803064d', '4121010171', '朝阳师范学院', '朝阳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1493a05b-7e52-5bdc-8bb9-3c6e2a007b49', '4121010179', '抚顺师范高等专科学校', '抚顺市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c643bf36-64ec-5ed8-b080-0f1167f7da1d', '4121010180', '锦州师范高等专科学校', '锦州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('87470a7c-41b4-590d-b002-173eea846484', '4121010181', '营口职业技术学院', '营口市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('6484bcb3-be6f-5b54-bae0-07f2d978e1bb', '4121010182', '铁岭师范高等专科学校', '铁岭市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('27ac4e48-4f4c-5513-89e8-c14f4919e869', '4121010845', '大连职业技术学院', '大连市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b52d4ac8-22c8-53d9-87e3-0a84325d42db', '4121010957', '辽宁农业职业技术学院', '营口市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('70647b74-0cfb-5628-a35c-984c2a270661', '4121011037', '抚顺职业技术学院', '抚顺市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('8a8909ce-e817-54ec-b63f-264a7c540815', '4121011249', '辽阳职业技术学院', '辽阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('5206f8c0-a964-526a-a79d-61ea03dce48e', '4121011250', '阜新高等专科学校', '阜新市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('39457317-a926-555e-83a0-45e8439519b6', '4121011500', '辽宁省交通高等专科学校', '沈阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a4b190a5-2b60-5506-83b8-9aec71e8f9af', '4121011735', '辽宁税务高等专科学校', '大连市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('47fd2c1f-4d26-556e-a9e4-7b8985cf83ba', '4121012063', '盘锦职业技术学院', '盘锦市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('bea7a64d-e547-5017-9a6f-c777efa9628e', '4121012590', '沈阳航空职业技术学院', '沈阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('14d37e56-a208-570f-b295-0c10f4914e6f', '4121012591', '辽宁体育运动职业技术学院', '沈阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('17893874-af63-55bd-90de-cba5e3c7b8b5', '4121012592', '辽宁职业学院', '铁岭市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('6618949e-0e6d-5c06-b773-89cd83211705', '4121012593', '辽宁生态工程职业学院', '沈阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('2beb9eb0-c479-5b3b-abce-c5920d378059', '4121012594', '沈阳职业技术学院', '沈阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09');
INSERT INTO public.institutions (id, moe_institution_code, name, province, education_level, category, source, source_version, created_at, updated_at) VALUES
	('1f9b6e48-5788-5194-b469-9736d730548b', '4121012730', '大连商务职业学院', '大连市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e4213d47-f570-5537-b974-398c0e9d748f', '4121012895', '辽宁金融职业学院', '沈阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('85362307-5fd3-5025-aa66-65ff694ee492', '4121012896', '辽宁轨道交通职业学院', '沈阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d44d116c-d4b4-55a9-8440-eca7460a3acb', '4121012897', '辽宁广告职业学院', '沈阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('06de6ebd-3e47-5128-aee7-32ca5e85ac36', '4121012898', '辽宁机电职业技术学院', '丹东市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ee5119e6-43bc-54cb-8de7-a58fe8484071', '4121012899', '辽宁经济职业技术学院', '沈阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c40d483a-dc9c-5234-b559-380f44bcdcc1', '4121012900', '辽宁石化职业技术学院', '锦州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('660cbbd0-6780-5ebc-816d-d97bf3585729', '4121012931', '渤海船舶职业学院', '葫芦岛市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('13b26bb8-69aa-5c27-b88c-9434a633529e', '4121013958', '大连软件职业学院', '大连市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('208f928c-52a1-5bc5-99d2-a51af620b8f1', '4121013959', '大连翻译职业学院', '大连市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('aa9b3222-866f-5fd9-a150-a40914f398fc', '4121013960', '辽宁商贸职业学院', '沈阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('dae939de-8527-5643-ad71-8c506deef5ec', '4121013961', '大连枫叶职业技术学院', '大连市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('54ee390a-b9da-5c18-a1f5-d300d508a9b2', '4121014076', '辽宁装备制造职业技术学院', '沈阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('68386810-f295-5687-97ff-0dd41adcd097', '4121014077', '辽河石油职业技术学院', '盘锦市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('60365c3e-63ea-5fb2-9c80-b98c0a38da85', '4121014106', '辽宁地质工程职业学院', '丹东市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e9e42e8e-037d-585f-99cf-33c34439a050', '4121014188', '辽宁铁道职业技术学院', '锦州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a64a8a11-3362-5d7b-b6de-70764d6fac75', '4121014189', '辽宁建筑职业学院', '辽阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('957e184b-0365-54c5-b35b-160b45289a36', '4121014209', '大连航运职业技术学院', '大连市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d0b48c19-5d15-51e3-9f41-cf114cfc899c', '4121014227', '大连装备制造职业技术学院', '大连市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('80a9434f-d0c4-5a98-852b-34e2ad0b0a01', '4121014228', '大连汽车职业技术学院', '大连市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('413c29fd-b434-52b2-b96b-0e496d9a0d54', '4121014240', '辽宁现代服务职业技术学院', '沈阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('12ca00fd-5e10-535a-abae-da15aeda9e0d', '4121014286', '辽宁冶金职业技术学院', '本溪市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('456bfdb4-f469-536f-9f48-169ecc1ab140', '4121014287', '辽宁工程职业学院', '铁岭市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('0907c99c-4d99-55e2-bac9-6180b7fe61d7', '4121014288', '辽宁城市建设职业技术学院', '沈阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('522aaf55-e19d-55ac-8289-c7027305af64', '4121014289', '辽宁医药职业学院', '沈阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('3bb37928-5ad5-5800-a0f9-c30d0eded054', '4121014290', '铁岭卫生职业学院', '铁岭市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('61af9c1d-2a62-58de-94ae-8cc26518381b', '4121014385', '沈阳北软信息职业技术学院', '沈阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('0625cade-454c-5ae7-b4ef-d756a90b5ae3', '4121014398', '辽宁政法职业学院', '沈阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c2fc5961-1d32-5049-a7b8-87c076d00f63', '4121014464', '辽宁民族师范高等专科学校', '沈阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('67f037d4-585c-5adf-904e-76395155817a', '4121014473', '辽宁轻工职业学院', '大连市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('9ee25818-608f-58eb-9415-370a6ce3c03e', '4121014526', '辽宁特殊教育师范高等专科学校', '沈阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f0e89edb-5451-555e-bc33-f05c125a0c09', '4121014662', '辽宁师范高等专科学校', '沈阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('63b467c9-554b-5b2d-b206-3f1a1bdeecf2', '4121014700', '鞍山职业技术学院', '鞍山市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('3eed0571-d956-5510-9300-7e195e1dae16', '4221051143', '朝阳职业技术学院', '朝阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('056e21d5-6dbe-5e8a-922a-e528711855f5', '4122010183', '吉林大学', '长春市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('35933b5a-263e-557e-934a-c83a9cd7976c', '4122010184', '延边大学', '延边朝鲜族自治州', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('2f8b93da-4f15-5797-b5ef-3648d6cb8ca2', '4122010186', '长春理工大学', '长春市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('db719cb5-6dd4-5558-ae86-b3d6fbec12ac', '4122010188', '东北电力大学', '吉林市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b1bffa2c-9336-5770-9db5-389b3eda6192', '4122010190', '长春工业大学', '长春市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('95473dea-4760-5278-bd45-a5efdc3c37f9', '4122010191', '吉林建筑大学', '长春市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('14175bc9-3852-5e0d-b6db-56fa713cedb2', '4122010192', '吉林化工大学', '吉林市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('2a281901-aea3-57bf-9787-70f894ca2acd', '4122010193', '吉林农业大学', '长春市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e6e32e87-2af0-50b8-9800-c8f17fd86d5e', '4122010199', '长春中医药大学', '长春市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('379cc7f2-1947-52e6-8c06-f3efc838658b', '4122010200', '东北师范大学', '长春市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b1370071-6041-5b95-9564-0c2cc8ce221a', '4122010201', '北华大学', '吉林市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1a0455c1-4860-5cea-ac14-e2fee9935d4f', '4122010202', '通化师范学院', '通化市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('21895ee8-c3f9-5a3d-b095-dfb22542c919', '4122010203', '吉林师范大学', '四平市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('179ff0af-a4f9-5179-b28f-8160f82c4298', '4122010204', '吉林工程技术师范学院', '长春市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1fd5bc89-60be-5a1b-9fd7-cb2513cf9442', '4122010205', '长春师范大学', '长春市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('60aced42-ce86-51f1-a653-174b01cc1ef3', '4122010206', '白城师范学院', '白城市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('4ed66a4a-d458-5efc-aed5-a735cdac9844', '4122010207', '吉林财经大学', '长春市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('8418ed7e-2b0b-5335-bf30-10d6222cdce5', '4122010208', '吉林体育学院', '长春市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b01ed5ca-d98c-5c5d-9ccf-da08ec58492a', '4122010209', '吉林艺术学院', '长春市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7e6a8424-20f1-5ba3-953e-20149805044b', '4122010964', '吉林外国语大学', '长春市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('4096ddda-42be-5cce-b692-89cad7aaf368', '4122011261', '吉林工商学院', '长春市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('621cc8bd-8a31-5cf0-9595-5b8fc8936f89', '4122011437', '长春工程学院', '长春市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f0a812a8-62a5-52fa-89f5-4d3bc52923ff', '4122011439', '吉林农业科技学院', '吉林市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7eb7f0e3-61be-5e6d-bed8-ba41cd44b304', '4122011441', '吉林警察学院', '长春市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f9b8a335-aa24-522b-98e5-1805e7a8013b', '4122011726', '长春大学', '长春市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('bf32c0f1-60e5-52cf-9875-178719fb8e12', '4122013600', '长春光华学院', '长春市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('349ac05e-c6f0-5f56-a2c4-2c593741345a', '4122013601', '长春工业大学人文信息学院', '长春市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1bada2a5-3d5a-5da1-95cf-fd09e4a476b6', '4122013602', '长春电子科技学院', '长春市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('8495f042-f782-53d8-b7cf-aa408bb8b520', '4122013603', '长春财经学院', '长春市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('49878151-78b3-5044-af2e-7f78fb88a985', '4122013604', '吉林建筑科技学院', '长春市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('8d273cb3-916f-5efc-8195-35ad242bde84', '4122013605', '长春建筑学院', '长春市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a64352c6-050e-57de-97e3-bff9879504fb', '4122013606', '长春科技学院', '长春市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f49ad489-30c3-57bc-9345-c06eef35d87f', '4122013607', '吉林动画学院', '长春市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('bb832d96-55da-57cc-a165-cae4f3709337', '4122013622', '吉林师范大学博达学院', '四平市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d6db37a7-557b-5fa0-831b-042ff7679f34', '4122013623', '长春大学旅游学院', '长春市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e202e2fb-a869-5622-9dbb-29ef9a50c48d', '4122013662', '长春人文学院', '长春市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b6484c85-31e0-53db-a424-ee3c042ea4c9', '4122013706', '吉林医药学院', '吉林市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('40dcdff6-70a3-509d-9bc3-54241c5f0233', '4122011436', '长春汽车职业技术大学', '长春市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1af993dd-c177-5eed-94c5-8e668b9c2150', '4122013161', '长春职业技术大学', '长春市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b328e316-c78b-581b-84fe-d38087df6e9d', '4122014052', '吉林铁道职业技术大学', '吉林市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('40be050b-8753-5b64-bc49-2025ba8a0fac', '3622000335', '长春师范高等专科学校', '长春市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e8deab52-3c7f-542c-8aaa-34f3554c0a9d', '4122010847', '辽源职业技术学院', '辽源市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a95cb4dd-d66d-54ea-b0ee-fade37a0a7f0', '4122011044', '四平职业大学', '四平市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f3cc97bf-661f-5162-93b5-d577034aa372', '4122011440', '长春金融高等专科学校', '长春市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c458359e-a4dd-5bb2-aa04-b0eaccc9000b', '4122011823', '长春医学高等专科学校', '长春市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('61f889ac-e732-5db8-ae4a-c5e420c5947c', '4122012049', '吉林交通职业技术学院', '长春市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('405f43b4-e7e3-54c1-bc0f-b44e91ec408b', '4122012306', '长春医药职业学院', '长春市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('8f0ee78d-4a49-5fa9-a28f-bbe6e2dc0ab7', '4122012901', '吉林司法警官职业学院', '长春市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('132757f3-cab6-560b-a223-3b7902a4bb7f', '4122012902', '吉林电子信息职业技术学院', '吉林市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ba7a851d-9a08-58e9-be62-836bede867d8', '4122012903', '吉林工业职业技术学院', '吉林市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('6fbd9ea6-6a8e-5c07-91e9-7e3692664f11', '4122012904', '吉林工程职业学院', '四平市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('23f70efe-e352-5758-bd08-e44d38a75cd1', '4122013743', '白城医学高等专科学校', '白城市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f65bb7d7-d006-56b5-a816-969d61837043', '4122013916', '长春信息技术职业学院', '长春市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a410ca86-6e9d-5629-ad69-dfbc2791ac33', '4122013917', '松原职业技术学院', '松原市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('92a95d74-0a8f-50c4-9e7e-83e7bc279ffc', '4122014107', '白城职业技术学院', '白城市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('84a39213-5b2b-5bfd-bfe8-d569c5c4c894', '4122014190', '长白山职业技术学院', '白山市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('711ca54b-8e41-5ce1-83c8-da988f746bec', '4122014291', '吉林科技职业技术学院', '长春市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d818ce71-69ce-5c1a-be1f-9a7c93a8afa3', '4122014340', '延边职业技术学院', '延边朝鲜族自治州', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('8db658fb-34a9-54c2-ae05-7a96f4d874f3', '4122014426', '吉林城市职业技术学院', '长春市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1a44fcf7-ca28-53c3-8cf8-57d49202b5ba', '4122014567', '吉林职业技术学院', '延边朝鲜族自治州', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('60669664-93df-529c-a93c-a28c254fa8a5', '4122014602', '吉林水利电力职业学院', '长春市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a14f70b4-a9dc-56cd-bc22-4231f88baf71', '4122014603', '长春健康职业学院', '长春市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ef69c593-7600-54e0-9d24-5c027cb1f4ce', '4122014701', '长春早期教育职业学院', '长春市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7e9fffe0-3fa3-5e77-a705-5a782d780bd2', '4122014702', '梅河口康美职业技术学院', '通化市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('9c781bf2-5a72-547f-8f58-7b97698685ea', '4122014743', '吉林通用航空职业技术学院', '吉林市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f2320b46-7b22-52c1-b47a-ca7d6260f8cb', '4122014744', '通化医药健康职业学院', '通化市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('39d7c958-e0d5-505b-a24d-4abbb3a0c8f0', '4122014894', '长春数字科技职业学院', '长春市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('080bbb05-6710-50bb-9cd5-78f6960119c7', '4122014910', '四平现代职业学院', '四平市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d4e3db98-5c63-5b3f-a261-30729a83923c', '4123010212', '黑龙江大学', '哈尔滨市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('60990b00-1a9d-55fd-8c07-d8182e6467b9', '4123010213', '哈尔滨工业大学', '哈尔滨市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a0968555-83d2-564d-a4a0-f3e79186a733', '4123010214', '哈尔滨理工大学', '哈尔滨市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('fcf83eaa-8c87-553a-8b86-c4e709c4d9be', '4123010217', '哈尔滨工程大学', '哈尔滨市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c0464d3b-6253-5066-8e01-fdbe5b21c418', '4123010219', '黑龙江科技大学', '哈尔滨市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('edd6a86e-a3be-5c88-8a56-aa4c6110271c', '4123010220', '东北石油大学', '大庆市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1dcf1d3e-1d32-57c3-8cce-9fafc32fa54a', '4123010222', '佳木斯大学', '佳木斯市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a56c817f-b241-5330-af7d-f2d4223292b7', '4123010223', '黑龙江八一农垦大学', '大庆市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('08b35c1b-fb58-5c5e-bf51-1cd9f915ce12', '4123010224', '东北农业大学', '哈尔滨市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d46a0e0d-fa38-5d55-8b18-ee6691e1f02a', '4123010225', '东北林业大学', '哈尔滨市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('330720bc-40e9-5422-82c2-c69c1f4993cf', '4123010226', '哈尔滨医科大学', '哈尔滨市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('98e6f052-c077-5225-a959-ba468b603ecf', '4123010228', '黑龙江中医药大学', '哈尔滨市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('45fa914a-1010-54bc-b00d-99025731e823', '4123010229', '牡丹江医科大学', '牡丹江市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('0ecb2266-b350-5e3e-b8ff-1ffa60bb3f9f', '4123010231', '哈尔滨师范大学', '哈尔滨市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ce1ca636-bc92-5b1f-979f-14270916e1d3', '4123010232', '齐齐哈尔大学', '齐齐哈尔市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('fadcf978-0fe5-5439-86f8-5309b63a7b6f', '4123010233', '牡丹江师范学院', '牡丹江市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('08e16af7-455a-547a-8e2a-20f5473d359c', '4123010234', '哈尔滨学院', '哈尔滨市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f6e09995-40d1-5a98-b646-9fa586db3b32', '4123010235', '大庆师范学院', '大庆市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('24db2297-504d-5eba-9a5d-a4fe23a3e615', '4123010236', '绥化学院', '绥化市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('9a24e0a8-8ff9-5d6b-b0b2-958dc5558e1c', '4123010240', '哈尔滨商业大学', '哈尔滨市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('3de1b584-78ab-5cf4-a056-cda12d8aab2f', '4123010242', '哈尔滨体育学院', '哈尔滨市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('82453c82-051f-5e97-b057-060f93605525', '4123010245', '哈尔滨金融学院', '哈尔滨市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('2e01b4a3-b58d-520e-b829-08b23c58a7ac', '4123011230', '齐齐哈尔医学院', '齐齐哈尔市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('8b1474c0-ad29-5c01-bb7d-e131282ae790', '4123011445', '黑龙江工业学院', '鸡西市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('983d60bd-1786-55a0-8ceb-8049dd2c348b', '4123011446', '黑龙江东方学院', '哈尔滨市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a80c60f4-f63c-55f6-a7a9-977058045597', '4123011635', '哈尔滨信息工程学院', '哈尔滨市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('dad62da5-d3b8-5c12-bf15-ed3bc9596105', '4123011802', '黑龙江工程学院', '哈尔滨市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e874ac79-1d8e-5885-b484-4d6f73f67020', '4123012729', '齐齐哈尔工程学院', '齐齐哈尔市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('59d2d0c9-e299-5a33-92c6-0ebd27b70b05', '4123013296', '黑龙江外国语学院', '哈尔滨市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('0ec757b7-11c6-50fb-9882-9d1683382652', '4123013298', '黑龙江财经学院', '哈尔滨市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('74c6b35a-602e-5edb-9813-63996c5b1760', '4123013299', '哈尔滨石油学院', '哈尔滨市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c4e12225-8d6e-5987-81bd-99bd5fb29246', '4123013300', '黑龙江工商学院', '哈尔滨市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e7f555a4-b2f1-5a21-84e0-e71fba2ec065', '4123013301', '哈尔滨远东理工学院', '哈尔滨市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('4c2bfb5a-6cbe-5be4-9e8f-e2470977d971', '4123013303', '哈尔滨剑桥学院', '哈尔滨市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1e271b6b-6493-51ae-a032-3b8fe114f073', '4123013304', '黑龙江工程学院昆仑旅游学院', '哈尔滨市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('0fd9c786-c0f6-5faf-bafa-7bb1786e9fb6', '4123013306', '哈尔滨广厦学院', '哈尔滨市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b8281301-4f22-5a15-8b3f-79eec71e0d05', '4123013307', '哈尔滨华德学院', '哈尔滨市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a033b8d4-da54-534a-af6e-6a62e59b3550', '4123013744', '黑河学院', '黑河市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ea3e6c0a-abbf-515b-be60-99d7ed3b8cf5', '4123014560', '哈尔滨音乐学院', '哈尔滨市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('20880029-12f9-5c5b-843c-2d2791abc30c', '4123012911', '哈尔滨职业技术大学', '哈尔滨市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('56def493-ea09-5821-913b-4960372719f6', '4123012726', '黑龙江农业工程职业技术大学', '哈尔滨市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('70406418-0143-5fc0-8079-25dfd7b777e5', '4123012053', '哈尔滨建筑科技职业大学', '哈尔滨市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('0abb6e76-b1d3-50f0-8f48-fe047ff5047d', '4123010238', '齐齐哈尔高等师范专科学校', '齐齐哈尔市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('59e0e6a0-1fc8-5473-a692-bec816965c4c', '4123010872', '伊春职业学院', '伊春市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7fd7bcbb-2604-51d8-a92d-ece8f51f4b2d', '4123011046', '牡丹江大学', '牡丹江市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('6e1169da-3731-5539-87ee-9807bd7cabe4', '4123011449', '黑龙江职业学院', '哈尔滨市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('847bbe1c-e8b0-5b20-b396-8e0eceb24024', '4123012490', '黑龙江艺术职业学院', '哈尔滨市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('fb6d3834-c31a-57ee-974a-5f9b8ae582de', '4123012718', '大庆职业学院', '大庆市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('0a549da5-6351-5669-af3f-64ab3a14af43', '4123012724', '黑龙江林业职业技术学院', '牡丹江市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('8dc7c779-2ef7-5c32-978f-386129a995e7', '4123012725', '黑龙江农业职业技术学院', '佳木斯市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('322d734c-4287-5495-8318-e968d606d342', '4123012727', '黑龙江农垦职业学院', '哈尔滨市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('9acdd5c4-8d23-500f-9e4c-62e2e09d04d7', '4123012728', '黑龙江司法警官职业学院', '哈尔滨市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c376c59d-cd69-5078-8b47-c223a5966c1b', '4123012905', '鹤岗师范高等专科学校', '鹤岗市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('cec1e2a0-5541-5e8f-9e9e-a28dbefcdec9', '4123012906', '哈尔滨电力职业技术学院', '哈尔滨市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1af3f63b-a077-5253-aa1c-e165bebf0f09', '4123012907', '哈尔滨铁道职业技术学院', '哈尔滨市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1c81b530-2fa4-5b8a-830d-35be77aba013', '4123012908', '大兴安岭职业学院', '大兴安岭地区', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d3af3fcd-d762-56e0-ba49-bbe9e98b7be0', '4123012910', '黑龙江农业经济职业学院', '牡丹江市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('2dd767ee-64f6-5291-b2b7-541c49af6859', '4123013302', '哈尔滨传媒职业学院', '哈尔滨市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f3881ad3-587b-5a6f-bb56-05052f7aae16', '4123013448', '黑龙江商业职业学院', '牡丹江市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a7050916-bfba-55a7-a972-84ae4ead2353', '4123013449', '黑龙江公安警官职业学院', '哈尔滨市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('71c741e6-364f-5a13-97eb-dda59eac9d30', '4123013451', '哈尔滨城市职业学院', '哈尔滨市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f17477d4-ba6a-526e-a8bd-07177699e79b', '4123013729', '黑龙江旅游职业技术学院', '哈尔滨市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f2a56bb5-c5fa-59ba-afc8-481490bbaac6', '4123013730', '黑龙江三江美术职业学院', '佳木斯市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('0d2509f5-e5c1-5a59-9bfa-d6a2d182e418', '4123013731', '黑龙江生态工程职业学院', '哈尔滨市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7adb1aa4-7be5-5ac2-9b5c-138c1812338e', '4123013732', '黑龙江能源职业学院', '双鸭山市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('07b7cda4-fba8-5040-bbd1-c6f1e9783b6c', '4123013918', '七台河职业学院', '七台河市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e800d1a6-e5ae-576b-9b52-1e57e58d0501', '4123013935', '黑龙江民族职业学院', '哈尔滨市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('52854c65-0fdd-5b8d-9691-800a909f9519', '4123014017', '大庆医学高等专科学校', '大庆市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('aac6ed28-1d2a-593e-b479-a667e30eee6e', '4123014053', '黑龙江交通职业技术学院', '哈尔滨市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b5fbb9c4-7003-5be6-9c2f-d8165f562e32', '4123014055', '哈尔滨应用职业技术学院', '哈尔滨市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d2154196-1bb5-571a-b6ff-907a70fd00d5', '4123014095', '黑龙江幼儿师范高等专科学校', '牡丹江市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('95b3675f-e4bd-5710-b6f2-a2a8ee905e36', '4123014108', '哈尔滨科学技术职业学院', '哈尔滨市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('8a8d81bd-122f-5d6a-8002-35dc41951e36', '4123014178', '佳木斯职业学院', '佳木斯市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('16bc8251-da4e-5668-9059-6402d68b31be', '4123014272', '黑龙江护理高等专科学校', '哈尔滨市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a537ad8e-a443-528a-a6b9-666732497f24', '4123014400', '齐齐哈尔理工职业学院', '齐齐哈尔市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('230c87f1-2451-53a5-b479-e826bb384e9b', '4123014425', '哈尔滨幼儿师范高等专科学校', '哈尔滨市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('105934e1-7410-502b-94fb-1ae542ec7e62', '4123014540', '黑龙江冰雪体育职业学院', '哈尔滨市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f82d0ba7-fd51-54a7-b514-706c8a2866d1', '4123014633', '哈尔滨北方航空职业技术学院', '哈尔滨市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('fa9827d1-1ca9-51d1-8a63-53d5741a2b87', '4123014911', '哈尔滨商贸职业学院', '哈尔滨市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('fdac7891-4a2a-5fa6-aab8-df0af0645132', '4123014912', '齐齐哈尔立德健康职业学院', '齐齐哈尔市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('37dd9b17-930c-5a58-b36e-e35b0a282a47', '4123014956', '哈尔滨健康职业学院', '哈尔滨市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('67a380a2-8d73-5bfa-8aea-c0170863328e', '4131010246', '复旦大学', '上海市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('26d9016a-fc64-575d-84d8-1c153825bf78', '4131010247', '同济大学', '上海市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d7fe5505-7e29-5da8-b48f-32075a8f5583', '4131010248', '上海交通大学', '上海市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c261825d-022b-58fb-91ef-6d667f9ff50b', '4131010251', '华东理工大学', '上海市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('319b8e0d-2cdd-50f3-aa6b-406b207e48be', '4131010252', '上海理工大学', '上海市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('18deea2d-0fe4-5caf-a865-2bb52a640c99', '4131010254', '上海海事大学', '上海市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('425add27-c57a-5127-9b6b-55796107b597', '4131010255', '东华大学', '上海市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('2f4d0d95-6b1f-51b6-9207-a428d5299f32', '4131010256', '上海电力大学', '上海市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('0ce22b1f-cca5-5ea8-950b-66ba571666e5', '4131010259', '上海应用技术大学', '上海市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('3da550a5-4908-548d-b6fd-4f5077470c44', '4131010262', '上海健康医学院', '上海市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('9e155c02-b4b9-5f04-abfd-61b4ab231303', '4131010264', '上海海洋大学', '上海市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f4276822-0839-5f0b-8a02-cb279da33101', '4131010268', '上海中医药大学', '上海市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('6d374b5f-4777-59b5-9f22-abdb36bcbae5', '4131010269', '华东师范大学', '上海市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('855edf7c-e124-5620-9dd5-78835379e66a', '4131010270', '上海师范大学', '上海市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('8d714e18-b27a-534e-a383-9e38747d145a', '4131010271', '上海外国语大学', '上海市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('62a4dffa-c2be-5bb5-8312-28f1fabc3e82', '4131010272', '上海财经大学', '上海市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('85189999-ef94-54b6-a335-bbbcde4ad5d1', '4131010273', '上海对外经贸大学', '上海市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('012952b0-2e6a-5317-b89f-1f1bae884b01', '4131010274', '上海海关学院', '上海市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('872507c6-67ad-5bce-b8bd-3f798d2322ee', '4131010276', '华东政法大学', '上海市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('eb5ae1db-ba96-589d-8d5b-11ce93504231', '4131010277', '上海体育大学', '上海市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c243a409-49c2-5ed0-ac60-12d228141acf', '4131010278', '上海音乐学院', '上海市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('cb67e251-9cd5-5059-960b-b415264858eb', '4131010279', '上海戏剧学院', '上海市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('9affafab-a217-5cc3-b6df-dcdeacefe5bd', '4131010280', '上海大学', '上海市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('5899263d-509b-5fc7-88a8-756a9ae2a04f', '4131010283', '上海公安学院', '上海市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('5a6219d9-704e-59a2-b43a-d58b0f17ab65', '4131010856', '上海工程技术大学', '上海市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d1f15c84-b045-5d14-a0be-6b25f074269c', '4131011047', '上海立信会计金融学院', '上海市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('59200808-e684-5745-89cf-db2bce36677b', '4131011458', '上海电机学院', '上海市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('deea50ae-8af0-5f57-aa39-9d14fef97d0e', '4131011833', '上海杉达学院', '上海市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('9e93c4f7-0306-5202-a9e8-1ac19e2d2b99', '4131011835', '上海政法学院', '上海市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('8228461a-e3de-5253-b79a-96d7c1613ea6', '4131012044', '上海第二工业大学', '上海市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('2ec2da08-ec1f-5de6-8c67-88edd989903c', '4131012050', '上海商学院', '上海市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('428b67fe-1b4e-5a05-976d-7d5280f706f8', '4131012587', '上海立达学院', '上海市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e711fcff-8a07-50b5-b314-2d225f55e121', '4131012799', '上海建桥学院', '上海市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f5f16dc2-5642-5994-9068-16674132124c', '4131012914', '上海兴伟学院', '上海市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7ba47170-173f-5fd4-980c-1f310af9dab7', '4131012915', '上海中侨职业技术大学', '上海市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c156f910-ad1b-5629-8e9d-24dbcc1e0df7', '4131013632', '上海视觉艺术学院', '上海市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('01ca89f4-cd0a-583f-8ab7-699eee24a59f', '4131013636', '上海外国语大学贤达经济人文学院', '上海市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('328e9021-cb14-548d-b94f-2d69707803c7', '4131013893', '上海师范大学天华学院', '上海市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('0aa7952f-cd63-5142-8481-52dd23d7a828', '4131014423', '上海科技大学', '上海市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d31dd882-25ad-5df5-91aa-8243bb8735c1', '4131016404', '上海纽约大学', '上海市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('5782f6bc-1286-5fd5-bb1b-2c87ffe938cd', '4131010275', '上海旅游高等专科学校', '上海市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d97dedca-08f9-5191-a42c-70308f515a85', '4131010851', '上海东海职业技术学院', '上海市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('2afa15f4-9325-5b6f-b14c-091acafa9f0e', '4131010852', '上海工商职业技术学院', '上海市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('9e13a258-2b1a-53fa-8119-b1afab6336c1', '4131011733', '上海出版印刷高等专科学校', '上海市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('3a208cf5-9240-5e86-9a93-1c7a951d3577', '4131012493', '上海行健职业学院', '上海市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('33298392-1dba-5fe5-88fb-f2b520e78235', '4131012495', '上海城建职业学院', '上海市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e147ec89-f06c-560e-bc56-827da004635b', '4131012497', '上海交通职业技术学院', '上海市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('de1a07a7-6206-53f4-b539-81bddcd25778', '4131012498', '上海海事职业技术学院', '上海市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1ec3ae17-a85a-56b7-8a00-87d191818741', '4131012499', '上海电子信息职业技术学院', '上海市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('977e3823-9d60-5775-a8d1-4c923296d656', '4131012583', '上海震旦职业学院', '上海市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ec3a8f58-f4aa-5460-8b0a-494dc3a8bc0a', '4131012584', '上海民远职业技术学院', '上海市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('6a08bc94-aeaa-57a4-86df-f7fb1d50d6d0', '4131012585', '上海欧华职业技术学院', '上海市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e541ca43-a101-5d68-b9ef-25d9cd19097a', '4131012586', '上海思博职业技术学院', '上海市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('3ebe7fc3-6c06-5d53-9cfa-d568b9887cde', '4131012588', '上海工艺美术职业学院', '上海市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('57925f05-2482-582c-8f80-9a31267b788c', '4131012798', '上海济光职业技术学院', '上海市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('68369369-f0a2-5b32-9b0b-b98d790dd8ba', '4131012800', '上海工商外国语职业学院', '上海市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f7bb92f6-5819-58e3-9849-a07efc498399', '4131012801', '上海科学技术职业学院', '上海市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('fbd0fd62-ed89-5a3f-8a2e-56e3f79296c4', '4131012912', '上海农林职业技术学院', '上海市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e48e22ca-6215-505a-a664-ce44b7c160ce', '4131012913', '上海邦德职业技术学院', '上海市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f14e9627-1b7f-59f7-b185-e75acc3b44f0', '4131013747', '上海电影艺术职业学院', '上海市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('710801c4-aab7-5349-a60f-fe09b07e9e7b', '4131013907', '上海中华职业技术学院', '上海市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b284aa7a-d455-5955-99a6-d2ac11b1a26b', '4131014023', '上海工会管理职业学院', '上海市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('4f7fea83-bf40-5b68-a8e7-e9f4d446ce0c', '4131014394', '上海民航职业技术学院', '上海市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b37dc14f-ea62-5cbf-a5e6-4b3de819fa76', '4131014745', '上海南湖职业技术学院', '上海市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ec0ebe92-fd22-59a2-b292-1f6200dd4f58', '4131014778', '上海科创职业技术学院', '上海市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('8c57fe92-d822-5605-a6c9-9767faf74f2f', '4131014779', '上海闵行职业技术学院', '上海市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('88528739-edfc-5bc6-b425-9927a436df1a', '4131014780', '上海现代化工职业学院', '上海市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09');
INSERT INTO public.institutions (id, moe_institution_code, name, province, education_level, category, source, source_version, created_at, updated_at) VALUES
	('b87146fa-edd5-5346-88f6-b072666a9023', '4131014781', '上海建设管理职业技术学院', '上海市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('2d5f645a-5bc5-5e9a-923b-e029c8616724', '4131014895', '上海浦东职业技术学院', '上海市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f572198e-f0c7-53f7-a000-6e0629d1d636', '4132010284', '南京大学', '南京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c6e0e70a-42c8-5de5-974f-7b01e40935f9', '4132010285', '苏州大学', '苏州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e6d84149-17ae-53ce-b7ba-76cbdfea07c3', '4132010286', '东南大学', '南京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b884f80f-d808-5d71-8041-e07b8e1c3ffe', '4132010287', '南京航空航天大学', '南京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('fff7c5f2-69b5-5719-8e1d-8a6431e17b63', '4132010288', '南京理工大学', '南京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('55845803-351a-5a01-9cf3-7bd3e594d82c', '4132010289', '江苏科技大学', '镇江市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('85195e44-f725-59f1-8894-c0b29ba50437', '4132010290', '中国矿业大学', '徐州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e023f375-f327-5871-a75a-bb234f9a60fd', '4132010291', '南京工业大学', '南京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('8306f319-df51-5bf4-8b9b-9c64d5736dce', '4132010292', '常州大学', '常州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('147cb15e-10cf-554f-8288-11cf7b6bc88d', '4132010293', '南京邮电大学', '南京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1f6d2500-815f-5b54-b076-12fd80dfc4e8', '4132010294', '河海大学', '南京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('9aa15dbb-0f13-51a1-a0a9-1ff26c007918', '4132010295', '江南大学', '无锡市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7546a526-d99c-532b-ba9f-f40c7591dc8e', '4132010298', '南京林业大学', '南京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('40c71cf2-d46d-5ef4-8b66-70a33e0d58a2', '4132010299', '江苏大学', '镇江市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('85d9f411-ae29-5bcd-a22e-7e0570996709', '4132010300', '南京信息工程大学', '南京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7f2771dd-2b33-5a0a-b3d1-1cfd92613f85', '4132010304', '南通大学', '南通市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1dd83d01-eb9f-589d-9737-af6f076dad65', '4132010305', '盐城工学院', '盐城市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('38c3540a-1c25-54f7-9a02-9991b5154a0f', '4132010307', '南京农业大学', '南京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('939fc677-4193-5a3d-a495-611f862a4dc8', '4132010312', '南京医科大学', '南京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7a42e90a-55c6-5481-b18a-0a1d6ca378da', '4132010313', '徐州医科大学', '徐州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('3974c859-9acd-5906-849d-f8bbcd0fb909', '4132010315', '南京中医药大学', '南京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c42a5bfa-ae46-563a-b090-fecc4bf43cde', '4132010316', '中国药科大学', '南京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ad4d165e-1ccf-50bd-9a5a-f6195f6545cd', '4132010319', '南京师范大学', '南京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('94735cd1-7fbe-5c94-aca6-83da9cce9e09', '4132010320', '江苏师范大学', '徐州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('2f57a9d1-a82c-5691-b39f-764993d988b4', '4132010323', '淮阴师范学院', '淮安市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d19125d8-bb67-551c-afb5-00dd154fc6b1', '4132010324', '盐城师范学院', '盐城市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('df5e9e7a-26d3-54b7-989b-87776978eda8', '4132010327', '南京财经大学', '南京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e5be91f8-7781-5a42-b618-f58301c88881', '4132010329', '江苏警官学院', '南京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a5fcc592-228f-5c21-9592-ff64d65b0e11', '4132010330', '南京体育学院', '南京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('eac7dcbe-6423-5b00-87d8-5193557686b6', '4132010331', '南京艺术学院', '南京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('4445b50b-addf-5a80-b3a6-ac1844444b49', '4132010332', '苏州科技大学', '苏州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('bca79655-3376-55a1-8d2f-ee50c9dc98e4', '4132010333', '苏州工学院', '苏州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d5f455ee-f4f8-5d3d-aff5-6aead2669838', '4132010850', '南京工业职业技术大学', '南京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f65e169a-e6fc-58d8-9d03-24f6e3a6ff46', '4132011049', '淮安大学', '淮安市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('34bcfb21-c8c2-5030-9615-5c09c8e886d9', '4132011055', '常州工学院', '常州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('378e8926-a53a-5867-873f-8b8f4ad9a534', '4132011117', '扬州大学', '扬州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('bca17165-5b6c-5f4e-b043-3a1732c30c79', '4132011122', '三江学院', '南京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e929c7c6-de55-5025-8a6d-44bf26ebd4a3', '4132011276', '南京工程学院', '南京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d16f34ab-c3c9-5ece-987c-6dc2e7c479ac', '4132011287', '南京审计大学', '南京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('bd0c69f6-25bd-5142-bd71-fc953b69bac6', '4132011460', '南京晓庄学院', '南京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('324432fb-9945-5506-8d57-3ac940cdd4e2', '4132011463', '江苏理工学院', '常州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('95305354-220b-5023-a171-a320046878b2', '4132011641', '江苏海洋大学', '连云港市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('244fc572-cccb-5034-b17b-d2fe9984c584', '4132011998', '徐州工程学院', '徐州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f5a3ddaf-13d6-5d8a-97e8-7ebcffe2e190', '4132012048', '南京特殊教育师范学院', '南京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('af922723-99e7-57d1-af82-4672cbdf47de', '4132012056', '南通理工学院', '南通市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('654eb725-d607-5bfc-9a7d-7fd50a012dd9', '4132012213', '南京警察学院', '南京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('89239f16-6636-5693-bb08-85e0cf880258', '4132012689', '东南大学成贤学院', '南京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7cddf4e3-388f-5015-813c-1ecb8151f0d0', '4132012917', '泰州学院', '泰州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('acf894ca-e59e-5030-a60d-52f33c41c9ad', '4132013571', '无锡太湖学院', '无锡市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('8ca6b52a-8cf6-5a69-8cb5-0dc47b326d8d', '4132013573', '金陵科技学院', '南京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e7180c61-46b7-58e7-9bc2-a8dd836f2105', '4132013579', '中国矿业大学徐海学院', '徐州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('390775fe-5239-55df-ae5a-461b0b132353', '4132013646', '南京大学金陵学院', '南京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7560b5bb-3d2e-522f-9da6-8e97c02f099b', '4132013654', '南京理工大学紫金学院', '南京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('88a6e654-34f6-5599-a1b0-b1da2e79440b', '4132013655', '南京航空航天大学金城学院', '南京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('751f85d2-d5bf-53c2-b51d-48f1bab844b7', '4132013687', '南京传媒学院', '南京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7ef0158f-b10a-5bb3-9934-272409b76bc5', '4132013842', '南京理工大学泰州科技学院', '泰州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f34f624c-5aaf-50fc-8916-d5d5a211634f', '4132013843', '南京师范大学泰州学院', '泰州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('735bd2e7-cb5e-5839-ac62-904990214d6c', '4132013905', '南京工业大学浦江学院', '南京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('3a2ecbec-d3b2-5fbf-8772-d98c64a63014', '4132013906', '南京师范大学中北学院', '镇江市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('8a31f8e6-9032-56fc-ae64-cdcad3c63ee9', '4132013980', '南京医科大学康达学院', '连云港市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('07dad4c1-248c-5672-aa13-9c05e1e6df59', '4132013981', '南京中医药大学翰林学院', '泰州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('5f339175-89e9-5d8f-9bf5-a21ecafa0415', '4132013982', '无锡学院', '无锡市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e58f9009-9e53-5912-afe3-5518f7ded1f4', '4132013983', '苏州城市学院', '苏州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('095602b0-2dd0-5b56-b947-07d634685e27', '4132013984', '苏州大学应用技术学院', '苏州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a63b5d31-25a3-59ee-b818-f12e394e2be9', '4132013985', '苏州科技大学天平学院', '南京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('931bfb26-e809-5506-b0dd-0cf4ac713ec2', '4132013986', '江苏大学京江学院', '镇江市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c780ed23-7c17-544b-8351-5fa257853081', '4132013987', '扬州大学广陵学院', '扬州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e6deb759-6844-5b87-ba35-a6884d64fb7a', '4132013988', '江苏师范大学科文学院', '徐州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b4d37cd5-e2ce-51e9-acd4-2d0bf46ac146', '4132013989', '南京邮电大学通达学院', '扬州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('2f221150-1261-51cb-836c-88c72e0333fd', '4132013990', '南京财经大学红山学院', '南京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('836452ed-ca7c-53f2-b507-c7d39faf7acb', '4132013991', '江苏科技大学苏州理工学院', '苏州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ede410b4-a6b1-593b-8375-e44c8f3b58eb', '4132013992', '常州大学怀德学院', '泰州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ff0c6177-f0ff-5803-a337-a4b6b92dc65d', '4132013993', '南通大学杏林学院', '南通市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d4c36f5f-0e38-5aa6-8653-cf1a57d49b68', '4132013994', '南京审计大学金审学院', '南京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('77eca5d0-4888-5962-816a-9b90821e8a23', '4132014160', '宿迁学院', '宿迁市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ede05651-e3e8-540a-86b2-13b73380092b', '4132014436', '江苏第二师范学院', '南京市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c9830a64-6f26-5bbc-b24c-cdfbbaa4cfbd', '4132016403', '西交利物浦大学', '苏州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('92a28f19-f150-5349-bcb6-5d3ce71afa81', '4132016406', '昆山杜克大学', '昆山市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('40cf9017-7ae0-5e2c-9e79-4180df93af36', '4132011585', '连云港师范学院', '连云港市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('9f8b3c48-c10d-5a16-924a-455de683f60e', '4132010848', '无锡职业技术大学', '无锡市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('fb7ad7c4-8f29-5ccb-86ce-bc3f3f6b4c20', '4132011054', '苏州职业技术大学', '苏州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('dd0583ef-940b-5b26-b57f-8a30c1cc2b25', '4132011462', '扬州职业技术大学', '扬州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('520a0a8c-9c94-5961-a31a-79a0bf9c48f6', '4132010849', '江苏建筑职业技术大学', '徐州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('76bd8153-c014-56f0-add8-34a6bdda825d', '4132012317', '常州信息职业技术大学', '常州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('5ac8d38d-859b-59cc-b456-fff4692066c9', '3632000466', '盐城幼儿师范高等专科学校', '盐城市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('facff5d9-aa19-5033-a4af-81f20d2d0871', '3632000583', '苏州幼儿师范高等专科学校', '苏州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('202e27c3-52f9-5e45-aac9-5d049abd9902', '4132010826', '明达职业技术学院', '盐城市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a13ec95c-a26f-56de-b9af-8c5c04cf5484', '4132010958', '江苏工程职业技术学院', '南通市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('3982c2ac-f00c-5d5b-9e65-aa3dd0686030', '4132010960', '苏州工艺美术职业技术学院', '苏州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('0b511be5-b7a3-554e-b1f6-bd1192427108', '4132011050', '连云港职业技术学院', '连云港市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ba6b1ab9-9158-56d7-aedf-bdc1fdaa866c', '4132011051', '镇江市高等专科学校', '镇江市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('82f797e9-83e6-5ccd-8bda-10c866aee4c9', '4132011052', '南通职业大学', '南通市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('878856df-709f-52a1-a1f1-560e13818033', '4132011288', '沙洲职业工学院', '苏州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f44b0ca4-4672-5069-ae12-9104d5cbfafd', '4132012047', '江苏经贸职业技术学院', '南京市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('bcffa457-6eb8-58df-8bd7-9b050829f04f', '4132012054', '九州职业技术学院', '徐州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('58d526ed-c00c-5905-953d-ebc5d901839a', '4132012078', '硅湖职业技术学院', '苏州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('66bdb793-53d1-526d-bb95-076837621fc7', '4132012106', '泰州职业技术学院', '泰州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ebdf48b7-cffe-5bbd-a9bb-93a731b3c0e7', '4132012678', '江苏联合职业技术学院', '南京市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a5774656-66d0-50f5-ab5d-89d8994e1d0a', '4132012679', '江苏海事职业技术学院', '南京市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('8875185b-a015-54f7-8e78-7ad6bf5199a6', '4132012680', '应天职业技术学院', '南京市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1c6320c9-942c-5660-b8be-c4cd6f4da6c6', '4132012681', '无锡科技职业学院', '无锡市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('3cc8edd6-b2b1-5643-856a-3128443d2443', '4132012682', '江苏医药职业学院', '盐城市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b96d1464-2af3-520e-886e-f2cfc4d890e3', '4132012683', '扬州环境资源职业技术学院', '扬州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a4f22f55-fad3-5a06-8d05-60f1dc081223', '4132012684', '南通科技职业学院', '南通市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a9eae04a-90d8-58f6-a0b2-4d2e151f2f73', '4132012685', '苏州经贸职业技术学院', '苏州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('dcecee82-8ca7-5a6c-ac7d-1e132eee449c', '4132012686', '苏州工业职业技术学院', '苏州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f9a8598f-0d60-5040-ad2a-bb7ea2d0bb4b', '4132012687', '苏州托普信息职业技术学院', '苏州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('0df06d55-67d1-5cff-83f4-91ced87989ad', '4132012688', '苏州卫生职业技术学院', '苏州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('fb87a359-54cf-5bfc-a49c-06aeedf0bd6c', '4132012702', '无锡商业职业技术学院', '无锡市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c08e3317-d67c-55c4-a190-be6a79106010', '4132012703', '江苏航运职业技术学院', '南通市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f037b887-20b6-56ef-8227-7dbacea1d3db', '4132012804', '南京交通职业技术学院', '南京市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f3f9799c-9801-57c9-a5ae-45e554db250e', '4132012805', '江苏电子信息职业学院', '淮安市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('997030a9-8b83-5af2-9905-4fe158c671af', '4132012806', '江苏农牧科技职业学院', '泰州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c96147a2-6a1e-52d8-88ea-f4f27e37b107', '4132012807', '常州纺织服装职业技术学院', '常州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('10aaeb91-39a5-5bb5-ba37-8efe50c9d5ee', '4132012808', '苏州农业职业技术学院', '苏州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d179b39d-e94c-5d3f-a19b-2605c6bab2b0', '4132012809', '苏州工业园区职业技术学院', '苏州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7f0fa909-39f1-5e2e-967c-8e10904d5c52', '4132012918', '太湖创意职业技术学院', '无锡市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('13824304-1ff2-5219-a898-cc1ee75a9969', '4132012919', '炎黄职业技术学院', '淮安市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('04dcfc22-2403-5d90-a82a-7aff284d871e', '4132012920', '南京科技职业学院', '南京市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('821c6058-4a1b-56e4-ba55-fe4eb14c845c', '4132012921', '正德职业技术学院', '南京市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('96d15ef3-76cc-56c5-aaaf-efe4be525ca1', '4132012922', '钟山职业技术学院', '南京市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('853a59b2-551e-54ab-81c1-a2c24c7bbfe7', '4132012923', '无锡南洋职业技术学院', '无锡市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('12b890c0-cd55-5efa-8f5b-63a0cf6ee51d', '4132013017', '江南影视艺术职业学院', '无锡市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('04a8ab73-f876-5f74-ac97-886544508e54', '4132013100', '金肯职业技术学院', '南京市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('32ab5ac9-4960-5467-8d2f-5a2c59c013e5', '4132013101', '常州工业职业技术学院', '常州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('95235aa3-fd26-5580-8739-6e82ff32c319', '4132013102', '常州工程职业技术学院', '常州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('47c14bb1-120b-5582-9aee-937899766891', '4132013103', '江苏农林职业技术学院', '镇江市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('4ca8c625-44bc-50ad-bf21-675d0886af1a', '4132013104', '江苏食品药品职业技术学院', '淮安市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b8fe8dc9-79db-5c96-b88f-e085e8cf1b57', '4132013105', '建东职业技术学院', '常州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('370556a6-1375-5861-b102-341b5d30d6d8', '4132013106', '南京铁道职业技术学院', '南京市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('90ca8a4e-0907-58cd-96dd-a7b31102ffd6', '4132013107', '徐州工业职业技术学院', '徐州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c9ca3f3b-940e-5b67-aea5-511533dad602', '4132013108', '江苏信息职业技术学院', '无锡市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7834cc24-a98b-521b-a41c-9ea1989bf870', '4132013110', '宿迁职业技术学院', '宿迁市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('56dff894-bb94-58b3-a5f2-13a00ae86726', '4132013112', '南京信息职业技术学院', '南京市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('af8663be-9a23-5883-a265-239681c8ac23', '4132013113', '江海职业技术学院', '扬州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('cac03a9a-7cf5-55c7-8196-e5472633d13c', '4132013114', '常州机电职业技术学院', '常州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f5cf0779-5c10-5ff1-a30f-460b7988c754', '4132013137', '江阴职业技术学院', '无锡市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('df059c70-cfce-54c4-94ba-1fb57bbe99ad', '4132013748', '无锡城市职业技术学院', '无锡市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('3f943de3-0617-5645-8ba4-c2a0eb1aa217', '4132013749', '无锡工艺职业技术学院', '无锡市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('3c0fc023-7bc1-5c71-b4ac-45f79c8540cf', '4132013750', '金山职业技术学院', '镇江市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c0beee40-70af-562e-b6e4-4a28e4a8a94e', '4132013751', '苏州健雄职业技术学院', '苏州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('88da4c0c-a9c6-5fbb-b3de-ee3b9c5994ac', '4132013752', '盐城工业职业技术学院', '盐城市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('80d7c3d1-9377-5488-8feb-54c3062a7019', '4132013753', '江苏财经职业技术学院', '淮安市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c28aa87f-27ef-59be-ab7a-fa55ad15936d', '4132013754', '扬州工业职业技术学院', '扬州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1fbe0fe8-2d44-5da4-a52c-3ecc6290aaf1', '4132013962', '苏州百年职业学院', '苏州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('bcf6de01-f1fa-52eb-b013-49f28644fc65', '4132013963', '昆山登云科技职业学院', '苏州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('573e799f-f86b-53b0-a677-731e74e1d260', '4132013964', '南京视觉艺术职业学院', '南京市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('47459e2b-9670-5cc4-ad36-7f18603e6d4a', '4132014000', '江苏城市职业学院', '南京市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('9adac7d0-3c1c-5f3a-b44e-e257fcd08ec5', '4132014001', '南京城市职业学院', '南京市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d90753e8-ccfd-5fdb-b055-b67065afdd0d', '4132014056', '南京机电职业技术学院', '南京市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c3881be9-2237-5865-b7ad-420d327e7df5', '4132014163', '苏州高博职业学院', '苏州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a944576b-f3cb-57aa-acfa-02c3cac81258', '4132014180', '南京旅游职业学院', '南京市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('563cfe9c-41e7-5a17-84f6-d07ffc89b60f', '4132014255', '江苏卫生健康职业学院', '南京市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1bd1ca01-1223-5ae3-9174-4ba94cf743d0', '4132014256', '苏州信息职业技术学院', '苏州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a2629f70-307d-54aa-be94-bb9b6051f567', '4132014293', '宿迁泽达职业技术学院', '宿迁市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('2a608944-72c0-5ad9-8134-7b665a020e1f', '4132014295', '苏州工业园区服务外包职业学院', '苏州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('8b1bc20b-c50d-5e2d-b6bd-c14c1b279195', '4132014329', '徐州幼儿师范高等专科学校', '徐州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f7687753-bac0-59cf-91fd-92fab021d988', '4132014401', '徐州生物工程职业技术学院', '徐州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a363aa8c-83b7-5b06-821d-68b045df0da7', '4132014475', '江苏商贸职业学院', '南通市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('4300d91d-6819-5b13-8bb2-0d713e66c6c4', '4132014493', '南通师范高等专科学校', '南通市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('cd872c9f-06bf-5d59-b6a2-dff3df9858f6', '4132014528', '扬州中瑞酒店职业学院', '扬州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('98f6ed36-fc9e-5cef-b735-e984cc125ff4', '4132014541', '江苏护理职业学院', '淮安市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('5c44b906-10ab-520d-9b76-5fd2355daf94', '4132014542', '江苏财会职业学院', '连云港市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('83f5fdc9-c773-5881-8cdb-943328d11402', '4132014543', '江苏城乡建设职业学院', '常州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('bdb081e7-4709-5210-a325-db21906b8221', '4132014568', '江苏航空职业技术学院', '镇江市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('46e00e8b-57d7-57a4-b357-e8d71785ff0a', '4132014589', '江苏安全技术职业学院', '徐州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('8c134b74-c44e-50b2-87dc-bdbc5d695162', '4132014604', '江苏旅游职业学院', '扬州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('bb5ab80a-15b8-5e18-b10f-acbb1667f12d', '4132014773', '常州幼儿师范高等专科学校', '常州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a9fa329a-b358-57b9-9fd4-dfd4716a23c8', '4132014841', '江苏司法警官职业学院', '南京市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('9f18c1cd-cb07-538f-8512-f15ae2491d41', '4132014853', '盐城农业科技职业学院', '盐城市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('55abb46e-1747-5650-af80-6ccf306eab6a', '4132014854', '宿迁幼儿师范高等专科学校', '宿迁市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c6a87d12-d1cf-55d0-b632-66c9771f9954', '4132014855', '无锡师范高等专科学校', '无锡市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('bf37958e-3aa0-5d0e-97b9-55a0be67ec6a', '4132014913', '常州铁道职业技术学院', '常州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('764904da-bcd2-5edb-9ed7-04e252cc95e7', '4132014914', '苏州旅游职业学院', '苏州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('0708639a-2904-5e30-87b1-7289863f5584', '4132014915', '南通卫生健康职业学院', '南通市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('cf893745-0c17-56a6-b25e-844703be523f', '4133010335', '浙江大学', '杭州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d1cc0101-fae9-505c-a8f3-f04db5869f6d', '4133010336', '杭州电子科技大学', '杭州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d24a3bb8-3842-564b-9ab4-5f1177fd1fe2', '4133010337', '浙江工业大学', '杭州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7fb8fa8e-cadd-5e71-b8bb-0e799fb98753', '4133010338', '浙江理工大学', '杭州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d0019e88-ad3d-59d5-82fb-c99e39cc0475', '4133010340', '浙江海洋大学', '舟山市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('501b65cb-b238-5da7-bb37-d803d80d4dd3', '4133010341', '浙江农林大学', '杭州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('80878659-461c-507e-9625-4a14e648427f', '4133010343', '温州医科大学', '温州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b9eee32a-70ad-5b32-a25c-0d56fcfb5b35', '4133010344', '浙江中医药大学', '杭州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('55e0dff3-94b1-5bb2-a47c-1d703d25b3e1', '4133010345', '浙江师范大学', '金华市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('4ce64695-c539-5eb2-9d20-79568eada9ac', '4133010346', '杭州师范大学', '杭州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('2e2fade1-7d92-5ef2-a7a8-ae2309641c12', '4133010347', '湖州师范大学', '湖州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('5f80a075-6a63-503d-91ce-31079dbc6431', '4133010349', '绍兴大学', '绍兴市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('6cd98c6d-a389-5c38-8ad5-7b8d0a64e6c6', '4133010350', '台州学院', '台州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7d91b510-8cd6-5dff-bd44-fde321b4dd59', '4133010351', '温州大学', '温州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('8a93dc06-3b5b-59c3-b96d-da7ce13ecf53', '4133010352', '丽水学院', '丽水市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7213cd50-4f91-5f36-ba69-4cb97f814ca0', '4133010353', '浙江工商大学', '杭州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('36ac27f4-a746-59cf-a0ff-3ed476158c33', '4133010354', '嘉兴大学', '嘉兴市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('790b0a60-1181-5013-afb1-06cc12fe98d2', '4133010355', '中国美术学院', '杭州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1658e519-2de7-542e-80f7-06507c66e825', '4133010356', '中国计量大学', '杭州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('49015a96-a2a8-5f0d-aaf0-8ccbb00ec33e', '4133010876', '浙江万里学院', '宁波市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('984de2b0-bfcf-5cd6-8eae-fc7ceb92699f', '4133011057', '浙江科技大学', '杭州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('5d996b72-59ae-521f-abac-b0a379fe16e2', '4133011058', '宁波工程学院', '宁波市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('9b9ab941-74e9-52a9-af39-aef36bb4e14c', '4133011481', '浙江水利水电学院', '杭州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7f67b504-ef3c-53fa-a56f-58d429c15c97', '4133011482', '浙江财经大学', '杭州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('484ee67c-6365-50c8-81c4-2c597f7dd4b5', '4133011483', '浙江警察学院', '杭州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('74338225-8a69-551c-9a5e-5a221c8e5d80', '4133011488', '衢州学院', '衢州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e32f65ca-79c0-580b-8028-7b8149be8702', '4133011646', '宁波大学', '宁波市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('101dd0a8-c5ee-5033-84e4-d4796ce4a06e', '4133011647', '浙江传媒学院', '杭州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a56de097-981e-547f-8d73-7db6c6bbd487', '4133011842', '浙江树人学院', '杭州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('60697f3f-1cef-55e8-a74d-6f0f508455a5', '4133012792', '浙江越秀外国语学院', '绍兴市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c0e18c59-4cb2-58ac-a273-f84d4006c714', '4133013001', '宁波财经学院', '宁波市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('3cab573f-533b-5673-8080-0f06dcbacc12', '4133013021', '浙大城市学院', '杭州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f8140861-6413-5ceb-82b0-74ecf0458f3b', '4133013022', '浙大宁波理工学院', '宁波市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e0ac26f0-638b-5a67-b704-de52c95b2ca8', '4133013023', '杭州医学院', '杭州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e01d18d0-1f01-58ba-837e-ec3c793c746e', '4133013029', '浙江广厦建设职业技术大学', '金华市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('9c015d81-1e1b-5725-961b-f58b26301701', '4133013275', '浙江工业大学之江学院', '杭州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('720816ca-154f-5ab4-9175-7902415a95f0', '4133013276', '浙江师范大学行知学院', '金华市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ad3c79e1-98c5-5b5c-b6f3-b2ca98dc5c14', '4133013277', '宁波大学科学技术学院', '宁波市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('714622fb-ecdb-5127-89bd-3aad78978a57', '4133013279', '杭州电子科技大学信息工程学院', '杭州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('118d2ef1-d29a-573e-8f6e-c03212b58871', '4133013280', '浙江理工大学科技与艺术学院', '杭州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('043a20ca-fa56-54c0-bf21-1f8059886e2d', '4133013283', '浙江农林大学暨阳学院', '绍兴市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('cbca4fe6-273f-533b-a6c7-97c2958899d4', '4133013284', '温州医科大学仁济学院', '温州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('301d333e-7cd1-578c-8e40-9548100985df', '4133013285', '浙江中医药大学滨江学院', '杭州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('156cefb9-2e9b-54e1-986c-35e163ca01d7', '4133013286', '杭州师范大学钱江学院', '杭州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a0a25f32-e8e3-53c5-943e-9b0e6341469c', '4133013287', '湖州学院', '湖州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e9ac3ea2-5ebf-5bbf-bec5-459a7ebad72d', '4133013288', '绍兴理工学院', '绍兴市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e48833b8-50fa-5c08-bee0-d825c231995a', '4133013289', '温州理工学院', '温州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ef5894d7-1379-5f9d-a446-7332958c3016', '4133013290', '浙江工商大学杭州商学院', '杭州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c7871d2c-ba91-557d-89fe-c2ff116f7e55', '4133013291', '嘉兴南湖学院', '嘉兴市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('5088b883-f91f-596f-8353-a19730e61b25', '4133013292', '中国计量大学现代科技学院', '杭州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('8e519331-50a9-51ee-befb-4650ab10f36b', '4133013294', '浙江财经大学东方学院', '嘉兴市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e12963c7-c216-5689-be92-162ed9c18ddc', '4133013637', '温州商学院', '温州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('6bed9c50-9da2-5116-a7a6-70f9243bba55', '4133014206', '同济大学浙江学院', '嘉兴市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ddc59ab4-ce87-5b58-b4bc-5b1873699471', '4133014207', '上海财经大学浙江学院', '金华市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('cdcb8b81-58ba-5d1c-91ef-10dc12ccf42b', '4133014275', '浙江外国语学院', '杭州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('5aecb203-c9b5-5f99-be1d-d7cf14745c15', '4133014535', '浙江音乐学院', '杭州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ed5596fd-b591-5eb9-8601-fff7fdef059a', '4133014626', '西湖大学', '杭州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('6254bb58-512e-5341-a8b0-c62f484fb222', '4133016207', '浙江药科职业大学', '宁波市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7b9968d4-c65b-5e6e-9889-4573a5214092', '4133012061', '金华职业技术大学', '金华市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('fd07827b-20e7-5944-add8-d340b2851d34', '4133012861', '浙江机电职业技术大学', '杭州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('0481cde0-56a9-5304-b670-4bac3ac6c12e', '4133016301', '宁波诺丁汉大学', '宁波市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('817de5ac-d634-597f-8d14-5b0a602cbdb8', '4133016405', '温州肯恩大学', '温州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b3501e21-3f1b-5b67-82d6-f0107686c937', '4133010863', '宁波职业技术大学', '宁波市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a0088e7e-6606-50ee-9db4-e0db8ff7b045', '4133012872', '杭州职业技术大学', '杭州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('476521c1-631d-5f57-9ab7-5da7d380457c', '4133014943', '宁波东方理工大学', '宁波市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('3cd6b344-41f1-5dd6-ab2f-5a27a2a7e8fc', '4133010864', '温州职业技术大学', '温州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('33369c6c-7dec-5f9f-950d-03f03d17010e', '4133012036', '浙江交通职业技术学院', '杭州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('16e42d56-6ae8-5697-979b-23eec5970aa6', '4133012645', '宁波城市职业技术学院', '宁波市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('61731197-38d1-562a-90f0-bcd853616e8e', '4133012646', '浙江电力职业技术学院', '杭州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('34761a6b-7173-59d1-b888-7c24debcc381', '4133012647', '浙江同济科技职业学院', '杭州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('091b08a0-d784-54b7-9dd0-e5a54d9db8e1', '4133012789', '浙江工商职业技术学院', '宁波市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('472a1416-b81f-5b4d-a332-d1d621d151a6', '4133012790', '台州职业技术学院', '台州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('763a3077-5c66-5414-90dc-12a148db2740', '4133012791', '浙江工贸职业技术学院', '温州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09');
INSERT INTO public.institutions (id, moe_institution_code, name, province, education_level, category, source, source_version, created_at, updated_at) VALUES
	('1caf4d57-dde6-589e-9df7-a44b11800d52', '4133012862', '浙江建设职业技术学院', '杭州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f771ff08-c814-521f-a53e-00f92331f2cd', '4133012863', '浙江艺术职业学院', '杭州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('67ac3193-6d9d-51e2-b334-5dad7580ecf9', '4133012864', '浙江经贸职业技术学院', '杭州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('60ea0c4c-6dfa-5b27-b714-7fcc17a82e50', '4133012865', '浙江商业职业技术学院', '杭州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('9046d643-8fd5-5adf-9711-e1c2c738b693', '4133012866', '浙江经济职业技术学院', '杭州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('88f8a3e4-858d-5d31-9e16-13720bfbd0b0', '4133012867', '浙江旅游职业学院', '杭州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7ab7e9c3-bcd3-57f6-b47c-54005137d890', '4133012868', '浙江育英职业技术学院', '杭州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d4031cb3-788e-54ec-9249-27834fa038be', '4133012869', '浙江警官职业学院', '杭州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b7a5d01b-f3fb-5ae7-9a1f-651b3df28982', '4133012870', '浙江金融职业学院', '杭州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('8780db1e-67c2-5881-b304-51a3d3ba254a', '4133012871', '浙江工业职业技术学院', '绍兴市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('921fcf7d-695c-5276-8cc9-e119779c5730', '4133012874', '嘉兴职业技术学院', '嘉兴市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('71308e1d-ca88-5f2f-925b-056b3321acdf', '4133012875', '湖州职业技术学院', '湖州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('272ab09c-40f9-5eb3-8575-9790d2c3fd59', '4133012876', '绍兴职业技术学院', '绍兴市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('dd7b848d-d8e7-570a-9d41-b5616a9aa797', '4133012877', '衢州职业技术学院', '衢州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('4aecd0ce-ab49-54ef-ba97-c4c0d4d440f4', '4133012878', '丽水职业技术学院', '丽水市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('334bbf05-848a-5c4d-8e48-f5930460ebe5', '4133013002', '浙江东方职业技术学院', '温州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('44193387-be7d-532b-85eb-88da56c1deb5', '4133013003', '义乌工商职业技术学院', '金华市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('38848c66-0cd7-59d9-9168-a73c43a20eb7', '4133013025', '浙江纺织服装职业技术学院', '宁波市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d5e4da60-a44f-5f17-b286-821b38db6a43', '4133013026', '杭州科技职业技术学院', '杭州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('41759fe5-af13-5c38-9438-3f889222676f', '4133013027', '浙江长征职业技术学院', '杭州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f5cbb7bd-f3ca-5de7-959b-984883fb6062', '4133013028', '嘉兴南洋职业技术学院', '嘉兴市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('2a96d087-58a2-515b-9b0b-672a828de3ff', '4133013030', '杭州万向职业技术学院', '杭州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('9d7e051d-bbe8-5e00-922b-a87a9a931629', '4133013688', '浙江邮电职业技术学院', '绍兴市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('91ea048a-a462-5dc4-8312-fe5085eae48a', '4133013742', '宁波卫生职业技术学院', '宁波市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('450bb6d1-05d4-505f-820b-a45be4dbbfba', '4133013746', '台州科技职业学院', '台州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('3a376338-2022-52e8-a229-f8577999c587', '4133013853', '浙江国际海运职业技术学院', '舟山市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('92f9ed4a-91d3-537c-bff4-cdd2b887148a', '4133013854', '浙江体育职业技术学院', '杭州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('9a98e0c9-ae88-5fcf-acf4-b9bea60e26b9', '4133014088', '温州科技职业学院', '温州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b44deab3-a5c9-5d48-b2bf-c2170302fab6', '4133014089', '浙江汽车职业技术学院', '台州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('752e9835-7efd-5fa2-8501-4aae40d1de69', '4133014090', '浙江横店影视职业学院', '金华市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('dbb16ee6-6d0d-5191-a8f7-2c8a6ba7dabf', '4133014269', '浙江农业商贸职业学院', '绍兴市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('aa7d09c8-ba27-548e-9c60-cfe571bb5163', '4133014431', '浙江特殊教育职业学院', '杭州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('fb60ed8a-cac8-56c8-8322-921abc9a8e56', '4133014492', '浙江安防职业技术学院', '温州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('3a564d12-8e24-5387-858f-3c948e3bb102', '4133014703', '浙江宇翔职业技术学院', '湖州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d5df00e3-384c-5e7d-8d30-13013ecb3d74', '4133014746', '浙江金华科贸职业技术学院', '金华市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('fd67298a-1fa6-5987-8a60-214d09bf5590', '4133016408', '浙江舟山群岛新区旅游与健康职业学院', '舟山市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c2877fde-b16a-5aa7-96fb-731ba68ee424', '4233050559', '宁波幼儿师范高等专科学校', '宁波市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('8cdea18f-88a3-5af2-850e-ccb911489019', '4133014916', '湖州健康职业学院', '湖州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7edd73cf-8f38-541e-8b68-acc686924863', '4134010357', '安徽大学', '合肥市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('94935dd3-0b4b-51f0-9602-c139d53b061c', '4134010358', '中国科学技术大学', '合肥市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f54203db-9902-5e1e-a19d-eafaaf62d0d2', '4134010359', '合肥工业大学', '合肥市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('dec8b85a-1c72-5b34-b775-217b75ca07de', '4134010360', '安徽工业大学', '马鞍山市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('eadbbaaf-8d7a-5b75-b564-0891fe29422f', '4134010361', '安徽理工大学', '淮南市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d89f336c-81eb-5c9a-be3b-7978110f7287', '4134010363', '安徽工程大学', '芜湖市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('38911183-3835-5896-95dd-48e8c15e78b8', '4134010364', '安徽农业大学', '合肥市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c5145c19-0443-5e94-8a2c-1a82ccbdbfa8', '4134010366', '安徽医科大学', '合肥市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('084979bb-5f52-58cf-83b8-06b3d091b16d', '4134010367', '蚌埠医科大学', '蚌埠市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('eb59c0b2-54ac-5fbf-a21a-5ef15fede078', '4134010368', '皖南医科大学', '芜湖市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b5542221-306c-571b-ad44-358e171cc482', '4134010369', '安徽中医药大学', '合肥市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('63d45531-48ed-575e-b11c-a4ae335c1536', '4134010370', '安徽师范大学', '芜湖市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('bc04b127-c246-5a9f-8e18-8d05bc05058d', '4134010371', '阜阳师范大学', '阜阳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('aa22e695-ab50-55ce-9b1a-e6fa2572f7d6', '4134010372', '安庆师范大学', '安庆市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c5bd112d-f647-5c6e-9617-2e261e952086', '4134010373', '淮北师范大学', '淮北市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('066bed3a-4445-527a-a3b1-7ae9cc6b2388', '4134010375', '黄山学院', '黄山市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1c819a81-845a-5fc9-95ff-7f2a6126c037', '4134010376', '皖西学院', '六安市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('895ce74d-4452-5e60-bfb7-689aa2b85afc', '4134010377', '滁州学院', '滁州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b7b637e8-f0b5-51ab-a6ff-ff98e0a12d97', '4134010378', '安徽财经大学', '蚌埠市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1d8957f8-bc93-52b2-886b-653092821f52', '4134010379', '宿州学院', '宿州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d662f302-e1fe-5f0c-8957-baa9ff6e2d2c', '4134010380', '巢湖学院', '合肥市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d9c284a6-eda5-59e1-9307-8a7061d4885e', '4134010381', '淮南师范学院', '淮南市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f93d02f1-7741-5f14-9683-bced10f46dae', '4134010383', '铜陵学院', '铜陵市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('4fef32c4-8ff0-5e2f-b2fe-15cccc7d85bb', '4134010878', '安徽建筑大学', '合肥市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e5ca4b69-eb43-5035-866b-82b099d98bb8', '4134010879', '安徽科技工程大学', '滁州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('23f811cf-d5cb-5e72-87d2-3df613675a31', '4134010959', '安徽三联学院', '合肥市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b982f4b6-1e03-50a2-9242-fbdea0bf880a', '4134011059', '合肥大学', '合肥市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b415f0df-1dff-5623-bccb-bb5e7ecd241c', '4134011305', '蚌埠学院', '蚌埠市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('9d60f7f7-a596-57e1-aaae-c114592f126c', '4134011306', '池州学院', '池州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('8f5c8c4d-41fd-50cb-8027-20f4491c7a32', '4134012216', '安徽新华学院', '合肥市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('63230dd2-11e5-531e-a001-19a973992700', '4134012810', '安徽文达信息工程学院', '合肥市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1a175886-4932-5111-93cb-0a180a4308cc', '4134012926', '亳州学院', '亳州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f8f50f59-3693-59d9-b026-2a8669c72a03', '4134013065', '安徽外国语学院', '合肥市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f5dcfc62-5008-5274-9bcc-f5bc3bca4808', '4134013611', '蚌埠工商学院', '蚌埠市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b732d47e-2d0e-52ce-bb59-17164a613a7a', '4134013612', '合肥理工学院', '合肥市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('493d92fd-b730-53cb-a8c4-177322f6ea39', '4134013613', '安徽信息工程学院', '芜湖市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b0579c89-6529-517b-8bd9-3b4b57efcb57', '4134013614', '马鞍山学院', '马鞍山市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('4286772f-0000-5b45-96d2-eca796be841c', '4134013615', '合肥城市学院', '合肥市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('bc2bcf34-4e1c-55bf-9dcf-403e0641a1d8', '4134013616', '合肥经济学院', '合肥市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('116ad527-12be-543b-9ea7-3280c0c7ebd0', '4134013617', '芜湖学院', '芜湖市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('554be6c4-43e3-58f3-9189-8491c429918c', '4134013618', '安徽医科大学临床医学院', '合肥市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('465c734c-4b8c-578f-a70c-31b8953f5855', '4134013619', '阜阳理工学院', '阜阳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('df0204e7-90f7-5cfd-a171-2c3e506aec97', '4134013620', '淮北理工学院', '淮北市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('21b70b3a-1f23-52e8-aa76-b6e6240e4aa0', '4134014098', '合肥师范学院', '合肥市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('efa5b3df-e7c3-589b-9528-32feb39cf62e', '4134014203', '皖江工学院', '马鞍山市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('3dae7685-cac9-50ad-ad04-7498257f401d', '4134014682', '安徽艺术学院', '合肥市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c90cb5a1-9813-5890-bfa2-893cda2def17', '4134014840', '安徽公安学院', '合肥市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('8ad9f761-f42e-5095-8e53-cb02496009e1', '4134010869', '安徽职业技术大学', '合肥市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('641f1240-12e6-55f7-893a-d0c0ab5c2532', '4134011061', '芜湖职业技术大学', '芜湖市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('241bbc56-9e9f-5934-b87c-13815c6a8253', '4134012925', '安徽第二医学院', '合肥市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('8846e412-6e97-5aa6-9b8a-20f49b378797', '4134012072', '安徽应用技术职业大学', '芜湖市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a5ae525a-5405-5494-9f7d-96818ae949d3', '4134010963', '淮北职业技术学院', '淮北市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1881a0bc-94d5-5fde-9d45-00c3788cd1be', '4134011308', '淮南联合大学', '淮南市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('5b969d8d-d2d6-579a-8512-754cf5a7296e', '4134012073', '安徽水利水电职业技术学院', '合肥市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('25a21521-267f-55ee-8a50-88c581a17578', '4134012074', '阜阳职业技术学院', '阜阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('9eefc195-8ef1-52c3-b74f-d1ffd377b93d', '4134012217', '铜陵职业技术学院', '铜陵市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('bf965d75-c70d-54f5-a0a6-357732fae0ad', '4134012218', '民办万博科技职业学院', '合肥市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d3673a77-4174-5340-abf2-68df1fc949ba', '4134012219', '安徽警官职业学院', '合肥市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f338f356-efd1-5bc3-9a5f-641bc31f9d4d', '4134012220', '淮南职业技术学院', '淮南市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d3379ce5-653e-5ebc-9a51-bd3c09505d5a', '4134012334', '安徽工业经济职业技术学院', '合肥市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('dd65d56c-fd07-562c-860a-eff05986ccc6', '4134012410', '合肥通用职业技术学院', '合肥市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d22d7770-ecc1-58b5-a8fd-ca09319323ac', '4134012811', '安徽工贸职业技术学院', '淮南市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('bcc0041d-f2f3-5d08-bd2e-f8b376d67a64', '4134012812', '宿州职业技术学院', '宿州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('0f5bf1c7-469a-5281-ab2c-86c9cb30a660', '4134012813', '六安职业技术学院', '六安市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b6dfe6fb-6660-5cc9-a036-3db3da4c5c94', '4134012814', '安徽电子信息职业技术学院', '蚌埠市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('4dbed4e4-0b6d-51a4-ae2d-71f35680ac5f', '4134012815', '民办合肥经济技术职业学院', '合肥市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('26060526-e5e0-5692-80e7-27a53487a83b', '4134012816', '安徽交通职业技术学院', '合肥市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1eec1ae0-e756-5d8c-acec-5c0520a988a3', '4134012817', '安徽体育运动职业技术学院', '合肥市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('247a0763-2e9e-5012-8eb2-de5c6f93fc07', '4134012924', '安徽中医药高等专科学校', '芜湖市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('cdd34864-afee-5ff2-9893-9b023e948694', '4134013058', '合肥职业技术学院', '合肥市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('9f78bfbb-14aa-5af6-90ad-79ffadcb6684', '4134013059', '滁州职业技术学院', '滁州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e054db57-c409-575e-8a3f-0ce833463a03', '4134013060', '池州职业技术学院', '池州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('049b1106-9ca3-5edd-adb4-78d87b3d21f4', '4134013061', '宣城职业技术学院', '宣城市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('40f8c63a-8972-5131-8303-2b220524f519', '4134013062', '安徽广播影视职业技术学院', '合肥市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('0018384a-8135-5086-83a2-4958879c0363', '4134013064', '民办合肥滨湖职业技术学院', '合肥市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('73db13d2-40a7-58df-8c90-b1927156fd19', '4134013336', '安徽电气工程职业技术学院', '合肥市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f4bc0c5d-6690-55e3-b0f7-00f061982df0', '4134013337', '安徽冶金科技职业学院', '马鞍山市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('bfc7ec9a-379e-5492-a9a5-dc0507c6f1dd', '4134013338', '安徽城市管理职业学院', '合肥市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('222f88c0-5dbf-56fa-aa8b-f7806cfd64c0', '4134013340', '安徽工商职业学院', '合肥市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('2a4f646e-8d4c-5935-8d39-41af9caf80d6', '4134013341', '安徽中澳科技职业学院', '合肥市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('8a637080-6c6a-5621-83c5-714c9c090d1f', '4134013342', '阜阳科技职业学院', '阜阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('5a444d92-c610-5b4e-bcb5-4b646f7dfd55', '4134013343', '亳州职业技术学院', '亳州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('4c1d9716-d70d-533f-92a5-911764e5bfa6', '4134013344', '安徽国防科技职业学院', '六安市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('42f0a510-33f7-5206-ae06-a1d80cd2861b', '4134013345', '安庆职业技术学院', '安庆市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('4440d202-fc13-54e7-965b-9ed9f8973085', '4134013346', '安徽艺术职业学院', '合肥市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('9bbe65d0-ae81-58f2-a32e-d5a39e16389f', '4134013760', '马鞍山师范高等专科学校', '马鞍山市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b076a0b8-167c-57cf-8be4-1be4f50152e8', '4134013845', '安徽财贸职业学院', '合肥市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('3b603f7e-066a-56e5-b499-0a793c025445', '4134013846', '安徽国际商务职业学院', '合肥市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('5ff6358b-640f-5dfe-b4b5-6ff0fe8211b5', '4134013847', '安徽公安职业学院', '合肥市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('43bcfcd3-d62c-5266-8f65-48b9b22e04ab', '4134013848', '安徽林业职业技术学院', '合肥市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('22a2d2f8-fb60-5b78-bdf9-5cd0eb1a0722', '4134013849', '安徽审计职业学院', '合肥市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a92dc835-e288-52dc-b4bd-ca60db795524', '4134013850', '安徽新闻出版职业技术学院', '合肥市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('cf989fb3-c27e-5307-90f7-0a1b60884e8d', '4134013851', '安徽邮电职业技术学院', '合肥市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('8d3dfb2d-392f-5c78-9d20-a2d2ba528530', '4134013852', '安徽工业职业技术学院', '铜陵市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('25df46f0-d41d-5654-bd55-f297d57886ea', '4134014058', '民办合肥财经职业学院', '合肥市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b18a8d30-8ee7-5c40-9a99-8134c1aa904d', '4134014096', '安庆医药高等专科学校', '安庆市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('5160d9ef-435b-5a82-8300-393e7e6511e7', '4134014132', '安徽涉外经济职业学院', '合肥市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('00d3ab86-96c0-5a46-9af7-2880078ca652', '4134014133', '安徽绿海商务职业学院', '合肥市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a667aa7b-fe7f-5f01-b876-2d815f057305', '4134014135', '合肥共达职业技术学院', '合肥市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('2cbadf1a-aaf9-5c3d-a677-a8cd29bfa64c', '4134014137', '蚌埠经济技术职业学院', '蚌埠市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f1edaab1-9c8f-5ae7-84df-be9491f9f039', '4134014165', '民办安徽旅游职业学院', '阜阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('dfd569e3-20ec-5d45-8157-53fdd4552883', '4134014191', '徽商职业学院', '合肥市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('66b15d03-c399-5200-8109-ffd4565874c6', '4134014192', '马鞍山职业技术学院', '马鞍山市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('244aaa9b-47ee-5e1f-8ed3-20ab66958c89', '4134014210', '安徽现代信息工程职业学院', '淮南市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('41ff0659-8184-5695-84b5-cb343edf4d99', '4134014229', '安徽矿业职业技术学院', '淮北市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('08ee5c81-20fb-5407-a1d9-59995d10dd78', '4134014230', '合肥信息技术职业学院', '合肥市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e4cc542b-faa7-5f13-ae51-28c3ffa4ec0f', '4134014273', '桐城师范高等专科学校', '安庆市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('dd0d3a33-6f38-5b2a-b20c-ed23578a5bc4', '4134014296', '黄山职业技术学院', '黄山市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e18e1608-4dd5-52ed-b204-9528036c1ecd', '4134014297', '滁州城市职业学院', '滁州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('5d76516e-72c5-5078-a374-30c18404798a', '4134014298', '安徽汽车职业技术学院', '合肥市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1e0f1c08-ced2-5a48-9767-0e891c4eeeed', '4134014299', '皖西卫生职业学院', '六安市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('bc4708d1-23fe-551a-bacf-8f5b52474ad5', '4134014330', '合肥幼儿师范高等专科学校', '合肥市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('6e03287e-d2e9-533c-976e-9c90ddc8d7a8', '4134014342', '安徽扬子职业技术学院', '芜湖市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('3a5f032b-e686-59f3-90ca-b91b461fbab5', '4134014378', '安徽黄梅戏艺术职业学院', '安庆市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('05983a03-dd0f-5201-90a4-50319eaf5999', '4134014418', '安徽粮食工程职业学院', '合肥市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('38d761d8-19d4-5bdd-94fe-48669fb2c3a7', '4134014419', '安徽卫生健康职业学院', '池州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('bbc7fe68-e6e3-58cc-8e91-7e0ed2bd7b56', '4134014420', '合肥科技职业学院', '合肥市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('32d52f7c-bdb0-5b83-9734-f45aa033c6cd', '4134014502', '皖北卫生职业学院', '宿州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b51ed0b6-e740-5f97-8b26-30f874b248c6', '4134014536', '阜阳幼儿师范高等专科学校', '阜阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('47170ca2-bddb-54d2-bb6b-e044b53fb594', '4134014704', '黄山健康职业学院', '黄山市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('6853d6cf-17d2-5c73-9d03-f46796f56e94', '4134014747', '宿州航空职业学院', '宿州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('de77c862-24d2-5248-aedc-99984fe593d3', '4134014842', '芜湖医药健康职业学院', '芜湖市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('cda91e3e-e2c5-5f5a-9d75-947c1610def7', '4134014843', '芜湖航空职业学院', '芜湖市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('27cee791-9341-58b7-b8ef-ddaa1488277a', '4134014844', '蚌埠城市轨道交通职业学院', '蚌埠市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c01c82d6-2b48-57aa-a42e-d734217adddc', '4134014917', '六安应用科技职业学院', '六安市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a80765c8-9355-558c-b755-57db1e94cbf0', '4134014957', '安徽特殊教育职业学院', '合肥市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('6e2d5631-5a99-5473-8540-bb037617c3a0', '4135010384', '厦门大学', '厦门市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('8baa3580-fa9d-55f3-b821-d2725b1acb5b', '4135010385', '华侨大学', '泉州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d8de946a-c06e-57e1-9f83-6f1afe47e53b', '4135010386', '福州大学', '福州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('aa52fad2-bcd0-574d-8c2d-c321af247b31', '4135010388', '福建理工大学', '福州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('5d69a323-5d05-5d23-a643-c520cd36042d', '4135010389', '福建农林大学', '福州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('384d5814-59c0-5383-af88-08a242fdebd0', '4135010390', '集美大学', '厦门市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7dde1b51-3f69-539e-8f3c-5fb9d30b8b2b', '4135010392', '福建医科大学', '福州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1761c428-5658-5522-8076-4785024780b1', '4135010393', '福建中医药大学', '福州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('67e3414f-1c90-5dd0-8e10-cd7cb28c8685', '4135010394', '福建师范大学', '福州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('6d4cf16d-645f-5e41-ace2-fa29e84cd9e9', '4135010395', '闽江大学', '福州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a9b9431e-4fb8-5729-be3e-6bb556b35854', '4135010397', '武夷学院', '南平市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('9df0c05b-3415-594d-89da-0e1f068011ae', '4135010398', '宁德师范学院', '宁德市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('651ff291-bc34-5b38-a500-406468936ec9', '4135010399', '泉州师范学院', '泉州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c848ce1f-e0ac-52bd-8ba8-97aa5885eb0b', '4135010402', '闽南师范大学', '漳州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e584a83b-a048-5634-96e4-5064ce3fd31e', '4135011062', '厦门理工学院', '厦门市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f62af733-e83b-5261-b748-700c2960a01f', '4135011311', '三明学院', '三明市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a1e229f8-78cd-5440-ab3c-ac4e86b34487', '4135011312', '龙岩学院', '龙岩市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a30a38cb-cd0c-52a8-9fce-c87555a3b2fb', '4135011313', '福建商学院', '福州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('80325ac7-79ee-50f5-b59a-1e486b43f8b0', '4135011495', '福建警察学院', '福州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('cef3396d-47cb-521d-a4dd-bdc5c728d766', '4135011498', '莆田学院', '莆田市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ee285cd2-c124-5c05-8514-baaec97d4a08', '4135011784', '仰恩大学', '泉州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c935f4e1-a35c-5fa3-9646-736006fe9701', '4135012631', '厦门医学院', '厦门市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c68a4c18-c84a-5832-a57c-d83dd9ecdf0f', '4135012709', '厦门华厦学院', '厦门市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('767f4059-bffe-5743-879b-cdec82c556c5', '4135012710', '闽南理工学院', '泉州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('655ab99e-c30e-594c-8dc0-a3806d808970', '4135012928', '泉州职业技术大学', '泉州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ba5923ca-8b3d-58bb-82eb-a037f1f3dc7b', '4135012992', '闽南科技学院', '泉州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('0f336648-b6c2-5ce4-859b-84722b66e64b', '4135012993', '福州工商学院', '福州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('36ede8c9-9acb-5b43-92f1-996741988e25', '4135013115', '厦门工学院', '厦门市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('9430a8df-90e4-558e-991d-1232a2791d07', '4135013468', '阳光学院', '福州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d7ef2e38-540f-554a-a6db-886e37ed018c', '4135013469', '厦门大学嘉庚学院', '漳州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('008bc031-4863-5bdd-93f9-c4938342c999', '4135013470', '福州大学至诚学院', '福州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('428da8e0-93b6-5459-8789-d909d5ebc0aa', '4135013471', '集美大学诚毅学院', '厦门市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('34344d2e-077e-585d-9c04-13281b015062', '4135013472', '福建师范大学协和学院', '福州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('2c33b94b-ba6f-5524-9cb4-08cef1457754', '4135013762', '福州外语外贸学院', '福州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d62f6289-cfe9-5386-a7fb-94093ed3700d', '4135013763', '福建江夏学院', '福州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('bc79ecbf-0b2a-5484-b529-70234257df64', '4135013766', '泉州信息工程学院', '泉州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('9da3b6d1-80ae-5441-abc8-eaa0a9c49be5', '4135013773', '福州理工学院', '福州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('caed5562-c099-5f63-8dfc-e3c887398d07', '4135014046', '福建农林大学金山学院', '福州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f01dba4c-baf0-5991-9bf4-640145ab0c86', '4135014683', '福建技术师范学院', '福州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d664db17-92a9-5d90-975c-de6801c9bd71', '4135014896', '福建福耀科技大学', '福州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a31604e1-bc14-5356-88a2-450f85781ac1', '4135011317', '黎明职业大学', '泉州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('060b3305-d48e-5cc4-8682-94239d6fd800', '4135011502', '福州职业技术大学', '福州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c9051747-0555-5c51-8f2a-ff3a9fac0d10', '4135010866', '福建船政交通职业学院', '福州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('bdb0e36d-effc-5f9b-bcc4-bd2846ac207b', '4135011314', '漳州职业技术学院', '漳州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('253774f9-605c-5e71-a125-2fe339c63e09', '4135011315', '闽西职业技术学院', '龙岩市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('85f13fe6-b566-52ba-9503-63198e5b80c5', '4135011499', '福建华南女子职业学院', '福州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('80ee4eed-a682-5b6d-9142-6ab7fcfc48f5', '4135012625', '福建林业职业技术学院', '南平市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f3ad8e1f-c331-5a9e-9f66-cbcb0484583d', '4135012626', '福建信息职业技术学院', '福州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('560031c8-f5e9-5473-ac34-e122bd93483e', '4135012627', '福建水利电力职业技术学院', '三明市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d0b54ace-fba8-51de-a307-0f529448621c', '4135012628', '福建电力职业技术学院', '泉州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('64ea58e5-eacd-58d9-943f-9a923021fc57', '4135012629', '厦门海洋职业技术学院', '厦门市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('0599bc67-5005-56ad-bdb5-4fd6531e0d5f', '4135012630', '福建农业职业技术学院', '福州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f3a1ef54-a634-5e8d-afcd-4c2557ee9fc4', '4135012633', '福建卫生职业技术学院', '福州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('beec64e3-6c29-512b-9d37-27faa49e6c4c', '4135012634', '泉州医学高等专科学校', '泉州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('3919bd0e-e456-5ef6-9979-7ca3fa8e6382', '4135012708', '福州英华职业学院', '福州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('9b0c6248-35e0-5cfc-9cde-e21ba2fca6a3', '4135012711', '泉州纺织服装职业学院', '泉州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7d6d47dc-c7e1-5f0e-bdd4-1769219a12cd', '4135012927', '泉州华光职业学院', '泉州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('115936b6-177d-53d7-9dd5-f0d41de88ecd', '4135013764', '闽北职业技术学院', '南平市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f3bd6e77-868a-57a3-809c-ccb2a88c2faf', '4135013765', '福州黎明职业技术学院', '福州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('17c6cb46-4088-53e4-8723-ea8ccb388535', '4135013767', '厦门演艺职业学院', '厦门市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1c6f0084-00b6-53dc-868b-81df4d9a02ae', '4135013768', '厦门华天涉外职业技术学院', '厦门市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('3f0703a5-1a53-53c9-befe-575bc9904257', '4135013769', '福州科技职业技术学院', '福州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b06a3f41-a04a-5149-be2d-7ce8786271d1', '4135013770', '泉州经贸职业技术学院', '泉州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('079b9203-a1f6-5fed-a294-8842ad6922b5', '4135013772', '湄洲湾职业技术学院', '莆田市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('620a133d-32b2-5d57-b714-cf5f8e9f8672', '4135013969', '福建生物工程职业技术学院', '福州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e37c0c69-ee97-5585-8f06-8dd8569c02b7', '4135013970', '福建艺术职业学院', '福州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e32bd934-c6df-571f-a78d-6c498d1f7112', '4135013972', '福建幼儿师范高等专科学校', '福州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('82e17632-c46b-5831-bb30-669290fea6ae', '4135013973', '厦门城市职业学院', '厦门市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('67c2ebf9-096f-5657-b593-c47592c397be', '4135013975', '泉州工艺美术职业学院', '泉州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('4b69b588-e021-531d-b2e6-4135d859eb17', '4135013976', '三明医学科技职业学院', '三明市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f35171a2-d36e-50b5-8730-b4c82f2bac98', '4135013977', '宁德职业技术学院', '宁德市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b7c01850-f665-5978-b56a-e7d24cd55063', '4135013978', '福州软件职业技术学院', '福州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('3f736455-1b18-5445-b40d-a6c52e7f662a', '4135013979', '厦门兴才职业技术学院', '厦门市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a7d1a44b-0e84-5c07-9eee-02e4467940ee', '4135014059', '厦门软件职业技术学院', '厦门市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('6157289b-4b2f-55e2-9433-bc4a8506368b', '4135014060', '福建体育职业技术学院', '福州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('711905a8-897e-5d11-bdcc-f8680959d7d4', '4135014110', '漳州城市职业学院', '漳州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('8c94180a-5ec2-51b6-82a9-e694864d2dbf', '4135014111', '厦门南洋职业学院', '厦门市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('90eba684-485c-54c4-ab9f-116a3ef1109d', '4135014112', '厦门东海职业技术学院', '厦门市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('94741aa9-092d-5f25-82b5-654c8e29ff5f', '4135014113', '漳州科技职业学院', '漳州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('6f712097-96d7-543d-b5f8-8f2ec1d5db79', '4135014115', '漳州理工职业学院', '漳州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e041928a-b7f5-5b47-b0ab-90261e2c3fe5', '4135014116', '武夷山职业学院', '南平市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('111c6c92-5d32-54ff-8d59-5e154e373b05', '4135014117', '漳州卫生职业学院', '漳州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('8949ed6a-c107-5e94-b913-3e9d009909a0', '4135014231', '泉州海洋职业学院', '泉州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f51db7dd-3485-5ac5-af99-925c38a93d25', '4135014232', '泉州轻工职业学院', '泉州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('19009988-fe83-5962-9c0d-714f9ce0fa7b', '4135014257', '厦门安防科技职业学院', '厦门市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('0c1bf8ff-bbcc-5952-b12e-b5eff4e0f0f4', '4135014331', '泉州幼儿师范高等专科学校', '泉州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09');
INSERT INTO public.institutions (id, moe_institution_code, name, province, education_level, category, source, source_version, created_at, updated_at) VALUES
	('30762586-12d1-56a4-b395-41b1fe2b3e3e', '4135014490', '闽江师范高等专科学校', '福州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('911f3bd8-3df5-5d34-8a1d-bff3252a4df4', '4135014503', '泉州工程职业技术学院', '泉州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e013e1c1-8037-58f9-9d71-a089645b9f2e', '4135016411', '福州墨尔本理工职业学院', '福州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('4389807e-88cc-524d-9fc8-803ca4537900', '4135014918', '集美工业职业学院', '厦门市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('4c1c9295-8672-5459-aba5-580c21bd3961', '4136010403', '南昌大学', '南昌市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('6239e5b3-c319-5136-a0c3-f5d164afdfe6', '4136010404', '华东交通大学', '南昌市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('19638f5a-e182-5b02-bc01-dd9714c88461', '4136010405', '东华理工大学', '抚州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('050b4f96-7ac1-58d9-9fb4-e92dc4684a99', '4136010406', '南昌航空大学', '南昌市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('62f0fb1b-d728-5349-ad3f-7e7f47c8ff2b', '4136010407', '江西理工大学', '赣州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('dbe42a13-ae8a-58b4-88ba-7837c51fd998', '4136010408', '景德镇陶瓷大学', '景德镇市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b98da9e2-d15c-5c4f-a4b5-29eda546bc7f', '4136010410', '江西农业大学', '南昌市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b324d005-4e08-5c39-bd8d-62529c18c0f7', '4136010412', '江西中医药大学', '南昌市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('38eead86-ee1e-5732-80ab-a1b8d35e1c21', '4136010413', '赣南医科大学', '赣州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('09ed31d3-4656-5dba-b544-4f8c37f55f11', '4136010414', '江西师范大学', '南昌市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f160dd87-6307-5e4e-89d6-e17ee58e836a', '4136010416', '上饶师范学院', '上饶市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f3bc6401-012e-5f8d-80a5-b3d14df04255', '4136010417', '宜春学院', '宜春市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('0d49ac7f-e52d-588f-9792-e19f41abf4f7', '4136010418', '赣南师范大学', '赣州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a2419a15-bc14-5684-b092-934b5501b7a4', '4136010419', '井冈山大学', '吉安市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('21ebb74a-994c-5526-9c97-7aedee5fb964', '4136010421', '江西财经大学', '南昌市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('3b90b753-623a-586d-b60c-1990b19474c9', '4136010846', '江西科技学院', '南昌市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('8f2a8527-3c23-5d67-b208-bf563eb46ba7', '4136010894', '景德镇学院', '景德镇市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d94a4cb4-6670-5ad7-b50f-ffdd1d795bdf', '4136010895', '萍乡学院', '萍乡市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('edc83874-9fe5-5303-86fc-aeef1290e0f3', '4136011318', '江西科技师范大学', '南昌市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d40fe8f2-7f14-512f-9d27-46cb7a750349', '4136011319', '江西水利电力大学', '南昌市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a893f9fe-6063-532a-9836-658b013496ad', '4136011504', '江西警察学院', '南昌市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('68713dc7-e41f-5dc2-9570-75e1e89dd79e', '4136011508', '新余学院', '新余市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a8d8de01-e27b-5773-93c9-686217e0304d', '4136011843', '九江学院', '九江市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ce449cad-4828-58c0-80b6-795d57a1e3cf', '4136012766', '江西工程学院', '新余市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('2e069d7a-5314-5ff2-ae2e-2172c6348b45', '4136012795', '南昌理工学院', '南昌市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d46aa021-54e7-54bc-804c-511f37e19a12', '4136012938', '江西应用科技学院', '南昌市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ffae3b64-3547-5588-b021-b070ca58c644', '4136013418', '江西服装学院', '南昌市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('39a50e40-2901-55b2-9e4e-a27393dd008c', '4136013420', '南昌职业大学', '南昌市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('25ca953b-7fd3-5b6e-b5bc-ce871e01e297', '4136013421', '南昌工学院', '南昌市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('726a01cc-43bd-5a9f-ad48-719f09c5e3ca', '4136013429', '南昌大学科学技术学院', '南昌市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('0b0c4979-5e53-5c74-9941-47f926ed9211', '4136013430', '南昌大学共青学院', '九江市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e5936bac-7bfa-5a23-b786-ede10d3254a1', '4136013431', '南昌交通学院', '南昌市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e6f8fc42-21b0-5db9-a509-46da24e1fd9d', '4136013432', '赣东学院', '抚州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c8193e78-a1de-5a98-9bfc-02a27350cd76', '4136013433', '南昌航空大学科技学院', '南昌市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('564ac14e-e084-5ad9-bbdf-b1860c55cd3e', '4136013434', '赣南科技学院', '赣州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('12bde99e-5152-517d-af8e-0beb6fa2400c', '4136013435', '景德镇艺术职业大学', '景德镇市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('5b5af8a1-f625-5af2-a57d-04b6c59bd799', '4136013436', '江西农业大学南昌商学院', '南昌市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('14b546e8-eec6-56be-8611-c2755885dee2', '4136013437', '南昌医学院', '南昌市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('84bd311b-2993-52fb-b0c5-4cfe29a52d3c', '4136013438', '江西师范大学科学技术学院', '南昌市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('273b4a44-3f23-51cf-9a6d-0488f8721384', '4136013439', '赣南师范大学科技学院', '赣州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7771fed7-259f-50ca-b191-fa0e9952aa34', '4136013440', '南昌应用技术师范学院', '南昌市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f371c585-2fcb-5d24-8181-4d56eaf8683b', '4136013441', '江西财经大学现代经济管理学院', '南昌市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f1d51596-57f7-50c0-8bc7-d2cca70f2a19', '4136013774', '豫章师范学院', '南昌市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('3786988c-e738-57d4-8bf4-8c6e9d7dff99', '4136013776', '江西软件职业技术大学', '南昌市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('63378b9e-4121-5a79-baad-952795b67ad9', '4136014437', '南昌师范学院', '南昌市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('285101bb-35c4-538d-b311-46f4123aad23', '4136014839', '江西飞行学院', '南昌市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('752748a9-104b-572e-a966-3a0e55570814', '4136011785', '江西职业技术大学', '九江市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('5acd5327-ff17-5031-9764-cf5407433b88', '4136013775', '抚州医药学院', '抚州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('721588a6-6ca7-5fa2-8021-ed3db5346384', '4136014403', '九江科技职业大学', '九江市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b81f4ab6-bc42-5b77-92a0-7d9b472c2f44', '4136014168', '南昌科技职业大学', '南昌市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('143fb793-2f4f-53ee-804a-68c153dbdbeb', '4136013422', '江西外语外贸职业大学', '南昌市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d27de3d1-61ae-5dc3-bbc0-2ee1a8372f23', '3636000312', '上饶幼儿师范高等专科学校', '上饶市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('df8e4aae-6394-57f1-9154-f49207d0dc8e', '3636000519', '抚州幼儿师范高等专科学校', '抚州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('8a76b9d6-d33f-5fd8-89ad-cfd3426bf696', '4136010839', '江西工业职业技术学院', '南昌市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('407ac706-e714-54b4-8cea-855bde3e7c30', '4136010888', '江西医学高等专科学校', '上饶市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('3fc5b356-dfa6-52e4-b54c-4afe7d7efeaf', '4136011505', '九江职业大学', '九江市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('69a6e9ce-e1f8-5518-b296-dd8215bbd604', '4136012929', '江西司法警官职业学院', '南昌市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('3c29e6e6-88ef-5a07-ba82-7959af53c3c9', '4136012930', '江西陶瓷工艺美术职业技术学院', '景德镇市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('2b59d2b7-09b3-55b1-8d40-946296bf106c', '4136012932', '江西旅游商贸职业学院', '南昌市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('0db3f291-f1d2-5287-92b9-e92e8df762a8', '4136012933', '江西电力职业技术学院', '南昌市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('6005d2ac-3976-5163-85df-bcd9a8d5f228', '4136012934', '江西环境工程职业学院', '赣州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('2e29fe53-b616-533e-b25b-c34ce37639c8', '4136012936', '江西艺术职业学院', '南昌市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('3ce4bf21-75e7-570d-9df1-803bc5816135', '4136012937', '鹰潭职业技术学院', '鹰潭市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('691c8402-870a-5e2f-98ad-a1eebfec8b50', '4136012939', '江西信息应用职业技术学院', '南昌市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c56b6f20-9db3-56b4-9d3f-1bd9cd921bca', '4136012940', '江西交通职业技术学院', '南昌市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d0736af8-4fde-5946-a900-3c72cdbd2fd3', '4136012941', '江西财经职业学院', '九江市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('39996c25-d808-5b9e-8165-255727fbf89d', '4136012942', '江西应用技术职业学院', '赣州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('35041005-20f1-5ef8-aace-4531de392a5d', '4136012943', '江西现代职业技术学院', '南昌市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('39111ace-3be0-5a17-8482-14e08385ec03', '4136012944', '江西工业工程职业技术学院', '萍乡市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('aaa517ba-7912-5646-b43a-5eb781b56616', '4136012976', '江西机电职业技术学院', '南昌市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('00c624b4-5160-54d7-8035-44ef1d1bc2a7', '4136013419', '江西科技职业学院', '南昌市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('6703b3cf-0099-57e4-a26b-a8be05d8a0a2', '4136013423', '江西工业贸易职业技术学院', '南昌市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a2545bcf-2725-58c5-93c2-1b9911437821', '4136013424', '宜春职业技术学院', '宜春市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('40485b37-c52f-51c3-a3c2-b44cd33e189a', '4136013425', '江西应用工程职业学院', '萍乡市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('2fd21219-dd74-5c69-8627-9e052a720564', '4136013426', '江西生物科技职业学院', '南昌市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('41ca88be-9bbc-579e-b8f4-91fe8355753b', '4136013427', '江西建设职业技术学院', '南昌市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('6dd62f2d-9b0a-5927-9965-25916dd6061a', '4136013428', '抚州职业技术学院', '抚州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('54874839-f083-5695-b9a8-d6a55576cef9', '4136013866', '江西经济管理职业学院', '南昌市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('af37e674-2d6e-571e-b999-0c777e0515d6', '4136013867', '江西制造职业技术学院', '南昌市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('6be86929-be51-5db5-a880-50dff3c931e4', '4136013868', '江西工程职业学院', '南昌市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('09f33a98-c39f-5012-b6bc-9a874bfeeb18', '4136013869', '江西青年职业学院', '南昌市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7eade887-4a4d-500e-9b8b-63f4b36649ce', '4136013870', '上饶职业技术学院', '上饶市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1f1c60fd-14b8-57a3-bbfd-252ffd1bf8bd', '4136013871', '江西航空职业技术学院', '南昌市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('65c85418-63f3-5a14-b211-79495622d01f', '4136013872', '江西农业工程职业学院', '宜春市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('227cc1ad-74b7-5a2d-901d-a36c374cd034', '4136013873', '赣西科技职业学院', '新余市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('957db467-3b67-5b9b-be9e-e78c3593fa3a', '4136013965', '江西卫生职业学院', '南昌市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('532a8c99-4512-572f-af66-bb40437d752f', '4136014166', '江西新能源科技职业学院', '新余市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('16985864-2e3a-5f1e-ac4c-7e031ed71bf2', '4136014167', '江西枫林涉外经贸职业学院', '九江市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('2811efa4-0671-5706-812f-f8c75d40bbee', '4136014241', '江西冶金职业技术学院', '新余市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('6f897722-94e6-537d-a48b-2b87a9fcf427', '4136014249', '江西管理职业学院', '南昌市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a56da947-aa0d-5348-80f5-7159a182fcfb', '4136014250', '江西传媒职业学院', '南昌市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('64f997f1-81ca-5639-95c1-f4f5ea04dab4', '4136014321', '江西工商职业技术学院', '南昌市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ebde18c4-8665-5c6e-9d10-264e6765b1c9', '4136014402', '景德镇陶瓷职业技术学院', '景德镇市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f33d1948-3ccd-5958-8073-396039b35615', '4136014465', '赣州师范高等专科学校', '赣州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('dc04ea25-9755-5981-a25c-c36c1db6f65d', '4136014476', '江西水利职业学院', '南昌市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a4851591-e3b0-57f8-ada1-430d23fe49ca', '4136014494', '宜春幼儿师范高等专科学校', '宜春市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('dc777839-d703-5fd8-b499-50d8677734ee', '4136014504', '吉安职业技术学院', '吉安市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7e87347b-9f72-590f-9f23-997dfd57383c', '4136014505', '江西洪州职业学院', '宜春市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('fe64d205-1850-59a1-b653-b21369cab100', '4136014537', '江西师范高等专科学校', '鹰潭市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e36045b5-c5d8-5d4d-b801-5cfddf6e9f53', '4136014544', '南昌影视传播职业学院', '南昌市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('92bf7830-9eba-53c5-9608-bfb2e0432574', '4136014569', '赣南卫生健康职业学院', '赣州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('239fcee0-7a12-5865-88da-cfb2dea6b172', '4136014656', '萍乡卫生职业学院', '萍乡市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('3703d39e-7e11-50b4-b9dc-c0656ee42ad4', '4136014657', '江西婺源茶业职业学院', '上饶市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('abd3cb88-11b9-53a8-b931-82355202c3e7', '4136014665', '赣州职业技术学院', '赣州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('6346325f-8345-5136-98ce-305e83e28083', '4136014705', '南昌健康职业技术学院', '南昌市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e21ab211-3b87-5c48-b45a-13e5054c4ac0', '4136014706', '九江理工职业学院', '九江市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('dd0df51d-a5d9-595e-8028-0f0c428fa563', '4136014748', '和君职业学院', '赣州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d6b15dbf-2801-5313-b751-bd3a02da27af', '4136014807', '吉安幼儿师范高等专科学校', '吉安市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1559e23d-b86c-5754-9b4e-b27205f478b1', '4136014808', '上饶卫生健康职业学院', '上饶市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('46cca16e-1cdb-5117-b252-b0738d65a580', '4136014837', '江西樟树中医药职业学院', '宜春市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('3b4bccf1-07b5-521c-9a9b-4252053b6d2a', '4136014856', '赣东职业技术学院', '抚州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('719bf324-44e3-5d1c-8020-90f3286bf1c6', '4136014906', '江西电子信息职业技术学院', '南昌市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c91fd7ae-ce5c-5d0e-b853-75e338240fef', '4136014907', '鹰潭卫生职业学院', '鹰潭市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('795eacf1-9c3d-553a-a3f3-d6642153a030', '4136014919', '九江卫生健康职业学院', '九江市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('6ce80343-aec1-5489-ab9e-d1944663b196', '4136014920', '新余职业技术学院', '新余市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('dd957b7b-5b31-5225-adda-50578a9225c0', '4136014921', '赣州起元职业学院', '赣州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ceb66901-2005-53be-a14f-d8578ed9a75c', '4136014922', '赣州远恒佳职业学院', '赣州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('afc23595-1de1-5aa0-8819-a60c3b6abbd1', '4136014958', '鄱阳职业学院', '上饶市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1fd442cd-52ac-5359-8c64-0fbe19cb8954', '4136014959', '萍乡职业技术学院', '萍乡市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('6c041c8c-1cc8-56e7-9f46-45e352dc9c78', '4136014960', '景德镇卫生健康职业学院', '景德镇市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('884987fe-356a-5110-9783-96f2fd36fd83', '4137010422', '山东大学', '济南市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('2a3f61aa-9c88-52e4-91a8-c565caa239b0', '4137010423', '中国海洋大学', '青岛市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('686610f0-94d9-5b0b-a245-5542353813c0', '4137010424', '山东科技大学', '青岛市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('93dc5a19-0c33-5af7-bf44-40cf29b2d8e8', '4137010425', '中国石油大学（华东）', '青岛市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e9d6fe16-eaa8-5383-9bd4-b900221cbe39', '4137010426', '青岛科技大学', '青岛市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('0844d5cc-e363-5f12-baed-326682a27758', '4137010427', '济南大学', '济南市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7dd04763-4762-5c52-bc88-290752b87a52', '4137010429', '青岛理工大学', '青岛市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('35ee4630-cd57-5356-af42-d101e9199217', '4137010430', '山东建筑大学', '济南市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b521dbad-740e-52ba-b59e-7d94860b384d', '4137010431', '齐鲁工业大学', '济南市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('42d5896d-ce91-5ea0-a8d0-e2575ec32f9b', '4137010433', '山东理工大学', '淄博市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('72d8ec32-18ae-5345-9855-c698eaa81f59', '4137010434', '山东农业大学', '泰安市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('28b5ca42-4ebe-5b0f-93d4-355fb541319e', '4137010435', '青岛农业大学', '青岛市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('6eb11fa7-f60c-532e-94bd-9f56c4aa385f', '4137010438', '山东第二医科大学', '潍坊市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('733a0627-8cdd-55d6-86d5-b9a39c01c26e', '4137010439', '山东第一医科大学', '济南市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('33f15298-531e-573a-95de-58912b1f3781', '4137010440', '山东医药大学', '滨州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('3188c5b7-b2c5-58bb-8064-c8160960352c', '4137010441', '山东中医药大学', '济南市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('64e4edd4-c90c-555b-9b67-25b97bd50d50', '4137010443', '济宁医学院', '济宁市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('960daefd-8b8d-5665-925d-f0397830e623', '4137010445', '山东师范大学', '济南市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('599af8cd-9fa5-5f43-b08f-49060b1e93f7', '4137010446', '曲阜师范大学', '济宁市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('cd3c0b42-3735-51e1-a11a-8448905fd51f', '4137010447', '聊城大学', '聊城市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a22e32c9-b792-5f1d-a266-601d292a8984', '4137010448', '德州学院', '德州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('69e7537c-a3cf-5113-82c5-402b44f88201', '4137010449', '山东航空学院', '滨州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b98bc910-57f2-5081-aca8-88b3001f5a83', '4137010451', '鲁东大学', '烟台市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('0da49e2c-0fcf-5612-9b4f-567db07c4c41', '4137010452', '临沂大学', '临沂市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('af8d7e3a-349c-5c98-91d3-7b670d480b27', '4137010453', '泰山学院', '泰安市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7d00f513-b11a-577a-9abf-3e6427acbf6d', '4137010454', '济宁学院', '济宁市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a6e80bbf-868a-5887-8bd8-fce01e5467f6', '4137010455', '菏泽学院', '菏泽市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d4ffbb97-d6a0-5642-b092-9447bdeb333a', '4137010456', '山东财经大学', '济南市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('2848c521-7b7c-5ca4-981e-0509f003e10d', '4137010457', '山东体育学院', '济南市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('5101cf19-bc0a-5957-879b-159d31baf40a', '4137010458', '山东艺术学院', '济南市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('2b001a6a-bc9e-50a7-ad9e-03c3397fcce6', '4137010825', '齐鲁医药学院', '淄博市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a7d1ca0c-4b01-5be4-838a-69dc910cbebe', '4137010868', '青岛滨海学院', '青岛市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ce54269e-f8e1-5652-b7e4-ecb06dbb14f7', '4137010904', '枣庄学院', '枣庄市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('546b033a-40fe-5069-bfb5-d78470a37e19', '4137010908', '山东工艺美术学院', '济南市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a6c81923-74d9-5cf0-9469-347bcbcd7b06', '4137011065', '青岛大学', '青岛市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('96fbc420-f4a7-5007-8dad-2b1d6400747a', '4137011066', '烟台大学', '烟台市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('92d0f782-429b-50e1-9468-74af93d6926a', '4137011067', '潍坊学院', '潍坊市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('fb2a1ec1-4cbf-5411-8712-95750625b2e7', '4137011324', '山东警察学院', '济南市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('bc1bb36b-1d31-54f1-b401-4e326159ac6c', '4137011510', '山东交通学院', '济南市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('dcb4e484-2fee-5bfe-ba61-48729034df0b', '4137011688', '山东工商学院', '烟台市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('3c2b7710-21d5-5217-a0f9-d8dbfc911dee', '4137012331', '山东女子学院', '济南市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('dc914d22-b294-5e77-8088-bff6e6414f36', '4137012332', '烟台南山学院', '烟台市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ae60f092-7bfd-587b-b030-e3c17f65bb58', '4137012843', '潍坊科技学院', '潍坊市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ac6dc570-a572-535d-88f4-555041c23045', '4137013006', '山东英才学院', '济南市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e824a32d-4707-5c41-8c79-8ce11bae4796', '4137013015', '青岛恒星科技学院', '青岛市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d80fc5ec-4f1f-5d73-a08e-a2a0518bf9ff', '4137013320', '青岛黄海学院', '青岛市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('9549af3c-72a2-5f75-a274-ed69041cbcb7', '4137013322', '山东现代学院', '济南市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('fec423f1-6761-57ea-a938-75c83fef5912', '4137013324', '山东协和学院', '济南市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('2953352b-6dec-5704-b0b0-9d27d9d9f203', '4137013356', '山东工程职业技术大学', '济南市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('90d70f7c-06e4-5cd5-a87a-e1d665514ebb', '4137013359', '烟台理工学院', '烟台市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('cab54a26-e6d8-5e6f-99a1-8945daf8c75c', '4137013373', '聊城大学东昌学院', '聊城市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('74b9e920-e86d-5be7-8ad1-68b39e7f9741', '4137013378', '青岛城市学院', '青岛市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c8ccc3bd-736c-552c-903c-f5f01e980fee', '4137013379', '潍坊理工学院', '潍坊市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7ec2e36f-6870-5b51-99b0-00f228ca251b', '4137013383', '山东财经大学燕山学院', '济南市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7e9a2914-7bb2-57d4-99de-ab12b4d4726c', '4137013386', '山东石油化工学院', '东营市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('004ec3e8-06a3-5a0d-a930-70f78e12c007', '4137013387', '山东外国语职业技术大学', '日照市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a4158502-b620-5f8e-b768-fb8c0ca8752e', '4137013624', '泰山科技学院', '泰安市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a82eeec0-d1a2-5c75-8627-a1b38383520b', '4137013857', '山东华宇工学院', '德州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('bf7be92c-43d5-5671-b2b2-0f13ce07195a', '4137013874', '山东外事职业大学', '威海市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1031017c-b4af-5acd-b4f5-6eddf9d6e3d2', '4137013995', '青岛工学院', '青岛市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d632fa9d-6e83-5068-98a3-96758b4ff7aa', '4137013997', '青岛农业大学海都学院', '烟台市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('39f96630-9f79-5f97-bc25-6e88e55d429c', '4137013998', '齐鲁理工学院', '济南市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ed47f8f6-48b9-5b3e-9ccf-2512919f0c55', '4137013999', '山东财经大学东方学院', '泰安市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c32e2ebc-a476-5c86-9a6a-e666fc89c0b8', '4137014002', '烟台科技学院', '烟台市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('4b5fb25e-d93e-57cf-b424-953e6d362a22', '4137014100', '山东政法学院', '济南市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('239aa695-6fab-5be9-ac34-2e0fd3a5fe2c', '4137014276', '齐鲁师范学院', '济南市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7d1f28ce-d25f-549d-ab72-24aac6caf5bb', '4137014277', '山东青年政治学院', '济南市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('41597a3e-6516-532c-9637-a47c3e34e217', '4137014327', '青岛电影学院', '青岛市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('92f70101-a685-522c-89a0-94a2df889268', '4137014438', '山东管理学院', '济南市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b0812eef-bbac-5dc9-a42e-624f02610c00', '4137014439', '山东农业工程学院', '济南市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('3159fd43-17e5-5004-aef0-0a5cac3828eb', '4137014878', '康复大学', '青岛市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('92f41d1c-016e-5654-b961-f61879318263', '4137013009', '淄博职业技术大学', '淄博市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('3c912a18-6597-5574-bc35-44d61ac02146', '4137012818', '滨州职业技术大学', '滨州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('054bd476-ead5-5aa0-8497-329d4a920434', '4137012062', '日照职业技术大学', '日照市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('8f7a016a-e3f8-545d-880a-2aca4b67da41', '4137010832', '山东商业职业技术大学', '济南市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('029dde16-b141-533a-9a88-dc58a2d0a3ba', '4137014979', '临沂工学院', '临沂市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('afd75375-c1b8-541b-bcf6-b9f74dfb6ff8', '4137012819', '山东科技职业大学', '潍坊市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('6d6016dc-04b6-503d-bee1-386997464588', '4137010442', '山东医学高等专科学校', '临沂市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('17f22321-8a4f-54b1-90ea-382db8015de1', '4137010444', '菏泽医学专科学校', '菏泽市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e6dfaaa3-1647-5822-8697-b1ee7b8ea908', '4137011827', '山东电力高等专科学校', '济南市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d16c402b-a5a0-5a1d-a436-1c8ff389a69d', '4137012070', '曲阜远东职业技术学院', '济宁市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('211950ce-22b0-52ab-a680-55254a35f380', '4137012324', '青岛职业技术学院', '青岛市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('56d2e76e-dce2-5d0b-aa34-a15ef99c4407', '4137012326', '威海职业学院', '威海市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('2e386829-d099-5584-8a4c-bd17033f6112', '4137012328', '山东职业学院', '济南市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ccc2ae19-31c6-551b-85e1-6b6f1aa3d544', '4137012329', '山东劳动职业技术学院', '济南市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('0b72c653-7333-58a4-8c36-b3c943638e01', '4137012330', '莱芜职业技术学院', '济南市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('37449e43-cdee-590a-840e-802d973ab6b6', '4137012335', '济宁职业技术学院', '济宁市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('bd9c3981-a806-5150-b491-929800168ff2', '4137012391', '潍坊职业学院', '潍坊市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('2fa711d0-5565-5793-9fdc-e4145c0e6ccf', '4137012396', '烟台职业学院', '烟台市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('22ca45ce-d69e-5d74-8b48-ba4a342260c9', '4137012440', '东营职业学院', '东营市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1aaf5d3f-9dc6-5082-a79c-1de097656d2e', '4137012441', '聊城职业技术学院', '聊城市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('204a61e5-031a-5a75-8222-5a80a25b1827', '4137012841', '山东服装职业学院', '泰安市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('bb05a926-8c0d-5542-bec6-99783d9591cf', '4137012842', '德州科技职业学院', '德州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7c13f7b8-551e-50c8-9c8e-27d204be3184', '4137012844', '山东力明科技职业学院', '泰安市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1195359a-1ebf-59cd-ab1d-5a60eb6cbb2b', '4137012945', '山东圣翰财贸职业学院', '济南市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a16bb102-2b49-5e3b-9a22-ef05571d6ad8', '4137012946', '山东水利职业学院', '日照市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('69ce3277-7f1b-59a0-bcd4-e48a3ef25a0f', '4137012947', '山东畜牧兽医职业学院', '潍坊市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b0c04eac-14dc-5699-b0c6-d78df9c7d2fa', '4137013005', '青岛飞洋职业技术学院', '青岛市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('fe0e2a2e-259d-5b4c-aee8-009446ca0a9f', '4137013007', '东营科技职业学院', '东营市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1226cd90-4b67-52ee-952a-4349106cdb86', '4137013008', '山东交通职业学院', '潍坊市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('bcabd62b-1faa-5d93-94c1-55eb53c893c7', '4137013010', '山东外贸职业学院', '青岛市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('39583f8b-7540-59b0-a476-4ed63aa891f5', '4137013011', '青岛酒店管理职业技术学院', '青岛市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ef6c44b7-2dd9-53bb-8965-b2e71b5d6624', '4137013012', '山东信息职业技术学院', '潍坊市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('0e756a26-f016-5310-997e-0d867014ba2d', '4137013014', '青岛港湾职业技术学院', '青岛市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('8cb6e6d2-c117-5f09-a472-cb0e63d49ff1', '4137013316', '山东胜利职业学院', '东营市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7d070edf-b941-52f0-ab49-e786a492de54', '4137013317', '山东经贸职业学院', '潍坊市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b36a0de8-4f60-52c4-8862-ab509c41e0ac', '4137013318', '山东工业职业学院', '淄博市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a950f3da-d27c-5b4e-87fe-555b1260a334', '4137013319', '山东化工职业学院', '淄博市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('bbf44480-05b3-5554-b53b-0ed71250db63', '4137013321', '青岛求实职业技术学院', '青岛市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('aeaf5104-959d-594c-9574-3903b9e80e10', '4137013323', '济南职业学院', '济南市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c23cc08c-3fc9-529e-a8a0-9bbd1087c00f', '4137013355', '烟台工程职业技术学院', '烟台市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c30662a5-bee8-5460-a1a2-0d874e36a4e8', '4137013388', '潍坊工商职业学院', '潍坊市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f413511a-139b-5b7e-b5fb-fa1a3dd48554', '4137013389', '德州职业技术学院', '德州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('61fee7bb-0408-5845-99c4-654004816b92', '4137013390', '枣庄科技职业学院', '枣庄市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('74834365-620b-5e07-937f-283161943eb2', '4137013777', '淄博师范高等专科学校', '淄博市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7598ac5f-9492-5fdd-99de-b771ce0e912d', '4137013778', '山东中医药高等专科学校', '烟台市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('bc14555c-9e02-54e3-9fb4-9f7300e5b748', '4137013855', '济南工程职业技术学院', '济南市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('634d5c97-312d-597d-aac8-9e6d3be0e215', '4137013856', '山东电子职业技术学院', '济南市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('038f5226-2cec-5013-9743-a32135a620c0', '4137013858', '山东旅游职业学院', '济南市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('fa3c34db-5249-5953-944d-37bc6435f0ca', '4137013859', '山东铝业职业学院', '淄博市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('2bab5991-e89e-58cc-97d1-9d6c8ff55f53', '4137013861', '泰山职业技术学院', '泰安市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('60c5eee5-4b20-54de-97c6-4bb82d0ed672', '4137013966', '山东药品食品职业学院', '威海市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d5138574-9d77-521f-910a-99e7b0098385', '4137014078', '山东商务职业学院', '烟台市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f9564d58-1a9f-51fc-a683-623cb9e8029c', '4137014079', '山东轻工职业学院', '淄博市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('efa3de26-7b05-5da2-9a48-127528c42731', '4137014080', '山东城市建设职业学院', '济南市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('97c66514-7d63-5924-83d2-03dd728209df', '4137014081', '烟台汽车工程职业学院', '烟台市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09');
INSERT INTO public.institutions (id, moe_institution_code, name, province, education_level, category, source, source_version, created_at, updated_at) VALUES
	('40573f22-3a25-5952-adaa-fefe1f944956', '4137014082', '山东司法警官职业学院', '济南市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('6cf3d885-4641-5025-8a61-f255ad273aca', '4137014118', '菏泽家政职业学院', '菏泽市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('89dc227b-2b6e-53d8-9760-4743e7bfecb0', '4137014193', '山东传媒职业学院', '济南市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('3f817883-487e-5198-bce6-9e90c0d63ac7', '4137014195', '临沂职业学院', '临沂市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('56cd1521-13f5-530a-8769-29a2470bdf7d', '4137014196', '枣庄职业学院', '枣庄市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e38d6113-851f-5b1d-a057-5d7ece55fca0', '4137014242', '山东理工职业学院', '济宁市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1b16c65c-7ec3-5463-8230-0005ac655956', '4137014261', '山东文化产业职业学院', '青岛市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('659a5f1b-398b-5897-bd3b-7b56199c42cc', '4137014320', '青岛远洋船员职业学院', '青岛市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e7f74612-18ed-5197-9271-e88782a7d3d0', '4137014332', '济南幼儿师范高等专科学校', '济南市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7c5aa137-4179-5f4a-a562-74eecd3f070e', '4137014343', '济南护理职业学院', '济南市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('2393b74f-b9be-5447-8769-e85ae78d92bb', '4137014345', '泰山护理职业学院', '泰安市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('af798ce1-5e97-53f1-a2cb-bcb5851cbd51', '4137014346', '山东海事职业学院', '潍坊市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e4d7c277-fcba-5e00-a2fe-036899b674c5', '4137014347', '潍坊护理职业学院', '潍坊市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('24e6a97b-dec6-52d0-ac84-2559254cc413', '4137014379', '潍坊工程职业学院', '潍坊市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('9cb999c0-f4cb-5b3d-be3f-ae18f0615c04', '4137014477', '菏泽职业学院', '菏泽市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a551ed09-e53c-5b80-833f-759627552cd5', '4137014506', '山东艺术设计职业学院', '济南市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('648ee7e4-10b5-5fd0-9c31-d194db6d1ed0', '4137014507', '威海海洋职业学院', '威海市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e3c75337-9a53-597a-8dea-7c79dfade687', '4137014545', '山东特殊教育职业学院', '济南市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('db7fa9c2-f1ce-5272-8075-5888222614ef', '4137014570', '烟台黄金职业学院', '烟台市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('0ca5fc8d-cc28-53d9-b42f-1c4bd2726d0a', '4137014605', '日照航海工程职业学院', '日照市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b2ee729e-d48d-5453-9cb8-3488ed14f0c9', '4137014666', '青岛工程职业学院', '青岛市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d2658c44-348b-5327-8850-3a5f69ab7580', '4137014688', '青岛幼儿师范高等专科学校', '青岛市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('62f0ba88-abf1-5851-8c58-5733595c0470', '4137014689', '烟台幼儿师范高等专科学校', '烟台市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('547eed91-89e3-5d98-a1a1-6e41c79453f2', '4137014707', '烟台文化旅游职业学院', '烟台市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('befb16ab-68f5-58c3-b8f5-21076581cb80', '4137014708', '临沂科技职业学院', '临沂市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('0d57e148-af15-568f-84c3-5e3e29cc9cbc', '4137014709', '青岛航空科技职业学院', '青岛市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('6ad0e605-4d14-5ade-9f28-e635ca0f93ae', '4137014710', '潍坊环境工程职业学院', '潍坊市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c38846f0-82a3-509f-89f0-53ad6b84cf91', '4137014749', '滨州科技职业学院', '滨州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e8006f69-6ca7-506f-bf52-86e71b2890b4', '4137014809', '山东城市服务职业学院', '烟台市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a573c25f-357a-52c3-8a27-5c42ea839429', '4137014810', '潍坊食品科技职业学院', '潍坊市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b771db07-46d3-579c-ac48-c002a55cf3f7', '4137014811', '烟台城市科技职业学院', '烟台市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d699dd76-3623-5adb-a732-89c69950933c', '4137014857', '德州工程职业学院', '德州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('265472e7-550f-5376-a2f7-2df8217b8c73', '4137014858', '日照康养职业学院', '日照市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b688f918-f5dc-53d4-aa84-2fcf7eac95fb', '4137014859', '烟台卫生健康职业学院', '烟台市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('0e284d1b-e4f6-56c5-a66a-02cf74a6c9cf', '4137014860', '山东文化艺术职业学院', '德州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b0ea9413-7890-539c-b6ca-cbff5b5f0502', '4137014923', '聊城科技职业学院', '聊城市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('aa38db2d-0226-575b-8c7b-e8f2dea9527a', '4137014924', '济宁汽车工程职业学院', '济宁市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('8f329488-3a5c-599e-a405-f326cfb5f00d', '4137014925', '日照科技职业学院', '日照市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ee476db3-cbe5-5b59-9eb6-0b9db10c98df', '4137014926', '枣庄应用技术职业学院', '枣庄市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('85917c8f-bd79-5b37-9821-4721809b6e7f', '4137014927', '临沂城市职业学院', '临沂市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('46d53af4-32d6-504c-8daa-5cf9ff3784cc', '4137014928', '菏泽生物医药职业学院', '菏泽市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('8d5742b9-1769-51f6-b92a-02825ec4beae', '4137014961', '济宁卫生健康职业学院', '济宁市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a4205cfa-3a79-5f07-b222-1c1c5606247c', '4137014962', '青岛健康科技职业学院', '青岛市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b8ac11c6-929a-5fb7-a72a-44b8b659de58', '4137014963', '德州智能技术职业学院', '德州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('fc51738e-39af-5fe5-b92d-9bf8a41061c3', '4137014964', '滨州健康科技职业学院', '滨州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e1d529c4-4604-51dd-abaa-9c7efdd77109', '4141010078', '华北水利水电大学', '郑州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('20399381-7d53-5e3f-9386-cf0e71d4cefa', '4141010459', '郑州大学', '郑州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('14253b13-34d0-54b0-bff0-a73b6b4e4a3c', '4141010460', '河南理工大学', '焦作市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('5ca11f25-e2c0-5e5c-97cd-246bd224b7c8', '4141010462', '郑州轻工业大学', '郑州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('4cfff4d5-9dd2-511b-a02e-07d9818c0763', '4141010463', '河南工业大学', '郑州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('cfad7230-e946-5bdf-8ddd-495112db600c', '4141010464', '河南科技大学', '洛阳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('df47a560-96dc-5f68-85e5-7248669ad480', '4141010465', '中原工学院', '郑州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('8d4668af-16be-5abb-92ff-9e40231d83e9', '4141010466', '河南农业大学', '郑州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('53ffb195-8d66-59ef-bfeb-79a0ad824f9f', '4141010467', '河南科技学院', '新乡市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e2b86ecb-2f2a-540f-b0f5-70bc9331b3ed', '4141010469', '河南牧业经济学院', '郑州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('27ead38c-ba85-55ef-b52f-8bd7fdf16985', '4141010471', '河南中医药大学', '郑州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ccd43375-ff6f-522d-86d4-2a0ca842a340', '4141010472', '河南医药大学', '新乡市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b17b6e11-ed61-5b66-8d8e-24f4adfa79bd', '4141010475', '河南大学', '开封市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('4a4e625f-3da5-5e99-a851-71142b4c8973', '4141010476', '河南师范大学', '新乡市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e9673d49-5c4f-5db6-8e14-82cfa367f576', '4141010477', '信阳师范大学', '信阳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('8c8aa223-9e42-5054-b9b9-409c1f23a07b', '4141010478', '周口师范学院', '周口市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ff28cae7-13f2-5fff-93aa-09de02a6f985', '4141010479', '安阳师范学院', '安阳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('96272a86-8d18-554f-8b5f-7f88273a3ce5', '4141010480', '许昌学院', '许昌市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('4ca495ff-aa7e-5751-aa49-0df9853b7103', '4141010481', '南阳师范学院', '南阳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('be4803ba-20d8-5833-854f-2cdf75eaa804', '4141010482', '洛阳师范学院', '洛阳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b0b98cbc-2e7b-5f4d-bcf8-b9d35385db93', '4141010483', '商丘师范学院', '商丘市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('905f342d-ef58-518d-8234-6c53f7276eb2', '4141010484', '河南财经政法大学', '郑州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('4f19e282-7e6e-5bf2-91c5-86491d29d03c', '4141010485', '郑州航空工业管理学院', '郑州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('2113143d-cd86-5740-ae5f-658be6f27a9c', '4141010918', '黄淮学院', '驻马店市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('80b52a35-de04-59f7-a06a-ca4806f7bc15', '4141010919', '平顶山学院', '平顶山市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a2c3cd2f-4d9b-5d6f-a0c4-aadd44db87a2', '4141011068', '郑州工程技术学院', '郑州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f9b5f454-e58c-56d3-9604-b82290302a05', '4141011070', '洛阳理工学院', '洛阳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b8c9aaff-dca1-5459-b044-6b729abcb8d8', '4141011071', '新乡学院', '新乡市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('5681b6e8-6017-5627-8c86-4e6e12b8f7ad', '4141011326', '信阳农林学院', '信阳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('41296374-2f51-5056-a5ae-d1b4d114c3fc', '4141011329', '河南工学院', '新乡市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c6883097-fe08-556c-b4af-7fee6fb79a7a', '4141011330', '安阳工学院', '安阳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('cb1bc442-8a5c-5533-877e-287026dcf6bf', '4141011517', '河南工程学院', '郑州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('bf6e2303-4e69-5e59-b5c1-f09945fec511', '4141011652', '河南财政金融学院', '郑州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7d0c8b6f-2cc2-5d33-beef-adf24becfa68', '4141011653', '南阳理工学院', '南阳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('2e0470ab-57b5-5373-b7a2-b58bd730d682', '4141011765', '河南城建学院', '平顶山市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('52e8bdcd-17d9-543d-a130-a5ecf100da07', '4141011788', '河南警察学院', '郑州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('859d2bf1-0b81-59b4-8482-5c9ca242c38d', '4141011834', '黄河科技学院', '郑州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a83ba69a-3273-5f06-a2c7-1846f72dbabb', '4141012735', '郑州警察学院', '郑州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('3d84b67a-0e8e-52b3-b91c-3d5bf4134ffe', '4141012746', '郑州科技学院', '郑州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('5590e9eb-4eb4-5c96-ab2c-bfa10917e7bf', '4141012747', '郑州工业应用技术学院', '郑州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('3ff5e5e5-5acf-51cf-843f-7f01194bc1db', '4141012949', '郑州师范学院', '郑州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('47167ccf-a0eb-5284-931e-4008e9b96e44', '4141013497', '郑州财经学院', '郑州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a6487fe2-6bf6-5c8a-afe8-6febd015ebd3', '4141013498', '黄河交通学院', '焦作市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a2dceff7-3a33-5c21-8b78-841e2941825a', '4141013500', '商丘工学院', '商丘市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('cd74fba1-73ba-5ae1-8112-78b0fc0b759b', '4141013501', '河南开封科技传媒学院', '开封市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d848e992-51d9-524b-9664-1eba9525ff5f', '4141013502', '中原科技学院', '郑州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1dd72bb1-e3d5-59a7-a020-00371878bd42', '4141013503', '信阳学院', '信阳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7543c062-d120-56be-9e53-a6d051de413c', '4141013504', '安阳学院', '安阳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('95858233-ca20-5b49-85f9-1d9d2672383c', '4141013505', '豫北医学院', '新乡市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('043af7fa-0679-5a7a-a8bb-cdb9f3467700', '4141013506', '新乡工程学院', '新乡市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('899bc1d7-2f14-5cae-9409-015fe897a802', '4141013507', '郑州工商学院', '郑州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f0c2b1f0-dbf2-5ddb-9412-b6153c63eba4', '4141013508', '郑州经贸学院', '郑州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('4b95b15f-144c-5025-8e88-af4a9f4230e5', '4141014003', '商丘学院', '商丘市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('dd6928cc-4d1d-5f19-a2af-381f07a117ab', '4141014040', '郑州商学院', '郑州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a88f6ce6-6a80-54e0-924b-0e475f17f84b', '4141014169', '河南科技职业大学', '周口市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d180679b-99a9-5aa6-ac2e-ba27bd83b4c8', '4141014333', '郑州升达经贸管理学院', '郑州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c90f6f75-f00b-5a9f-9bb6-f359598351a2', '4141014654', '郑州西亚斯学院', '郑州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('cd9d6735-3c3b-5064-8060-ee9aea4608c1', '4141014831', '郑州美术学院', '郑州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d2c4582a-f0b2-58bf-aea4-af1148b10b30', '4141014233', '漯河食品工程职业大学', '漯河市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('6df2b20d-509d-54c9-9c25-eda07b48c080', '4141014879', '河南体育学院', '郑州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('5b0af8d4-27fb-5dea-add9-e876485b5b51', '4141012948', '郑州健康学院', '郑州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('3b8144db-2b52-5991-a35a-831e51af954b', '4141012058', '黄河水利职业技术大学', '开封市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ea14e674-5502-57a2-a595-b0260e8e9336', '4141012794', '河南工业职业技术大学', '南阳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('06c87374-f82e-5751-aef8-2acc4f935201', '4141014949', '河南信息科技学院', '鹤壁市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('5f226ad3-e4b9-5051-9e74-3246c7d1e565', '4141014982', '河南应用工程学院', '三门峡市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('6924e862-647b-55ae-b0d4-124d47ab7cd2', '4141014981', '河南国医学院', '南阳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('89c6fc2d-6a73-558c-ac71-da6652df153a', '4141010843', '郑州铁路职业技术大学', '郑州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ef2fd6cc-4fa2-5cdf-8351-a2b5f983d218', '4141014980', '河南能源化工学院', '濮阳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('432b281c-6b98-55f6-9557-41d505418d89', '4141010824', '河南职业技术学院', '郑州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7dbf0737-7832-5eb1-97e6-d197ef87cb4f', '4141010835', '漯河职业技术学院', '漯河市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('eda52e1d-05d8-538c-83d2-7032183f145e', '4141010842', '三门峡职业技术学院', '三门峡市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('324fb813-7a78-5107-a00e-185bc0e09aeb', '4141011069', '开封大学', '开封市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d639f068-b39c-5357-aa79-8b2522727d32', '4141011522', '焦作大学', '焦作市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('dbf4f13c-1809-5930-aeb3-33ee20e470e7', '4141011787', '濮阳职业技术学院', '濮阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('61f49b34-77e9-56a3-b208-ce85261c1e4f', '4141011828', '郑州电力高等专科学校', '郑州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('6d7bd8ae-ba55-5abc-a89b-e546d2547102', '4141012067', '许昌职业技术学院', '许昌市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ba048a90-c288-5a6a-bac9-a681d74c6c74', '4141012581', '河南工业和信息化职业学院', '焦作市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('2c96f0e5-baaa-5309-a258-e45d3c7c4f40', '4141012582', '河南水利与环境职业学院', '郑州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('003159ff-a002-58e8-8b7a-7dd69bf41ca9', '4141012745', '商丘职业技术学院', '商丘市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('8525156b-ac97-5898-a9d1-7b745fa242da', '4141012748', '平顶山工业职业技术学院', '平顶山市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e79844b5-6d83-5c6c-8c87-aedb45928f47', '4141012750', '周口职业技术学院', '周口市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1e8d5c04-8739-5f58-a3df-96c1605d5482', '4141012768', '济源职业技术学院', '济源市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('821ba0f0-ea45-57cd-978f-b95fa40058ba', '4141012781', '河南司法警官职业学院', '郑州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('9515a1f3-c1cd-5ad2-92c0-6514b2fef73b', '4141012793', '鹤壁职业技术学院', '鹤壁市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('bc67975a-341d-5e3a-8755-bc87283ec046', '4141012950', '焦作师范高等专科学校', '焦作市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('62ac3a92-ef1d-58a9-9495-6b0f7828edee', '4141013499', '河南检察职业学院', '郑州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e4b1a558-bd96-5f69-94be-9ed818f3bf07', '4141013564', '河南质量工程职业学院', '平顶山市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('32f7dd14-bcec-5823-a963-447ae5c3d52c', '4141013565', '郑州信息科技职业学院', '郑州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('876f9e0f-bf2a-5ffe-8418-383d0c007ef1', '4141013780', '漯河医学高等专科学校', '漯河市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('60e6c52b-fee3-54d1-bfab-32edf6b31131', '4141013781', '南阳医学高等专科学校', '南阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b9be4d62-2c07-57d9-894d-bbd9414a2833', '4141013782', '商丘医学高等专科学校', '商丘市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('adbf9448-ae2d-52b7-a19b-340cc74e6fe1', '4141013783', '郑州电子信息职业技术学院', '郑州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('076f72dd-9cbc-5b72-8632-4af6e38b418d', '4141013784', '信阳职业技术学院', '信阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a78658fe-7c11-54c3-a45f-1cb8ad9cdc20', '4141013785', '嵩山少林武术职业学院', '郑州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('3c63e169-0006-5ca4-bbd3-058090b2b014', '4141013786', '郑州工业安全职业学院', '郑州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('2821bd78-9d87-59c6-aebd-8d7f7aab6712', '4141013787', '永城职业学院', '商丘市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('6d6f0b6f-896d-5be5-9310-ad36b4790c4e', '4141013788', '河南经贸职业学院', '郑州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a2e4d168-879f-5187-aa74-55088a748c8a', '4141013789', '河南交通职业技术学院', '郑州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('813ed404-4a15-504d-b624-c7264d071195', '4141013790', '河南农业职业学院', '郑州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1a5a3705-ddf9-5cd9-a616-e4503ff1165c', '4141013791', '郑州旅游职业学院', '郑州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e6f6a4c2-1668-53d3-bec5-0f7f86ea6ec2', '4141013792', '郑州职业技术学院', '郑州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('278f8c8b-717c-552a-b4cf-15a89a9ed0a4', '4141013885', '河南信息统计职业学院', '郑州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('71951966-0d06-59ba-8254-c5800789ff65', '4141013889', '河南林业职业学院', '洛阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c4175170-755e-5124-9a95-8bfeab6b1884', '4141013936', '河南工业贸易职业学院', '郑州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a36dc70e-5145-539f-aa66-fad275398d8d', '4141014062', '郑州电力职业技术学院', '郑州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('3d79a2b4-1ed0-5339-854b-58304896700e', '4141014181', '河南建筑职业技术学院', '郑州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f5560613-ab3f-5218-91a7-47efecd09d41', '4141014235', '郑州城市职业学院', '郑州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('4253d1dc-b11c-596f-9d97-e57b3d115d13', '4141014243', '安阳职业技术学院', '安阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('cbe7d2cc-3c3e-59be-8c05-4445cf282981', '4141014245', '新乡职业技术学院', '新乡市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('bb0ba7f5-f619-5d80-8d54-160a5211c0dc', '4141014251', '驻马店职业技术学院', '驻马店市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b046503b-3e57-5f11-adca-48b6a52781f9', '4141014300', '焦作工贸职业学院', '焦作市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('979ceb05-282b-5638-bc76-ff83be661cf0', '4141014301', '许昌陶瓷职业学院', '许昌市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('399165e6-7fbb-5826-9ca8-fdf62b62a46c', '4141014302', '郑州理工职业学院', '郑州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a5adfa3e-1b03-5a2d-be82-56209fe8df76', '4141014303', '郑州信息工程职业学院', '郑州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1e24f20c-5bb0-5ce5-80e5-89f571e82126', '4141014305', '长垣烹饪职业技术学院', '新乡市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c2679c6f-a142-5508-96d5-5a9e50388753', '4141014306', '开封文化艺术职业学院', '开封市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ff8613a9-454d-5ac5-be39-c28cb2f72fb7', '4141014307', '河南应用技术职业学院', '郑州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('8b9bb0cb-fa07-5e2c-9d51-633de3ca1146', '4141014308', '河南艺术职业学院', '郑州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ef360084-8e0a-5a20-8441-50e9623f7ca6', '4141014348', '河南机电职业学院', '郑州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('57209863-593b-5083-a4c9-3e20483c4ea5', '4141014349', '河南护理职业学院', '安阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('8bd130e4-bdd8-59dc-b504-bbdd5baa5223', '4141014350', '许昌电气职业学院', '许昌市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('122e15bd-c316-527d-b729-49701e3a94bb', '4141014351', '信阳涉外职业技术学院', '信阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('201a3c0b-d8e5-5d5e-b1df-60f5ce4f5597', '4141014352', '鹤壁汽车工程职业学院', '鹤壁市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('585fafb8-f2bc-581c-9a5b-40af522dd180', '4141014353', '南阳职业学院', '南阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('857b85a8-ff1a-5356-abaa-9b3a985c6140', '4141014380', '郑州商贸旅游职业学院', '郑州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('426e742e-0dd1-5eb1-8dec-eccff265060e', '4141014382', '河南推拿职业学院', '洛阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('5028c784-5d8f-5e81-a656-3442ab576f13', '4141014383', '洛阳职业技术学院', '洛阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e94c644c-e6aa-5b07-9c81-7eda1192d59e', '4141014391', '郑州幼儿师范高等专科学校', '郑州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('fa14730d-9af6-5028-8e51-3793adb5eec1', '4141014392', '安阳幼儿师范高等专科学校', '安阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('711684ac-c7f8-548f-b8f8-63c297df123a', '4141014405', '郑州黄河护理职业学院', '郑州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('0ba9f946-583e-57df-a3f3-96c0a7d3ed37', '4141014466', '河南医学高等专科学校', '郑州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('6edbb483-bf65-5596-814b-0158dcbb3894', '4141014478', '郑州财税金融职业学院', '郑州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ba93831d-db60-59a3-a184-d7768b0bcf1d', '4141014479', '南阳农业职业学院', '南阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('31be76da-d6b9-5027-a2bb-76dafa539662', '4141014480', '洛阳科技职业学院', '洛阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('db91e875-9289-55a6-8d62-20f7cc45a4ef', '4141014529', '鹤壁能源化工职业学院', '鹤壁市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('37cc06db-bc5d-5464-9d8a-fa757564a4b5', '4141014530', '平顶山文化艺术职业学院', '平顶山市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b78d1315-8e1c-588e-9f53-e0be0cf6396a', '4141014597', '濮阳医学高等专科学校', '濮阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('aada6ee2-3c2e-5779-8aa8-da2360cc05dd', '4141014598', '驻马店幼儿师范高等专科学校', '驻马店市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1d77b9b3-9ca3-569c-a239-be2dbd8dd454', '4141014606', '三门峡社会管理职业学院', '三门峡市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('9eb20be7-e437-5d3e-91fe-6f5f6db9ee12', '4141014607', '河南轻工职业学院', '郑州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a9146950-d016-56f9-ae3d-ecc1ab68c2b0', '4141014608', '河南测绘职业学院', '郑州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e94bb247-efd9-59bb-a1fd-128272e926cf', '4141014634', '信阳航空职业学院', '信阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b125397f-1251-56af-ac96-23cc66a5a0c5', '4141014635', '郑州卫生健康职业学院', '郑州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('df551adc-36dc-5386-ad05-108f08723540', '4141014636', '河南物流职业学院', '新乡市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e320490d-4f99-5f22-9bdc-e41ab89c1ae7', '4141014637', '河南地矿职业学院', '郑州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('30c070bd-6a4e-59e5-8cee-47a8a118a050', '4141014685', '郑州亚欧交通职业学院', '郑州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('3767b9cb-6d90-5d43-8aeb-60de44743e76', '4141014711', '河南女子职业学院', '新乡市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('9f365199-8cd9-5d24-9435-a8383e82f342', '4141014712', '河南对外经济贸易职业学院', '开封市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('bef899ac-4b85-594e-800f-e428dbd58905', '4141014713', '濮阳石油化工职业技术学院', '濮阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ff868626-faf8-596d-b153-2abc47c851b2', '4141014714', '南阳科技职业学院', '南阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('19cdbce0-7fa1-523f-8b87-d157233213eb', '4141014715', '兰考三农职业学院', '开封市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('232edecc-8439-5c35-8821-edf877029c6f', '4141014716', '汝州职业技术学院', '平顶山市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('66fd6d04-d293-5dae-92ea-ea8fdbbd8a23', '4141014717', '林州建筑职业技术学院', '安阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('5c189338-2f66-5b4e-a127-686890371a43', '4141014718', '郑州电子商务职业学院', '郑州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('8c33fae5-6b3d-5666-8314-7ef41c812b5e', '4141014719', '郑州轨道工程职业学院', '郑州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7c47a74c-5e46-56d0-9224-d0222461a214', '4141014720', '郑州体育职业学院', '郑州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('0a06d9cd-7aff-5d28-bc0b-4e245f4399df', '4141014750', '洛阳文化旅游职业学院', '洛阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d39730ce-3b5b-5222-b891-7249d5fe3f95', '4141014751', '周口文理职业学院', '周口市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('4b21fbf5-c1fe-59de-832e-4840a1f90174', '4141014752', '信阳艺术职业学院', '信阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('fdecf77a-f7a5-528b-9908-2f38725b8375', '4141014753', '郑州城建职业学院', '郑州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('758f2042-ac65-5df0-a427-4ddfda779aed', '4141014754', '郑州医药健康职业学院', '郑州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('4da5a786-8f26-57de-ac6e-02b6e2807d9a', '4241050709', '平顶山职业技术学院', '平顶山市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ff8e75a9-c0e8-529e-84ea-4df0f43371c5', '4141014789', '南阳工艺美术职业学院', '南阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7708c533-1d46-525b-97ce-b98257c5d5cf', '4141014790', '濮阳科技职业学院', '濮阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('6f9fc74b-0ff9-5173-bb5c-38741c183eea', '4141014791', '商丘幼儿师范高等专科学校', '商丘市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('9340c8a6-4986-51a0-ac4f-ed81ff02f4e9', '4141014792', '周口理工职业学院', '周口市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('dff2c6bf-24d1-585f-aff1-e392ed5fbad4', '4141014793', '焦作新材料职业学院', '焦作市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f6545db3-f887-5e94-837d-de8c3a3108c9', '4141014794', '开封职业学院', '开封市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('6e045bd3-86be-5b2d-8e2a-42f0e22d9593', '4141014795', '洛阳商业职业学院', '洛阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('6bb1866a-7029-519b-b58a-193aaf6bd6c2', '4141014796', '郑州软件职业技术学院', '郑州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('95ea0dcb-17ff-5b1f-82b3-c760f418ca69', '4141014797', '郑州智能科技职业学院', '郑州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('13a4f52d-fc65-509d-b4ac-c25b7d127381', '4141014812', '郑州食品工程职业学院', '郑州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('6c47614d-916a-588b-b600-3f04bdbc195b', '4141014813', '郑州汽车工程职业学院', '郑州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d1cef1fb-d6b5-55b8-aae1-056364694c10', '4141014861', '驻马店农业工程职业学院', '驻马店市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('9b9adb27-f65b-5649-b077-edfcbcbafe0b', '4141014862', '信阳科技职业学院', '信阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('68861ebd-1810-5e81-be5a-23b863c8e76d', '4141014863', '信阳工程职业学院', '信阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a38d1e7e-3deb-5b6b-b3aa-cb6b1f76a132', '4141014864', '周口城市职业学院', '周口市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('3eefc3e0-a9c0-5c1c-85f1-91ee21468f4a', '4141014865', '河南新乡工商职业学院', '新乡市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('0ebd39e7-3d3f-5e65-91ee-f3dcdde86ae2', '4141014929', '开封工程职业学院', '开封市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('5da8f3cb-b0cb-5e4a-b45e-c00a87378ca5', '4141014930', '开封智慧健康职业学院', '开封市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c19283a1-cae6-501f-94e4-0f3f98f76c9b', '4141014931', '周口智慧能源职业学院', '周口市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f51bd404-54b4-540b-ac5c-4a1ff279fe58', '4141014932', '平顶山科技职业学院', '平顶山市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('0d9ad88f-1e11-58c4-8a9a-6b7502acf95b', '4142010486', '武汉大学', '武汉市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c00a4526-657e-577f-82b4-6e1e51620926', '4142010487', '华中科技大学', '武汉市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b004e0f4-fa03-5ab9-a0e1-7921139815d5', '4142010488', '武汉科技大学', '武汉市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('8abf37d1-777a-5ede-bd4f-2177e99a7166', '4142010489', '长江大学', '荆州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c25e8b89-c1a2-5694-8f0c-d09d4aa75231', '4142010490', '武汉工程大学', '武汉市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1b081939-542b-54a4-80e9-068ca57440d7', '4142010491', '中国地质大学（武汉）', '武汉市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('2bff9da6-aab3-523e-b7eb-fce870128423', '4142010495', '武汉纺织大学', '武汉市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1d78fca9-e70b-5bc5-b2a1-e3ae05963db8', '4142010496', '武汉轻工大学', '武汉市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d6705e12-d3d7-53ac-ae3b-3f3a4869083c', '4142010497', '武汉理工大学', '武汉市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('2d7dc9ca-52ec-5412-80f1-f0cc6e15c91a', '4142010500', '湖北工业大学', '武汉市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('de9a7316-114e-5978-82cc-89eb0b3bda7b', '4142010504', '华中农业大学', '武汉市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('73e50045-0e14-5633-9f17-d24ec9c32497', '4142010507', '湖北中医药大学', '武汉市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c040a33a-7fed-5c33-a067-8fa84d68987a', '4142010511', '华中师范大学', '武汉市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('47aa03b7-563e-5a75-beb1-6e59a482f854', '4142010512', '湖北大学', '武汉市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a93d7e54-be65-53c3-b662-e25a8930377c', '4142010513', '湖北师范大学', '黄石市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('8bd5bf4c-c242-59e0-8868-a536d02aac50', '4142010514', '黄冈师范学院', '黄冈市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e2fc05d9-3217-5a73-8f2e-cf69f5c6f823', '4142010517', '湖北民族大学', '恩施土家族苗族自治州', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('bf714e08-2370-5f55-b942-f8a867264839', '4142010518', '汉江师范学院', '十堰市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ce7cef5e-6d8e-5e49-bed2-63b91d3a6d0b', '4142010519', '湖北文理学院', '襄阳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f147c854-a271-57fe-be1b-86753a2329d5', '4142010520', '中南财经政法大学', '武汉市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('2e5abfca-e8a5-5b69-a3c5-9553d2870ec1', '4142010522', '武汉体育学院', '武汉市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('0583e298-cf20-5174-9971-013ed67e2c61', '4142010523', '湖北美术学院', '武汉市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('380bfc12-de1e-546e-93e8-25bac5c6c40c', '4142010524', '中南民族大学', '武汉市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09');
INSERT INTO public.institutions (id, moe_institution_code, name, province, education_level, category, source, source_version, created_at, updated_at) VALUES
	('0aba7950-35ae-5ce8-9ed2-3a7b9dfc8d31', '4142010525', '湖北汽车工业学院', '十堰市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('0a867a44-ee1e-5c19-ac50-cc9820d14758', '4142010528', '湖北工程学院', '孝感市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('3cee2639-30d5-5517-a9a0-403099e9012a', '4142010920', '湖北理工学院', '黄石市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('6eb2374e-cfb2-5531-8735-4e383474e5bc', '4142010927', '湖北科技学院', '咸宁市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('dbcb5fbc-a310-5e3e-af60-56a155350fb6', '4142010929', '湖北医药学院', '十堰市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('8bc68de3-3f3f-584e-ade0-0bb594fbb14c', '4142011072', '江汉大学', '武汉市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('fb9db051-405a-54b3-b79d-bd22180d8efc', '4142011075', '三峡大学', '宜昌市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c97395d0-d8e3-5c7b-b86d-a08f6c51aa5d', '4142011332', '湖北警官学院', '武汉市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('50c1cce3-43c4-530e-8ebb-ac2ecc8f004f', '4142011336', '荆楚理工学院', '荆门市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b0365944-7624-59da-a7c1-6fc8caa771bd', '4142011524', '武汉音乐学院', '武汉市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a83646b5-7a8f-51af-a032-cc6fd8e5c389', '4142011600', '湖北经济学院', '武汉市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7d138baf-409b-5d26-8998-9a2fba3d0626', '4142011654', '武汉商学院', '武汉市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1119a575-59f4-574a-99d9-6dfb95dcc692', '4142011798', '武汉东湖学院', '武汉市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('5fc73a1f-9ac2-5f82-b132-d34eddf35e7b', '4142011800', '汉口学院', '武汉市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('4ff19eb4-da2d-531b-bcfe-91b49e243c62', '4142012309', '武昌首义学院', '武汉市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('3868caa5-1b26-59b0-8764-e179e3d37c9c', '4142012310', '武昌理工学院', '武汉市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c133ead9-5105-503b-85d5-79568e1e0160', '4142012362', '武汉生物工程学院', '武汉市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('180cef68-e5fb-5a65-9d20-18fa39fdfd99', '4142013188', '武汉晴川学院', '武汉市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('256ed432-7a37-5beb-8c53-a0ce7fb5ccca', '4142013234', '湖北大学知行学院', '武汉市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b181f2bb-8913-5386-821c-c92a3d4e0bb0', '4142013235', '武汉城市学院', '武汉市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('9caea6b9-a23e-5467-9303-6c14ca8a5af1', '4142013236', '三峡大学科技学院', '宜昌市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1e55d5bc-9145-5a2e-a88e-11b6e2c29bb8', '4142013237', '武汉文理学院', '武汉市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c4246019-723a-5a85-b266-3170dcabf992', '4142013238', '湖北工业大学工程技术学院', '武汉市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('53c26bf9-0ed5-59dd-a377-18a152f7c607', '4142013239', '武汉工程大学邮电与信息工程学院', '武汉市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('fd0f9184-5202-53b9-80b4-d11ebb24f112', '4142013240', '武汉纺织大学外经贸学院', '武汉市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b2e9eca1-2fbf-54fb-8544-cfb27cb73051', '4142013241', '武昌工学院', '武汉市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7d5decd8-5e87-56a1-b681-ae672527252b', '4142013242', '武汉工商学院', '武汉市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a5a402e1-2e36-5b61-b0da-39c1baca505e', '4142013245', '荆州学院', '荆州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('62ebeb48-393b-5429-af1f-093136573524', '4142013246', '长江大学文理学院', '荆州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('38b4cdc3-bfbf-581e-9791-678421e92712', '4142013247', '湖北商贸学院', '武汉市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ff8218ad-1a51-5994-8b1a-cbad86e0bff9', '4142013248', '湖北汽车工业学院科技学院', '十堰市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f1507162-59b5-504c-8d34-ad7da3b1f15b', '4142013249', '湖北医药学院药护学院', '十堰市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('73388472-346c-5589-8453-9bd91fbdd76b', '4142013250', '湖北恩施学院', '恩施土家族苗族自治州', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('13645744-dea4-599b-8a4c-0fe68c68ae87', '4142013251', '湖北经济学院法商学院', '武汉市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('81928430-fe80-573d-9774-5089b9e27fa7', '4142013253', '武汉体育学院体育科技学院', '武汉市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('0f708b42-ef67-5443-9e8d-e82de4c4ee74', '4142013256', '湖北师范大学文理学院', '黄石市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('fd06b6a1-0702-5910-9f99-08071ba98fee', '4142013257', '湖北文理学院理工学院', '襄阳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('779fbf1a-c281-518c-bc2e-754e689cd2c9', '4142013258', '湖北工程学院新技术学院', '孝感市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('fc2c2e0b-b394-5cfd-a2e7-ad619f0703a4', '4142013262', '文华学院', '武汉市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('65ae90ab-1776-56e8-9ef4-c91e8362dc03', '4142013634', '武汉学院', '武汉市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ba5cb2ab-c86e-5b1e-9477-c2da657e6dfc', '4142013664', '武汉工程科技学院', '武汉市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('70ff70c9-be56-5059-9dde-e4d1b59b1f4f', '4142013666', '武汉华夏理工学院', '武汉市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a372eb12-d986-58b6-b43f-7f87288c44fe', '4142013686', '武汉传媒学院', '武汉市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ba26fc54-fcaf-5a7c-bc16-5400edb092e7', '4142014035', '武汉设计工程学院', '武汉市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7cd3f359-ee6c-5e2d-890b-72e2d4df53e0', '4142014099', '湖北第二师范学院', '武汉市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('232e147f-d15c-5a8d-ab24-94e641d151a2', '4142010834', '武汉职业技术大学', '武汉市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ef9344e8-8752-5bc5-8219-31478b0dbd49', '4142014899', '湖北三峡航空学院', '宜昌市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('509eea3f-62d6-5784-ad80-a3a932ec7ce1', '4142010955', '黄冈职业技术大学', '黄冈市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1cbd67ed-15d6-52ef-9bcf-1012e09bf273', '4142012354', '襄阳职业技术大学', '襄阳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('5490cbb8-6f02-510d-a598-10c3f870fb52', '4142014950', '网络空间安全学院', '武汉市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('861d8875-a7cc-5186-a6ab-7499b8c0d1dd', '4142012979', '湖北三峡职业技术大学', '宜昌市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('bc347aaa-8754-5ad9-8ce3-a206fd10dba3', '4142010956', '长江职业学院', '武汉市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7cd71bfd-8341-5e64-888d-ee4d3bab90aa', '4142011074', '荆州理工职业学院', '荆州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('152e6f22-fcb9-5930-b42e-be9d54427c49', '4142011334', '湖北工业职业技术学院', '十堰市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('71c6a258-95b0-5e99-9922-3389a45b3f51', '4142011335', '鄂州职业大学', '鄂州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('8f8bb6fe-e6e6-5b76-9390-2d03ee26af88', '4142011796', '武汉城市职业学院', '武汉市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('9d381173-eba3-540b-9608-2adffa63f940', '4142012051', '湖北职业技术学院', '孝感市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d77d6f31-d79e-5771-859c-d0aaf2f962cd', '4142012052', '武汉船舶职业技术学院', '武汉市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b2aca40b-0f11-59df-a2a2-27e08c60c463', '4142012347', '恩施职业技术学院', '恩施土家族苗族自治州', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a45cb0ad-9ab6-5547-8adb-701cb640fb74', '4142012369', '武汉工贸职业学院', '武汉市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('80152f15-e9c6-5eed-9996-b70fbc6c30c7', '4142012737', '荆州职业技术学院', '荆州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('6bfe07f2-9339-58bc-af48-d64217deb1e1', '4142012738', '武汉工程职业技术学院', '武汉市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('461f8933-32bc-5413-9647-243058ccd9d8', '4142012740', '仙桃职业学院', '仙桃市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('9664da7a-62df-540b-97a9-ace12b3bc445', '4142012744', '湖北轻工职业技术学院', '武汉市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('42d6f666-a7ec-5f7d-866b-4c7a6a388af3', '4142012752', '湖北交通职业技术学院', '武汉市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('56baf6c2-28cd-5200-9ddf-a82972785d4c', '4142012951', '湖北中医药高等专科学校', '荆州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('27819a30-8860-5091-a34c-6b237a16e760', '4142012952', '武汉航海职业技术学院', '武汉市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ff605139-d9be-5f53-abc1-79b2b6f101e6', '4142012977', '武汉铁路职业技术学院', '武汉市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('0e799109-2e06-5b7a-a32d-e2261952cf54', '4142012978', '武汉软件工程职业学院', '武汉市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c396d9a1-d0de-5b22-890d-eb0eea6b8fb0', '4142012980', '随州职业技术学院', '随州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('444535eb-edee-5203-8150-dc1fa72fe89b', '4142012981', '武汉电力职业技术学院', '武汉市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('15a5f849-1920-5173-8752-30a0d2433b32', '4142012982', '湖北水利水电职业技术学院', '武汉市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('5e6f5b89-ef17-5169-bbe4-153febb4056d', '4142012983', '湖北城市建设职业技术学院', '武汉市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d5bfbf69-745f-5d42-99f8-4a2fff030982', '4142012984', '武汉警官职业学院', '武汉市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b0d30a02-a449-541f-8221-d220a91c1e1e', '4142012985', '湖北生物科技职业学院', '武汉市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('86d807f8-cd9a-5741-b8d8-44acc753898e', '4142012986', '湖北开放职业学院', '武汉市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('15e5b12e-0650-5a7a-8e3d-1f5b3a66cb30', '4142012987', '武汉科技职业学院', '武汉市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b65ebb77-2843-5b32-b5ed-2175e82aedea', '4142012988', '武汉外语外事职业学院', '武汉市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('2675f84e-b422-51cf-b15d-f349eb60c61b', '4142012989', '武汉信息传播职业技术学院', '武汉市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b70e4d63-dcf5-5765-90fa-55786ab071bf', '4142012990', '武昌职业学院', '武汉市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1ad8cc4f-d3dc-519b-bb01-4d5080a10fe6', '4142012991', '武汉商贸职业学院', '武汉市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('92d604e9-6231-5c22-8f0b-0159f73b7f92', '4142013263', '湖北艺术职业学院', '武汉市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e96eca22-d606-5a74-8b25-57a1152088bc', '4142013264', '武汉交通职业学院', '武汉市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('aa34d017-6e9c-5d3e-bb92-8103ce361917', '4142013265', '咸宁职业技术学院', '咸宁市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('2bcc3b3d-d65d-512d-b43f-b816b6041aad', '4142013266', '长江工程职业技术学院', '武汉市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a73ca21b-e5af-5ccf-a558-220d940d56c2', '4142013793', '江汉艺术职业学院', '潜江市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('9eec6c09-ab3a-5057-b723-72d7946abb9b', '4142013796', '武汉民政职业学院', '武汉市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c2bdde08-fbcd-54ab-a04a-d1a13585cca4', '4142013797', '湖北黄冈应急管理职业技术学院', '黄冈市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('697f5644-c8b5-53d5-9e34-0c25169ac5a9', '4142013798', '湖北财税职业学院', '武汉市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('743a860d-2d44-5384-81a1-6f41460689bb', '4142013799', '黄冈科技职业学院', '黄冈市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('50c9987f-eeaf-51fb-984c-ccd514572a5a', '4142013800', '湖北国土资源职业学院', '武汉市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('5cee7b84-6078-5ca3-b670-a36b0e47100a', '4142013801', '湖北生态工程职业技术学院', '武汉市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('02d9a875-9c4c-5777-87e7-b30a9d1d5973', '4142014061', '三峡电力职业学院', '宜昌市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e42cbdd7-bfc1-5e71-9836-d0a9145f7c67', '4142014119', '湖北科技职业学院', '武汉市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('2ec1f878-676a-5760-af39-07aec344effb', '4142014197', '湖北工程职业学院', '黄石市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('4225795c-28d0-5921-8bd3-0507be6e5755', '4142014258', '三峡旅游职业技术学院', '宜昌市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('4fbd10e0-f708-56ae-adb5-0069cf321cc9', '4142014355', '天门职业学院', '天门市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('4f3a08b0-77b4-59d3-9810-5cb058af5d7a', '4142014356', '湖北体育职业学院', '武汉市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c670807f-c72d-52a9-b335-fefb0667225c', '4142014357', '襄阳汽车职业技术学院', '襄阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('534fc909-94eb-5b47-a71d-92031e249f7f', '4142014467', '湖北幼儿师范高等专科学校', '武汉市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('fb9eb8b6-c83c-521e-9f9b-75cdb87e84d6', '4142014553', '湖北铁道运输职业学院', '武汉市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('81b5f8cb-91a2-5aa0-aa13-ff5b3bcf4f2c', '4142014554', '武汉海事职业学院', '武汉市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e15cfd14-a214-5e60-8d28-c99c7f3a4cb1', '4142014555', '长江艺术工程职业学院', '荆州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ca82d64a-1c7a-5fcd-bb05-2416524efb92', '4142014571', '荆门职业学院', '荆门市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('2d43a899-4df0-57f3-a0fe-31d35e74221a', '4142014590', '武汉铁路桥梁职业学院', '武汉市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f7a5541e-6001-5875-b9d1-96b835836124', '4142014591', '武汉光谷职业学院', '武汉市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b273d22e-e58c-5cf7-adf7-95ce23033c47', '4142014721', '湖北健康职业学院', '咸宁市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('8dda2d27-f71d-5fc0-ac38-836aa08e7cbc', '4142014755', '湖北孝感美珈职业学院', '孝感市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('894e6389-8760-5c30-89ac-c3961ace5eae', '4142014832', '襄阳科技职业学院', '襄阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7118bde8-d77c-57ed-9783-791f38f69a96', '4142014833', '宜昌科技职业学院', '宜昌市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c363810c-8054-54d0-a7ea-b1a3b51fa645', '4142014866', '荆门通用航空职业技术学院', '荆门市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('fcc5b1fd-43e6-5742-bdc8-84e2ded80b35', '4143010530', '湘潭大学', '湘潭市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('0eaf4455-c48c-5997-8b94-cd3981f5aecf', '4143010531', '吉首大学', '湘西土家族苗族自治州', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('3c3e44b1-71de-5199-9d5e-5318d9645c82', '4143010532', '湖南大学', '长沙市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('59257431-1688-5b6e-9992-f6fc83748928', '4143010533', '中南大学', '长沙市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('09693b77-5067-56a7-a03c-763a1877d509', '4143010534', '湖南科技大学', '湘潭市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ec3aed15-5100-55cd-9570-87746667df21', '4143010536', '长沙理工大学', '长沙市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f7649ab5-f04c-5b67-b32e-f0bc4ee61a6d', '4143010537', '湖南农业大学', '长沙市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d5aaae18-c848-5fc5-87ce-0b53bf12121d', '4143010538', '中南林业科技大学', '长沙市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f909ddcf-33fa-5639-b428-bab3ebdaf358', '4143010541', '湖南中医药大学', '长沙市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('581b0dec-980f-5496-8494-11e3246429ea', '4143010542', '湖南师范大学', '长沙市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a885a4c4-1696-5f05-8c7a-acc9e3be52b9', '4143010543', '湖南理工大学', '岳阳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('0a982ad9-cff1-562b-b4fe-6275e051dbd9', '4143010545', '湘南学院', '郴州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e5c163ec-1b33-59e1-8cd4-9a69100d7de6', '4143010546', '衡阳师范学院', '衡阳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f4045537-2c03-5150-88a4-9b07c309a6f1', '4143010547', '邵阳学院', '邵阳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('97f547a9-b14f-5097-a769-41e9d67291d1', '4143010548', '怀化学院', '怀化市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('97ddf3e6-bf4a-5c23-97eb-79c4c9fe8468', '4143010549', '湖南文理学院', '常德市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b2be77ef-557d-5d15-82be-affd06687766', '4143010551', '湖南科技学院', '永州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('3a711b71-153d-5fbe-92ce-6b45d6b21b1b', '4143010553', '湖南人文科技学院', '娄底市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('cbfe83b8-ed48-51b0-9856-12b849ac4519', '4143010554', '湖南工商大学', '长沙市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('872a8e3f-7851-5984-8512-d03124bc708e', '4143010555', '南华大学', '衡阳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('dd4c7a52-d3fd-5eca-8d6d-c4422abe43c0', '4143010823', '长沙医学院', '长沙市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('9e79a784-90d9-5d88-a5c0-bab48285b7a0', '4143011077', '长沙学院', '长沙市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('8453211f-9f11-5d67-9fa0-bd40dd0a1427', '4143011342', '湖南工程学院', '湘潭市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ccbf9549-3393-5ce2-84ab-00016bc41cd9', '4143011527', '湖南城市学院', '益阳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e3b695d9-c99f-5635-bb03-890cbe11543c', '4143011528', '湖南工学院', '衡阳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('30ca87f4-f638-5d74-aea4-1a69ab6342a7', '4143011532', '湖南财政经济学院', '长沙市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a55aa2f0-7598-5005-921a-61670387cbc2', '4143011534', '湖南警察学院', '长沙市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1923b4db-3edc-5a55-bc6b-f551c6ac62b2', '4143011535', '湖南工业大学', '株洲市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7195069c-3596-5383-af09-fc5ce5e7e727', '4143011538', '湖南女子学院', '长沙市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ca79f3b4-abcc-5ed9-83c8-5c6e1dfd854a', '4143012034', '湖南第一师范学院', '长沙市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('93ed59f6-fbcb-5f60-b89e-e99846359a22', '4143012214', '湖南医药学院', '怀化市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('49abb7eb-5ab3-537b-aae5-91e90e75b173', '4143012303', '湖南涉外经济学院', '长沙市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('4efa9af3-6bcc-589f-8f94-608aae66cf6d', '4143012599', '湘潭大学兴湘学院', '湘潭市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ebc078af-c952-52a8-8fdb-2a3454326820', '4143012604', '湖南工业大学科技学院', '株洲市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('91ae3555-04af-51d1-816b-06f3cc3f9ec9', '4143012649', '湖南科技大学潇湘学院', '湘潭市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('48e78647-489d-589d-9e17-7ebc9c010d44', '4143012650', '南华大学船山学院', '衡阳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ada68bdf-0504-5957-997f-1611048134ef', '4143012651', '湘潭理工学院', '湘潭市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('112d2d69-4f30-5cc1-82b5-7a42eb832222', '4143012652', '长沙工业学院', '长沙市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1b3cb3cf-af6f-5c40-b488-292907367a0a', '4143012653', '湖南农业大学东方科技学院', '长沙市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('3b01c84f-197a-512f-93aa-31b44ed0ea6b', '4143012656', '中南林业科技大学涉外学院', '长沙市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ec6c15b1-78ec-5b56-acbc-4fdba194b633', '4143012657', '常德学院', '常德市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b5145fe6-3090-5cd7-9d4d-40177b90b81f', '4143012658', '岳阳学院', '岳阳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b6284274-64af-5b87-8047-5e4d0e2fff71', '4143012659', '衡阳师范学院南岳学院', '衡阳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('55b1ae62-b8c0-5f6c-8b6f-ba876621a0f9', '4143012660', '湖南工程学院应用技术学院', '湘潭市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('af84ee9a-fea8-5f52-8164-ee14984fe130', '4143012661', '湖南中医药大学湘杏学院', '长沙市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1af7e070-a164-5796-9b7f-80d3d61756e2', '4143012662', '张家界学院', '张家界市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b343d936-9bfc-538b-b736-ed0be52fb4fe', '4143013635', '长沙理工大学城南学院', '长沙市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('4deab4db-564b-5db8-85e0-c894b21d5c23', '4143013806', '长沙师范学院', '长沙市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a5d27872-9ab6-524c-9079-6c27ce1d5aaf', '4143013809', '湖南应用技术学院', '常德市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('46b43162-7228-51e2-a348-27614bcd9618', '4143013836', '湖南信息学院', '长沙市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('761714f6-c407-5a83-9347-d4c454044491', '4143013924', '湖南交通工程学院', '衡阳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('81ae47d9-6240-55c1-9d68-6ed363ce0231', '4143013925', '湖南软件职业技术大学', '湘潭市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('06adee17-3049-5531-b1f9-9208cb72f8db', '4143013937', '湖南汽车工程职业大学', '株洲市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b8d5533e-efa2-5620-9b65-3c64f08691b6', '4143014900', '长沙科技学院', '长沙市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('449a7ca1-5cf5-54a8-9e1a-c8926ebe3e79', '4143014983', '长沙健康学院', '长沙市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('3d17854a-fec6-5a58-83df-fc49c08de501', '4143013921', '湖南工艺美术职业大学', '益阳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('651e3960-e687-5f3c-891b-c6d615729808', '4143013043', '湖南化工职业技术大学', '株洲市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1c67ebf5-963a-5d90-9927-a563076f7872', '3643000496', '湘中幼儿师范高等专科学校', '邵阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('571b5801-925b-5afc-b708-72b0ca7f6e4d', '4143010827', '长沙民政职业技术学院', '长沙市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c0df582c-8690-5c27-bf09-250fec6224e6', '4143010830', '湖南工业职业技术学院', '长沙市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ff15ec67-d58d-53b6-a5ca-87053f67c2b6', '4143010836', '株洲师范高等专科学校', '株洲市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('aa815326-b955-5f53-aa82-29d1daed7f10', '4143010865', '湖南信息职业技术学院', '长沙市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('fec686b1-e50d-535d-b8e9-f84e0e641286', '4143011601', '湖南税务高等专科学校', '长沙市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b61e3a8b-98e3-5718-a410-d48206a33a08', '4143011604', '湖南冶金职业技术学院', '株洲市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('fa92ff09-c4e3-556e-a4f9-5f8aee3dbf2d', '4143012055', '长沙航空职业技术学院', '长沙市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('28a6e9b0-d730-59fe-bc14-7e8b4457a557', '4143012300', '湖南大众传媒职业技术学院', '长沙市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('26d01d14-2f87-5e14-9b20-badc88c84ed5', '4143012301', '永州职业技术学院', '永州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('29626967-6722-572f-a518-1c5c10cc30f8', '4143012302', '湖南铁道职业技术学院', '株洲市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('3490c2d4-2dc2-5430-81b5-c007e386694b', '4143012304', '湖南科技职业学院', '长沙市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ff32fd55-1702-56af-84ee-1ea82e751df2', '4143012343', '湖南生物机电职业技术学院', '长沙市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a4a4ce52-77c3-52cd-b051-77442fe8de47', '4143012397', '湖南交通职业技术学院', '长沙市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('84b9a7be-aa4b-5e94-844a-85fcbb05bf77', '4143012401', '湖南商务职业技术学院', '长沙市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('07a61036-3534-50d7-a7f4-c2a859fc9872', '4143012423', '湖南体育职业学院', '长沙市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('06829ccc-8db8-5a79-925a-f8f1ab816d43', '4143012425', '湖南工程职业技术学院', '长沙市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f2109692-3c62-5657-b741-057e0380ef0e', '4143012596', '保险职业学院', '长沙市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d2adfa30-273c-5adf-901d-814a1926d06c', '4143012597', '湖南外贸职业学院', '长沙市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('81f93661-ee7a-5915-bdc9-851e3888e365', '4143012598', '湖南网络工程职业学院', '长沙市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f40734a8-865c-55b2-ac9e-bf12174d2aa2', '4143012600', '邵阳职业技术学院', '邵阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ee7cebd3-8e72-50f0-b673-69ae6c1f7d80', '4143012601', '湖南司法警官职业学院', '长沙市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('db8fc847-fdd9-563c-a470-484138612d2b', '4143012603', '长沙商贸旅游职业技术学院', '长沙市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('0a4269f3-d58d-56d8-b4b1-b22b285d6ff9', '4143012739', '湖南环境生物职业技术学院', '衡阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ca132b58-6649-5609-96b5-a39773c7c096', '4143012845', '湖南邮电职业技术学院', '长沙市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('65fa389d-ebec-5638-b2cc-83393f4c9c51', '4143012846', '湘潭医卫职业技术学院', '湘潭市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('0b46a8e3-b110-58be-b953-656b71fab22c', '4143012847', '郴州职业技术学院', '郴州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('6c1c9642-6ee4-53c8-bcdf-a2df1b87285a', '4143012848', '娄底职业技术学院', '娄底市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('2bbd27d8-65e1-581b-a35c-87003ecc195c', '4143012849', '张家界航空工业职业技术学院', '张家界市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('33749efa-be5f-5bb9-aab6-05af99cbb765', '4143013031', '长沙环境保护职业技术学院', '长沙市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('51a148a0-c11a-5da2-a892-0a85193600e0', '4143013032', '湖南艺术职业学院', '长沙市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1f700921-d2e7-5d23-a73f-d894b3c6e983', '4143013033', '湖南机电职业技术学院', '长沙市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('59e2fdfe-074d-5e5e-8885-fcfd34802fe9', '4143013036', '长沙职业技术学院', '长沙市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('760ee650-ee8c-5a8c-8ae1-dda85cce23fd', '4143013037', '怀化职业技术学院', '怀化市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('223ca4b2-fce0-5dde-88af-c1ce27867cbd', '4143013038', '岳阳职业技术学院', '岳阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7fba7fb8-f387-51d9-a58a-a9a9f65453e5', '4143013039', '常德职业技术学院', '常德市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('33badef1-fb81-553a-9e9d-c80ca36ebab0', '4143013041', '长沙南方职业学院', '长沙市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d00b2588-08be-5d34-9c99-d428fe53c95e', '4143013042', '潇湘职业学院', '娄底市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('18fcea4b-5552-5b3c-8013-9cc219c1dc41', '4143013044', '湖南城建职业技术学院', '湘潭市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('59d1c9a6-7ddf-52ea-85da-1f50c0b773e3', '4143013045', '湖南石油化工职业技术学院', '岳阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('09652581-4a28-550a-88a0-2f1e7b6e3ded', '4143013802', '湖南中医药高等专科学校', '株洲市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('2d73ac5a-a850-5b93-8d9c-dfe755dce209', '4143013804', '湖南民族职业学院', '岳阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('522936c8-71ec-5e7c-b328-60fb755c3fee', '4143013805', '湘西民族职业技术学院', '湘西土家族苗族自治州', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('823c4527-9897-504e-ad06-2156fe11487d', '4143013807', '湖南财经工业职业技术学院', '衡阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('3a8934fe-7400-58a9-9fa6-817f54a9877b', '4143013808', '益阳职业技术学院', '益阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1565e525-9eb7-5f95-b0b6-038a406b2936', '4143013922', '湖南九嶷职业技术学院', '永州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c555968f-eb69-5d04-a1bf-d4187a5d8dfd', '4143013923', '湖南理工职业技术学院', '湘潭市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('0622f08f-04fa-5550-a6c7-0198db175275', '4143013938', '长沙电力职业技术学院', '长沙市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d59bcc1b-64eb-5c74-8d5d-39d54e4ddcdc', '4143013939', '湖南水利水电职业技术学院', '长沙市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7ea70c4c-476d-5b87-9f08-22eac5eef49a', '4143013940', '湖南现代物流职业技术学院', '长沙市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('97959111-0e02-54ee-bd0f-e787976fd23f', '4143013941', '湖南高速铁路职业技术学院', '衡阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e53b5bf5-3baf-5bd9-b74e-49076f364341', '4143013942', '湖南铁路科技职业技术学院', '株洲市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('dfe8f0c7-e525-5da1-aa1e-22819865796b', '4143014025', '湖南安全技术职业学院', '长沙市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('95057a38-48bc-5afc-8ad8-162d9bc0aeb7', '4143014071', '湖南电气职业技术学院', '湘潭市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('001eb3a3-0e22-5d84-bb9b-fd08b75eda95', '4143014072', '湖南外国语职业学院', '长沙市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a1381ddb-4921-52f4-a96e-4593e5bb1c78', '4143014097', '益阳医学高等专科学校', '益阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('6c9c7c8e-970c-5481-82e6-eccdbd40ad5e', '4143014121', '湖南都市职业学院', '长沙市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('4602cafd-b6cd-5a0c-8260-c4a4e926a614', '4143014122', '湖南电子科技职业学院', '长沙市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('eb437234-14f1-57ce-acd8-0f2b4ea7b174', '4143014182', '湖南国防工业职业技术学院', '湘潭市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('6e8375c6-c786-5b8f-a666-c7dead0bdc0e', '4143014309', '湖南高尔夫旅游职业学院', '常德市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('11d6ccd7-4b92-529e-a08c-75a62d64890f', '4143014310', '湖南工商职业学院', '衡阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f5fa23ae-0cb3-54fa-8024-2af5d5262735', '4143014322', '湖南三一工业职业技术学院', '长沙市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('89bdf6a3-8b46-5fb8-b2c6-a3283d35a5d1', '4143014358', '长沙卫生职业学院', '长沙市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b834ca92-2eaf-5969-b5fb-570dd64b1ae2', '4143014359', '湖南食品药品职业学院', '长沙市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b5b55efc-43b4-549c-b899-95490e17c79e', '4143014360', '湖南有色金属职业技术学院', '株洲市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e6720018-1756-5a80-b014-f8833ef96b70', '4143014406', '湖南吉利汽车职业技术学院', '湘潭市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('20306429-d4dc-55a0-97f5-c2b3bf9c4186', '4143014468', '湖南幼儿师范高等专科学校', '常德市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('15a619db-ee5a-5707-a452-ffb19b053d04', '4143014495', '湘南幼儿师范高等专科学校', '郴州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('cd8d7187-060e-5e13-aee2-fae75a235b34', '4143014508', '湖南劳动人事职业学院', '长沙市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ea50f0b2-3694-5c04-99ef-1b86faa576ff', '4143014663', '怀化师范高等专科学校', '怀化市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b4415ddd-aabb-5eb2-b18f-ee73c5433b34', '4143014690', '永州师范高等专科学校', '永州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ed245c3d-a4bc-5ef3-aada-43c8c3dc086a', '4143014691', '衡阳幼儿师范高等专科学校', '衡阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7be43f16-bbca-59f0-938e-5d13be4d9bce', '4143014692', '长沙幼儿师范高等专科学校', '长沙市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('300e19a0-e062-5a7d-9884-df2f9f122252', '4143014774', '益阳师范高等专科学校', '益阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a8aa80cb-953d-575a-ba85-d84c2ef4558b', '4143014775', '娄底幼儿师范高等专科学校', '娄底市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('4e5ab788-9b83-5f4a-bed9-53e0e5a4a561', '4143014814', '常德科技职业技术学院', '常德市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f74f6dac-2271-5c55-bbaf-0cde27cd1c26', '4143014815', '邵阳工业职业技术学院', '邵阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1bafbbc3-6b69-5aef-9f18-89f585da5379', '4143014816', '长沙轨道交通职业学院', '长沙市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c9b39a9c-1bc0-5234-8e3e-b1bc74d4fd06', '4143014817', '长沙文创艺术职业学院', '长沙市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('5df52a6b-c3b0-5709-a5f0-abf32ae7e2e3', '4143014818', '岳阳现代服务职业学院', '岳阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('8223c3eb-80b2-5ff7-9970-f71c379888eb', '4143014819', '郴州思科职业学院', '郴州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d0be967b-e716-5152-b4e6-b001de976cff', '4143014820', '衡阳科技职业学院', '衡阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09');
INSERT INTO public.institutions (id, moe_institution_code, name, province, education_level, category, source, source_version, created_at, updated_at) VALUES
	('c8340e69-2806-5fbf-8e16-9d2a9aa49e4c', '4143014867', '怀化工商职业技术学院', '怀化市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1effe02a-ab77-5ad4-9813-86315a221b3f', '4243050812', '湘潭科技职业学院', '湘潭市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c5c0ab68-0f7c-55ea-a50a-47f86bd1f1ca', '4143014892', '长沙医药健康职业学院', '长沙市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('81b50468-edb2-5b6c-ba04-2881f801355c', '4143014902', '长沙科技职业学院', '长沙市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('15b1340b-144f-53e4-a5e1-a1942e78f5f6', '4143014903', '株洲科技职业学院', '株洲市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a655cd23-e872-52db-9bba-0ba7ac1f4aaa', '4143014904', '衡阳理工职业学院', '衡阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('8b498da0-ee78-59dc-be80-1d59983c0037', '4143014905', '郴州智能科技职业学院', '郴州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e0d86ae9-fcee-50f2-b4c1-d97907add40c', '4143014933', '岳阳科技职业学院', '岳阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('73c4bcab-946d-5c88-953c-dfecc29e8d63', '4143014934', '邵阳通航职业技术学院', '邵阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f4d13f0f-84f1-547e-8f85-0dde55f0da57', '4144010558', '中山大学', '广州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('91518ee2-30f7-5ec3-9975-7313f7e13924', '4144010559', '暨南大学', '广州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e9f8b3a8-00c9-5dbb-8ad1-8bcb68ef2e6e', '4144010560', '汕头大学', '汕头市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('4421bcd1-e460-5d2d-b485-97dd64892192', '4144010561', '华南理工大学', '广州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('87dec0b6-f82d-5a8f-948e-7c67eca9a00b', '4144010564', '华南农业大学', '广州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b697fb9e-67ef-56ee-9361-68fa6973e247', '4144010566', '广东海洋大学', '湛江市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('9882d1fa-3d29-5780-807c-0f38d88477c0', '4144010570', '广州医科大学', '广州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('cf2ae1df-2116-53be-a209-b63ff063f63c', '4144010571', '广东医科大学', '湛江市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('25beabe0-6089-5b74-9048-c3d7d95ab3d3', '4144010572', '广州中医药大学', '广州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('0a2128bf-6ea4-5214-b37b-529ad4c5749a', '4144010573', '广东药科大学', '广州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('fd7c3a51-3ba8-5952-be81-28dc7bdcf8b0', '4144010574', '华南师范大学', '广州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7c2185f1-59c4-5469-bc44-3ba97d8e1b85', '4144010576', '韶关学院', '韶关市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('dec2dc47-8169-5b43-ab32-70b4eeda8237', '4144010577', '惠州学院', '惠州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('dc6a81da-738d-526a-92ba-0239c018f1c4', '4144010578', '韩山师范学院', '潮州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('21472d17-a3f8-53e7-ac21-38f4e847d75c', '4144010579', '岭南师范学院', '湛江市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('9b9fcdc3-9946-5459-b964-a7598c5a42b5', '4144010580', '肇庆学院', '肇庆市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('8e03963d-b400-5bbc-a882-08ebde612dbf', '4144010582', '嘉应学院', '梅州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('27a7abca-c264-5ebf-af15-341375c6fa5c', '4144010585', '广州体育学院', '广州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('eaac747f-ac5b-5ff2-a1ad-4eb6558f75d3', '4144010586', '广州美术学院', '广州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('3c37668f-dcea-5f80-bf80-19b8cd404689', '4144010587', '星海音乐学院', '广州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('446ca939-b700-5b48-8600-ad89be598e99', '4144010588', '广东技术师范大学', '广州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('00050e19-5551-5240-baa5-4592241b1b47', '4144010590', '深圳大学', '深圳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('8a5d2c89-bb8d-51c9-8d31-2d2c76a1b6ad', '4144010592', '广东财经大学', '广州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('09b5f4e3-d7c6-532c-8e16-3f0bfc1edc44', '4144010822', '广东白云学院', '广州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('2952e2bb-6c9e-552f-be02-e1bc952e0662', '4144011078', '广州大学', '广州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('2838aa54-d72b-5bfd-aac9-f7f0dd69e182', '4144011106', '广州航海学院', '广州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('abcdf966-f9b8-5fde-8156-c9317799796a', '4144011110', '广东警官学院', '广州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b5da8f0f-4dda-5ace-a68c-94af2887a293', '4144011347', '仲恺农业工程学院', '广州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d11f8c5d-4144-5658-b901-a7f77514380a', '4144011349', '五邑大学', '江门市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('2c33e069-2e7a-519a-bf1d-4e38b68e35d0', '4144011540', '广东金融学院', '广州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('0f5cbef0-640f-529c-9869-56e561fee339', '4144011545', '电子科技大学中山学院', '中山市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('6bd697ba-cba8-57a8-b446-7c64c80043e1', '4144011656', '广东石油化工学院', '茂名市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ed255cdd-1402-535e-9741-e32aa6062adc', '4144011819', '东莞理工学院', '东莞市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('47142122-9a12-5289-a80f-17414cc28d81', '4144011845', '广东工业大学', '广州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ee30b051-d751-5794-a6fc-489d4dcf2ee4', '4144011846', '广东外语外贸大学', '广州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a5efa3b3-f3d9-5283-bfd6-144e8c20978c', '4144011847', '佛山大学', '佛山市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1b7ea155-2dd8-5837-ac1f-ceb6b9ea073e', '4144012059', '广东培正学院', '广州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e7d9d83c-f89f-5299-946a-f819176294ec', '4144012121', '南方医科大学', '广州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('fc503b24-cc5c-598b-b079-40214f6f3ced', '4144012574', '广东东软学院', '佛山市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('39fda547-8c36-51a0-921d-3dbdd2b16295', '4144012617', '广州城市理工学院', '广州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('63ff1f73-295f-542f-9a91-f60aa4704535', '4144012618', '广州软件学院', '广州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('49419a17-908a-53c6-be3a-fb448754247f', '4144012619', '广州南方学院', '广州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('9578ff4f-09c9-5af5-9098-057e74037323', '4144012620', '广东外语外贸大学南国商学院', '广州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('61e636d8-f28f-5706-8831-4ad904cfa976', '4144012621', '广州华商学院', '广州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('42d82e2d-9227-5444-afcc-597fb3eea304', '4144012622', '湛江科技学院', '湛江市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('870223db-e395-5b1a-bf9f-242a169d6aef', '4144012623', '华南农业大学珠江学院', '广州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('012c69e1-c557-5cf5-8e10-c5cda0d246ca', '4144012668', '广州理工学院', '广州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('94be4825-0e38-5ea7-99f9-45aa6e3e949f', '4144013177', '北京师范大学珠海分校', '珠海市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('388f86c4-9cd2-5902-9ae7-440587df05d3', '4144013656', '广州华立学院', '广州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('57dab260-7533-5c39-ac35-1294d5330efb', '4144013657', '广州应用科技学院', '广州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('14988502-0f01-570c-b477-df05cb4e33cb', '4144013667', '广州商学院', '广州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ff71e85f-cbae-5ba3-99c5-e14ce93d6bcc', '4144013675', '广东江门南粤学院', '江门市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('08ec5e94-3e03-584a-b997-29f2c43b5b5b', '4144013684', '珠海科技学院', '珠海市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('057f42cd-b060-5543-be56-b7612da55bfe', '4144013714', '广州工商学院', '广州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('27c65962-e033-5e0b-82d0-04e4be526823', '4144013717', '广州科技职业技术大学', '广州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('25516e6f-de39-54a6-bff7-3955bde455c7', '4144013719', '广东科技学院', '东莞市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b4b85a96-7a5c-57eb-bf06-45ab26b022cd', '4144013720', '广东理工学院', '肇庆市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a25efc41-8b66-5405-8a62-09e20aafde1a', '4144013721', '广东工商职业技术大学', '肇庆市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('86c39858-95f4-5740-a993-6fae1878c88f', '4144013844', '东莞城市学院', '东莞市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('519ca6fd-7caf-55cd-b4fb-adfbdb9d7814', '4144013902', '广州新华学院', '广州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('5f346548-b4c5-5b8d-9681-6cb2be4dbeea', '4144014278', '广东第二师范学院', '广州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c22b8e5e-26b0-58fa-a282-0f3330b55e93', '4144014325', '南方科技大学', '深圳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('864ffe32-84db-5461-b6da-926f8f7ba772', '4144014655', '深圳技术大学', '深圳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('9734a2ed-4859-518f-b251-85c498a28931', '4144016401', '北师香港浸会大学', '珠海市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1a5f2cf4-632f-50b2-b7c2-92c0e7b23135', '4144016412', '香港科技大学（广州）', '广州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f90cc833-6464-5871-872a-171b929f2708', '4144016407', '香港中文大学（深圳）', '深圳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('05e37805-98d0-5138-a72c-797a2b178e99', '4144016409', '深圳北理莫斯科大学', '深圳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('426c6f32-d3a1-59ae-acda-3729cab6d1de', '4144016410', '广东以色列理工学院', '汕头市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c626620d-d232-50f8-9fed-59b51cae1d65', '4144014851', '香港城市大学（东莞）', '东莞市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('0096711d-68d9-5a89-aca9-f75783d1879f', '4144011113', '深圳职业技术大学', '深圳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c36b1f79-c6ae-53bd-8b59-064868380d92', '4144014880', '深圳理工大学', '深圳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('031fcb05-c680-5fa3-bcd6-19ce2eb7fc60', '4144013810', '肇庆医学院', '肇庆市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f2f716e5-db22-5d50-99bb-0f61b9cf8eff', '4144010833', '广东轻工职业技术大学', '广州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('22236175-6518-5117-9b6d-0f817cd5cef3', '4144010831', '顺德职业技术大学', '佛山市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b35a1cb0-cbe4-5180-b923-15ed76157eb1', '4144012046', '广州职业技术大学', '广州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('33f9ff7e-233e-5647-bb23-f23d309bfe23', '4144012957', '深圳信息职业技术大学', '深圳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('44351f1e-e242-53c4-ac80-b1cd828de5ff', '4144014942', '大湾区大学', '东莞市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('770a116e-d07d-5886-bda8-947ed2306434', '4144010861', '广东交通职业技术学院', '广州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('63b6c858-a094-5a68-8ec2-1366c9fa5cfc', '4144010862', '广东水利电力职业技术学院', '广州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('903d66a5-4e48-5070-b4d0-20f7439e4b5d', '4144010965', '潮汕职业技术学院', '揭阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('16b412f0-6f4e-5e8e-88f6-9f6da5b19620', '4144011114', '广东南华工商职业学院', '广州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('568df066-20ea-5c5b-93ab-4a5dac78ee6d', '4144011121', '私立华联学院', '广州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('62ecb634-fef6-57d7-90c6-f89a5d2d6a30', '4144012040', '广州民航职业技术学院', '广州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f64e6a98-fcd7-5e5f-9c15-57cf5455525c', '4144012060', '广东松山职业技术学院', '韶关市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b43cfde8-2188-511f-a617-07163e78877b', '4144012322', '广东农工商职业技术学院', '广州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('4012e401-c9f2-518b-80e0-51e5aa22c71f', '4144012325', '广东新安职业技术学院', '深圳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('57edd4e4-222a-5c69-a507-4acc1985092f', '4144012327', '佛山职业技术学院', '佛山市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e8a88950-3d90-577c-9299-8f70526a4e7b', '4144012572', '广东科学技术职业学院', '广州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('09f4a3db-1da6-507b-b701-af99f52fe7a0', '4144012573', '广东食品药品职业学院', '广州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('32bc466b-605a-5a0d-81c6-ebf6acd5df2f', '4144012575', '广州康大职业技术学院', '广州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('594dd644-8e39-5e43-b316-3133d36c9c08', '4144012576', '珠海艺术职业学院', '珠海市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('70a61ea1-e053-58c4-829a-4bf9673aa73e', '4144012577', '广东行政职业学院', '广州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('84bffad9-14b1-5e0b-8aaf-782a818aaacd', '4144012578', '广东体育职业技术学院', '广州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('584941d1-209a-5e44-b3e2-07c128869859', '4144012736', '广东职业技术学院', '佛山市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('51ed0c49-28ec-5649-a8f0-c2995872abca', '4144012741', '广东建设职业技术学院', '广州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('13d15223-e158-508c-a1dd-a1119f847aa2', '4144012742', '广东女子职业技术学院', '广州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('50bd84af-8f22-5565-b32b-8e6c6ee8c1ee', '4144012743', '广东机电职业技术学院', '广州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('2640a128-d250-557b-be01-30d0ed153130', '4144012749', '广东岭南职业技术学院', '广州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('9baa2ae0-bd89-551a-b21b-eae04f4603a9', '4144012765', '汕尾职业技术学院', '汕尾市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('5ac9d6a5-88c9-5159-8b5e-bb8b7b7fc20b', '4144012770', '罗定职业技术学院', '云浮市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b727343f-211c-5c82-8318-bdf4117e1b59', '4144012771', '阳江职业技术学院', '阳江市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('30f6327c-02cc-59d2-bac7-390f443b2793', '4144012772', '河源职业技术学院', '河源市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1050676a-9cc2-5fc8-a31c-03a27d0ea8ba', '4144012953', '广东邮电职业技术学院', '广州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('0f212974-8a6b-5cc4-8474-d8274e1c639f', '4144012954', '汕头职业技术学院', '汕头市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('baecb883-10cf-54e3-b316-e44669ef254d', '4144012956', '揭阳职业技术学院', '揭阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('0e7c1a10-3047-5353-8ee5-3d4aee88731c', '4144012958', '清远职业技术学院', '清远市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('cfb015b5-07b0-59c4-8e47-511f997d367b', '4144012959', '广东工贸职业技术学院', '广州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7c83333b-1d7b-5b0b-a20b-36b890dec654', '4144012960', '广东司法警官职业学院', '广州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('3abb2303-6932-553c-9d98-3c6a9bab73d4', '4144012961', '广东亚视演艺职业学院', '肇庆市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a2bd12ac-8863-547a-9561-da76e063ac12', '4144012962', '广东省外语艺术职业学院', '广州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('714d261d-690c-5419-8bc4-fd18170c0feb', '4144013707', '广东文艺职业学院', '广州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('fbee1289-907c-5c14-a7d3-55f2fb16acf3', '4144013708', '广州体育职业技术学院', '广州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('4fffff6e-74b2-585b-8f63-ebbff04dbca1', '4144013709', '广州工程技术职业学院', '广州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('6c39559d-fc19-53d3-945b-013244454f87', '4144013710', '中山火炬职业技术学院', '中山市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('9944fd7c-5ba9-5f4b-af30-1cc81f8d9ceb', '4144013711', '江门职业技术学院', '江门市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('15e0a171-7d31-50bb-8b3c-c6ea7ca8b5d3', '4144013712', '茂名职业技术学院', '茂名市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1a501d3c-e0b6-5d19-8db6-f8d0bf2d96da', '4144013713', '珠海城市职业技术学院', '珠海市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e68bf626-1ad8-5482-a886-d93423bc5fea', '4144013715', '广州涉外经济职业技术学院', '广州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a091df60-d35d-5eb3-9f93-85ea30669add', '4144013716', '广州南洋理工职业学院', '广州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('bf235604-cfb7-5df8-b6e7-8cab779986d0', '4144013718', '惠州经济职业技术学院', '惠州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('9dfdda15-f022-5ce3-85bc-9754c305df49', '4144013912', '广州现代信息工程职业技术学院', '广州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('981f5f0f-5a9b-5788-946a-4332f6aafd9e', '4144013919', '广东理工职业学院', '广州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('aaec7626-4873-566e-9afc-523232f513eb', '4144013927', '广州华南商贸职业学院', '广州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d7b25843-3570-5bd0-a276-909ad2089e49', '4144013928', '广州华立科技职业学院', '广州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('fb10db0d-f7f3-5054-bbfa-fe5aec2dd1e2', '4144013929', '广州城市职业学院', '广州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('163eeb83-e6f9-5c7c-bdec-4076207fe8cc', '4144013930', '广东工程职业技术学院', '广州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('9a2200a6-48f1-5a22-8837-fdb7e4d37b23', '4144013943', '广州铁路职业技术学院', '广州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('074bcce4-07f1-5cfb-8884-6bffb7554901', '4144014063', '广东科贸职业学院', '广州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d456f6e2-d542-5fc1-a9a9-84a6b4b48338', '4144014065', '广州科技贸易职业学院', '广州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('461976b3-5fb3-54d5-9901-b92159ebc208', '4144014066', '中山职业技术学院', '中山市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b1089675-4d62-57b0-acc9-7c02da95ef09', '4144014123', '广州珠江职业技术学院', '广州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b44cc71c-1380-58cf-9746-a386838f543c', '4144014125', '广州松田职业学院', '广州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ef582d16-fb47-58ba-b6b7-caaa96d57056', '4144014126', '广东文理职业学院', '湛江市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('63a2bcc9-c9b6-5e3c-9703-ad4691b86686', '4144014136', '广州城建职业学院', '广州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('dfe16eea-04bd-5d3b-bce5-2d5bed83c8ae', '4144014263', '东莞职业技术学院', '东莞市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('3c267c32-a140-521e-aee4-e830099ebd9a', '4144014265', '广东南方职业学院', '江门市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ca5b5283-bc65-5b92-9069-83af5d87ee50', '4144014266', '广州华商职业学院', '广州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('78c346d9-8a81-50c3-ac66-06c1d4a221b2', '4144014268', '广州华夏职业学院', '广州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a76336ff-c03f-580a-8686-794e5f3b11bc', '4144014311', '广东环境保护工程职业学院', '佛山市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b38616a0-b7c6-5066-bc3b-4082df2220a0', '4144014361', '广东青年职业学院', '广州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('37e57832-b933-59bf-86c6-e3e1f942b963', '4144014362', '广州东华职业学院', '广州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('47b9f283-3e74-5ecb-9dfd-6c4e666302ce', '4144014363', '广东创新科技职业学院', '东莞市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ab10fa18-4c33-5d72-a323-6a1f62da841d', '4144014407', '广东艺术职业学院', '广州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('569ef106-6fcb-5559-bd53-44912e2b2929', '4144014408', '惠州卫生职业技术学院', '惠州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d50082d6-4dd7-55bb-bf61-b323f098e8f9', '4144014427', '广东信息工程职业学院', '肇庆市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('8f9ef3aa-741e-56da-b908-2bda52d0c0c7', '4144014509', '广东生态工程职业学院', '广州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('69d7b326-41c8-5df2-97db-52056d96b81f', '4144014510', '惠州城市职业学院', '惠州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('0d3654f1-12ee-527c-848e-3bc4d2a707ec', '4144014511', '广东碧桂园职业学院', '清远市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a4aa9c9e-810a-574d-9961-f94fd2b16c02', '4144014556', '广东茂名健康职业学院', '茂名市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('50773961-76f5-5e01-a17d-617fc0422b8f', '4144014572', '广东酒店管理职业技术学院', '东莞市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('2eaf6412-bd44-5f76-85f2-edc4956ebbe8', '4144014587', '广东茂名幼儿师范专科学校', '茂名市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7e810db7-d3de-55e0-9f5f-bc27cad80f1b', '4144014592', '广州卫生职业技术学院', '广州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('9feb01d1-ca8f-5256-8150-fa42946a5f34', '4144014609', '惠州工程职业学院', '惠州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('41be3524-830f-5d01-b4a2-8bb055dda62a', '4144014610', '广东江门中医药职业学院', '江门市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('61e93c54-9de8-5c2d-84ca-94431bdc6754', '4144014638', '广东茂名农林科技职业学院', '茂名市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('92f1300b-f78e-59b7-b9ea-a6ace2696457', '4144014664', '广东江门幼儿师范高等专科学校', '江门市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('0f203a37-1546-53f3-be92-fd288de80240', '4144014667', '广东财贸职业学院', '清远市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b6cf8592-1b3a-53cf-9928-68ba3e2fb464', '4144014756', '广州幼儿师范高等专科学校', '广州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f1489d9e-5be4-5415-8ea1-b6d023823314', '4144014757', '广东汕头幼儿师范高等专科学校', '汕头市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('748aa711-dcd4-50cb-9a53-db8fe9dbf1a4', '4144014758', '广东梅州职业技术学院', '梅州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('18aa5265-80af-5ab8-aab0-2db52ff8f144', '4144014759', '广东潮州卫生健康职业学院', '潮州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f60f71a6-c9f3-5aaf-a840-7f736d18dda7', '4144014760', '广东云浮中医药职业学院', '云浮市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('6a0f0537-db1d-51a6-a3dc-24b8e28b3111', '4144014761', '广东肇庆航空职业学院', '肇庆市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7533e8cb-a908-5bbc-a57b-f9ed8d97d4fd', '4244050853', '湛江幼儿师范专科学校', '湛江市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('0015d125-700e-50db-938f-704936a8cc27', '4144014798', '珠海格力职业学院', '珠海市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('13ff48b2-7f7b-5f02-a347-6ccdd9800182', '4144014845', '深圳城市职业学院', '深圳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('0d560c14-d995-509f-8c8a-e04649fda02e', '4144014965', '广东制造职业技术学院', '广州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e8b80b3f-5bd2-5ae7-8870-09c917227313', '4145010593', '广西大学', '南宁市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('944d6756-2556-5f5f-b1cf-f2480ac49617', '4145010594', '广西科技大学', '柳州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('407bd4d4-5b5b-5d83-9ae7-1d04c1146d0b', '4145010595', '桂林电子科技大学', '桂林市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('248a72e8-7342-53c8-acf1-1acf76d72b30', '4145010596', '桂林理工大学', '桂林市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c4bab4f6-fbe9-5536-9bf6-5d2fa24eb77e', '4145010598', '广西医科大学', '南宁市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('5a7a0455-5b42-587c-938c-cdd1bcc453d4', '4145010599', '右江民族医学院', '百色市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('edf4d15d-79a9-5b6b-bb4d-40ff957a6f49', '4145010600', '广西中医药大学', '南宁市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('87495dd2-651b-5b43-8fe6-661a2d3c0fa7', '4145010601', '桂林医科大学', '桂林市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7dd58ad3-7066-56ae-8151-25660f8e2196', '4145010602', '广西师范大学', '桂林市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1b00a52f-4186-50a1-81e6-c5f003a7592c', '4145010603', '南宁师范大学', '南宁市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('819014e8-7ab6-574c-b1b9-8159bddb2035', '4145010604', '广西民族师范学院', '崇左市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7d4148f8-bfa7-5d62-945e-18d4e1c15ab6', '4145010605', '河池学院', '河池市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('cdef511f-0177-5fe5-a42a-d42e0ddfaa8f', '4145010606', '玉林师范学院', '玉林市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('419e1771-515f-5704-8221-6e743a4172f2', '4145010607', '广西艺术学院', '南宁市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('4a0c55e9-42f6-5789-b8d7-fd07de687162', '4145010608', '广西民族大学', '南宁市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('6fd77440-d024-561c-ab91-f897ba029554', '4145010609', '百色学院', '百色市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('5a6722fe-1e16-5816-b6ec-0e8e6944a695', '4145011354', '梧州学院', '梧州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('29d5759e-2d0a-56f7-b1f2-6babb9d87bd4', '4145011546', '广西科技师范学院', '来宾市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('4e4279c8-b7a1-5f73-a037-542e2d69902e', '4145011548', '广西财经学院', '南宁市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('dc12fb45-8c3f-5fda-a9e4-fe5ed2820563', '4145011549', '南宁学院', '南宁市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('13767f61-2c48-5e33-9086-9d028d0f4393', '4145011607', '北部湾大学', '钦州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('facb11ce-a876-50cf-b228-2f95ae48d314', '4145011825', '桂林航天工业学院', '桂林市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('2aceeaf7-d8f2-5f0a-8d6a-e05ca55fdcf5', '4145011837', '桂林旅游学院', '桂林市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('dc51194a-4128-51ff-bcca-9f56883bbe0a', '4145011838', '贺州学院', '贺州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('3406e90f-4d06-51a2-aab4-b9b9eb9ff8e3', '4145013520', '广西警察学院', '南宁市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('6e275647-f996-5cef-a891-3297e08789cf', '4145013524', '北海艺术设计学院', '北海市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('465bcbf3-079b-57e3-ba5d-094b94f80c56', '4145016205', '广西农业职业技术大学', '南宁市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ab6d7784-2fbf-5ad6-8bce-b25dfd76c688', '4145013639', '柳州工学院', '柳州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ce4e2e18-3ae3-5fd5-89b5-77829cc5137f', '4145013640', '广西民族大学相思湖学院', '南宁市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('5bf6193d-5d4a-51ff-a45b-48094cf4e055', '4145013641', '桂林学院', '桂林市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('386f9509-4fd5-5837-afa9-4a37872b4750', '4145013642', '南宁师范大学师园学院', '南宁市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('6c0ea20d-038a-5053-95b9-18d19022b281', '4145013643', '广西中医药大学赛恩斯新医药学院', '南宁市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ff8975b2-f17d-5929-8bfa-3a4035471346', '4145013644', '桂林信息科技学院', '桂林市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('10dcdd40-9941-5288-8c39-0757874467b3', '4145013645', '南宁理工学院', '桂林市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a262c3ed-3acf-5843-837c-8e599a856700', '4145013830', '广西外国语学院', '南宁市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('fac90ddf-24b7-5575-ba9e-2c510e1eaed9', '4145013890', '广西工业学院', '北海市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('2093d8ee-da82-5c2c-98c7-66dec488365c', '4145013920', '广西城市职业大学', '崇左市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1b7142fa-0fa4-50f0-950f-585303824624', '4145014684', '广西职业师范学院', '南宁市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f00cc584-d192-5660-9331-7fc930218738', '4145011355', '南宁职业技术大学', '南宁市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('169d3b7e-f5c4-54ee-b62e-3da55ecac47c', '4145012104', '柳州职业技术大学', '柳州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('4a5feb66-b4a7-5348-91da-b66125832184', '4145011671', '桂林师范学院', '桂林市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('172e01ad-5a3e-5940-a9d3-3cefe0ef1e55', '4145011773', '广西职业技术大学', '南宁市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f4e0e99f-4e15-5f59-8007-da919cc2cc3c', '4145010035', '桂林生命与健康职业技术学院', '桂林市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('8b71e532-c202-5399-a4a6-f2613388df71', '4145010867', '广西机电职业技术学院', '南宁市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('0bab62b4-257f-5ff9-affb-6fa4466b7d3a', '4145011350', '广西体育高等专科学校', '南宁市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('80fca256-1f2e-5d19-bd85-5056a5fd69c3', '4145011608', '广西水利电力职业技术学院', '南宁市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('8cec5e96-9961-5ac5-a749-900d591340ef', '4145012344', '广西生态工程职业技术学院', '柳州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1b9e9658-d9cf-5043-a76f-579874cd18c3', '4145012356', '广西交通职业技术学院', '南宁市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d3535227-9141-5a93-a0ba-4be0612476a0', '4145012364', '广西工业职业技术学院', '南宁市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('68e95133-0d7a-58de-b602-c7b7dc36054f', '4145012379', '广西国际商务职业技术学院', '南宁市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('984637a3-f474-5c05-a2b2-e1d4c84c274e', '4145012392', '柳州铁道职业技术学院', '柳州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b46de6b2-6215-50ab-9d7a-25fe411d19cf', '4145013138', '广西建设职业技术学院', '南宁市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('77002e5a-f24c-5d4c-b08a-b7fcdf5ee455', '4145013522', '广西现代职业技术学院', '河池市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('6d6b067f-8fb7-5a33-bf15-6bcdff8e3796', '4145013523', '北海职业学院', '北海市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('18e151d0-e408-5614-8035-603c4f93535e', '4145013526', '桂林山水职业学院', '桂林市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ffe7ecbe-a586-5b76-ac5e-a44e3e11646e', '4145013827', '广西经贸职业技术学院', '南宁市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('66db9539-bb87-5983-93de-b8ca6828cdb9', '4145013828', '广西工商职业技术学院', '南宁市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('2e114c8c-cd5c-5885-90cb-18fa0f485d1a', '4145013829', '广西演艺职业学院', '南宁市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('21e523f9-8f1a-5215-b60d-dec13ed2712e', '4145013831', '广西电力职业技术学院', '南宁市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ac2231dc-0254-57cf-a6ba-8256a7d7d685', '4145014026', '广西英华国际职业学院', '钦州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('50f31ff5-5f43-5c9d-95ff-de3e7b955e7d', '4145014067', '柳州城市职业学院', '柳州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f3422ac5-2ca6-5d65-bef2-026d355411a2', '4145014068', '百色职业学院', '百色市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('0ab5b464-0a80-5ed2-b06c-aa10f5d2ba38', '4145014127', '广西工程职业学院', '百色市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1924d30f-856e-5799-a521-2e6d23f143a0', '4145014170', '广西理工职业技术学院', '崇左市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('2c862a85-0961-58b7-b626-3f0cb4352963', '4145014171', '梧州职业学院', '梧州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('2c1f3522-0fce-5822-936d-eedae7ac9b64', '4145014211', '广西经济职业学院', '南宁市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('44dc0653-633e-52ed-a959-631362d73e71', '4145014220', '广西幼儿师范高等专科学校', '南宁市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('8298cf99-0e58-5f48-afe4-8cb6897699c9', '4145014312', '广西科技职业学院', '崇左市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('9c3f023e-5765-59f4-b3ae-420f65e781a5', '4145014313', '广西卫生职业技术学院', '南宁市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ce88929a-c60d-514d-80f7-3c3de0c3d132', '4145014481', '广西培贤国际职业学院', '百色市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1b021f52-76da-5e6e-b00e-a05d1061c1e4', '4145014512', '广西金融职业技术学院', '南宁市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('5e771fa7-e227-53eb-a383-59e1d5c5f8cd', '4145014546', '广西中远职业学院', '崇左市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('978fece9-1336-5ad3-964b-bc2f9c57e438', '4145014573', '玉柴职业技术学院', '玉林市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('fd8269f6-5c34-527f-8443-1565bb89fc70', '4145014574', '广西蓝天航空职业学院', '来宾市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09');
INSERT INTO public.institutions (id, moe_institution_code, name, province, education_level, category, source, source_version, created_at, updated_at) VALUES
	('9a060eaa-1dec-575b-a15d-fb128dbb1c33', '4145014611', '广西安全工程职业技术学院', '南宁市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('238c1959-bc64-5652-bcc0-33fa81bee1cf', '4145014668', '广西自然资源职业技术学院', '崇左市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('303b6466-277c-514d-b2a1-e2ac67600400', '4145014693', '钦州幼儿师范高等专科学校', '钦州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('68b18023-1267-5ad7-96b8-f060194f27fa', '4145014694', '梧州医学高等专科学校', '梧州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('5fe5db1c-3527-5523-89f6-2764c44ca7c7', '4145014722', '广西制造工程职业技术学院', '南宁市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('9c8cc4ab-1981-5148-b03b-e887bb2d160a', '4145014723', '广西物流职业技术学院', '贵港市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('26e88507-868c-5ac8-aaeb-66df024ef763', '4145014762', '防城港职业技术学院', '防城港市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7fd3d562-3f53-524c-8986-0548e631c537', '4145014763', '广西信息职业技术学院', '南宁市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('cb01ff38-6fb7-5349-afa6-f217c8bb2d8f', '4145014764', '广西农业工程职业技术学院', '崇左市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('214fc4c4-179b-5390-92ef-b2813aa4a400', '4145014765', '北海康养职业学院', '北海市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a04545f8-c199-51e6-ac21-37f729f6280c', '4245051675', '崇左幼儿师范高等专科学校', '崇左市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c5a9d388-69ed-563f-b339-07c0c84e4540', '4145014821', '广西质量工程职业技术学院', '南宁市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ad1e3596-c54c-5106-b15e-461b125f81f9', '4145014822', '桂林信息工程职业学院', '桂林市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('bf572d51-b519-567a-84a3-2a0e157abc86', '4145014868', '玉林职业技术学院', '玉林市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('5d3f89a0-578c-5882-8348-e550a90cdeb8', '4145014869', '广西智能制造职业技术学院', '柳州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('dbf52332-f49b-556a-afcf-c6cc42bfb4fb', '4145014966', '贺州职业技术学院', '贺州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('62c90cd4-6036-51ee-8db3-b17239dc5865', '4145014967', '北海海运职业学院', '北海市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7906c1ca-7f73-5765-becd-32562af1754e', '4145014968', '防城港现代食药品职业学院', '防城港市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('66dee9e8-01d6-5556-8092-fd6488fac4f8', '4145014969', '贵港应用技术职业学院', '贵港市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('8206e797-80a8-5ceb-85f2-d11cecaf0ca8', '4146010589', '海南大学', '海口市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('bdb43d48-67ca-5669-bbee-731aebe0cdd1', '4146011100', '海南热带海洋学院', '三亚市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('6a072349-20ee-5953-8a7b-777b549c2af7', '4146011658', '海南师范大学', '海口市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d37f7d68-9bad-5d92-aa8e-f08752cfe181', '4146011810', '海南医科大学', '海口市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b8f8ebd2-5564-5a97-b08e-22f112af9efd', '4146012308', '海口经济学院', '海口市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('bda22bd3-ef36-5a9e-bfe6-f8be69eb49f7', '4146013811', '琼台师范学院', '海口市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('bbecef5d-76ec-5ead-80e0-3bb020be0aca', '4146013892', '三亚学院', '三亚市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('93fe40d4-ca1b-51bf-b01e-02724a864d1b', '4146014172', '海南科技职业大学', '海口市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('6cc07e42-79e9-5783-9041-aad9d66bd3ea', '4146014829', '海南比勒费尔德应用科学大学', '儋州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('84d19955-6df9-5405-b2a3-09753ad3d41c', '4146014944', '海南警察学院', '海口市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ecb5f8b1-21a1-5f49-af35-43b285aadaa0', '4146014948', '海南洛桑旅游大学', '三亚市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d1baeb71-e329-583e-906b-69f2b3021635', '4146013875', '海南经贸职业大学', '海口市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('02812c9a-7fe9-5c95-9fe9-b334c8e4c555', '4146011999', '海南职业技术学院', '海口市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('9cb4cee8-ce96-5fc0-b635-05508e112770', '4146012717', '三亚城市职业学院', '三亚市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('43f07420-cf55-5417-b671-1c57c80179ae', '4146013575', '海南软件职业技术学院', '琼海市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e35c285c-45b1-5f9c-83c7-be5c2896cf4b', '4146013576', '海南政法职业学院', '海口市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('95d9b163-fffa-5331-a22f-2bc20189654c', '4146013577', '海南外国语职业学院', '文昌市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('019cce1a-a07a-5cd1-ac7f-4ecc325eca3e', '4146013876', '海南工商职业学院', '海口市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e9160c61-4077-52a8-b828-010a4befe08e', '4146013931', '三亚航空旅游职业学院', '三亚市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b58a9bfb-9178-54b2-b54b-45e2c9ef1648', '4146014236', '三亚理工职业学院', '三亚市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1e33d348-4fb8-5a1b-a4a1-9b3dd9fc9c11', '4146014575', '海南体育职业技术学院', '海口市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('99fff256-652c-5421-bc10-05926c1f74f5', '4146014612', '三亚中瑞酒店管理职业学院', '三亚市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('9abff840-b2a4-5118-bff1-246e2694cd2f', '4146014639', '海南健康管理职业技术学院', '澄迈县', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('8630d15e-b12c-53b1-880b-46500fc9e247', '4146014724', '海南卫生健康职业学院', '海口市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('092679ef-842c-55a1-9213-866628698b2e', '4146014846', '海南东方新丝路职业学院', '东方市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1b8d747b-8a42-54c3-9606-cd70216170ac', '4146014890', '海口旅游职业学院', '海口市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ab6cb8e6-1f14-5ed0-a8d2-da76cd879479', '4146014891', '海南艺术职业学院', '海口市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('10433cf5-11eb-5a75-8a5b-bd8c6cbb0119', '4146014893', '三亚护理职业学院', '三亚市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('2ac58f4d-a7d7-5ebb-8c32-05ca21527cdb', '4146014970', '海南万宁食品药品职业学院', '万宁市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('4f39b417-4bc0-5014-bc1f-ddbd8ab4c2a5', '4150010611', '重庆大学', '重庆市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('4fdf0a77-be1b-52bd-b5a8-43008057fc80', '4150010617', '重庆邮电大学', '重庆市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ea82adcb-bccb-568b-bc4a-7eab51037cc9', '4150010618', '重庆交通大学', '重庆市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('dd351d40-247f-5324-9df7-b713620fd0f1', '4150010631', '重庆医科大学', '重庆市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('754e5f7d-e1bf-5ed3-b948-8e23ca8a2c73', '4150010635', '西南大学', '重庆市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ee69e066-1a8d-5bc4-b8f8-0dabb80155bf', '4150010637', '重庆师范大学', '重庆市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f0444e3b-9ace-54a6-9569-05a49a3d6fe3', '4150010642', '重庆文理学院', '重庆市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7519a487-ca65-57b0-b1a8-cfb2e57aad8a', '4150010643', '重庆三峡科技大学', '重庆市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('5757b50f-4a9a-506f-ae02-e62808778469', '4150010647', '长江师范学院', '重庆市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('cae5807d-4cd6-5d85-9262-3f9486f72dc2', '4150010650', '四川外国语大学', '重庆市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e2b0303d-bce3-5d63-a070-fc9b43e0d588', '4150010652', '西南政法大学', '重庆市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('01ad58ba-97d0-501a-bb0f-ef530c83b33a', '4150010655', '四川美术学院', '重庆市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('5ad6c814-6175-5657-98da-a3f19ad3c527', '4150011551', '重庆科技大学', '重庆市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('8782ff3c-0642-5a6d-84f5-64b002d5dac5', '4150011660', '重庆理工大学', '重庆市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('5dae0b0c-c7d9-5a35-aab9-93e9f3404f4e', '4150011799', '重庆工商大学', '重庆市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('af969211-96a8-5479-97cf-c61682b860c5', '4150012607', '重庆机电职业技术大学', '重庆市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('35fba4f7-9d85-5252-83a6-01d469b29cff', '4150012608', '重庆工程学院', '重庆市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('bddea092-5d99-517d-a89c-a5fa5424ced5', '4150012616', '重庆城市科技学院', '重庆市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('67d3a1a0-8e57-5cf2-a814-e2aba8aeb005', '4150012757', '重庆警察学院', '重庆市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('31eabd65-3947-5258-b2d1-9c729db704a9', '4150013548', '重庆人文科技学院', '重庆市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('33ca132c-c79f-5aad-9940-adf57e6d6122', '4150013588', '重庆外语外事学院', '重庆市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1cf76150-2587-5ee4-8d5f-3c33c841c9d1', '4150013589', '重庆对外经贸学院', '重庆市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c7ce0db9-ede4-512f-83dd-6b56b9724a93', '4150013590', '重庆财经学院', '重庆市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ad03df86-8357-50d6-a0cc-5e6cb083501b', '4150013591', '重庆工商大学派斯学院', '重庆市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('2e40b3ea-5402-5860-bb3c-c6426fc27c08', '4150013627', '重庆移通学院', '重庆市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d3a5a59d-b789-596f-a75f-9c11f4c9f646', '4150014388', '重庆第二师范学院', '重庆市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e7d76401-bdf2-5e12-924e-efb6af0f8f8e', '4150014830', '重庆中医药学院', '重庆市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ec2896ff-40cf-5138-84bf-fe6d224c3b03', '4150012609', '重庆电子科技职业大学', '重庆市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c2ee9a05-7128-5d67-9f7a-770ff34de5a2', '4150012215', '重庆工业职业技术大学', '重庆市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('015fc551-46cf-589f-ac40-63ebfa2440f0', '4150012759', '重庆工程职业技术大学', '重庆市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('6a1704c6-d3b4-5914-bf0a-35139343524c', '4150012758', '重庆城市管理职业大学', '重庆市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ea268744-71ad-577a-b88a-35eadf4aade3', '4150010870', '重庆航天职业技术学院', '重庆市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('8f754592-964d-5309-8206-f8e66c888937', '4150011848', '重庆电力高等专科学校', '重庆市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('62d7885c-fe67-52dc-9e4a-b0f5842678ba', '4150012605', '重庆三峡职业学院', '重庆市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1e21b241-fc2c-5b0a-897d-673b42ddff21', '4150012606', '重庆工贸职业技术学院', '重庆市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f693b012-f70b-567e-b5ac-534c43de3311', '4150012754', '重庆海联职业技术学院', '重庆市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('52a7f4d8-8add-52ea-a574-569d98a9a508', '4150012755', '重庆信息技术职业学院', '重庆市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('83c04871-5482-57b4-aed9-13ecac9034c7', '4150012756', '重庆传媒职业学院', '重庆市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('46dca903-6876-598d-a801-0e71a521cd4d', '4150012820', '重庆建筑科技职业学院', '重庆市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('039a5909-ddda-51d0-afdf-a09cf34efa16', '4150013734', '重庆城市职业学院', '重庆市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f59e0eec-dd6f-51ca-ac81-0c566c72d3e4', '4150013735', '重庆水利电力职业技术学院', '重庆市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f396443c-1831-5a99-9d75-e3ae07fdf182', '4150013967', '重庆工商职业学院', '重庆市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('042be81e-7af4-54da-8fbe-a3716a6c555f', '4150013968', '重庆应用技术职业学院', '重庆市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('96fb8da7-70c6-5254-b598-3314d638c983', '4150014008', '重庆三峡医药高等专科学校', '重庆市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('0c52a959-fc07-5bb2-8106-18ef05505553', '4150014009', '重庆医药高等专科学校', '重庆市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('27adb33b-f25c-5055-9e13-2dcce92dd553', '4150014069', '重庆青年职业技术学院', '重庆市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('89c9c75e-f4b6-5ebd-9cb5-5bdea6fee0bd', '4150014128', '重庆财经职业学院', '重庆市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e6e0c158-af1f-5b7f-a142-d338f3733339', '4150014173', '重庆科创职业学院', '重庆市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('579c9775-8cae-5603-823c-dc58ee479da1', '4150014183', '重庆建筑工程职业学院', '重庆市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('bdacf0e8-e892-59ec-a5e3-0c3b5e3d4e3f', '4150014237', '重庆电讯职业学院', '重庆市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('9dfb4229-fd83-5673-8b56-4d5edf8297a0', '4150014238', '重庆能源职业学院', '重庆市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('70e667f7-c221-5d3b-a562-aa4a41ca8152', '4150014246', '重庆商务职业学院', '重庆市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('81e6c5cd-55cb-5f90-a4bc-3cf04c75c978', '4150014267', '重庆交通职业学院', '重庆市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('2227e5bf-aa22-58f6-9f61-21246dc9ce8d', '4150014315', '重庆化工职业学院', '重庆市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('9138100b-5a24-5d7c-b740-72cd79468097', '4150014316', '重庆旅游职业学院', '重庆市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('477c1151-f989-5e9d-a687-4fff5531ae3a', '4150014365', '重庆安全技术职业学院', '重庆市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('75c655fc-de2e-5f46-8e32-2ed6a28c603a', '4150014366', '重庆公共运输职业学院', '重庆市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('92c307cd-bc70-59ca-a74b-0c6a55f0b180', '4150014367', '重庆艺术工程职业学院', '重庆市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f8b4d6cc-fe81-5b76-b191-4f8df94c05aa', '4150014368', '重庆轻工职业学院', '重庆市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7a85d9cf-042f-59fc-bb2d-d3a4127896fc', '4150014369', '重庆电信职业学院', '重庆市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('bf283098-d990-5e18-a3cd-3b3783674b92', '4150014370', '重庆经贸职业学院', '重庆市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('024272f8-4f57-5a58-a1b1-33afeb501983', '4150014428', '重庆幼儿师范高等专科学校', '重庆市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('eda09769-4dbd-5cc4-86c4-247e8df58e49', '4150014482', '重庆文化艺术职业学院', '重庆市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('62b8a2b0-5747-5fa9-9888-e1dc9e2062be', '4150014491', '重庆科技职业学院', '重庆市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('663a54a9-91e0-54b9-af14-bc78db98be96', '4150014557', '重庆资源与环境保护职业学院', '重庆市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c8c981cf-8d2e-50e5-8a67-7da1d362c1bc', '4150014576', '重庆护理职业学院', '重庆市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('2a7dd257-a26a-54be-8518-47b1474efafa', '4150014725', '重庆理工职业学院', '重庆市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('025b9a45-9256-5fe8-b497-48a83fa7bdf4', '4150014726', '重庆智能工程职业学院', '重庆市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('8f6bc6c0-09b7-5637-9fc8-6601a8587700', '4150014727', '重庆健康职业学院', '重庆市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('0009565f-37e1-5be9-a91f-9cc63aee12f3', '4150014766', '重庆工信职业学院', '重庆市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('701b378c-03be-5c1d-b86b-8c33b6d5c529', '4150014776', '重庆五一职业技术学院', '重庆市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ee16a207-e8f1-5225-8cde-ed376d7d792a', '4150014838', '重庆数字产业职业技术学院', '重庆市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('0e291946-4089-55c3-ab52-bb2611a096d7', '4150014870', '重庆现代制造职业学院', '重庆市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('03af70ae-6220-51a7-8665-c20e09b43f41', '4150014935', '重庆农业职业学院', '重庆市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ebbd138d-7e6d-5c0b-b299-872a799cf7af', '4150014936', '重庆安防职业学院', '重庆市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('57cefc11-4313-5a9c-b913-4da0c7dccc5c', '4150014971', '重庆城乡发展职业学院', '重庆市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d6375f18-5fff-59fb-94b1-510e224ee30e', '4150014972', '重庆中药职业学院', '重庆市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a60a13b9-0b3c-51cf-95b0-8e2222eb16ba', '4151010610', '四川大学', '成都市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('9737cb2d-b5b6-5e58-a839-66a35714fc48', '4151010613', '西南交通大学', '成都市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d869287b-5b3c-566a-8b13-74af44ee61ce', '4151010614', '电子科技大学', '成都市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b2830db0-8628-531d-bdc7-08ea88a8de1b', '4151010615', '西南石油大学', '成都市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('0a63a98d-0cbe-5b51-bb52-94a3b0f3d680', '4151010616', '成都理工大学', '成都市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1c3f4125-4a28-5bb5-97a4-6f956586a5aa', '4151010619', '西南科技大学', '绵阳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('610d80f5-5f27-5761-acb4-0a7e5d64c983', '4151010621', '成都信息工程大学', '成都市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('89f9d686-3614-5b19-a7b6-0dd23ab6ef88', '4151010622', '四川轻化工大学', '自贡市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('fe83ab76-3857-50e0-b458-501d7e325b0a', '4151010623', '西华大学', '成都市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('9d9000f6-5810-5e51-a8bb-6c32ce27e514', '4151010624', '中国民用航空飞行学院', '德阳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('66988c7d-5766-5fb7-8331-139edea00e5c', '4151010626', '四川农业大学', '雅安市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ae476e8d-bb31-5583-bbad-ca5db6612438', '4151010628', '西昌学院', '凉山彝族自治州', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('37cad7f6-631a-5693-9dbc-abae96325493', '4151010632', '西南医科大学', '泸州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('3e50973d-acb0-57e2-b0e9-bfd4582be057', '4151010633', '成都中医药大学', '成都市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d03eccaa-deab-59bc-a20b-b2fc8c5d14c2', '4151010634', '川北医学院', '南充市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('99ac89db-03fb-5475-a0b6-96a4019b83db', '4151010636', '四川师范大学', '成都市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('bcb90120-7dc8-5eb2-8fc7-083b46806ce1', '4151010638', '西华师范大学', '南充市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('138f98ad-6778-5d9a-877c-9468a79d012e', '4151010639', '绵阳师范学院', '绵阳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7427a641-9656-5354-8cec-8382ccde2866', '4151010640', '内江师范学院', '内江市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('2d683b24-6458-599f-a353-43903675be83', '4151010641', '宜宾学院', '宜宾市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('af04d866-c0af-5d82-991e-e3cafd6a66a4', '4151010644', '四川文理学院', '达州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ee32dd65-92ea-5551-bbe6-6887f39a5b9b', '4151010646', '阿坝师范学院', '阿坝藏族羌族自治州', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('9d5cd7ca-2881-5b78-b0d0-1769f1918ac9', '4151010649', '乐山师范学院', '乐山市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d9bdff6c-643e-576d-ac53-c3a88867a66d', '4151010651', '西南财经大学', '成都市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('0b0ced24-c299-5e33-82af-7ace1fde831e', '4151010653', '成都体育学院', '成都市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('2db1b417-7060-59ca-9f7c-86fb23fe0397', '4151010654', '四川音乐学院', '成都市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c585d82f-60c0-5d2b-b2cf-ee360ae5bbca', '4151010656', '西南民族大学', '成都市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('3b70796e-ccac-5320-968e-fd80662337ac', '4151011079', '成都大学', '成都市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('af3b207c-862b-55f8-8160-8dfc7742d14a', '4151011116', '成都工业学院', '成都市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('05d9d11b-0177-58ee-8428-6b6cb6cb7230', '4151011360', '攀枝花学院', '攀枝花市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ed89e256-e212-53e7-a9d7-2d3dead1dddf', '4151011552', '四川旅游学院', '成都市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('59a9d7c6-4d14-56ee-bd66-a0c084a52209', '4151011661', '四川民族学院', '甘孜藏族自治州', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f2f26212-6b27-5d39-b156-1afbfc59bc4b', '4151012212', '四川警察学院', '泸州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('aff159de-481f-5a67-8242-2451f6c2b764', '4151012636', '成都东软学院', '成都市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('0e2ca56b-f758-5a91-85ba-c47347b4f09e', '4151012969', '成都艺术职业大学', '成都市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('2ffb5b88-a05a-5b1a-bb8d-a1a713c0d529', '4151013665', '电子科技大学成都学院', '成都市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('6dbb6cf7-66ed-5f75-933c-cea0c0f077c6', '4151013668', '成都理工大学工程技术学院', '乐山市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ba1fce70-300b-5bd9-91c0-44a00a31ff69', '4151013669', '四川传媒学院', '成都市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c345c551-4408-531b-b5cc-a62fb980bec6', '4151013670', '成都银杏酒店管理学院', '成都市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('962f8063-3bb0-5685-b2b6-a1859fc8d330', '4151013671', '成都文理学院', '成都市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('00271fab-24e3-591a-8c5f-cd9fdd1611dc', '4151013672', '四川工商学院', '成都市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e4204c6b-529a-5ca3-a94d-4b1ae048fc84', '4151013673', '成都外国语学院', '成都市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7f0e3047-020b-5735-a3fd-96dbfd636da5', '4151013705', '成都医学院', '成都市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('8cc39c86-3a87-5eed-a686-3b3153e5f5cd', '4151013816', '四川工业科技学院', '德阳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('11a445c5-4090-5113-9f4e-fee224b5da7f', '4151013903', '成都锦城学院', '成都市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d2c71162-1f92-5b62-9772-eff9f708be6e', '4151014037', '西南财经大学天府学院', '绵阳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('6e9051a4-3f57-5e15-80ea-1b5b5c17ff11', '4151014039', '四川大学锦江学院', '眉山市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7197f604-651c-5d39-be5c-16d297bcaf1f', '4151014043', '四川文化艺术学院', '绵阳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a0572f21-5448-599c-9736-f2c79a062cc5', '4151014045', '绵阳城市学院', '绵阳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7a878a57-cace-52f4-989a-d8045aa389a8', '4151014262', '西南交通大学希望学院', '南充市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('bd17e9f7-8446-5c41-b018-a075e3bdbdb5', '4151014389', '成都师范学院', '成都市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('932758f7-1059-55d4-a34b-cd6239a9531c', '4151014410', '四川电影电视学院', '成都市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7e1462e9-7bea-5a96-bc43-ea37c471ba0e', '4111012802', '吉利学院', '成都市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('4e8ba4a8-5e64-538a-aced-679ac2821fb8', '4151012763', '四川工程职业技术大学', '德阳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('375746d5-d3f2-50b7-bcbb-c7a3c77f6d2a', '4151012064', '成都航空职业技术大学', '成都市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('6eac18aa-7119-5a48-a3dc-b1a09c45da16', '4151011553', '成都轻工职业技术大学', '成都市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('0b435750-aab6-5026-b5a4-1cac3323ee15', '4151012764', '四川建筑职业技术大学', '德阳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('8cc3cbc7-2318-52ba-a9f6-c545ea47721f', '4151014984', '广安理工学院', '广安市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('fbf3d1bf-aab4-5482-a83d-d925b707672d', '4151014985', '成都美术学院', '资阳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b0aaa77e-43b6-5609-8076-158adc5d7c0e', '4151012761', '四川交通职业技术大学', '成都市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('2d65cb80-f536-5821-8d4c-79e89c80aef8', '4151011841', '民办四川天一学院', '德阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('9515a631-cf27-5550-83ef-e08fe55cec56', '4151012065', '四川电力职业技术学院', '成都市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('36a4df07-b7b1-5e6e-b244-a9ee940822dc', '4151012635', '成都职业技术学院', '成都市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('2e69cc0d-d0ea-5188-a417-d3de69cb7048', '4151012637', '四川化工职业技术学院', '泸州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('cfeefd48-3a72-5fb0-b8e2-31d8f4eaa230', '4151012638', '四川水利职业技术学院', '成都市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b901c56d-7fc6-5bf5-bfe4-e6e7c602b57a', '4151012639', '南充职业技术学院', '南充市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('9c8dc605-f9e8-5dc0-8ea2-75b5f1861b97', '4151012640', '内江职业技术学院', '内江市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('82ba8c98-e7fa-566c-b42f-7ca3037542c9', '4151012641', '四川航天职业技术学院', '成都市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('17766ee2-eb23-5e2f-89d7-a22779a8aecf', '4151012642', '四川邮电职业技术学院', '成都市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ae038680-74c6-50aa-aa59-b15271b6d49e', '4151012751', '四川机电职业技术学院', '攀枝花市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7d538069-c572-56cf-ac09-dbc2ba45ebe6', '4151012753', '绵阳职业技术学院', '绵阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e036494f-5865-5147-ac96-2f5c6aa960bd', '4151012762', '四川工商职业技术学院', '成都市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('01bcb56f-c565-591c-8de3-104e4cded2f1', '4151012767', '达州职业技术学院', '达州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('fa64c66a-70ea-563e-b4b7-a30e60d55df3', '4151012963', '四川托普信息技术职业学院', '成都市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f3740b63-0c9c-5ac2-a76d-97a8a281a80c', '4151012964', '四川国际标榜职业学院', '成都市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('5a52e3c7-fd8f-555c-9657-a183ac20f7ae', '4151012965', '成都农业科技职业学院', '成都市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ce068409-3972-545b-8b3a-1cce6988799c', '4151012966', '宜宾职业技术学院', '宜宾市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('5919371d-fe6b-5aef-b1e8-d954cb1cf75d', '4151012967', '泸州职业技术学院', '泸州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('9a921376-ab4a-554f-a189-ea855c9a4297', '4151012968', '眉山职业技术学院', '眉山市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('46a0a4d7-935d-5f90-a607-9f4c8bbea6d6', '4151012970', '四川职业技术学院', '遂宁市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e4c147c0-0e0b-5916-9f77-8a2f988313b7', '4151013048', '乐山职业技术学院', '乐山市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f3913bd3-f54c-5eeb-a847-bd425562830f', '4151013049', '雅安职业技术学院', '雅安市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('17c74562-00b0-5316-9da2-992b2e2fd4df', '4151013812', '四川商务职业学院', '成都市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('bada997a-4437-5594-b11f-5e9a58472efa', '4151013813', '四川司法警官职业学院', '德阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('98abb3e1-62b9-5587-b921-2ac77a8741e1', '4151013814', '广安职业技术学院', '广安市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a7be5708-c131-54e8-b666-3bc0a15343c6', '4151013815', '四川信息职业技术学院', '广元市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('989a26bd-3087-5237-9e22-a4cfd1b10fee', '4151014004', '四川文化传媒职业学院', '成都市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('2d6ee806-1753-5d0b-82b0-97cb2a6aa6d7', '4151014005', '四川华新现代职业学院', '成都市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('8d1d5f74-eef4-596a-ab45-a754f2005a77', '4151014006', '四川铁道职业学院', '成都市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('5d282d0c-8a1c-5d91-a6fd-95cf593038b9', '4151014007', '四川艺术职业学院', '成都市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('6c8ba88f-2d4c-5c3d-a8d5-239ca332bda5', '4151014010', '四川中医药高等专科学校', '绵阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f88dd666-987c-5685-b3fa-5b66f450ab7b', '4151014070', '四川科技职业学院', '成都市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('0edea09b-24cf-539b-b91d-1ace2abc5e6e', '4151014086', '四川文化产业职业学院', '成都市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('9a23128e-8c12-5b03-8294-a511e76d5b66', '4151014091', '四川财经职业学院', '成都市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('075546a0-7b4e-57af-b537-a80be048873c', '4151014175', '四川城市职业学院', '成都市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('4b5ec36a-341f-5bcd-a087-563ce4adc87f', '4151014176', '四川现代职业学院', '成都市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e5d153b1-72d9-5a8f-b014-61d4d10f1678', '4151014221', '四川幼儿师范高等专科学校', '绵阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('01251c5a-9095-5e6c-9da3-2208074cfa29', '4151014323', '四川长江职业学院', '成都市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('0b63be83-000b-55f3-8aca-79de1ead8520', '4151014386', '四川三河职业学院', '泸州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('04903444-2398-59a2-a8c5-2ce09c7abe93', '4151014393', '川北幼儿师范高等专科学校', '广元市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('2f837824-a18f-5cca-af5d-da88ecea8e9d', '4151014409', '四川卫生康复职业学院', '自贡市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1def912e-a909-5ca3-a40e-faaf7c23fe9a', '4151014411', '四川汽车职业技术学院', '绵阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('660f8ae0-1cf9-5770-a907-7e2361490840', '4151014483', '巴中职业技术学院', '巴中市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('4071e932-237d-53c5-8c2d-922fa918e6de', '4151014484', '四川希望汽车职业学院', '资阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ae39a863-4bdd-505d-8bf3-d407a29d8e17', '4151014485', '四川电子机械职业技术学院', '绵阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('41a53d8b-7ca1-55a7-8a06-9b886a4d495f', '4151014486', '四川文轩职业学院', '成都市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('52d65183-63a3-5118-ad71-3c325b06975d', '4151014496', '川南幼儿师范高等专科学校', '内江市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c282d502-b1c2-5e14-8f13-c1b4a82d8eeb', '4151014513', '四川护理职业学院', '德阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('4a19e84b-c144-5657-a5a0-ec757dc65240', '4151014514', '成都工业职业技术学院', '成都市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('37323c23-8fb0-5b8f-806c-970c8ad7d5a6', '4151014515', '四川西南航空职业学院', '成都市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('18729d27-ee1a-52d9-a820-8fcfeb2a419f', '4151014547', '成都工贸职业技术学院', '成都市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d197e90f-c835-5806-8182-8ff564c528af', '4151014548', '四川应用技术职业学院', '凉山彝族自治州', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('3af46326-ef64-5485-b5bd-bf8362282d4e', '4151014629', '西昌民族幼儿师范高等专科学校', '凉山彝族自治州', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('059e925d-117a-5639-9ce7-7d1f8262234c', '4151014640', '眉山药科职业学院', '眉山市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('12ae831a-3ffe-5243-ab60-58a4c967e774', '4151014641', '天府新区信息职业学院', '眉山市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('6a60e913-52b5-5b1e-9e1f-fdb5fbe7ba6c', '4151014642', '德阳城市轨道交通职业学院', '德阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('bd43bd76-b769-5f1b-addd-71fceb145ef0', '4151014643', '德阳科贸职业学院', '德阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('090022ef-4854-59d7-bac2-314c4f95a31c', '4151014644', '江阳城建职业学院', '泸州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f9316071-7131-5621-b3fc-5786d5195b49', '4151014645', '天府新区航空旅游职业学院', '眉山市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d4b2e2ca-bf2d-5c9e-bfc3-0d5db01284c7', '4151014646', '天府新区通用航空职业学院', '眉山市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('dc3bbf88-7638-5760-94d2-6797be2e8c3b', '4151014647', '阿坝职业学院', '阿坝藏族羌族自治州', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('42eb69be-4bbc-5b31-802d-1a24ff34c0e9', '4151014669', '达州中医药职业学院', '达州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('cc3974bf-8a81-5539-bce8-f12e78b6c4ad', '4151014670', '内江卫生与健康职业学院', '内江市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('032b620a-2d49-5255-aee6-b53668ea7ac8', '4151014671', '南充科技职业学院', '南充市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('5a4ead43-60c8-5f53-956a-5bfdebdb4920', '4151014672', '攀枝花攀西职业学院', '攀枝花市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09');
INSERT INTO public.institutions (id, moe_institution_code, name, province, education_level, category, source, source_version, created_at, updated_at) VALUES
	('dbd300a0-e1a4-511c-ab68-8d204dd931a9', '4151014673', '资阳口腔职业学院', '资阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d2cc6c6a-7f0e-5ff5-ac20-dfcafb5292f9', '4151014674', '资阳环境科技职业学院', '资阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ee415730-5651-589e-9a2e-8ea121d1b4ae', '4151014728', '南充文化旅游职业学院', '南充市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('8397cc20-57e1-51ef-93c3-ab94ee5635c2', '4151014729', '南充电影工业职业学院', '南充市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('40d80c19-e5ac-5157-b016-3d566b92cd68', '4151014730', '绵阳飞行职业学院', '绵阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('acfafe6a-6bbd-5eea-9c89-fc6d70d14b95', '4151014731', '德阳农业科技职业学院', '德阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('2007f71e-0309-5bee-a67e-84078806c2f9', '4151014732', '泸州医疗器械职业学院', '泸州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('36523917-8c1d-59e6-ba1d-c65a4e4d756c', '4151014767', '甘孜职业学院', '甘孜藏族自治州', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('72ad7450-37aa-5e70-ab09-f29c281e32ae', '4151014768', '自贡职业技术学院', '自贡市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f50653a7-05d3-593b-b5e3-5acc139ed55e', '4251050881', '广元中核职业技术学院', '广元市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('6a084386-b7be-5fb1-917e-023caeeab2d7', '4251051351', '四川体育职业学院', '成都市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('dcc1288e-8d3b-5a74-a659-3978248137a5', '4151014834', '遂宁能源职业学院', '遂宁市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b48e9a78-fb16-57d1-bf9d-6141f986dcfe', '4151014835', '遂宁工程职业学院', '遂宁市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('93d233cb-74b0-55f0-90e1-c8c8198190e3', '4151014836', '遂宁职业学院', '遂宁市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b94b69a8-b16a-5e54-b76a-e320e049355c', '4151014871', '西昌医学高等专科学校', '凉山彝族自治州', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('4d2c5645-66c4-529c-9959-ef52dabf7361', '4151014872', '成都轨道交通职业学院', '成都市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('5b03ee02-64a8-5932-8908-379c55793ce7', '4151014937', '宜宾工业职业技术学院', '宜宾市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('3947b55d-c067-5b74-8858-0f5e8ad99c36', '4151014938', '宜宾医药健康职业学院', '宜宾市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f765348e-e9d6-5193-967f-b34d65535e9c', '4151014973', '四川中医药职业学院', '成都市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d45d1977-7091-5647-9998-55c11a3c14a6', '4151014974', '四川质量工程职业技术学院', '乐山市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('445a99d9-6799-50e4-b2fb-c35d835b05d0', '4151014975', '南充卫生职业学院', '南充市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('591fc5a6-c862-529b-9f70-72a592e11e1a', '4152010657', '贵州大学', '贵阳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d44affe0-a27a-51e0-8da9-fa1cf384f1a5', '4152010660', '贵州医科大学', '贵阳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b48e6c4e-1de1-5042-8b1a-d40a25c66389', '4152010661', '遵义医科大学', '遵义市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('fdc0d98a-89c3-56cf-8cae-99f2267164fe', '4152010662', '贵州中医药大学', '贵阳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e0eb8c00-37ab-5411-9c34-0d197be07f5f', '4152010663', '贵州师范大学', '贵阳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('483ec42a-7dc9-5026-94cf-47407fb7e58f', '4152010664', '遵义师范学院', '遵义市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('2032b7d1-7d92-53ab-a1d1-01c8a16f1ca7', '4152010665', '铜仁学院', '铜仁市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('89ad444c-f648-50d4-ab22-aac61eca956f', '4152010666', '兴义民族师范学院', '黔西南布依族苗族自治州', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('8a10baa4-4be2-5863-bf54-4bfd52346a44', '4152010667', '安顺学院', '安顺市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('4c990429-f173-5779-93c2-161692b621fe', '4152010668', '贵州工程应用技术学院', '毕节市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c4943d06-31d4-5c20-84aa-46cbeeac108c', '4152010669', '凯里学院', '黔东南苗族侗族自治州', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('35f814cf-6830-53aa-b0d7-5e2212ada80d', '4152010670', '黔南民族师范学院', '黔南布依族苗族自治州', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('9998cd3f-feaf-5aa1-8dfc-01df80c49aff', '4152010671', '贵州财经大学', '贵阳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ee1d1b30-2eca-58f6-a132-312fd19a8413', '4152010672', '贵州民族大学', '贵阳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('17b8ae4c-5920-599b-99b5-6766ee9212bd', '4152010976', '贵阳学院', '贵阳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('8c177106-7600-577f-b568-ee012e0f28b6', '4152010977', '六盘水师范学院', '六盘水市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('35b9e263-2371-58b8-b70c-983ae124380d', '4152011731', '贵州商学院', '贵阳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('da2d3107-eece-51ce-9f61-95b1bdf948e5', '4152012107', '贵州警察学院', '贵阳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('59e5cd32-9763-5d86-aa93-efe3d552af7f', '4152013647', '贵州中医药大学时珍学院', '贵阳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('96e04667-a602-5438-bfdc-7207ce25f6f0', '4152013648', '贵州黔南经济学院', '黔南布依族苗族自治州', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('eb1a9d0a-29f9-5604-abf9-14cab4675231', '4152013649', '贵州黔南科技学院', '黔南布依族苗族自治州', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d3dd2a36-cc1f-54ad-9e48-ba1467cf5fcd', '4152013650', '贵阳信息科技学院', '贵阳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('07315428-79b5-5b57-96c2-a9c420d36529', '4152013651', '贵阳人文科技学院', '贵阳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('55235cb6-c023-5fbf-931b-dd1b0839e4eb', '4152016206', '贵阳康养职业大学', '贵阳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ed75e586-3433-5670-a3f9-da602360178f', '4152013653', '遵义医科大学医学与科技学院', '遵义市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('3b64fea6-1474-57f8-9467-9b65552fdfef', '4152013676', '贵州医科大学神奇民族医药学院', '贵阳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ffe492e4-f129-5055-9365-ae333a09dcc4', '4152014223', '贵州师范学院', '贵阳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('3ffa7c35-cd2a-5f63-a4e5-9e3ad482002e', '4152014440', '贵州理工学院', '贵阳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ced046fe-d780-571d-ae6b-bdf4f0ffbced', '4152014625', '茅台学院', '遵义市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('be67174d-08c6-59a3-bc94-550a88e0f705', '4152012222', '贵州交通职业大学', '贵阳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('9f1331ff-b632-54f7-a066-234c62c39159', '4152013055', '铜仁职业技术大学', '铜仁市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c2fddc2b-ff50-5468-a32d-cc4f1e8abc35', '4152013818', '贵州轻工职业大学', '贵阳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f4783982-b75a-5abd-b9d1-815e30538813', '4152014412', '贵州工商职业大学', '贵阳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f8c6ef93-95dd-5ee7-801f-fe232a4dc3a5', '4152013052', '贵州工业职业技术大学', '贵阳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('2a1a52d9-6220-59a6-9068-93b6ca8ea2f6', '4152011663', '黔南民族医学高等专科学校', '黔南布依族苗族自治州', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e86152ea-acdd-5638-9b52-a2712e9372d9', '4152012223', '贵州航天职业技术学院', '遵义市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f1ce6105-6b31-55f9-8e1f-4df8779b5560', '4152012336', '贵州电子信息职业技术学院', '黔东南苗族侗族自治州', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f1de0f20-5eba-5f7c-b1c4-dd864a95f5f1', '4152012821', '安顺职业技术学院', '安顺市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('46ff7ea6-e26a-550c-8018-4555408aae04', '4152012822', '黔东南民族职业技术学院', '黔东南苗族侗族自治州', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('30586b4c-f0cd-579e-9cc3-415809a6e957', '4152012823', '黔南民族职业技术学院', '黔南布依族苗族自治州', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('66b7cbe5-c0b7-53bf-9394-bce471123a57', '4152012824', '遵义职业技术学院', '遵义市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f7ff6dac-5d00-5a1e-b20f-41ed63d468f5', '4152012850', '贵州城市职业学院', '贵阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d4aa9bc1-e230-5e1c-b8cd-509b9019e06d', '4152013053', '贵州电力职业技术学院', '贵阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('44fcc23e-ed88-58c4-8608-6943f09e29d3', '4152013054', '六盘水职业技术学院', '六盘水市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('4bcaa9ba-5676-5c9c-94ee-553fe913f069', '4152013817', '黔西南民族职业技术学院', '黔西南布依族苗族自治州', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('9153cba1-45e3-508a-a346-3f72bdf27cb2', '4152014011', '遵义医药高等专科学校', '遵义市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a255e192-a043-5f51-af43-779ad7fb18d0', '4152014129', '贵阳职业技术学院', '贵阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a11091f8-582e-539b-9b14-1332eb9a1a42', '4152014198', '毕节职业技术学院', '毕节市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b1703f54-2280-5536-a59a-f1b4c9453ee5', '4152014252', '贵州职业技术学院', '贵阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c5fd8f61-38d0-5e02-aa49-76d74ac026f0', '4152014371', '贵州盛华职业学院', '黔南布依族苗族自治州', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('0b6be759-3628-50dd-9781-5fc9b700ce01', '4152014469', '贵阳幼儿师范高等专科学校', '贵阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ea9a361b-dfb7-5437-9d23-88a11fcf9231', '4152014470', '铜仁幼儿师范高等专科学校', '铜仁市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('46c06a8c-b968-5c05-b552-1b41695a083d', '4152014497', '黔南民族幼儿师范高等专科学校', '黔南布依族苗族自治州', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('dcf25431-3449-513a-8519-eb43c254a7d8', '4152014499', '毕节医学高等专科学校', '毕节市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b64d07ea-f9e5-5fc4-bdec-b833908439b7', '4152014516', '贵州建设职业技术学院', '贵阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('3a892281-c98f-5264-856d-2a413e95dff8', '4152014538', '毕节幼儿师范高等专科学校', '毕节市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('0f023a16-c143-5fb6-aa8f-2425e592c11c', '4152014549', '贵州农业职业学院', '贵阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b1b652f4-2628-5b56-9c9b-e42a48aedc9f', '4152014558', '贵州工程职业学院', '铜仁市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('997a6a76-21d6-51d4-a20d-e3ad4d987378', '4152014559', '贵州工贸职业学院', '毕节市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('16f8f36a-9ff8-5363-a75d-531c77839ff3', '4152014577', '贵州水利水电职业技术学院', '贵阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7cda1806-fb76-5b0a-9da2-e61897985391', '4152014578', '贵州电子商务职业技术学院', '贵阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('dc01b581-d77e-57bb-8132-cecea4f8bbef', '4152014579', '贵州应用技术职业学院', '黔南布依族苗族自治州', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('6355e4af-db4f-51dd-b6df-fad3c8451b05', '4152014580', '贵州电子科技职业学院', '贵阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('27802a15-0b0a-55f1-a1cf-0d9f044eadd5', '4152014613', '贵州装备制造职业学院', '贵阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ac894bf4-6ee8-5898-9c63-32cbead04b7a', '4152014614', '贵州健康职业学院', '铜仁市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('3e58034e-ead5-5191-9b78-df861831d22b', '4152014615', '贵州食品工程职业学院', '贵阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('338b3c60-635f-5a05-8cf5-5c7a62ba9626', '4152014616', '贵州经贸职业技术学院', '黔南布依族苗族自治州', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('bcf60cec-7da4-596d-9e47-8a7cd5bba4e2', '4152014617', '贵州护理职业技术学院', '黔南布依族苗族自治州', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('796e78e3-2118-5359-a72e-2f0b9f15ffa0', '4152014630', '六盘水幼儿师范高等专科学校', '六盘水市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('281d725f-bf73-5d7e-a3ed-32b58f0dc687', '4152014648', '毕节工业职业技术学院', '毕节市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('45878fa2-a711-5829-85da-ccee858dd288', '4152014733', '贵州机电职业技术学院', '黔南布依族苗族自治州', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('6df5f32b-99f8-5459-97bf-afc5cf0b3d3d', '4152014734', '贵州财经职业学院', '贵阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('2c8679fe-06cf-554f-b7a4-b306a604f927', '4152014735', '贵州民用航空职业学院', '安顺市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e229a257-6153-5de8-b8b5-8490269af282', '4152014769', '贵州文化旅游职业学院', '贵阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e88ef144-e8f6-55fb-a86f-2da8b079a486', '4252050963', '贵州航空职业技术学院', '贵阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('cea665d9-93ca-5d91-807a-88ccce0d79cc', '4152014799', '贵州体育职业学院', '贵阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('5a896fd4-2fd6-5979-b5ad-1c62311226fa', '4152014800', '贵州铜仁数据职业学院', '铜仁市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e80d1a59-ede0-50a5-a0c0-6397ed3e3cf6', '4152014848', '贵州传媒职业学院', '贵阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c2c326e1-8a67-53dd-be0c-6f5670f0f470', '4152014849', '贵州生态能源职业学院', '贵阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('910a7eba-882a-53cb-a301-86d1f8de2ae3', '4152014850', '黔东南理工职业学院', '黔东南苗族侗族自治州', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('3e4aecc2-7d30-5198-92b8-f0699781f579', '4153010673', '云南大学', '昆明市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('9f952d4c-9da2-52c0-a3a4-1786c866a17b', '4153010674', '昆明理工大学', '昆明市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('814c949f-872e-5976-aa6a-42458fde34f9', '4153010676', '云南农业大学', '昆明市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('24cf59cc-0b1b-5b4b-9b97-691ad7cd95c1', '4153010677', '西南林业大学', '昆明市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('98451647-2a03-5dad-953a-0cbf1553a742', '4153010678', '昆明医科大学', '昆明市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c93eea41-3da9-5657-a3c9-fb0ab5dd7fe2', '4153010679', '大理大学', '大理白族自治州', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ac990e06-008c-5eca-b55d-4ee5dd53845b', '4153010680', '云南中医药大学', '昆明市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('74f3e441-e79f-5642-b965-22382dab3c2a', '4153010681', '云南师范大学', '昆明市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('127cc173-42cb-5bca-83cd-cba6c57815e4', '4153010683', '昭通学院', '昭通市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7dcec67a-30ce-5da3-8223-1308a8055421', '4153010684', '曲靖师范学院', '曲靖市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('bbc4996d-7cf2-56b7-a6c0-1fce0c00fd5c', '4153010685', '普洱学院', '普洱市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c11e05f5-64af-51cd-a902-077429c64eb6', '4153010686', '保山学院', '保山市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ca3acc0b-5edf-5b78-988d-72f8723859b5', '4153010687', '红河学院', '红河哈尼族彝族自治州', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e9e5ee18-d019-5c42-adc8-38eb1ec19af7', '4153010689', '云南财经大学', '昆明市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('8aa5dab6-c907-5836-8e4d-11ecea22c77c', '4153010690', '云南艺术学院', '昆明市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('acfe7be6-8e49-57f9-9d6d-b9d0838342e8', '4153010691', '云南民族大学', '昆明市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c4c19d07-cef7-5138-bb3a-6dc310af2278', '4153011390', '玉溪师范学院', '玉溪市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('4f006727-6b59-5beb-aef4-65201045de61', '4153011391', '楚雄师范学院', '楚雄彝族自治州', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b4dd5f36-c9df-51c7-ae87-24b4f57de386', '4153011392', '云南警官学院', '昆明市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('cc0e448b-99f7-5c2a-9b54-c335e69e9cfd', '4153011393', '昆明学院', '昆明市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('6b14a2b9-e03d-5dfe-b2e0-a617b6c33a5f', '4153011556', '文山学院', '文山壮族苗族自治州', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1b005292-4c85-5822-9488-91584991aa07', '4153012560', '云南经济管理学院', '昆明市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('902177d4-8d6f-57ac-b771-2c81e450eaf4', '4153013326', '滇池学院', '昆明市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('be7ec8d1-7010-5898-ab61-cb8cf462935d', '4153013328', '丽江文化旅游学院', '丽江市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('fb80b287-ee6e-59bc-a3d8-fb54faff8324', '4153013329', '昆明理工大学津桥学院', '昆明市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d38bdea6-c379-58f4-b024-dcacdcd17026', '4153013330', '昆明城市学院', '昆明市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ab449b7f-1168-5bd9-a161-c633a79bd197', '4153013331', '昆明文理学院', '昆明市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('39ccd582-3b2a-57bb-8a65-e77bde2e20a9', '4153013332', '昆明医科大学海源学院', '昆明市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('bf8d9b3e-6238-5298-858b-ea665071ae8b', '4153013333', '昆明传媒学院', '昆明市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('44194e9b-a0bd-5666-9d6d-757dd6a27423', '4153013909', '云南工商学院', '昆明市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('4cd111b0-a40a-55bd-96a7-366933655f15', '4153014092', '滇西科技师范学院', '临沧市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('04f1a9cd-6901-535a-8041-969a576f9ac7', '4153014623', '滇西应用技术大学', '大理白族自治州', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a13cf0a9-b3d3-5419-bee0-62f5e7705492', '4153014015', '丽江师范学院', '丽江市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('796ee661-3bb1-5c7a-97de-6aca0a640b6b', '4153014016', '德宏师范学院', '德宏傣族景颇族自治州', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c63ef0ac-68bb-5ac0-9fb3-1a422cc74b52', '4153014012', '曲靖健康医学院', '曲靖市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a88e677a-a415-5677-817a-95440e746807', '4153011557', '昆明冶金职业大学', '昆明市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('0a77ad43-2857-5e01-988e-fea68f50a07d', '4153014212', '昆明科技职业大学', '昆明市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('624c5397-44b5-5b91-aab6-f7405cbab78e', '4153012357', '云南交通职业技术大学', '昆明市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e95387c0-b2a3-53f4-8dd0-cee98756c7aa', '4153012349', '云南国土资源职业学院', '昆明市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('35c5ec87-6c74-5de5-bd80-2ba439ca35a9', '4153012393', '昆明工业职业技术学院', '昆明市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('002b46be-8fcd-54ac-afd3-1454d4382a38', '4153012555', '云南农业职业技术学院', '昆明市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ae491110-25af-5b2b-8152-fe59e44f65b4', '4153012556', '云南司法警官职业学院', '昆明市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a627b6e5-8b66-5b7b-92c4-d84b293ce793', '4153012558', '云南文化艺术职业学院', '昆明市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('33fb295c-a8f6-5361-abaa-c17dacbb8026', '4153012559', '云南体育运动职业技术学院', '昆明市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f05d70c3-f243-5a32-bfab-54ac364c3dfa', '4153012825', '云南科技信息职业学院', '昆明市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('28ad0541-afbf-5603-b218-045d56b3895d', '4153012826', '西双版纳职业技术学院', '西双版纳傣族自治州', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('6aec9c09-59ad-5800-afe4-c100603d0e1c', '4153012851', '昆明艺术职业学院', '昆明市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('98ccd804-ab5d-561f-bc89-aaac9b1b8ebd', '4153012971', '玉溪农业职业技术学院', '玉溪市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('48d220e2-e779-5611-ad3b-bb894ab1d1b1', '4153013136', '云南能源职业技术学院', '曲靖市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b0448848-622a-5e22-977e-7091a2260e3c', '4153013756', '云南国防工业职业技术学院', '昆明市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('72d7e241-3b8e-5ac8-a3ed-38e4a9e1bd42', '4153013757', '云南机电职业技术学院', '昆明市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('902025b3-5ed4-5d91-a363-88f66824229f', '4153013758', '云南林业职业技术学院', '昆明市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('581fc71c-b157-5a06-a293-a0c5960f40ee', '4153013759', '云南城市建设职业学院', '昆明市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('5c3a65c9-8bd4-52d3-9e24-03f4a53a5a05', '4153013761', '云南工程职业学院', '昆明市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('da9f5c75-2eab-5009-887e-8c201f58e7df', '4153014013', '楚雄医药高等专科学校', '楚雄彝族自治州', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('4938c1d3-d1d9-5c12-a9bf-1e6bb2fa400a', '4153014014', '保山中医药高等专科学校', '保山市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('adab79f0-05a8-5f4a-a7be-944c45436ae0', '4153014032', '云南新兴职业学院', '昆明市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c9666fc3-b5bf-5cda-8359-2f57f6cce597', '4153014130', '云南锡业职业技术学院', '红河哈尼族彝族自治州', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f03cc411-27f3-57a9-bc5f-a0819c840d5b', '4153014239', '云南三鑫职业技术学院', '文山壮族苗族自治州', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a4121e3e-f31b-51df-a9da-cd32fe3402e6', '4153014253', '德宏职业学院', '德宏傣族景颇族自治州', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('77904ca5-ca37-5445-b031-e08d975d6d4d', '4153014317', '云南商务职业学院', '昆明市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('2994b3a4-6e85-54f8-84d6-49ba9ff087eb', '4153014372', '昆明卫生职业学院', '昆明市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a32165ff-b501-5676-a7d4-db8ca0ddbec7', '4153014373', '云南现代职业技术学院', '楚雄彝族自治州', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ac186db9-bf98-5f20-8e69-0c4ec933eb38', '4153014381', '云南旅游职业学院', '昆明市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('848ff5a8-cf3f-5e8a-9974-96022dd4be2f', '4153014413', '红河卫生职业学院', '红河哈尼族彝族自治州', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('eb034887-0b1b-571c-bb52-db3dbe6fcfdb', '4153014415', '云南外事外语职业学院', '昆明市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c29ebb27-1930-58e4-840e-293c0ff29adb', '4153014487', '大理农林职业技术学院', '大理白族自治州', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('2edea891-724f-515c-9c6f-b9c78f1e7b37', '4153014534', '公安消防部队高等专科学校', '昆明市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('eb1cc74e-d7f8-56d4-aba5-b33a9d549d59', '4153014550', '云南财经职业学院', '昆明市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d7c9a04c-27e7-5f15-96b6-7df4a5d76b97', '4153014581', '昆明铁道职业技术学院', '昆明市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('40902945-86b4-59fd-9774-db7acd54b3f5', '4153014582', '昭通卫生职业学院', '昭通市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('2879435d-9799-53a1-b876-bea5d777d5b7', '4153014583', '大理护理职业学院', '大理白族自治州', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('052e8675-ee4f-5ca6-a4d3-5eaac125c2a7', '4153014584', '云南水利水电职业学院', '昆明市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a0fcfaf5-6d3d-55bd-9233-776fa810b0ea', '4153014618', '云南轻纺职业学院', '昆明市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('2d2639bb-a38d-5a37-94c1-9fc7e8479d92', '4153014619', '云南特殊教育职业学院', '昆明市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('709bf822-b85d-557e-b9be-026ecbadb0c8', '4153014620', '云南工贸职业技术学院', '昆明市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('60cac9ce-3eaf-517c-a740-0cc9bad60bbc', '4153014631', '昆明幼儿师范高等专科学校', '昆明市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('920d0d24-d8e8-59cb-a9ca-3485ded6579c', '4153014649', '云南医药健康职业学院', '昆明市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('047af488-1e58-5d63-a79d-1eb6b1fbd76e', '4153014675', '云南理工职业学院', '昆明市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('0bc045eb-fd75-508f-948b-3dd12fc78b95', '4153014676', '曲靖职业技术学院', '曲靖市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('00c2f523-ee8a-5e04-b88b-ddfb12740c03', '4153014736', '红河职业技术学院', '红河哈尼族彝族自治州', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('6824526f-6bf4-57da-aac3-689ab5a24baa', '4153014782', '玉溪职业技术学院', '玉溪市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d53e80f2-3cf4-5975-9e54-7ebf5d769cda', '4153014783', '保山职业学院', '保山市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f4bb8e96-62dd-5611-999c-dde45fd82f6c', '4153014784', '昭通职业学院', '昭通市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('2850c150-307b-5dee-bf92-f890ae0c8c11', '4153014801', '文山职业技术学院', '文山壮族苗族自治州', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b6074057-21ac-5aec-9212-8c0123d4be8e', '4153014802', '丽江职业技术学院', '丽江市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c7511333-b4b1-5c74-b04a-e6e498bee629', '4153014803', '香格里拉职业学院', '迪庆藏族自治州', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b0104539-c9a0-5c15-82e1-74faf3ded77e', '4153014873', '怒江职业技术学院', '怒江傈僳族自治州', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('27246c1c-9c50-57f0-9e7f-2d2460999333', '4153014874', '临沧职业学院', '临沧市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('cf0a5165-bdf8-5e5b-b0f2-bddeed256765', '4153014875', '云南工业信息职业学院', '曲靖市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('25c75199-5142-5fa3-9a35-635233477731', '4153014939', '昆明航空职业学院', '昆明市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('13388cb8-ead5-5c3e-89a2-fe9f31bb4083', '4154010693', '西藏农牧大学', '林芝市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('bf107bfb-86ec-5f0c-879d-3c4b079b6f0b', '4154010694', '西藏大学', '拉萨市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('00f8b457-d4fd-5040-8bda-aacee7e0ff80', '4154010695', '西藏民族大学', '咸阳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('4eed9dfc-9561-551f-b81c-cbeeb2d12732', '4154010696', '西藏藏医药大学', '拉萨市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ec8b06cb-2a1d-50af-ae40-c15fa79eaf38', '4154010692', '西藏警官高等专科学校', '拉萨市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ce0e60c9-0b53-548c-9cf6-d591a7c60710', '4154012481', '拉萨师范学院', '拉萨市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f27ff5eb-b37f-539e-a116-2ea034cf35ba', '4154014085', '西藏职业技术学院', '拉萨市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('89416400-347e-5ebe-a95b-e7461c3858c7', '4154014940', '日喀则职业技术学院', '日喀则市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('16c1c6a9-e70b-56e3-ae61-13f0d338e2fa', '4161010697', '西北大学', '西安市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('432d1204-0107-534f-b7d6-48d8379f4736', '4161010698', '西安交通大学', '西安市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('721b1bee-6894-5b74-ab91-fbac5055c0fc', '4161010699', '西北工业大学', '西安市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1caa5fd1-7332-5eca-a10a-5ea6f568e22d', '4161010700', '西安理工大学', '西安市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('19b433dd-02dc-5915-80aa-52e98490f214', '4161010701', '西安电子科技大学', '西安市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f013f94d-9526-5cff-a1c8-501ff8120cd8', '4161010702', '西安工业大学', '西安市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b9ac7531-3e72-5051-9a15-aaedcb7a2516', '4161010703', '西安建筑科技大学', '西安市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('3bb2257f-68cb-5b91-acd9-d5ab21c12fdb', '4161010704', '西安科技大学', '西安市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('de202284-42d1-5cce-9ca1-f471ba0ea391', '4161010705', '西安石油大学', '西安市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('57e10054-0e7e-5ad8-8a03-086d0123fbab', '4161010708', '陕西科技大学', '西安市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c53f0bfb-3049-50ac-9afb-3d4cd7cb13dd', '4161010709', '西安工程大学', '西安市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('507cdc4c-b96c-5339-a704-4002d62b74be', '4161010710', '长安大学', '西安市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('39f3e924-b64b-59b6-a971-f3897c577bbb', '4161010712', '西北农林科技大学', '咸阳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('032fda73-ea45-5392-8149-6c8ec3fab62f', '4161010716', '陕西中医药大学', '咸阳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('09032079-c996-58b5-8d25-6ed15ba1fb17', '4161010718', '陕西师范大学', '西安市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('9b7940b6-135a-5dce-8502-f4820cccb5d7', '4161010719', '延安大学', '延安市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('8ab023c1-9e69-567d-abad-744c18e1d102', '4161010720', '陕西理工大学', '汉中市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('69a48110-7e7e-5ba5-8c4b-ab74726d47d8', '4161010721', '宝鸡文理学院', '宝鸡市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('54ba8838-4847-56c9-a3cd-55cdd10926a6', '4161010722', '咸阳师范学院', '咸阳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1de8abce-7e0b-5a3c-961e-95dfb15c2dd1', '4161010723', '渭南师范学院', '渭南市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f6c68644-bb0d-5967-a4ba-2f63ad33c70a', '4161010724', '西安外国语大学', '西安市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d4365281-5387-5387-9d97-c0bc957a8431', '4161010726', '西北政法大学', '西安市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('809ac389-e03c-5800-8c61-61d3f5de6374', '4161010727', '西安体育学院', '西安市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f62cdb3f-c99c-5a2f-84fa-c0168deaff45', '4161010728', '西安音乐学院', '西安市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f8dc3e1f-d114-5a1c-9ba9-8618ad0ff204', '4161010729', '西安美术学院', '西安市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1d181b7f-735b-5ec9-a4e4-132f56ea881c', '4161011080', '西安文理学院', '西安市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ea41963d-adb4-5124-b021-e961b1268755', '4161011395', '榆林大学', '榆林市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('bcb374bf-ac0e-51bc-b8f2-e3fea97f746b', '4161011396', '商洛学院', '商洛市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('74327661-6d3a-5a08-969c-5066922324e3', '4161011397', '安康学院', '安康市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7d14505c-d6c3-5201-9860-ed4e8a63bced', '4161011400', '西安培华学院', '西安市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('8b4ecc3e-09df-5ec9-b09f-6bc5ca7c2f28', '4161011560', '西安财经大学', '西安市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('4edc3333-2dd8-57c8-9d93-233d320bf7dc', '4161011664', '西安邮电大学', '西安市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('18b4bc56-5c96-5db2-8b46-5c00ac4608de', '4161011736', '西安航空学院', '西安市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f77cc0e3-4ffb-51a9-b3c8-4a55fd6f992e', '4161011840', '西安医学院', '西安市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('973124ab-1142-5991-bf65-604a97e45baa', '4161012712', '西安欧亚学院', '西安市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('181e1571-03bd-590f-9e25-0488024f1289', '4161012713', '西安外事学院', '西安市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e5476b5e-d9d1-5506-99d0-ad9d42cd57de', '4161012714', '西安翻译学院', '西安市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('8c9d3405-4b3a-5f09-bf38-fbe95de96fda', '4161012715', '西京学院', '西安市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('be20fcfb-2821-59bb-8667-63899b766c57', '4161013121', '西安思源学院', '西安市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('0d097518-5fb8-527b-b4e2-9fb80e8a9613', '4161013123', '陕西国际商贸学院', '咸阳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('aa465b2b-25e6-54b0-b74c-cbb07d55135f', '4161013125', '陕西服装工程学院', '咸阳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f2728d5c-61c6-585d-a48e-2f823bf1445a', '4161013569', '西安交通工程学院', '西安市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c943ecb7-6049-5d2b-ad3e-66ea4e099489', '4161013677', '西安交通大学城市学院', '西安市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('bc1a143d-8ba6-5b0e-a743-6daeca8794f2', '4161013678', '西北大学现代学院', '西安市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('fd4b2567-490a-59cb-8e86-cd84e5de02df', '4161013679', '西安建筑科技大学华清学院', '西安市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a1be0f38-3936-59b5-b393-9312023e2a02', '4161013680', '西安财经大学行知学院', '西安市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('8e03e600-8e66-54e3-a3a9-ea9183308b41', '4161013681', '陕西科技大学镐京学院', '咸阳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('68b1a5cb-4fce-57e9-a219-6c2ec696850f', '4161013682', '西安工商学院', '西安市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f9d3267f-a5a7-5962-96ea-7deb2e3258b6', '4161013683', '延安大学西安创新学院', '西安市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('395e4054-e95e-557d-86a4-a51784de0da7', '4161013685', '西安电子科技大学长安学院', '西安市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09');
INSERT INTO public.institutions (id, moe_institution_code, name, province, education_level, category, source, source_version, created_at, updated_at) VALUES
	('022e612d-0c08-5480-ae97-eb6b36b628d3', '4161013738', '西安汽车职业大学', '西安市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('484e6a9a-657b-5835-bab8-c9b763d695b8', '4161013894', '西安明德理工学院', '西安市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('0b4e79ea-39df-5147-a171-bc4b8caeac9c', '4161014030', '西安信息职业大学', '西安市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('65e9926e-7b17-57f6-915b-c14840e2a688', '4161014034', '长安大学兴华学院', '西安市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('9bec836f-2c73-57e4-87a8-c7fc75357a7e', '4161014041', '西安理工大学高科学院', '西安市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('0e1a34b2-845e-5256-a6c6-c3c0050939c3', '4161014042', '西安科技大学高新学院', '西安市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1d11fa56-fdd6-54f5-b901-883b52ea21f2', '4161014390', '陕西学前师范学院', '西安市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('11a303fc-0125-595c-b7b1-1412a9619156', '4161013819', '陕西警察学院', '西安市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e18b472b-1a91-5d97-83b7-9c905122b8e9', '4161010966', '陕西农林职业技术大学', '咸阳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1eb63d5d-ade3-50af-adb7-47fbcee65256', '4161010828', '陕西工业职业技术大学', '咸阳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('94cfce02-c3dd-578b-82d9-414d1bfd76e9', '4161014945', '西安戏剧学院', '西安市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1b6b3139-18b2-52a2-91a5-f01410bb5a84', '4161011826', '西安电力高等专科学校', '西安市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a17ca14d-5294-51d7-8e2a-1129fcfbb27b', '4161012510', '陕西能源职业技术学院', '咸阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e03ba0e2-a5d8-5cf8-8b0d-8e2486628876', '4161012827', '陕西国防工业职业技术学院', '西安市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1bf276ea-6c9f-5327-b42f-df4875442e46', '4161012828', '西安航空职业技术学院', '西安市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('6f101e95-74e9-5da8-8358-c6b677af15c6', '4161012829', '陕西财经职业技术学院', '咸阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a9914930-7b53-58fb-85da-dff467b25a64', '4161012830', '陕西交通职业技术学院', '西安市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('063ff73d-d2ca-5c34-b0f9-b08f6ae54ffc', '4161012831', '陕西职业技术学院', '西安市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d30c232f-00ee-5824-a4a5-fa3ddaaca88e', '4161013122', '西安高新科技职业学院', '西安市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a8bb521b-5005-525f-bba4-d1d81ee0368d', '4161013124', '西安城市建设职业学院', '西安市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d1f6c6ae-f23d-56e6-a0bc-c77889fd1e4f', '4161013566', '陕西铁路工程职业技术学院', '渭南市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ea4d1db5-2f30-53d8-a414-c29fe8ddc62f', '4161013567', '宝鸡职业技术学院', '宝鸡市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d863ab0b-6328-567f-a1bb-6e07a8fe45dd', '4161013568', '陕西航空职业技术学院', '汉中市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('46ff88c8-3270-5705-9fc0-d5c4e72cf534', '4161013570', '陕西电子信息职业技术学院', '西安市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('2f821093-efe0-5362-a4ee-6d01da7744aa', '4161013736', '陕西邮电职业技术学院', '咸阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('2fbcb878-4b66-58d6-a380-5162350cbbb5', '4161013737', '西安海棠职业学院', '西安市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7c3f20f2-d303-560b-ab7a-2154c8ca2c85', '4161013739', '西安健康工程职业学院', '西安市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7fcb2a12-8264-5ab0-bc2b-5b9dbda289a0', '4161013932', '陕西经济管理职业技术学院', '西安市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('24e82ea1-1c52-54bd-a992-fc73122fb07f', '4161013945', '西安铁路职业技术学院', '西安市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f569b205-0833-57a5-a53a-97863ba68fa0', '4161013946', '咸阳职业技术学院', '咸阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('670749b9-4eaf-5cfe-9f96-2afd105dfe3d', '4161013947', '西安职业技术学院', '西安市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('34d944bc-bc0f-5a08-a42e-0f3956b19cf5', '4161013948', '商洛职业技术学院', '商洛市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('2db74282-326c-5b41-ac09-8a629862f8a6', '4161013949', '汉中职业技术学院', '汉中市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('9c7b40b0-343d-5374-97b9-a39a9af63981', '4161013950', '延安职业技术学院', '延安市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('6fffb2e9-1e1a-52d1-8b5e-9f4227078409', '4161013951', '渭南职业技术学院', '渭南市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a8dcbf6f-dbdd-5ff0-880f-f854151c1235', '4161013952', '安康职业技术学院', '安康市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('220182c7-f433-5c1f-90c2-395e84144817', '4161013953', '铜川职业技术学院', '铜川市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('73cf6195-321b-5831-b81f-0ed9530afed7', '4161014028', '陕西青年职业学院', '西安市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7c1d92be-2167-5f1e-91d4-055d6b9ed0da', '4161014029', '陕西工商职业学院', '西安市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ad26ea45-c73f-5bc9-b776-fb1d2412c684', '4161014031', '陕西旅游烹饪职业学院', '西安市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('11ba347d-49e2-5efa-8bbc-06b28bf10499', '4161014222', '西安医学高等专科学校', '西安市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('26a84d94-91a2-5156-9f9f-3b0f85e87df1', '4161014318', '榆林职业技术学院', '榆林市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ef727cae-7c4e-51b5-ab83-50f0b27efdce', '4161014488', '陕西艺术职业学院', '西安市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d721ec9e-c98d-5db8-a861-42d207b7126e', '4161014650', '神木职业技术学院', '榆林市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('89e1cdba-896f-5ff7-9bf4-a72016ee3506', '4161014651', '宝鸡三和职业学院', '宝鸡市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a4db0232-bbb3-5a85-8e7f-3eaf6e71568b', '4161014737', '榆林能源科技职业学院', '榆林市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b25c6290-4098-5c4b-9e57-e750ddb8d40f', '4161014770', '宝鸡中北职业学院', '宝鸡市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('20bdbffa-e3b0-57c9-879c-7e320f08ee55', '4261050084', '陕西机电职业技术学院', '宝鸡市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b5d0fd3a-a91e-53f2-ab9d-4114c7a9de67', '4162010730', '兰州大学', '兰州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('245aafd6-293e-5b0c-b4ac-d8536034501b', '4162010731', '兰州理工大学', '兰州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('292af149-a46c-5c7d-a1d9-7a1a2f130f06', '4162010732', '兰州交通大学', '兰州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('5a383508-19cd-54e0-8632-048df7a4c28e', '4162010733', '甘肃农业大学', '兰州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('fdbd2c74-c068-5716-829c-2a15cf065893', '4162010735', '甘肃中医药大学', '兰州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('6fc10ce9-7920-5552-bba6-fbe8d68952bb', '4162010736', '西北师范大学', '兰州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('6bb78ed4-6bd5-5e78-81c1-df9711d77681', '4162010737', '兰州城市学院', '兰州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e43428b3-f075-5db5-8886-2332169b559d', '4162010738', '陇东学院', '庆阳市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('9f5e3d8b-a6c3-5810-b419-badb0d813cac', '4162010739', '天水师范大学', '天水市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('174d33cf-be51-54fc-baac-4158b3e169cf', '4162010740', '河西学院', '张掖市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('77ff33d6-9263-5c27-80c3-ad05472add31', '4162010741', '兰州财经大学', '兰州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d1f40e0e-7653-5909-b669-51903dc3c43a', '4162010742', '西北民族大学', '兰州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('5b2506c2-52a5-56f1-b852-ac5ca84be3fa', '4162011406', '甘肃政法大学', '兰州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e6015f6c-27e3-5188-8c8b-3d75b32de778', '4162011561', '甘肃民族师范学院', '甘南藏族自治州', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('85a9fa0b-7ea4-5e17-a312-9b2fe24be3eb', '4162011562', '兰州文理学院', '兰州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e6ca21ba-f8d2-5feb-9dfa-473a7fc39730', '4162011805', '甘肃医学院', '平凉市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c932b64d-62d9-5cb1-bec2-436cb9861528', '4162011807', '兰州工业学院', '兰州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ccf4fd7f-a6df-5704-9c57-dea9b1aaf5b1', '4162016209', '兰州石化职业技术大学', '兰州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7fcdc37a-5bc3-593c-bf06-ae193de70b25', '4162013511', '兰州工商学院', '兰州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1f361981-04dc-56dc-b210-2af9cf626c08', '4162016208', '兰州资源环境职业技术大学', '兰州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ba4c4f75-c5fb-5244-a247-77220fbe83b6', '4162013514', '兰州博文科技学院', '兰州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7070300f-6adb-528f-8bfc-dbe1d817df6b', '4162013515', '兰州信息科技学院', '兰州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('66de3537-9872-502f-afd3-0785329594f4', '4162011806', '陇南师范学院', '陇南市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('30b3895c-9023-533f-a244-15842e20e61c', '4162012834', '甘肃警察学院', '兰州市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e34d8b31-2ad4-5e93-96a0-82944d6bd12d', '4162012835', '甘肃林业职业技术大学', '天水市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('338c2acc-2a28-5112-9d36-16ca86c0af7f', '4162012539', '酒泉职业技术大学', '酒泉市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('0b38b292-dead-57d8-a99b-168f6efe7e34', '4162012836', '甘肃工业职业技术大学', '天水市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f349cc1a-e366-5d88-a064-c83b7133593e', '4162013518', '武威职业技术大学', '武威市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ef965393-a508-5f76-8c97-e33479a1e6d7', '4162011808', '定西师范高等专科学校', '定西市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('2557482b-4fd3-58a0-b567-aa3d85918815', '4162012511', '甘肃建筑职业技术学院', '兰州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ede49fc7-ec98-5aaa-967c-af12e5c6c537', '4162012832', '兰州外语职业学院', '兰州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('862180a5-b82b-59b4-b6ba-d9dc5df32ef2', '4162012833', '兰州职业技术学院', '兰州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f560b322-4ccf-5c11-b0e4-c4dbed02c45a', '4162013519', '甘肃交通职业技术学院', '兰州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('20ed7602-9236-5421-8525-9deb66cbb799', '4162013954', '甘肃农业职业技术学院', '兰州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e26065aa-adef-5fec-9e42-d57a222f2408', '4162013955', '甘肃畜牧工程职业技术学院', '武威市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('3984b14d-6d81-513f-aae0-82f70531b90a', '4162014131', '甘肃钢铁职业技术学院', '嘉峪关市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('438132a5-78fe-5883-849f-54c0f7ab0a1e', '4162014375', '甘肃有色冶金职业技术学院', '金昌市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('142f024b-1a33-5d7d-9864-02c732bb3c87', '4162014376', '白银矿冶职业技术学院', '白银市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('9625fcad-5d08-5ae2-bbaa-aca1a78aa5d6', '4162014517', '甘肃卫生职业学院', '兰州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b1d50518-ad96-51c1-8327-f9422a0ff48f', '4162014518', '兰州科技职业学院', '兰州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('78f0b752-7d15-51ff-bd20-c240e3dbd757', '4162014551', '庆阳职业技术学院', '庆阳市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('3d84a07b-3eb8-5be3-8ea1-30a2a77c1aee', '4162014552', '临夏现代职业学院', '临夏州', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1d4a1ac2-57ea-5302-8c09-5386c05662ef', '4162014594', '兰州现代职业学院', '兰州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('2f27cd6f-bb2d-54b1-a702-fc729e372015', '4162014595', '平凉职业技术学院', '平凉市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('53db062a-7029-5c93-82ea-248a723b9aef', '4162014738', '培黎职业学院', '张掖市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('9e86c3ff-0e36-55a3-9b39-30c2d644ba37', '4162014771', '兰州航空职业技术学院', '兰州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('10f3be1a-1b29-5ea3-bc18-008998c09456', '4162014772', '白银希望职业技术学院', '白银市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d517ccd5-316b-5ef2-95c3-5d5ca4e651da', '4262051378', '甘肃财贸职业学院', '兰州市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('3aa88ad7-be68-592f-9dde-c07724f9c1b1', '4162014823', '定西职业技术学院', '定西市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('5817a75b-8df6-5fec-a990-3c0c99a25c13', '4163010743', '青海大学', '西宁市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('74126388-396f-5be3-bede-7d979d16e8ee', '4163010746', '青海师范大学', '西宁市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d76992da-6b19-51b5-8de0-319f2f79ebcf', '4163010748', '青海民族大学', '西宁市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('49e1f56b-e88e-5c9f-a637-cf93763c5ef7', '4163013674', '青海大学昆仑学院', '西宁市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('80dc97f8-6b03-54c7-82c6-d1915db92d8f', '4163014881', '青海理工学院', '西宁市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b0e80611-43dd-50f8-8af3-e22d815d110a', '4163012973', '青海职业技术大学', '西宁市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('df505446-5f0a-546a-9e34-e4ea896f01a8', '4163012562', '青海卫生职业技术学院', '西宁市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('aaa31ab4-b31d-5bd1-b20d-4011edf56728', '4163012852', '青海警官职业学院', '西宁市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('70200409-aa83-5b20-9de3-c04508ad7414', '4163012972', '青海农牧科技职业学院', '西宁市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('3e84164f-b504-5ec8-8d4d-3a9e1835b702', '4163012974', '青海建筑职业技术学院', '西宁市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('8610ab11-be05-5235-af8c-6d68541e2f15', '4163014519', '西宁城市职业技术学院', '西宁市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('53ed4a3c-2bd4-5a6e-8451-4c91a42013a5', '4163014520', '青海高等职业技术学院', '海东市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('177fa5f8-5bc6-576e-adc0-de370887339c', '4163014521', '青海柴达木职业技术学院', '海西蒙古族藏族自治州', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7270b0dc-d4a0-54f9-81db-cfcd02b02e16', '4164010749', '宁夏大学', '银川市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a7cbd04a-4c8f-5c09-943a-98c55438bc6a', '4164010752', '宁夏医科大学', '银川市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1fccd4ac-cc09-502f-b391-d8a2585e93e1', '4164010753', '宁夏师范大学', '固原市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7b3f0556-82c4-5bf7-bac5-339e98a4a8b9', '4164011407', '北方民族大学', '银川市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('3c8f7353-ee80-58d2-b77e-abce37325adb', '4164012544', '宁夏理工学院', '石嘴山市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('868ee8f8-3231-5341-b2ff-210d8ed101b3', '4164013325', '宁夏大学新华学院', '银川市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('2bdf0829-cdb7-501e-9f7e-2261503dd87e', '4164013820', '银川能源学院', '银川市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d1569bb4-79df-50eb-a03e-e78e78f21dfc', '4164014200', '银川科技学院', '银川市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c5f985e2-deac-5fa0-9c7d-bd49b0045348', '4164013086', '宁夏职业技术大学', '银川市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('74227f18-b087-5931-b344-e6611ae032b3', '4164013087', '宁夏工商职业技术大学', '银川市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d04446f9-7ac9-5d63-a10d-f3d79ca2e612', '4164014986', '宁夏应用技术学院', '石嘴山市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('13c77c7f-958e-5018-af03-e8939f280a65', '4164012716', '宁夏民族职业技术学院', '吴忠市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7f64f640-7022-5add-8143-267b29e3ef88', '4164012837', '宁夏工业职业学院', '银川市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ead536af-7749-5787-85d9-64b80784be71', '4164013088', '宁夏财经职业技术学院', '银川市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b4214d60-ccb5-5b8c-b7fc-9fbee83466be', '4164013089', '宁夏警官职业学院', '银川市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('418ebc9c-c14e-55b9-908c-9e4b4570f64b', '4164013151', '宁夏建设职业技术学院', '银川市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f1546393-220c-584e-b006-cf1b4638a7c8', '4164014377', '宁夏葡萄酒与防沙治沙职业技术学院', '银川市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('382fe95d-d098-5cff-aa50-bb184d2511e2', '4164014498', '宁夏幼儿师范高等专科学校', '银川市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('cd0f4e79-8e84-5370-9f13-e36d04b739f2', '4164014522', '宁夏艺术职业学院', '银川市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c7df6c29-a654-522f-bebc-156348a02273', '4164014624', '宁夏体育职业学院', '银川市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e7fcd699-0038-51b7-b418-9c8d7786c8ee', '4164014739', '石嘴山工贸职业技术学院', '石嘴山市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f4f35625-9054-50cf-a056-2ea6d2afe11c', '4164014804', '宁夏卫生健康职业技术学院', '石嘴山市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('23124d15-0812-51d1-a701-fda06372ff4b', '4164014847', '宁夏交通职业技术学院', '银川市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('2f6cfd05-444e-56b8-8255-79887ea89606', '4164014976', '固原农林职业技术学院', '固原市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('5957dc62-4969-5179-bb38-1de636d723d4', '4165010755', '新疆大学', '乌鲁木齐市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1848232a-4459-50b2-a962-28243e234999', '4165010757', '塔里木大学', '阿拉尔市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('242e428c-f48d-5988-a354-447e74896ac0', '4165010758', '新疆农业大学', '乌鲁木齐市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('91c989d1-90ed-5f4d-9446-cc96c43181cc', '4165010759', '石河子大学', '石河子市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('18b9534e-9cf6-5a63-9f63-7773158fb1f7', '4165010760', '新疆医科大学', '乌鲁木齐市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e4c6b6ca-022c-543c-9530-6789ce3aa1ae', '4165010762', '新疆师范大学', '乌鲁木齐市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d5facd03-a32b-5285-9e2b-c34c72095826', '4165010763', '喀什大学', '喀什地区', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('93b9189c-ee29-56c1-afc2-7e7da58d9e6a', '4165010764', '伊犁师范大学', '伊犁哈萨克自治州', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c85448f5-7183-539a-8d3c-2eeb396cc1a2', '4165010766', '新疆财经大学', '乌鲁木齐市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('5ca3a609-52d6-51c8-a3a9-2d8cb3dbc13f', '4165010768', '新疆艺术学院', '乌鲁木齐市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('9aafb328-4f08-5d7b-aca9-bf1e4b908675', '4165010994', '新疆工程学院', '乌鲁木齐市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('52fbaff9-e4c7-51c3-bd17-459c421fb8d9', '4165010997', '昌吉学院', '昌吉回族自治州', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f349375f-7839-5160-9454-0cd336766d3a', '4165012734', '新疆警察学院', '乌鲁木齐市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('76aceed9-6876-5b01-a5a2-903c331ad051', '4165013558', '新疆理工学院', '阿克苏地区', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('bf396baa-fac9-5f75-8743-f30ed9f6a3cb', '4165013559', '新疆农业大学科学技术学院', '乌鲁木齐市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('43337508-e9df-5d00-af14-100ff478f7cc', '4165013560', '新疆第二医学院', '克拉玛依市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1de7b6db-33c3-5d95-a4e5-e762376bf09a', '4165013561', '新疆科技学院', '巴音郭楞蒙古自治州', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('dd436d4b-0dba-537a-9342-666c0623da6d', '4165013628', '新疆政法学院', '图木舒克市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('6355fdd4-872b-566f-8436-538bf7ad94b8', '4165013727', '新疆天山职业技术大学', '乌鲁木齐市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('882a729d-eded-57ad-bd65-92d042ad9ec9', '4165010765', '新疆和田学院', '和田地区', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f255e180-9b88-5948-a14f-6a75d8d3c736', '4165010995', '新疆农业职业技术大学', '昌吉回族自治州', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('758dc600-2555-5a45-a350-8046884b5bd0', '4165014897', '新疆工业学院', '和田地区', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d9452778-4337-5e79-b34f-da99c538c2a8', '4165011565', '乌鲁木齐职业大学', '乌鲁木齐市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f3983238-7e10-5398-abc5-681d8234aa77', '4165013926', '新疆交通职业技术大学', '乌鲁木齐市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1c203380-2446-596d-9b1c-b9a57ecae3ec', '4165014946', '塔里木理工学院', '阿拉尔市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('3b466fff-11ad-5674-bfce-08cb19eab552', '4165014947', '新疆理工职业大学', '喀什地区', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('00c553f0-1ffc-5dec-a647-9011dbe499b3', '4165014523', '新疆工程职业大学', '铁门关市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('72e2db8f-4a91-557c-bd22-47bbe414fd94', '4165014987', '新疆昆仑科技学院', '喀什地区', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('fbd0cec8-df58-5a73-8a66-1dd76765a4de', '4165014489', '新疆能源铁道职业技术大学', '哈密市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('15b959eb-836a-55f2-9ec3-93e607333b18', '4165013956', '石河子职业技术大学', '石河子市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('0ba039fc-f48e-5bd5-b6b4-d4626428dc83', '4165012514', '新疆工业职业技术大学', '乌鲁木齐市', '本科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b37c842a-70da-5a67-86e8-1c4d591e248e', '4165012482', '克拉玛依职业技术学院', '克拉玛依市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('9c1bc5b5-93ca-5eca-b0e3-8abd6c47f8a6', '4165012513', '新疆机电职业技术学院', '乌鲁木齐市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('6dc0fec5-05d9-580b-a4b6-15ab673bddf5', '4165012570', '新疆能源职业技术学院', '乌鲁木齐市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('8932753a-a81f-5e1a-b11f-69949a4c3051', '4165012838', '昌吉职业技术学院', '昌吉回族自治州', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('0e27c6cc-e8fc-5875-b9d5-282fd25b7beb', '4165012975', '伊犁职业技术学院', '伊犁哈萨克自治州', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1787ee40-5ac3-53b5-a1d4-2e9a7b9365c9', '4165013093', '阿克苏职业技术学院', '阿克苏地区', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('9137386c-e42f-5c85-8e16-bba26bbd0177', '4165013094', '巴音郭楞职业技术学院', '巴音郭楞蒙古自治州', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('95c48e63-28a9-5bf0-8837-bd204992e836', '4165013562', '新疆建设职业技术学院', '乌鲁木齐市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('77ba8116-8f83-5d37-ac74-6e5b349bf733', '4165013726', '新疆现代职业技术学院', '乌鲁木齐市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('42395102-3ebc-5902-8660-4e75b599eb59', '4165014138', '新疆职业大学', '乌鲁木齐市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1dad5f7b-f6c1-5b70-a766-6514bacbebd0', '4165014416', '新疆体育职业技术学院', '乌鲁木齐市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('4c36d4ba-cdef-574d-aa52-29b6d4bfab74', '4165014417', '新疆应用职业技术学院', '伊犁哈萨克自治州', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ee199887-cda8-55bf-9436-7e47cd4348dd', '4165014421', '新疆师范高等专科学校', '乌鲁木齐市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('8112494e-a81b-5b10-9cca-934b7104ea1b', '4165014525', '新疆科技职业技术学院', '五家渠市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('8ad94ea5-3ae6-509c-a4ac-6f3c387180ef', '4165014585', '吐鲁番职业技术学院', '吐鲁番市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('be3776bf-fe8a-559b-b462-8d4590a61139', '4165014622', '博尔塔拉职业技术学院', '博尔塔拉蒙古自治州', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('6bb21f61-b629-5367-9df0-427cc9481217', '4165014652', '和田职业技术学院', '和田地区', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a8316a71-866e-5752-b7c3-aff53d042056', '4165014661', '石河子工程职业技术学院', '石河子市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1762df42-c758-5429-867d-48efe8a7ed40', '4165014677', '喀什职业技术学院', '喀什地区', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('6b314482-3a71-5a63-8972-8db01d8a338a', '4165014678', '克孜勒苏职业技术学院', '克孜勒苏柯尔克孜自治州', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e4931bc6-f5d4-52ba-84a8-c1ee5c234950', '4165014679', '新疆科信职业技术学院', '乌鲁木齐市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c4db071f-b636-587f-a65a-7f75abd682a5', '4165014680', '阿勒泰职业技术学院', '阿勒泰地区', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('5b76ddc8-6b10-5d4e-a86c-b9d692ef2be8', '4165014740', '塔城职业技术学院', '塔城地区', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1ed78c81-2106-549b-bd24-46726fdf13c0', '4165014741', '塔里木职业技术学院', '阿拉尔市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e386bc38-e6d1-53b9-93e1-916c5841c703', '4165014660', '铁门关职业技术学院', '铁门关市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('efab2258-cf69-5807-8fcd-27929807cb57', '4165014805', '新疆司法警官职业学院', '乌鲁木齐市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('efff9785-34eb-5ed1-98ce-47e9ee0bfdab', '4165014806', '阿克苏工业职业技术学院', '阿克苏地区', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('02f21410-bd0b-5153-a8e5-b6a4c304511e', '4165014824', '喀什理工职业技术学院', '喀什地区', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('6254f43d-6b2a-55fe-b076-6e7ecf2414a9', '4165014825', '图木舒克职业技术学院', '图木舒克市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('acaa3a4b-615c-598f-a0b8-6609671e24a4', '4165014826', '可克达拉职业技术学院', '可克达拉市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('cdb79731-2732-5348-8f7c-3676e0942dbf', '4165014827', '新星职业技术学院', '新星市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a935c3fd-57b7-556d-b8f9-42082595bbb9', '4165014828', '昆玉职业技术学院', '昆玉市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('175de6c4-adde-52e5-b025-6d129cd2c3ad', '4165014876', '乌鲁木齐职业技术学院', '乌鲁木齐市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('db5ece39-837e-523c-9207-96e6a9b43945', '4165014877', '双河职业技术学院', '双河市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7a28106c-5198-58b2-8efb-e1691033bfe3', '4165014941', '阜康职业技术学院', '昌吉回族自治州', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('bc1756cb-1ca8-56cc-9467-f432942872fa', '4165014977', '胡杨河职业技术学院', '胡杨河市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('6e79da2a-4242-5690-87dd-6952ec434646', '4165014978', '新疆石河子航空职业学院', '石河子市', '专科', '普通高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('55eb8702-55c7-522d-a62c-5fdbc9275828', '4211050001', '北京市海淀区职工大学', '北京市', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('256f19fe-b4d7-55dd-bc92-143ea5b72f61', '4211050002', '北京市东城区职工业余大学', '北京市', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e30456a8-37dd-5b96-874f-d5df4dc3a49a', '4211050004', '北京市崇文区职工大学', '北京市', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d32231bd-b67c-5593-851b-13fbdb090396', '4211050005', '北京宣武红旗业余大学', '北京市', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('69e08fd1-2ff3-5171-af9a-e9a6215d5c2d', '4211050006', '北京市石景山区业余大学', '北京市', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('663847e5-4f0f-5616-842a-90412a29ba13', '4211050007', '北京市朝阳区职工大学', '北京市', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('fb828e95-f1b2-5b2c-97e3-d1e44d8af29b', '4211050018', '北京医药职工大学', '北京市', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('0f9ddf59-d05a-5199-9dad-d4bba6295fc8', '4211050025', '北京市总工会职工大学', '北京市', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c3a3fd1c-f764-5caf-88b0-54b510ac5f24', '4211050038', '中央党校继续教育学院', '北京市', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('4c067b60-6845-5f5c-8022-871e9269ea3c', '4211050043', '中国记协职工新闻学院', '北京市', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7e65987c-0b63-56b7-99b8-f45d1fee8fb1', '4211050044', '中南海业余大学', '北京市', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b61ad29d-35d4-5bc7-bbbd-0f9d2c14711c', '4211050061', '北京教育学院', '北京市', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('5f414eaa-ab7d-5455-8a1a-76363fee295d', '4211051160', '北京开放大学', '北京市', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e0234df3-2def-5051-8299-41a50c7d0a62', '4211051161', '国家开放大学', '北京市', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c944aad5-a3f1-5ab2-b2b3-dd0f5c27833d', '4211051167', '民航管理干部学院', '北京市', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('0a11e840-8334-5042-b2b8-4f6d07916fb5', '4211051624', '北京市丰台区职工大学', '北京市', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1627f677-56e2-5bc7-9c33-3aaaf7bc6d3f', '4211051626', '北京市西城经济科学大学', '北京市', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a4663891-18c4-5963-9cce-88555c2b636d', '4211051630', '北京市农工商联合总公司职工大学', '北京市', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('8dd24675-e234-5695-8821-6d08c3f4fb93', '4211051643', '公安部管理干部学院', '北京市', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f9e73098-3d87-5209-9c4c-589b81f9e4b2', '4211051651', '国家法官学院', '北京市', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b7ca9cc2-ff61-5c36-ab39-fe8b176675aa', '4211051800', '华北电业联合职工大学', '北京市', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f2fb97e8-4bd1-5198-bb5c-7d79ee1767ff', '4211051837', '首都联合职工大学', '北京市', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('06d80e38-ec70-5179-923d-f74e4475b1ae', '4211051898', '国家检察官学院', '北京市', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('680d9def-fde5-5495-80f5-c329d9a9d993', '4212050063', '天津市和平区新华职工大学', '天津市', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('59522831-a785-5feb-b979-3db6cc6dc785', '4212050064', '天津市河西区职工大学', '天津市', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('4ea42b27-e440-576b-86be-474db83f13e6', '4212050065', '天津市河东区职工大学', '天津市', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('6e82f2ad-d06f-5fc5-a1b8-43b32d5f2e4c', '4212050066', '天津市红桥区职工大学', '天津市', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('99047a5e-07c4-5011-825c-6af9e3e0dbbd', '4212050068', '天津市南开区职工大学', '天津市', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b2fd1421-1768-5660-aca0-457ccbe37a35', '4212050070', '天津市建筑工程职工大学', '天津市', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('391cd5b4-1b7c-50b2-a35b-325698bb424c', '4212050073', '天津市职工经济技术大学', '天津市', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('443d0b05-c0fb-514a-aa98-39a7f804735b', '4212050095', '天津市渤海化工职工学院', '天津市', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('2d22f963-d34a-5e9d-89f9-1834ea2dcb7a', '4212051171', '天津开放大学', '天津市', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('61b8b3ef-f0e8-5a0c-ac25-1d814a871ae0', '4212051175', '天津市政法管理干部学院', '天津市', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('90ee692a-5b1d-5af0-b908-f9e7266acb87', '4212051176', '天津市工会管理干部学院', '天津市', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ab5895f0-f01e-57e8-a1a9-75ee94aa259f', '4212051659', '天津市房地产局职工大学', '天津市', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('55e4043e-eab3-50ba-885f-8e7a99ad2f20', '4213051177', '河北开放大学', '河北省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('5f392edc-619f-5f41-a911-0c522a0e1735', '4213051180', '石家庄职工大学', '河北省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c8ee0121-a42a-5b9d-aeda-7500333c5143', '4231051332', '海关管理干部学院', '河北省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d129d977-8f33-5611-a48a-158d58c85274', '4213051723', '河北管理干部学院', '河北省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e07e22fa-5792-57f3-b6e3-940a2c7a3646', '4213051802', '河北青年管理干部学院', '河北省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('583e90bb-444e-5a5b-bb0b-e91f10e88c03', '4214050162', '太原化学工业集团有限公司职工大学', '山西省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('675151f5-1ffc-5dc5-9db4-8d7de2f6d6c5', '4214050163', '山西机电职工学院', '山西省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('89edc0fc-9389-5944-9279-1f440f51eaba', '4214050164', '太原钢铁(集团)有限公司职工钢铁学院', '山西省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('98430968-6961-5e21-a780-44147f82fd26', '4214050167', '山西煤炭职工联合大学', '山西省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d3955b23-c415-5a5e-a293-ecdf9c616393', '4214050169', '山西兵器工业职工大学', '山西省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('6fafc874-f462-5e0f-a037-0d86cd42c065', '4214050175', '山西省职工工艺美术学院', '山西省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('34ae02ca-eb0e-5478-9196-831ab15b1e80', '4214051187', '山西开放大学', '山西省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('38d55fc9-701c-5fc2-9876-8b30b0e3456b', '4215050204', '包头市职工大学', '内蒙古自治区', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09');
INSERT INTO public.institutions (id, moe_institution_code, name, province, education_level, category, source, source_version, created_at, updated_at) VALUES
	('ad5790f9-1f87-5e3f-acb2-53645e11ca69', '4215051192', '内蒙古开放大学', '内蒙古自治区', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f4b96327-54eb-5361-98f0-494e4c97931c', '4221051087', '辽宁兵器工业职工大学', '辽宁省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('12ce50bf-3375-59dc-9262-29a00f4dc9c5', '4221051110', '大连工人大学', '辽宁省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('3fa872a5-5a90-5011-b4f0-b8a11f359d52', '4221051117', '空军第四职工大学', '辽宁省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('eff75f6b-7307-52e2-8173-c0d81c6041b9', '4221051118', '海军职工大学', '辽宁省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('517bc1a3-f87f-5c30-aca9-eb4215206798', '4221051120', '大连职工大学', '辽宁省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('be28a43e-36c2-5452-a4f5-c01b43e74ca2', '4221051125', '抚顺矿务局职工工学院', '辽宁省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('4b719380-b1ea-5565-99f9-628621d00698', '4221051126', '抚顺石油化工公司职工大学', '辽宁省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f7314b2c-f1c7-5da3-aca9-fe47a3c26044', '4221051138', '阜新矿务局职工大学', '辽宁省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('74f5c798-4737-53d4-94e2-8a83dc50e8f8', '4221051149', '大连市教育学院', '辽宁省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d539da3e-dcdd-5083-b126-417575cc1249', '4221051196', '辽宁开放大学', '辽宁省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('177a129e-c2bf-5dfb-86ab-accd8a439ba4', '4221051227', '阜新煤炭职工医学专科学校', '辽宁省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c058a935-7b41-5642-8087-a4974e82d156', '4221051695', '辽宁冶金职工大学', '辽宁省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('54f5d8d6-6e98-5dc9-9158-4037677a9444', '4221051842', '辽宁公安司法管理干部学院', '辽宁省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('6428637e-fa1e-5a0a-a3e5-65bcd1ba5c6f', '4221051843', '沈阳机械工业职工大学', '辽宁省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('26726226-e650-5be3-8e2f-fe9aa7382c62', '4221051845', '鞍山钢铁集团公司职工大学', '辽宁省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('8fb51bd7-42e6-5b44-a0dc-eba50ed942e2', '4221051848', '沈阳开放大学', '辽宁省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('00d62bcc-7bdb-5413-b769-8ce186b42912', '4221051849', '大连开放大学', '辽宁省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('6d7d50bf-b8e6-5c6a-bdb8-89384aacd1d2', '4222050226', '长春职工大学', '吉林省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('83f8996f-892c-5b84-98a0-d34381688c5b', '4222050229', '长春市建筑职工业余大学', '吉林省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('2d5e4adb-9467-54ef-a0f5-f8d888bbbd77', '4222050232', '长春职工医科大学', '吉林省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('3c2399e3-d29b-5585-8ea5-8928c073d013', '4222050234', '吉林市职工大学', '吉林省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('fc1c423f-a557-52b2-b42e-776280079bd5', '4222050236', '吉林化学工业公司职工大学', '吉林省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('0236d28c-e320-55dd-bb76-1dc26e343da3', '4222050242', '通化市职工大学', '吉林省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('889b4f26-74cf-5e4f-ad31-a31654fa079c', '4222050243', '通化钢铁公司职工大学', '吉林省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('37099ad7-05f4-5b16-806c-4cb5065f9a9d', '4222050249', '四平农村成人高等专科学校', '吉林省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('843d7601-9893-5b01-a1aa-ce594236d808', '4222050252', '吉林省教育学院', '吉林省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ecbe5aac-8272-5dba-92c7-05cbd3e035b2', '4222050253', '长春教育学院', '吉林省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('9e9ac164-eb7d-553c-a092-d4cc1d5bf300', '4222051230', '吉林开放大学', '吉林省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('4cdf9c3c-4749-598d-b1d3-2eddb48bfaae', '4222051243', '吉林省经济管理干部学院', '吉林省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ebc43c99-e828-5b72-bc64-99b225a0fb45', '4222051704', '吉林职工医科大学', '吉林省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('cbfe6c8a-c0f9-58af-a3ec-fa1fb9bac8b4', '4222051887', '长春开放大学', '吉林省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a7f39a4b-943f-5521-85af-e5722ea23e35', '4223050264', '黑龙江兵器工业职工大学', '黑龙江省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('3c09ebf2-b053-5036-9560-d5e92198a2aa', '4223050266', '哈尔滨航空职工大学', '黑龙江省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7ea6411c-49f8-51ae-8637-eee7445c5353', '4223050269', '哈尔滨市职工大学', '黑龙江省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('3bbd528f-8e7d-5d86-8363-a03d89f8b26c', '4223050306', '齐齐哈尔市建设职工大学', '黑龙江省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('2039b0f2-3259-5f69-a74e-863b12c68908', '4223050311', '齐齐哈尔市职工大学', '黑龙江省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('dd33ae8c-6c16-521d-8f16-61100274b755', '4223050327', '鹤岗矿务局职工大学', '黑龙江省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a6005b10-dc90-518d-adfe-ff6acb51274a', '4223050330', '大庆石油化工总厂职工大学', '黑龙江省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('4e4409f1-41ec-5e50-8768-48d086eb7a3b', '4223050337', '黑龙江农垦管理干部学院', '黑龙江省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1c1bc6af-751e-5a83-88fb-1cb4c01b4bca', '4223050335', '黑龙江省经济管理干部学院', '黑龙江省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('6148be93-6d7e-57d6-95a6-c9eee01dbc61', '4223050343', '黑龙江省政法管理干部学院', '黑龙江省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('69dc3669-01a1-5a76-90ed-7a49a167e928', '4223050344', '黑龙江省教育学院', '黑龙江省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('8e052cd6-bcf0-5485-8d4b-5e2c76144c8c', '4223050349', '绥化市教育学院', '黑龙江省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('83fc23ac-35fa-521c-87a4-24d229e66914', '4223051244', '黑龙江开放大学', '黑龙江省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a459a8b7-602d-54d6-b339-567ad3eb737a', '4223051744', '黑龙江省商业职工大学', '黑龙江省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('fa0c4b78-9b3c-51ab-9ae0-c27c199a30e5', '4223051745', '黑龙江省社会科学院职工大学', '黑龙江省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ced7ad9b-f1a7-56e5-a866-6eaf72821ab5', '4223051876', '哈尔滨开放大学', '黑龙江省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('8f6acbbd-a29c-5f65-9e0f-37c6d4d7bd1a', '4231050033', '上海科技管理干部学院', '上海市', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a5d079ab-1c1b-52a1-9798-89cb7cb46982', '4231050363', '上海市黄浦区业余大学', '上海市', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('9722db06-683b-5526-947d-3e9b1db21060', '4231050366', '上海市徐汇区业余大学', '上海市', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('88a7d7ba-bae9-5b9d-9c2f-3351ccdd81b4', '4231050367', '上海市长宁区业余大学', '上海市', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1f702935-2e51-5f96-844e-f80dd9e28e3c', '4231050368', '上海市静安区业余大学', '上海市', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e5628e7c-6230-5b38-960a-47dd373157b1', '4231050369', '上海市普陀区业余大学', '上海市', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('5b12dea1-9ebe-5d81-8fce-b05b8f16c60f', '4231050372', '上海市杨浦区业余大学', '上海市', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1e192164-ec47-5870-bf84-ba37d0815eb9', '4231050393', '上海纺织工业职工大学', '上海市', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('79d161e7-ba49-585b-9e92-6f284821e24c', '4231050424', '上海医药职工大学', '民办', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('6d75023c-e9b4-59b7-a317-d9988e41c5a9', '4231051252', '上海开放大学', '上海市', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('6213b09f-d9a6-5bf5-b62e-4875842d16da', '4231051615', '上海青年管理干部学院', '上海市', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('85a8dbdc-f809-5300-8314-87aa71026172', '4231051852', '上海市宝山区业余大学', '上海市', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d493d217-aaaa-50dd-a850-774eb5631d77', '4232050460', '南京市职工大学', '江苏省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f7366b29-02d0-50a6-9cfd-12cfa2491b9a', '4232050461', '空军第一职工大学', '江苏省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('77089b55-3259-5578-806f-1bc67afd1417', '4232050504', '南通市工人业余大学', '江苏省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7a52daca-6d1f-5478-8324-4d29a93a7f58', '4232050526', '扬州教育学院', '江苏省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c8d220a6-cf24-5f30-9e2d-1305deb14cd3', '4232051255', '江苏开放大学', '江苏省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('84a00a9c-2ac5-55b0-84ad-66d100732e92', '4232051257', '江苏省省级机关管理干部学院', '江苏省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ac2d483f-f3d4-581f-a5c0-97aa2cc53404', '4232051396', '南京开放大学', '江苏省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('6a5f8464-bc5c-5347-8e8c-0e5b3b40f901', '4232051828', '江苏省青年管理干部学院', '江苏省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ccfcee5c-6ade-54f0-8736-9223bd8bb2f2', '4233050550', '浙江省省级机关职工业余大学', '浙江省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('540d5712-4a73-5a58-97de-d8f5bf057ff3', '4233050551', '杭州市工人业余大学', '浙江省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f9f6f5d9-0668-5d29-aeda-16dac89a57e6', '4233050554', '温州市工人业余大学', '浙江省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('0f33ae52-ef0c-5fe0-b1a8-4d02f7b922b0', '4233050561', '金华教育学院', '浙江省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('db72466d-ef2c-585b-8f5d-c5708905a69c', '4233051258', '浙江开放大学', '浙江省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ae975e51-504a-5a96-8065-f826a27a285f', '4233051259', '浙江经济管理职工大学', '浙江省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ff093780-7393-5f96-8231-1bdacf33ad24', '4233051814', '浙江嘉兴教育学院', '浙江省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c838bd3d-c820-5ad3-85a6-2e70fcbc4ae4', '4233051885', '宁波开放大学', '浙江省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e71db735-9837-5852-b624-190df9aa225c', '4234050565', '淮南市职工大学', '安徽省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('890d14b3-32f6-5b13-b8e3-5538af087499', '4234050569', '合肥职工科技大学', '安徽省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('6e357845-eb9f-5c18-829b-d9d6fa3685f4', '4234050570', '合肥市职工大学', '安徽省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('4b29f642-26d3-57d5-ad6b-8fb372df11ec', '4234050581', '安徽经济管理干部学院', '安徽省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ad8fab85-996a-5826-bd84-9ca4be5d8040', '4234051265', '宿州教育学院', '安徽省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('0d745b28-7a10-576b-be02-e5b88853abbb', '4234051388', '安徽开放大学', '安徽省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('0c0e8411-61b2-5636-8a66-b4c4feb1e5f5', '4235050591', '福建教育学院', '福建省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('0fe2c4b7-c1ac-56e8-adfa-be7a14c522fc', '4235051270', '福建开放大学', '福建省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('fc45c738-3f01-5280-8246-bd6e353533b1', '4235051833', '厦门开放大学', '福建省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('3818ee85-ed20-51af-bf39-e2fd1bc94a5b', '4236050151', '江西行政管理干部学院', '江西省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('4d45e574-750a-51e5-b139-e636a4b34b50', '4236050603', '昌河职工工学院', '江西省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('590bd8dc-a70d-536c-84db-af9da51e64bd', '4236050607', '南昌钢铁有限责任公司职工大学', '江西省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('75dfbd5d-5f20-5bb3-beb7-af75cc74b998', '4236051281', '江西开放大学', '江西省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ade9da6e-5c1a-5bd8-a408-c6fef46b7533', '4237050626', '山东省水利职工大学', '山东省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('dafee351-4d50-558a-8854-eaecd53b38f2', '4237050638', '山东兵器工业职工大学', '山东省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('4e31325b-08b9-59da-b7ed-61face4b93cd', '4237050641', '新汶矿务局职工大学', '山东省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('74844a92-f6f5-5629-b24b-abfa9ba1a113', '4237050661', '山东省聊城教育学院', '山东省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('8d1cd31f-d75d-56d3-b49b-0ae019ba3142', '4237050663', '山东省济宁教育学院', '山东省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('0fee18b8-ad50-500d-8eb6-30185e6d0323', '4237051286', '山东开放大学', '山东省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c564cc5c-552b-5530-935b-8d3341ec8f64', '4237051777', '兖州矿区职工大学', '山东省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1572e246-81a6-52cc-88d3-a1194b192bcc', '4237051779', '山东财政职工大学', '山东省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('3dbd8e68-1b82-5c18-b64a-2135066d6ef3', '4237051858', '青岛开放大学', '山东省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('64bbb5fb-161a-5135-9a29-2b8a12ffb7aa', '4241050673', '长城铝业公司职工工学院', '河南省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('70c74182-eccf-502e-b576-aada78b0ec46', '4241050674', '郑州市职工大学', '河南省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('2c934af3-23e1-57e4-a13f-a811541c39b7', '4241050680', '第一拖拉机制造厂拖拉机学院', '河南省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('73fa1ac0-3300-5983-a1e3-76c578845bcc', '4241050682', '洛阳轴承职工大学', '河南省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f9c29333-efe3-501e-be07-58124951f81a', '4241050686', '洛阳有色金属职工大学', '河南省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('8e913533-645e-5e8b-bb55-17275a16cf90', '4241050688', '开封空分设备厂职工大学', '河南省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('8475b500-c6f8-5f08-920c-52bfa6be0931', '4241051287', '河南开放大学', '河南省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d7e99ed6-90e2-5c0e-bfa6-b0b184bc8dcb', '4241051408', '焦作职工医学院', '河南省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('5864dd5d-c395-59ba-86d1-3dee56891307', '4241051411', '磨料磨具工业职工大学', '河南省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f5a1e8a6-f1c2-57f8-aca9-f5aa05d64155', '4241051413', '驻马店教育学院', '河南省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('dae06386-920f-5fe5-8f0e-f2974cd6297a', '4242050046', '武汉开放大学', '湖北省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ec5f2072-f1b4-5f7f-aa6d-3e89381b1d13', '4242050717', '湖北兵器工业职工大学', '湖北省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f9509513-383f-5757-9d25-83fd44b9a10e', '4242050733', '湖北省纺织职工大学', '湖北省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('31296994-e983-5ab3-8505-989155df6a69', '4242050738', '鄂城钢铁厂职工大学', '湖北省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('2c1437fe-f24f-5310-9c6f-87686968bcfe', '4242050740', '丹江口工程管理局职工大学', '湖北省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('6f6bad8b-f7d4-5901-8346-add8f8460223', '4242050742', '湖北省直属机关业余大学', '湖北省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('af2e2839-5d2a-5ec1-b77f-db881063a1c2', '4242050756', '湖北省经济管理干部学院', '湖北省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('08c269db-812b-5c00-b86e-2a7beee43fe7', '4242050762', '十堰教育学院', '湖北省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ab6e469b-d3b5-5ea4-b541-3d059507c685', '4242051297', '大冶钢厂职工大学', '湖北省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d9a0fa79-3f67-57db-ae99-2a1fbe28d70d', '4242051305', '湖北开放大学', '湖北省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7d00f837-d04b-5016-89bd-34c11c22079c', '4242051773', '武汉冶金管理干部学院', '湖北省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('9d7c5eac-5bc1-5f0a-ab3a-f47b6055c249', '4242051774', '湖北武汉公安管理干部学院', '湖北省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('6ea35e1b-a02f-59b8-a253-0593bcd1f202', '4242051862', '华中电业联合职工大学', '湖北省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('d4ba97ee-4164-5673-9bcd-1563cc92c624', '4243050774', '涟源钢铁总厂职工大学', '湖南省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('46f81e8a-1f69-59f5-82ce-2f69631df1c6', '4243050788', '株洲市职工大学', '湖南省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('56e80cb4-8c40-53c2-8294-2cee851ff88c', '4243050793', '湖南航空工业职工工学院', '湖南省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('8c9adaed-0f77-5687-abcb-1da51b163206', '4243050794', '中钢集团衡阳重机职工大学', '湖南省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f075b758-c6af-55c0-87cc-d4736e9391fa', '4243050798', '衡阳工业职工大学', '湖南省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('0c7939bb-5037-5764-91b1-a34825569669', '4243050810', '长沙教育学院', '湖南省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a6537404-7ef9-5f6f-9cdc-428d898d8088', '4243051306', '湖南开放大学', '湖南省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c81d77e2-089c-5331-94bc-2cdb0ae5a8c1', '4243051310', '益阳教育学院', '湖南省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ef5f706c-327d-5676-aa2f-b488aae1f160', '4243051766', '湖南金融技术职工大学', '湖南省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('4ed24121-d7f2-552e-943c-552151e9aa13', '4243051767', '湖南纺织职工大学', '湖南省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('646a8eca-1107-51e7-a56b-1e00b003edea', '4243050784', '长沙工业职工大学', '湖南省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('24b50e6a-802a-58b0-8105-90564285ac84', '4244050075', '广州金桥管理干部学院', '广东省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('8ff1e82c-6943-5197-90ec-bd85df9220ef', '4244050079', '南海成人学院', '广东省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('2277d572-f635-5c48-a4e9-b67892fe17b7', '4244050821', '湛江市业余大学', '广东省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('bdb8c368-eb7b-5e39-8543-6da8a0c73c08', '4244050826', '广东省国防工业职工大学', '广东省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('4fe9a044-b511-5d57-a5ec-50841916b41b', '4244050835', '汕头市业余大学', '广东省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('8bb1e189-33b0-5aee-8fe4-c356adb2feed', '4244050837', '韶关市职工大学', '广东省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('8c719577-436e-517d-89a4-f7d107dff8b1', '4244050855', '广州市公安管理干部学院', '广东省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('88de6fc1-e448-5c8e-a069-335e1c490b3c', '4244050859', '广东省公安司法管理干部学院', '广东省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('21226c66-ea59-58e1-8b56-14a388f6d9e6', '4244051315', '广东开放大学', '广东省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('27d9875f-8b0e-54fa-a315-9b37b3a9f38a', '4244051317', '广东新华教育学院', '民办', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('6225745d-b87e-5006-a731-6dd805700c43', '4244051319', '广东省职工体育运动技术学院', '广东省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e1585825-5598-5e8d-a829-243da5d41525', '4244051320', '广东社会科学大学', '广东省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('73dd7763-88fa-5c0d-b475-411b9c330f6a', '4244051393', '广州开放大学', '广东省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('e5205f56-75ab-5316-a2d4-9750ed2711d6', '4244051888', '深圳开放大学', '广东省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('173c50e2-6d7e-5150-8256-4293acb52577', '4245050867', '桂林市职工大学', '广西壮族自治区', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('33e84326-92d4-5989-90e2-a55c95de4bf2', '4245050870', '广西教育学院', '广西壮族自治区', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('72490081-d9db-59b6-aa46-c492988d4c00', '4245051338', '广西开放大学', '广西壮族自治区', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('10ce2fbb-942a-542c-9f52-9e930ce071d5', '4245051340', '广西政法管理干部学院', '广西壮族自治区', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('3c55beda-57ff-59c2-9658-c6434fee3b2a', '4246051865', '海南开放大学', '海南省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('15bcdd94-f8da-5c57-90a9-5e60d7dea875', '4250050901', '重庆电力职工大学', '重庆市', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('acf73542-12fb-55db-be96-d0c351380533', '4250050905', '重庆冶金成人学院', '重庆市', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('90cbe03d-939e-5752-b716-85138cd3c8f3', '4250051866', '重庆开放大学', '重庆市', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('0b10607a-0f08-5bb6-91cd-cc32deedb5db', '4251050879', '中国工程物理研究院职工工学院', '四川省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('0a570926-abdb-59da-8762-b181992ececc', '4251050885', '国营涪江机器厂职工大学', '四川省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('4bff3c6c-35f3-55ab-be9b-b3c8a3b83843', '4251050908', '第五冶金建设公司职工大学', '四川省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7d8e55cd-2a60-5a53-a60c-9becc2423079', '4251050913', '成都工业职工大学', '四川省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('93eaa63a-aa17-567a-b7d2-1328630a4ee9', '4251050919', '四川省化工职工大学', '四川省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('ada5bf77-b859-50f5-95ae-987396d0fc58', '4251050928', '中国科学院成都分院职工大学', '四川省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('9ed38614-99d2-50e2-aab7-b9a27e6329ea', '4251050930', '广元职工医学院', '四川省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('62c28aec-aaf7-5943-8821-9e8fcf0c9468', '4251050932', '南充市职工大学', '四川省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('2123e70d-7948-50f9-9d03-c4b92a9e83af', '4251051341', '四川开放大学', '四川省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('27569726-49b1-51f3-b81f-3da5ec712fe9', '4251051758', '成都市职工大学', '四川省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('520687ee-42e0-53c3-9823-db3e6b4c6419', '4251051886', '成都开放大学', '四川省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('2592637c-855e-5b5f-9183-bad66716e353', '4252050962', '贵州铝厂职工大学', '贵州省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('47815daa-323e-51f4-b165-f9146fc60d7f', '4252050965', '贵州机械工业职工大学', '贵州省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f1a587a4-5a6e-5cc9-a515-9b9e1aa067b3', '4252051352', '贵州开放大学', '贵州省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('14487532-3a0c-59e7-8e9a-881b992c7626', '4253051357', '云南开放大学', '云南省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7ffa5db6-0e93-56cc-98bf-ffb649750e88', '4261050083', '陕西航天职工大学', '陕西省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('9cdf2c2d-027c-53cb-8217-35a31e1a65c2', '4261050989', '西安航空职工大学', '陕西省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('cd9eb0c9-d944-5d7e-bbe3-dedd5403cc3a', '4261050990', '西安飞机工业公司职工工学院', '陕西省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('c9776ccf-44ec-5006-be1c-bea9fa93ce8f', '4261051001', '陕西兵器工业职工大学', '陕西省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f4d4ce17-7b03-58de-9a7b-1e9fac400591', '4261051002', '西北电业职工大学', '陕西省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('0e32a02e-02a6-572c-9047-35aedbc3a35d', '4261051006', '西安铁路工程职工大学', '陕西省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('9e93b852-815f-5f9d-a54b-ab1f7e4db6eb', '4261051009', '西安电力机械制造公司机电学院', '陕西省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b2ccdcee-a42e-51cb-a64b-83507e4a9c0d', '4261051010', '陕西省建筑工程总公司职工大学', '陕西省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7e8cb282-4a84-5b88-b63a-fe262d1af6ea', '4261051017', '西安市职工大学', '陕西省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('792297a1-36a1-5604-bc5e-b9b77c919ec0', '4261051018', '宝鸡市职工大学', '陕西省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('7b32a40e-937b-536c-a3d1-aa2f611d2365', '4261051027', '陕西省宝鸡教育学院', '陕西省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('92c5a888-38d6-57ce-a6d5-6b386fedcd8b', '4261051370', '陕西开放大学', '陕西省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('b145b502-cd78-5bbe-b1bd-be119c7f4b93', '4261051373', '陕西工运学院', '陕西省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('9b563250-4daa-5d9b-b71a-b88c64def298', '4261051871', '西安开放大学', '陕西省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('8a8c16ea-892e-59ef-bd21-90a7467bd244', '4262051039', '兰州铁路工程职工大学', '甘肃省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('61cbd482-2276-58f7-83c9-27c519f58a70', '4262051040', '甘肃核工业职工大学', '甘肃省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('6a1b3c80-d6b9-55fe-9456-caa8cc5e6c70', '4262051042', '银光化学材料厂职工大学', '甘肃省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('f1edadca-ca8b-5dce-a026-8d13fcce79cb', '4262051374', '甘肃开放大学', '甘肃省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('266a602b-fd28-5829-8dcd-6b9fbc2d38ac', '4263051049', '青海省联合职工大学', '青海省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('40ac4299-594f-56ed-bf81-af722db7a86d', '4263051382', '青海开放大学', '青海省', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('a14bed90-ff24-570f-8732-8c29f77dda5b', '4264051383', '宁夏开放大学', '宁夏回族自治区', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('5864572d-2657-5112-99a3-1112c60e77e5', '4265051210', '新疆生产建设兵团开放大学', '新疆维吾尔自治区', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('1a24a937-1523-5c76-bd4d-003ac78be7fc', '4265051387', '新疆开放大学', '新疆维吾尔自治区', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('2f5651ec-f305-5cbe-a1fc-3967d8a2ae14', '4265051594', '喀什教育学院', '新疆维吾尔自治区', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('00233014-6b5f-5efc-8e80-e033945d6017', '4265051595', '新疆生产建设兵团教育学院', '新疆维吾尔自治区', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('9ccc7b92-363c-58ef-885a-cd237b25fe0e', '4265051599', '和田地区教育学院', '新疆维吾尔自治区', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09'),
	('903cae7b-ab0b-5488-a521-fcf5e2af38f3', '4265051717', '阿克苏教育学院', '新疆维吾尔自治区', '成人高等教育', '成人高等学校', 'moe', '2026-06-17', '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09');


INSERT INTO public.institution_email_domains (id, institution_id, domain, credential_type, auto_verify, active, created_at, updated_at) VALUES
	('5be98f7c-e2fd-4fe6-aaf4-0e593a090468', 'f572198e-f0c7-53f7-a000-6e0629d1d636', 'smail.nju.edu.cn', 'student', true, true, '2026-12-05 14:36:58.703002+09', '2026-12-05 14:36:58.703002+09');


INSERT INTO public.lineup_population_state (id, revision, recent_changes, last_transaction_id) VALUES
	(true, '4e73ebc5-9c60-4a7a-b5ad-09213e0fb498', '[]', 0);

ALTER TABLE ONLY public.admin_invite_claims
    ADD CONSTRAINT admin_invite_claims_invite_user_unique UNIQUE (invite_id, user_id);


ALTER TABLE ONLY public.admin_invites
    ADD CONSTRAINT admin_invites_code_unique UNIQUE (code);


ALTER TABLE ONLY public.admin_invites
    ADD CONSTRAINT admin_invites_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.announcements
    ADD CONSTRAINT announcements_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.application_session_controls
    ADD CONSTRAINT application_session_controls_pkey PRIMARY KEY (user_id);


ALTER TABLE ONLY public.application_sessions
    ADD CONSTRAINT application_sessions_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.audit_logs
    ADD CONSTRAINT audit_logs_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.auth_credentials
    ADD CONSTRAINT auth_credentials_email_unique UNIQUE (email);


ALTER TABLE ONLY public.auth_credentials
    ADD CONSTRAINT auth_credentials_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.auth_email_tokens
    ADD CONSTRAINT auth_email_tokens_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.auth_email_tokens
    ADD CONSTRAINT auth_email_tokens_token_hash_unique UNIQUE (token_hash);


ALTER TABLE ONLY public.auth_pending_signups
    ADD CONSTRAINT auth_pending_signups_email_unique UNIQUE (email);


ALTER TABLE ONLY public.auth_pending_signups
    ADD CONSTRAINT auth_pending_signups_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.bet_accounts
    ADD CONSTRAINT bet_accounts_id_season_id_unique UNIQUE (id, season_id);


ALTER TABLE ONLY public.bet_accounts
    ADD CONSTRAINT bet_accounts_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.bet_accounts
    ADD CONSTRAINT bet_accounts_season_id_user_id_unique UNIQUE (season_id, user_id);


ALTER TABLE ONLY public.bet_ledger
    ADD CONSTRAINT bet_ledger_account_id_source_unique UNIQUE (account_id, source);


ALTER TABLE ONLY public.bet_ledger
    ADD CONSTRAINT bet_ledger_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.bet_markets
    ADD CONSTRAINT bet_markets_id_season_id_unique UNIQUE (id, season_id);


ALTER TABLE ONLY public.bet_markets
    ADD CONSTRAINT bet_markets_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.bet_markets
    ADD CONSTRAINT bet_markets_season_id_market_key_unique UNIQUE (season_id, market_key);


ALTER TABLE ONLY public.bet_options
    ADD CONSTRAINT bet_options_id_market_id_unique UNIQUE (id, market_id);


ALTER TABLE ONLY public.bet_options
    ADD CONSTRAINT bet_options_market_id_key_unique UNIQUE (market_id, key);


ALTER TABLE ONLY public.bet_options
    ADD CONSTRAINT bet_options_market_id_position_unique UNIQUE (market_id, "position");


ALTER TABLE ONLY public.bet_options
    ADD CONSTRAINT bet_options_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.bet_programs
    ADD CONSTRAINT bet_programs_pkey PRIMARY KEY (season_id);


ALTER TABLE ONLY public.bet_settlements
    ADD CONSTRAINT bet_settlements_market_id_revision_unique UNIQUE (market_id, revision);


ALTER TABLE ONLY public.bet_settlements
    ADD CONSTRAINT bet_settlements_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.bet_stage_milestones
    ADD CONSTRAINT bet_stage_milestones_season_id_stage_key_unique UNIQUE (season_id, stage_key);


ALTER TABLE ONLY public.bet_stakes
    ADD CONSTRAINT bet_stakes_account_id_request_id_unique UNIQUE (account_id, request_id);


ALTER TABLE ONLY public.bet_stakes
    ADD CONSTRAINT bet_stakes_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.captain_votes
    ADD CONSTRAINT captain_votes_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.captain_votes
    ADD CONSTRAINT captain_votes_voter_registration_id_candidate_registration_id_u UNIQUE (voter_registration_id, candidate_registration_id);


ALTER TABLE ONLY public.community_award_evidence
    ADD CONSTRAINT community_award_evidence_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.community_award_recipients
    ADD CONSTRAINT community_award_recipients_award_id_user_id_pk PRIMARY KEY (award_id, user_id);


ALTER TABLE ONLY public.community_awards
    ADD CONSTRAINT community_awards_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.community_groups
    ADD CONSTRAINT community_groups_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.competition_entries
    ADD CONSTRAINT competition_entries_id_competition_id_unique UNIQUE (id, competition_id);


ALTER TABLE ONLY public.competition_entries
    ADD CONSTRAINT competition_entries_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.competition_entry_active_claims
    ADD CONSTRAINT competition_entry_active_claims_competition_user_unique UNIQUE (competition_id, user_id);


ALTER TABLE ONLY public.competition_entry_active_claims
    ADD CONSTRAINT competition_entry_active_claims_participant_unique UNIQUE (participant_id);


ALTER TABLE ONLY public.competition_entry_legacy_identities
    ADD CONSTRAINT competition_entry_legacy_identities_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.competition_entry_legacy_identities
    ADD CONSTRAINT competition_entry_legacy_identities_type_id_unique UNIQUE (legacy_type, legacy_id);


ALTER TABLE ONLY public.competition_entry_participants
    ADD CONSTRAINT competition_entry_participants_entry_user_unique UNIQUE (entry_id, user_id);


ALTER TABLE ONLY public.competition_entry_participants
    ADD CONSTRAINT competition_entry_participants_id_entry_user_unique UNIQUE (id, entry_id, user_id);


ALTER TABLE ONLY public.competition_entry_participants
    ADD CONSTRAINT competition_entry_participants_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.competition_entry_representative_changes
    ADD CONSTRAINT competition_entry_representative_changes_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.competition_entry_restriction_overrides
    ADD CONSTRAINT competition_entry_restriction_overrides_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.competition_entry_roster_members
    ADD CONSTRAINT competition_entry_roster_members_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.competition_entry_roster_members
    ADD CONSTRAINT competition_entry_roster_members_revision_participant_unique UNIQUE (revision_id, participant_id);


ALTER TABLE ONLY public.competition_entry_roster_members
    ADD CONSTRAINT competition_entry_roster_members_revision_user_unique UNIQUE (revision_id, user_id);


ALTER TABLE ONLY public.competition_entry_roster_revisions
    ADD CONSTRAINT competition_entry_roster_revisions_entry_revision_number_unique UNIQUE (entry_id, revision_number);


ALTER TABLE ONLY public.competition_entry_roster_revisions
    ADD CONSTRAINT competition_entry_roster_revisions_id_entry_id_unique UNIQUE (id, entry_id);


ALTER TABLE ONLY public.competition_entry_roster_revisions
    ADD CONSTRAINT competition_entry_roster_revisions_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.competition_entry_submissions
    ADD CONSTRAINT competition_entry_submissions_entry_sequence_unique UNIQUE (entry_id, sequence);


ALTER TABLE ONLY public.competition_entry_submissions
    ADD CONSTRAINT competition_entry_submissions_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.competition_qualification_drafts
    ADD CONSTRAINT competition_qualification_drafts_pkey PRIMARY KEY (season_id);


ALTER TABLE ONLY public.competition_qualification_entrants
    ADD CONSTRAINT competition_qualification_entrants_id_run_unique UNIQUE (id, run_id);


ALTER TABLE ONLY public.competition_qualification_entrants
    ADD CONSTRAINT competition_qualification_entrants_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.competition_qualification_entrants
    ADD CONSTRAINT competition_qualification_entrants_run_entry_unique UNIQUE (run_id, competition_entry_id);


ALTER TABLE ONLY public.competition_qualification_entrants
    ADD CONSTRAINT competition_qualification_entrants_run_seed_unique UNIQUE (run_id, preliminary_seed);


ALTER TABLE ONLY public.competition_qualification_runs
    ADD CONSTRAINT competition_qualification_runs_id_season_unique UNIQUE (id, season_id);


ALTER TABLE ONLY public.competition_qualification_runs
    ADD CONSTRAINT competition_qualification_runs_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.competition_qualification_runs
    ADD CONSTRAINT competition_qualification_runs_season_id_unique UNIQUE (season_id);


ALTER TABLE ONLY public.competition_stage_bracket_states
    ADD CONSTRAINT competition_stage_bracket_states_pkey PRIMARY KEY (competition_id, stage_key);


ALTER TABLE ONLY public.competitive_platform_ranks
    ADD CONSTRAINT competitive_platform_ranks_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.competitive_platform_seasons
    ADD CONSTRAINT competitive_platform_seasons_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.competitive_platforms
    ADD CONSTRAINT competitive_platforms_pkey PRIMARY KEY (key);


ALTER TABLE ONLY public.competitive_rank_facts
    ADD CONSTRAINT competitive_rank_facts_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.conversion_policies
    ADD CONSTRAINT conversion_policies_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.coverage_allocations
    ADD CONSTRAINT coverage_allocations_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.coverage_holds
    ADD CONSTRAINT coverage_holds_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.dak_pairing_intents
    ADD CONSTRAINT dak_pairing_intents_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.dak_pairing_intents
    ADD CONSTRAINT dak_pairing_intents_poll_token_hash_unique UNIQUE (poll_token_hash);


ALTER TABLE ONLY public.dak_pairings
    ADD CONSTRAINT dak_pairings_pairing_intent_id_unique UNIQUE (pairing_intent_id);


ALTER TABLE ONLY public.dak_pairings
    ADD CONSTRAINT dak_pairings_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.dak_pairings
    ADD CONSTRAINT dak_pairings_token_hash_unique UNIQUE (token_hash);


ALTER TABLE ONLY public.disciplinary_case_idempotency
    ADD CONSTRAINT disciplinary_case_idempotency_pkey PRIMARY KEY (client_request_id);


ALTER TABLE ONLY public.disciplinary_cases
    ADD CONSTRAINT disciplinary_cases_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.draft_picks
    ADD CONSTRAINT draft_picks_client_request_id_unique UNIQUE (client_request_id);


ALTER TABLE ONLY public.draft_picks
    ADD CONSTRAINT draft_picks_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.draft_picks
    ADD CONSTRAINT draft_picks_season_id_registration_id_unique UNIQUE (season_id, registration_id);


ALTER TABLE ONLY public.draft_state
    ADD CONSTRAINT draft_state_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.draft_state
    ADD CONSTRAINT draft_state_season_id_unique UNIQUE (season_id);


ALTER TABLE ONLY public.education_verifications
    ADD CONSTRAINT education_verifications_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.event_roster_members
    ADD CONSTRAINT event_roster_members_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.event_rosters
    ADD CONSTRAINT event_rosters_entry_unique UNIQUE (entry_id);


ALTER TABLE ONLY public.event_rosters
    ADD CONSTRAINT event_rosters_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.feedback_reports
    ADD CONSTRAINT feedback_reports_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.free_prediction_choices
    ADD CONSTRAINT free_prediction_choices_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.free_prediction_choices
    ADD CONSTRAINT free_prediction_choices_user_id_match_id_kind_unique UNIQUE (user_id, match_id, kind);


ALTER TABLE ONLY public.free_prediction_locks
    ADD CONSTRAINT free_prediction_locks_pkey PRIMARY KEY (match_id);


ALTER TABLE ONLY public.free_prediction_requests
    ADD CONSTRAINT free_prediction_requests_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.free_prediction_requests
    ADD CONSTRAINT free_prediction_requests_user_id_request_id_unique UNIQUE (user_id, request_id);


ALTER TABLE ONLY public.identity_link_requests
    ADD CONSTRAINT identity_link_requests_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.identity_link_requests
    ADD CONSTRAINT identity_link_requests_state_token_hash_unique UNIQUE (state_token_hash);


ALTER TABLE ONLY public.institution_email_domains
    ADD CONSTRAINT institution_email_domains_domain_unique UNIQUE (domain);


ALTER TABLE ONLY public.institution_email_domains
    ADD CONSTRAINT institution_email_domains_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.institutions
    ADD CONSTRAINT institutions_moe_institution_code_unique UNIQUE (moe_institution_code);


ALTER TABLE ONLY public.institutions
    ADD CONSTRAINT institutions_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.lineup_population_state
    ADD CONSTRAINT lineup_population_state_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.major_final_results
    ADD CONSTRAINT major_final_results_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.major_final_results
    ADD CONSTRAINT major_final_results_playoff_run_unique UNIQUE (playoff_stage_run_id);


ALTER TABLE ONLY public.major_final_results
    ADD CONSTRAINT major_final_results_season_unique UNIQUE (season_id);


ALTER TABLE ONLY public.major_tournament_entrants
    ADD CONSTRAINT major_prestart_entrants_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.major_prestart_issues
    ADD CONSTRAINT major_prestart_issues_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.major_prestart_states
    ADD CONSTRAINT major_prestart_states_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.major_prestart_states
    ADD CONSTRAINT major_prestart_states_season_id_unique UNIQUE (season_id);


ALTER TABLE ONLY public.major_seed_recommendation_snapshots
    ADD CONSTRAINT major_seed_recommendation_snapshots_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.major_seed_recommendation_snapshots
    ADD CONSTRAINT major_seed_recommendation_snapshots_season_id_unique UNIQUE (season_id);


ALTER TABLE ONLY public.major_stage_entrants
    ADD CONSTRAINT major_stage_entrants_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.major_stage_entrants
    ADD CONSTRAINT major_stage_entrants_run_entrant_unique UNIQUE (stage_run_id, tournament_entrant_id);


ALTER TABLE ONLY public.major_stage_entrants
    ADD CONSTRAINT major_stage_entrants_run_seed_unique UNIQUE (stage_run_id, stage_seed);


ALTER TABLE ONLY public.major_stage_runs
    ADD CONSTRAINT major_stage_runs_id_season_stage_unique UNIQUE (id, season_id, stage_key);


ALTER TABLE ONLY public.major_stage_runs
    ADD CONSTRAINT major_stage_runs_id_season_unique UNIQUE (id, season_id);


ALTER TABLE ONLY public.major_stage_runs
    ADD CONSTRAINT major_stage_runs_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.major_stage_runs
    ADD CONSTRAINT major_stage_runs_season_stage_unique UNIQUE (season_id, stage_key);


ALTER TABLE ONLY public.major_tournament_entrants
    ADD CONSTRAINT major_tournament_entrants_id_season_unique UNIQUE (id, season_id);


ALTER TABLE ONLY public.major_tournament_entrants
    ADD CONSTRAINT major_tournament_entrants_season_entry_unique UNIQUE (season_id, competition_entry_id);


ALTER TABLE ONLY public.major_tournament_seeds
    ADD CONSTRAINT major_tournament_seeds_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.major_tournament_seeds
    ADD CONSTRAINT major_tournament_seeds_season_entrant_unique UNIQUE (season_id, tournament_entrant_id);


ALTER TABLE ONLY public.major_tournament_seeds
    ADD CONSTRAINT major_tournament_seeds_season_seed_unique UNIQUE (season_id, seed);


ALTER TABLE ONLY public.match_commentators
    ADD CONSTRAINT match_commentators_match_id_user_id_pk PRIMARY KEY (match_id, user_id);


ALTER TABLE ONLY public.match_demo_imports
    ADD CONSTRAINT match_demo_imports_map_payload_unique UNIQUE (match_map_id, payload_sha256);


ALTER TABLE ONLY public.match_demo_imports
    ADD CONSTRAINT match_demo_imports_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.match_demo_stat_projections
    ADD CONSTRAINT match_demo_stat_projections_import_id_projection_version_pk PRIMARY KEY (import_id, projection_version);


ALTER TABLE ONLY public.match_lineup_incidents
    ADD CONSTRAINT match_lineup_incidents_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.match_live_sessions
    ADD CONSTRAINT match_live_sessions_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.match_maps
    ADD CONSTRAINT match_maps_match_id_map_order_unique UNIQUE (match_id, map_order);


ALTER TABLE ONLY public.match_maps
    ADD CONSTRAINT match_maps_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.match_mvp_votes
    ADD CONSTRAINT match_mvp_votes_match_id_voter_user_id_unique UNIQUE (match_id, voter_user_id);


ALTER TABLE ONLY public.match_mvp_votes
    ADD CONSTRAINT match_mvp_votes_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.match_player_stats
    ADD CONSTRAINT match_player_stats_map_id_perfect_name_unique UNIQUE (map_id, perfect_name);


ALTER TABLE ONLY public.match_player_stats
    ADD CONSTRAINT match_player_stats_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.match_roster_players
    ADD CONSTRAINT match_roster_players_roster_id_event_roster_member_id_unique UNIQUE (roster_id, event_roster_member_id);


ALTER TABLE ONLY public.match_rosters
    ADD CONSTRAINT match_rosters_match_id_entry_id_unique UNIQUE (match_id, entry_id);


ALTER TABLE ONLY public.match_rosters
    ADD CONSTRAINT match_rosters_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.match_round_facts
    ADD CONSTRAINT match_round_facts_import_round_unique UNIQUE (import_id, round_seq);


ALTER TABLE ONLY public.match_round_facts
    ADD CONSTRAINT match_round_facts_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.match_time_proposals
    ADD CONSTRAINT match_time_proposals_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.match_veto_appeals
    ADD CONSTRAINT match_veto_appeals_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.match_veto_invalidations
    ADD CONSTRAINT match_veto_invalidations_pkey PRIMARY KEY (match_id);


ALTER TABLE ONLY public.match_veto_sessions
    ADD CONSTRAINT match_veto_sessions_pkey PRIMARY KEY (match_id);


ALTER TABLE ONLY public.match_veto_steps
    ADD CONSTRAINT match_veto_steps_match_id_step_order_unique UNIQUE (match_id, step_order);


ALTER TABLE ONLY public.match_veto_steps
    ADD CONSTRAINT match_veto_steps_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.match_veto_timeout_incidents
    ADD CONSTRAINT match_veto_timeout_incidents_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.matches
    ADD CONSTRAINT matches_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.mizar_claim_receipts
    ADD CONSTRAINT mizar_claim_receipts_installation_id_match_id_request_id_pk PRIMARY KEY (installation_id, match_id, request_id);


ALTER TABLE ONLY public.mizar_installations
    ADD CONSTRAINT mizar_installations_credential_hash_unique UNIQUE (credential_hash);


ALTER TABLE ONLY public.mizar_installations
    ADD CONSTRAINT mizar_installations_pairing_intent_id_unique UNIQUE (pairing_intent_id);


ALTER TABLE ONLY public.mizar_installations
    ADD CONSTRAINT mizar_installations_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.mizar_legacy_claim_fences
    ADD CONSTRAINT mizar_legacy_claim_fences_scope_pk PRIMARY KEY (installation_id, match_id, producer_instance_id, live_session_id);


ALTER TABLE ONLY public.mizar_pairing_intents
    ADD CONSTRAINT mizar_pairing_intents_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.mizar_pairing_intents
    ADD CONSTRAINT mizar_pairing_intents_poll_token_hash_unique UNIQUE (poll_token_hash);


ALTER TABLE ONLY public.mizar_reliable_receipts
    ADD CONSTRAINT mizar_reliable_receipts_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.official_coverage_slots
    ADD CONSTRAINT official_coverage_slots_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.operator_scoreboard_receipts
    ADD CONSTRAINT operator_scoreboard_receipts_actor_user_id_operation_id_pk PRIMARY KEY (actor_user_id, operation_id);


ALTER TABLE ONLY public.post_event_adjudications
    ADD CONSTRAINT post_event_adjudications_client_request_id_unique UNIQUE (client_request_id);


ALTER TABLE ONLY public.post_event_adjudications
    ADD CONSTRAINT post_event_adjudications_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.post_match_reports
    ADD CONSTRAINT post_match_reports_pkey PRIMARY KEY (match_id);


ALTER TABLE ONLY public.prediction_accounts
    ADD CONSTRAINT prediction_accounts_id_season_id_unique UNIQUE (id, season_id);


ALTER TABLE ONLY public.prediction_accounts
    ADD CONSTRAINT prediction_accounts_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.prediction_accounts
    ADD CONSTRAINT prediction_accounts_season_id_user_id_unique UNIQUE (season_id, user_id);


ALTER TABLE ONLY public.prediction_contests
    ADD CONSTRAINT prediction_contests_id_season_id_unique UNIQUE (id, season_id);


ALTER TABLE ONLY public.prediction_contests
    ADD CONSTRAINT prediction_contests_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.prediction_contests
    ADD CONSTRAINT prediction_contests_season_id_stage_key_unique UNIQUE (season_id, stage_key);


ALTER TABLE ONLY public.prediction_jobs
    ADD CONSTRAINT prediction_jobs_pkey PRIMARY KEY (season_id);


ALTER TABLE ONLY public.prediction_judgements
    ADD CONSTRAINT prediction_judgements_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.prediction_ledger
    ADD CONSTRAINT prediction_ledger_account_id_source_unique UNIQUE (account_id, source);


ALTER TABLE ONLY public.prediction_ledger
    ADD CONSTRAINT prediction_ledger_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.prediction_market_options
    ADD CONSTRAINT prediction_market_options_id_market_id_unique UNIQUE (id, market_id);


ALTER TABLE ONLY public.prediction_market_options
    ADD CONSTRAINT prediction_market_options_market_id_key_unique UNIQUE (market_id, key);


ALTER TABLE ONLY public.prediction_market_options
    ADD CONSTRAINT prediction_market_options_market_id_position_unique UNIQUE (market_id, "position");


ALTER TABLE ONLY public.prediction_market_options
    ADD CONSTRAINT prediction_market_options_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.prediction_markets
    ADD CONSTRAINT prediction_markets_id_season_id_unique UNIQUE (id, season_id);


ALTER TABLE ONLY public.prediction_markets
    ADD CONSTRAINT prediction_markets_match_id_resolver_unique UNIQUE (match_id, resolver);


ALTER TABLE ONLY public.prediction_markets
    ADD CONSTRAINT prediction_markets_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.prediction_picks
    ADD CONSTRAINT prediction_picks_account_id_request_id_unique UNIQUE (account_id, request_id);


ALTER TABLE ONLY public.prediction_picks
    ADD CONSTRAINT prediction_picks_contest_id_account_id_version_unique UNIQUE (contest_id, account_id, version);


ALTER TABLE ONLY public.prediction_picks
    ADD CONSTRAINT prediction_picks_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.prediction_programs
    ADD CONSTRAINT prediction_programs_pkey PRIMARY KEY (season_id);


ALTER TABLE ONLY public.prediction_settlements
    ADD CONSTRAINT prediction_settlements_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.prediction_stage_milestones
    ADD CONSTRAINT prediction_stage_milestones_season_id_stage_key_unique UNIQUE (season_id, stage_key);


ALTER TABLE ONLY public.prediction_stakes
    ADD CONSTRAINT prediction_stakes_account_id_request_id_unique UNIQUE (account_id, request_id);


ALTER TABLE ONLY public.prediction_stakes
    ADD CONSTRAINT prediction_stakes_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.recruitment_intents
    ADD CONSTRAINT recruitment_intents_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.recruitment_interests
    ADD CONSTRAINT recruitment_interests_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.registration_drafts
    ADD CONSTRAINT registration_drafts_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.registration_drafts
    ADD CONSTRAINT registration_drafts_season_id_email_unique UNIQUE (season_id, email);


ALTER TABLE ONLY public.scheduled_job_health
    ADD CONSTRAINT scheduled_job_health_pkey PRIMARY KEY (job_key);


ALTER TABLE ONLY public.season_admin_grants
    ADD CONSTRAINT season_admin_grants_user_season_unique UNIQUE (user_id, season_id);


ALTER TABLE ONLY public.season_contacts
    ADD CONSTRAINT season_contacts_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.season_public_info
    ADD CONSTRAINT season_public_info_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.season_public_info
    ADD CONSTRAINT season_public_info_season_unique UNIQUE (season_id);


ALTER TABLE ONLY public.season_registrations
    ADD CONSTRAINT season_registrations_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.season_registrations
    ADD CONSTRAINT season_registrations_user_id_season_id_unique UNIQUE (user_id, season_id);


ALTER TABLE ONLY public.seasons
    ADD CONSTRAINT seasons_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.seasons
    ADD CONSTRAINT seasons_slug_unique UNIQUE (slug);


ALTER TABLE ONLY public.statistics_projection_repair_cursors
    ADD CONSTRAINT statistics_projection_repair_cursors_pkey PRIMARY KEY (projection_version);


ALTER TABLE ONLY public.steam_profiles
    ADD CONSTRAINT steam_profiles_pkey PRIMARY KEY (steam64);


ALTER TABLE ONLY public.stored_assets
    ADD CONSTRAINT stored_assets_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.team_captain_changes
    ADD CONSTRAINT team_captain_changes_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.team_invitations
    ADD CONSTRAINT team_invitations_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.team_memberships
    ADD CONSTRAINT team_memberships_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.team_name_changes
    ADD CONSTRAINT team_name_changes_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.team_slug_aliases
    ADD CONSTRAINT team_slug_aliases_pkey PRIMARY KEY (slug);


ALTER TABLE ONLY public.teams
    ADD CONSTRAINT teams_pkey1 PRIMARY KEY (id);


ALTER TABLE ONLY public.tournament_honors
    ADD CONSTRAINT tournament_honors_client_request_id_unique UNIQUE (client_request_id);


ALTER TABLE ONLY public.tournament_honors
    ADD CONSTRAINT tournament_honors_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.user_competitive_roles
    ADD CONSTRAINT user_competitive_roles_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.user_competitive_roles
    ADD CONSTRAINT user_competitive_roles_user_role_unique UNIQUE (user_id, role);


ALTER TABLE ONLY public.user_gameplay_steam_ids
    ADD CONSTRAINT user_gameplay_steam_ids_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.user_identities
    ADD CONSTRAINT user_identities_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.user_map_preferences
    ADD CONSTRAINT user_map_preferences_pkey PRIMARY KEY (user_id);


ALTER TABLE ONLY public.user_merge_authorizations
    ADD CONSTRAINT user_merge_authorizations_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.user_merge_ledger
    ADD CONSTRAINT user_merge_ledger_authorization_id_unique UNIQUE (authorization_id);


ALTER TABLE ONLY public.user_merge_ledger
    ADD CONSTRAINT user_merge_ledger_merged_user_id_unique UNIQUE (merged_user_id);


ALTER TABLE ONLY public.user_merge_ledger
    ADD CONSTRAINT user_merge_ledger_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.user_sessions
    ADD CONSTRAINT user_sessions_pkey PRIMARY KEY (user_id);


ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_auth_id_unique UNIQUE (auth_id);


ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_email_unique UNIQUE (email);


ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);


CREATE INDEX admin_invite_claims_invite_id_idx ON public.admin_invite_claims USING btree (invite_id);


CREATE INDEX admin_invite_claims_user_id_idx ON public.admin_invite_claims USING btree (user_id);


CREATE INDEX announcements_scope_status_published_at_idx ON public.announcements USING btree (scope, status, published_at);


CREATE INDEX announcements_season_status_published_at_idx ON public.announcements USING btree (season_id, status, published_at);


CREATE INDEX application_sessions_user_idx ON public.application_sessions USING btree (user_id);


CREATE INDEX audit_logs_season_id_created_at_idx ON public.audit_logs USING btree (season_id, created_at);


CREATE INDEX auth_credentials_user_idx ON public.auth_credentials USING btree (user_id);


CREATE INDEX auth_email_tokens_email_created_idx ON public.auth_email_tokens USING btree (email, created_at);


CREATE INDEX auth_email_tokens_expiry_idx ON public.auth_email_tokens USING btree (expires_at);


CREATE INDEX auth_pending_signups_expiry_idx ON public.auth_pending_signups USING btree (expires_at);


CREATE INDEX bet_ledger_account_idx ON public.bet_ledger USING btree (season_id, account_id);


CREATE INDEX bet_markets_match_idx ON public.bet_markets USING btree (match_id);


CREATE INDEX bet_stakes_market_idx ON public.bet_stakes USING btree (market_id, option_id);


CREATE INDEX community_award_evidence_award_id_idx ON public.community_award_evidence USING btree (award_id);


CREATE INDEX community_awards_season_id_status_idx ON public.community_awards USING btree (season_id, status);


CREATE INDEX community_groups_season_sort_order_idx ON public.community_groups USING btree (season_id, sort_order, created_at);


CREATE UNIQUE INDEX competition_entries_competition_formation_order_unique ON public.competition_entries USING btree (competition_id, formation_order) WHERE (formation_order IS NOT NULL);


CREATE INDEX competition_entries_competition_status_idx ON public.competition_entries USING btree (competition_id, registration_status);


CREATE UNIQUE INDEX competition_entries_one_effective_team_per_competition ON public.competition_entries USING btree (competition_id, team_id) WHERE ((team_id IS NOT NULL) AND (registration_status <> ALL (ARRAY['rejected'::public.competition_entry_registration_status, 'withdrawn'::public.competition_entry_registration_status])));


CREATE INDEX competition_entries_team_history_idx ON public.competition_entries USING btree (team_id, competition_id);


CREATE INDEX competition_entry_active_claims_entry_idx ON public.competition_entry_active_claims USING btree (entry_id);


CREATE INDEX competition_entry_legacy_identities_entry_idx ON public.competition_entry_legacy_identities USING btree (entry_id);


CREATE INDEX competition_entry_participants_user_status_idx ON public.competition_entry_participants USING btree (user_id, status);


CREATE UNIQUE INDEX competition_entry_restriction_overrides_active_unique ON public.competition_entry_restriction_overrides USING btree (entry_id, roster_revision_id, restriction_code) WHERE (revoked_at IS NULL);


CREATE INDEX competition_entry_restriction_overrides_competition_idx ON public.competition_entry_restriction_overrides USING btree (competition_id);


CREATE INDEX competition_entry_restriction_overrides_entry_idx ON public.competition_entry_restriction_overrides USING btree (entry_id, roster_revision_id);


CREATE INDEX competition_qualification_entrants_season_idx ON public.competition_qualification_entrants USING btree (season_id);


CREATE INDEX competitive_platform_ranks_platform_order_idx ON public.competitive_platform_ranks USING btree (platform_key, sort_order);


CREATE UNIQUE INDEX competitive_platform_ranks_platform_rank_key_unique ON public.competitive_platform_ranks USING btree (platform_key, rank_key);


CREATE UNIQUE INDEX competitive_platform_ranks_platform_sort_order_unique ON public.competitive_platform_ranks USING btree (platform_key, sort_order);


CREATE UNIQUE INDEX competitive_platform_seasons_one_current_per_platform ON public.competitive_platform_seasons USING btree (platform) WHERE is_current;


CREATE UNIQUE INDEX competitive_platform_seasons_platform_key_unique ON public.competitive_platform_seasons USING btree (platform, season_key);


CREATE INDEX competitive_platform_seasons_platform_order_idx ON public.competitive_platform_seasons USING btree (platform, sort_order);


CREATE UNIQUE INDEX competitive_platform_seasons_platform_sort_order_unique ON public.competitive_platform_seasons USING btree (platform, sort_order);


CREATE UNIQUE INDEX competitive_rank_facts_identity_unique ON public.competitive_rank_facts USING btree (user_id, platform, kind, COALESCE(platform_season_key, ''::text));


CREATE INDEX competitive_rank_facts_user_platform_idx ON public.competitive_rank_facts USING btree (user_id, platform);


CREATE UNIQUE INDEX conversion_policies_one_current_per_pair ON public.conversion_policies USING btree (source_platform, target_platform) WHERE is_current;


CREATE UNIQUE INDEX conversion_policies_source_target_version_unique ON public.conversion_policies USING btree (source_platform, target_platform, version);


CREATE UNIQUE INDEX coverage_one_active_allocation ON public.coverage_allocations USING btree (match_id) WHERE (released_at IS NULL);


CREATE UNIQUE INDEX coverage_one_active_hold ON public.coverage_holds USING btree (match_id) WHERE (released_at IS NULL);


CREATE INDEX dak_pairing_intents_expires_at_idx ON public.dak_pairing_intents USING btree (expires_at);


CREATE INDEX dak_pairings_user_id_idx ON public.dak_pairings USING btree (user_id);


CREATE INDEX disciplinary_cases_season_subject_idx ON public.disciplinary_cases USING btree (season_id, subject_user_id);


CREATE INDEX disciplinary_cases_status_idx ON public.disciplinary_cases USING btree (status);


CREATE INDEX education_verifications_institution_status_idx ON public.education_verifications USING btree (institution_id, status);


CREATE INDEX education_verifications_user_status_idx ON public.education_verifications USING btree (user_id, status);


CREATE UNIQUE INDEX event_roster_members_participant_current_unique ON public.event_roster_members USING btree (event_roster_id, participant_id) WHERE is_current;


CREATE INDEX event_roster_members_roster_idx ON public.event_roster_members USING btree (event_roster_id);


CREATE UNIQUE INDEX event_roster_members_roster_user_current_unique ON public.event_roster_members USING btree (event_roster_id, user_id) WHERE is_current;


CREATE INDEX feedback_reports_fingerprint_created_at_idx ON public.feedback_reports USING btree (body_fingerprint, created_at);


CREATE INDEX feedback_reports_season_created_at_idx ON public.feedback_reports USING btree (season_id, created_at);


CREATE INDEX feedback_reports_status_created_at_idx ON public.feedback_reports USING btree (status, created_at);


CREATE INDEX feedback_reports_user_created_at_idx ON public.feedback_reports USING btree (user_id, created_at);


CREATE INDEX identity_link_requests_user_status_idx ON public.identity_link_requests USING btree (user_id, status);


CREATE INDEX institutions_name_idx ON public.institutions USING btree (name);


CREATE INDEX major_final_results_season_idx ON public.major_final_results USING btree (season_id);


CREATE INDEX major_prestart_issues_season_category_idx ON public.major_prestart_issues USING btree (season_id, category);


CREATE INDEX major_stage_entrants_run_idx ON public.major_stage_entrants USING btree (stage_run_id);


CREATE INDEX major_stage_runs_season_idx ON public.major_stage_runs USING btree (season_id);


CREATE INDEX major_tournament_entrants_season_idx ON public.major_tournament_entrants USING btree (season_id);


CREATE INDEX major_tournament_seeds_season_idx ON public.major_tournament_seeds USING btree (season_id);


CREATE INDEX match_commentators_user_id_idx ON public.match_commentators USING btree (user_id);


CREATE UNIQUE INDEX match_demo_imports_idempotency_key_unique ON public.match_demo_imports USING btree (idempotency_key) WHERE (idempotency_key IS NOT NULL);


CREATE INDEX match_demo_imports_map_created_at_idx ON public.match_demo_imports USING btree (match_map_id, created_at);


CREATE INDEX match_demo_imports_season_status_idx ON public.match_demo_imports USING btree (season_id, status);


CREATE UNIQUE INDEX match_one_active_live_source ON public.match_live_sessions USING btree (match_id) WHERE (closed_at IS NULL);


CREATE INDEX match_player_stats_match_id_idx ON public.match_player_stats USING btree (match_id);


CREATE INDEX match_player_stats_user_id_idx ON public.match_player_stats USING btree (user_id);


CREATE UNIQUE INDEX match_roster_players_one_veto_representative_per_roster ON public.match_roster_players USING btree (roster_id) WHERE is_veto_representative;


CREATE INDEX match_round_facts_import_id_idx ON public.match_round_facts USING btree (import_id);


CREATE INDEX match_time_proposals_match_id_idx ON public.match_time_proposals USING btree (match_id);


CREATE UNIQUE INDEX match_time_proposals_one_pending ON public.match_time_proposals USING btree (match_id) WHERE (status = 'pending'::text);


CREATE UNIQUE INDEX match_veto_appeals_one_pending_per_incident ON public.match_veto_appeals USING btree (timeout_incident_id) WHERE (status = 'pending'::public.match_veto_appeal_status);


CREATE INDEX match_veto_invalidations_pending_idx ON public.match_veto_invalidations USING btree (updated_at) WHERE (generation > published_generation);


CREATE INDEX match_veto_sessions_active_deadline_idx ON public.match_veto_sessions USING btree (turn_deadline_at) WHERE ((started_at IS NOT NULL) AND (completed_at IS NULL) AND (paused_at IS NULL));


CREATE UNIQUE INDEX match_veto_steps_match_client_request_unique ON public.match_veto_steps USING btree (match_id, client_request_id) WHERE (client_request_id IS NOT NULL);


CREATE INDEX match_veto_timeout_incidents_match_created_idx ON public.match_veto_timeout_incidents USING btree (match_id, created_at);


CREATE INDEX matches_entry_a_id_idx ON public.matches USING btree (entry_a_id);


CREATE INDEX matches_entry_b_id_idx ON public.matches USING btree (entry_b_id);


CREATE UNIQUE INDEX matches_major_stage_run_managed_key_unique ON public.matches USING btree (major_stage_run_id, managed_key) WHERE (ownership = 'major_stage'::public.match_ownership);


CREATE UNIQUE INDEX matches_season_stage_bracket_node_unique ON public.matches USING btree (season_id, stage, bracket_node_id) WHERE (bracket_node_id IS NOT NULL);


CREATE INDEX matches_season_status_scheduled_at_idx ON public.matches USING btree (season_id, status, scheduled_at);


CREATE INDEX mizar_pairing_intents_expires_at_idx ON public.mizar_pairing_intents USING btree (expires_at);


CREATE UNIQUE INDEX mizar_reliable_receipt_dedupe ON public.mizar_reliable_receipts USING btree (session_id, idempotency_key);


CREATE INDEX operator_scoreboard_receipts_map_idx ON public.operator_scoreboard_receipts USING btree (map_id);


CREATE INDEX post_event_adjudications_season_idx ON public.post_event_adjudications USING btree (season_id);


CREATE INDEX post_match_reports_submitted_by_user_id_idx ON public.post_match_reports USING btree (submitted_by_user_id);


CREATE INDEX prediction_ledger_season_account_idx ON public.prediction_ledger USING btree (season_id, account_id);


CREATE INDEX prediction_markets_season_deadline_idx ON public.prediction_markets USING btree (season_id, deadline);


CREATE INDEX prediction_picks_latest_by_account_idx ON public.prediction_picks USING btree (season_id, account_id, contest_id, submitted, version DESC);


CREATE INDEX prediction_stakes_season_market_option_idx ON public.prediction_stakes USING btree (season_id, market_id, option_id);


CREATE UNIQUE INDEX recruitment_intents_one_team_unique ON public.recruitment_intents USING btree (team_id);


CREATE UNIQUE INDEX recruitment_intents_one_user_unique ON public.recruitment_intents USING btree (user_id);


CREATE INDEX recruitment_intents_open_discovery_idx ON public.recruitment_intents USING btree (kind, status, expires_at, updated_at);


CREATE INDEX recruitment_intents_target_season_idx ON public.recruitment_intents USING btree (target_season_id);


CREATE INDEX recruitment_interests_intent_idx ON public.recruitment_interests USING btree (recruitment_intent_id);


CREATE UNIQUE INDEX recruitment_interests_one_user_per_intent_unique ON public.recruitment_interests USING btree (recruitment_intent_id, user_id);


CREATE INDEX recruitment_interests_user_idx ON public.recruitment_interests USING btree (user_id);


CREATE INDEX season_admin_grants_season_id_idx ON public.season_admin_grants USING btree (season_id);


CREATE INDEX season_admin_grants_user_id_idx ON public.season_admin_grants USING btree (user_id);


CREATE INDEX season_contacts_season_sort_order_idx ON public.season_contacts USING btree (season_id, sort_order, created_at);


CREATE UNIQUE INDEX team_invitations_one_pending_direct_per_user ON public.team_invitations USING btree (team_id, invited_user_id) WHERE ((kind = 'direct'::public.team_invitation_kind) AND (status = 'pending'::public.team_invitation_status));


CREATE INDEX team_invitations_team_status_idx ON public.team_invitations USING btree (team_id, status);


CREATE UNIQUE INDEX team_invitations_token_hash_unique ON public.team_invitations USING btree (token_hash);


CREATE INDEX team_invitations_user_status_idx ON public.team_invitations USING btree (invited_user_id, status);


CREATE UNIQUE INDEX team_memberships_one_current_period ON public.team_memberships USING btree (team_id, user_id) WHERE (ended_at IS NULL);


CREATE UNIQUE INDEX team_memberships_one_current_team_per_user ON public.team_memberships USING btree (user_id) WHERE (ended_at IS NULL);


CREATE INDEX team_memberships_team_idx ON public.team_memberships USING btree (team_id);


CREATE INDEX team_memberships_user_idx ON public.team_memberships USING btree (user_id);


CREATE UNIQUE INDEX teams_one_active_captaincy_per_user ON public.teams USING btree (captain_user_id) WHERE (status = 'active'::public.team_lifecycle);


CREATE UNIQUE INDEX teams_slug_unique ON public.teams USING btree (slug);


CREATE UNIQUE INDEX tournament_honors_one_valid_slot_unique ON public.tournament_honors USING btree (season_id, honor_key) WHERE (state = 'valid'::public.honor_state);


CREATE INDEX tournament_honors_season_idx ON public.tournament_honors USING btree (season_id);


CREATE UNIQUE INDEX user_competitive_roles_one_primary_per_user ON public.user_competitive_roles USING btree (user_id) WHERE is_primary;


CREATE INDEX user_competitive_roles_user_idx ON public.user_competitive_roles USING btree (user_id);


CREATE UNIQUE INDEX user_gameplay_steam_ids_active_steam64_unique ON public.user_gameplay_steam_ids USING btree (steam64) WHERE (status = 'active'::public.gameplay_steam_identity_status);


CREATE INDEX user_gameplay_steam_ids_source_import_id_idx ON public.user_gameplay_steam_ids USING btree (source_import_id);


CREATE INDEX user_gameplay_steam_ids_user_id_idx ON public.user_gameplay_steam_ids USING btree (user_id);


CREATE UNIQUE INDEX user_identities_active_normalized_value_unique ON public.user_identities USING btree (kind, normalized_value) WHERE ((status = 'active'::public.user_identity_status) AND (normalized_value IS NOT NULL));


CREATE UNIQUE INDEX user_identities_active_provider_subject_unique ON public.user_identities USING btree (provider, provider_subject) WHERE (status = 'active'::public.user_identity_status);


CREATE UNIQUE INDEX user_identities_one_primary_per_kind_unique ON public.user_identities USING btree (user_id, kind) WHERE ((status = 'active'::public.user_identity_status) AND (is_primary = true));


CREATE INDEX user_identities_user_status_idx ON public.user_identities USING btree (user_id, status);


CREATE INDEX user_merge_authorizations_initiating_status_idx ON public.user_merge_authorizations USING btree (initiating_user_id, status);


CREATE INDEX user_merge_ledger_canonical_user_id_idx ON public.user_merge_ledger USING btree (canonical_user_id);


CREATE UNIQUE INDEX users_active_steam64_unique ON public.users USING btree (steam64) WHERE ((status = 'active'::public.user_status) AND (steam64 IS NOT NULL));


CREATE TRIGGER bet_append_only BEFORE DELETE OR UPDATE ON public.bet_accounts FOR EACH ROW EXECUTE FUNCTION public.rivalhub_prediction_append_only();


CREATE TRIGGER bet_append_only BEFORE DELETE OR UPDATE ON public.bet_ledger FOR EACH ROW EXECUTE FUNCTION public.rivalhub_prediction_append_only();


CREATE TRIGGER bet_append_only BEFORE DELETE OR UPDATE ON public.bet_options FOR EACH ROW EXECUTE FUNCTION public.rivalhub_prediction_append_only();


CREATE TRIGGER bet_append_only BEFORE DELETE OR UPDATE ON public.bet_settlements FOR EACH ROW EXECUTE FUNCTION public.rivalhub_prediction_append_only();


CREATE TRIGGER bet_append_only BEFORE DELETE OR UPDATE ON public.bet_stage_milestones FOR EACH ROW EXECUTE FUNCTION public.rivalhub_prediction_append_only();


CREATE TRIGGER bet_append_only BEFORE DELETE OR UPDATE ON public.bet_stakes FOR EACH ROW EXECUTE FUNCTION public.rivalhub_prediction_append_only();


CREATE TRIGGER bet_frozen_market BEFORE DELETE OR UPDATE ON public.bet_markets FOR EACH ROW EXECUTE FUNCTION public.rivalhub_bet_frozen_market();


CREATE TRIGGER bet_official_outbox AFTER INSERT OR DELETE OR UPDATE ON public.event_roster_members FOR EACH ROW EXECUTE FUNCTION public.rivalhub_bet_official_outbox();


CREATE TRIGGER bet_official_outbox AFTER INSERT OR DELETE OR UPDATE ON public.event_rosters FOR EACH ROW EXECUTE FUNCTION public.rivalhub_bet_official_outbox();


CREATE TRIGGER bet_official_outbox AFTER INSERT OR DELETE OR UPDATE ON public.major_final_results FOR EACH ROW EXECUTE FUNCTION public.rivalhub_bet_official_outbox();


CREATE TRIGGER bet_official_outbox AFTER INSERT OR DELETE OR UPDATE ON public.major_prestart_states FOR EACH ROW EXECUTE FUNCTION public.rivalhub_bet_official_outbox();


CREATE TRIGGER bet_official_outbox AFTER INSERT OR DELETE OR UPDATE ON public.major_stage_runs FOR EACH ROW EXECUTE FUNCTION public.rivalhub_bet_official_outbox();


CREATE TRIGGER bet_official_outbox AFTER INSERT OR DELETE OR UPDATE ON public.major_tournament_entrants FOR EACH ROW EXECUTE FUNCTION public.rivalhub_bet_official_outbox();


CREATE TRIGGER bet_official_outbox AFTER INSERT OR DELETE OR UPDATE ON public.major_tournament_seeds FOR EACH ROW EXECUTE FUNCTION public.rivalhub_bet_official_outbox();


CREATE TRIGGER bet_official_outbox AFTER INSERT OR DELETE OR UPDATE ON public.match_demo_imports FOR EACH ROW EXECUTE FUNCTION public.rivalhub_bet_official_outbox();


CREATE TRIGGER bet_official_outbox AFTER INSERT OR DELETE OR UPDATE ON public.match_maps FOR EACH ROW EXECUTE FUNCTION public.rivalhub_bet_official_outbox();


CREATE TRIGGER bet_official_outbox AFTER INSERT OR DELETE OR UPDATE ON public.match_player_stats FOR EACH ROW EXECUTE FUNCTION public.rivalhub_bet_official_outbox();


CREATE TRIGGER bet_official_outbox AFTER INSERT OR DELETE OR UPDATE ON public.match_veto_appeals FOR EACH ROW EXECUTE FUNCTION public.rivalhub_bet_official_outbox();


CREATE TRIGGER bet_official_outbox AFTER INSERT OR DELETE OR UPDATE ON public.match_veto_sessions FOR EACH ROW EXECUTE FUNCTION public.rivalhub_bet_official_outbox();


CREATE TRIGGER bet_official_outbox AFTER INSERT OR DELETE OR UPDATE ON public.match_veto_timeout_incidents FOR EACH ROW EXECUTE FUNCTION public.rivalhub_bet_official_outbox();


CREATE TRIGGER bet_official_outbox AFTER INSERT OR DELETE OR UPDATE ON public.matches FOR EACH ROW EXECUTE FUNCTION public.rivalhub_bet_official_outbox();


CREATE CONSTRAINT TRIGGER community_award_recipients_consistency AFTER INSERT OR DELETE OR UPDATE ON public.community_award_recipients DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION public.community_awards_check_recipient_trigger();


CREATE TRIGGER community_award_recipients_lock BEFORE INSERT OR DELETE OR UPDATE ON public.community_award_recipients FOR EACH ROW EXECUTE FUNCTION public.community_award_recipients_lock();


CREATE TRIGGER community_awards_advance_result_version BEFORE UPDATE OF status, recipient_user_id, outcome_note, outcome_at, outcome_by_user_id, result_version ON public.community_awards FOR EACH ROW EXECUTE FUNCTION public.community_awards_advance_result_version();


CREATE CONSTRAINT TRIGGER community_awards_recipient_consistency AFTER INSERT OR UPDATE ON public.community_awards DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION public.community_awards_check_recipient_trigger();


CREATE CONSTRAINT TRIGGER competition_entries_current_state_integrity AFTER INSERT OR DELETE OR UPDATE ON public.competition_entries DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION public.rivalhub_assert_competition_entry_current_state();


CREATE CONSTRAINT TRIGGER competition_entries_event_roster_source_integrity AFTER INSERT OR DELETE OR UPDATE ON public.competition_entries DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION public.rivalhub_assert_event_roster_approved_source();


CREATE TRIGGER competition_entry_active_claims_entry_integrity BEFORE INSERT OR UPDATE ON public.competition_entry_active_claims FOR EACH ROW EXECUTE FUNCTION public.rivalhub_assert_competition_entry_aggregate();


CREATE TRIGGER competition_entry_representative_changes_append_only BEFORE DELETE OR UPDATE ON public.competition_entry_representative_changes FOR EACH ROW EXECUTE FUNCTION public.rivalhub_assert_team_entry_history_append_only();


CREATE CONSTRAINT TRIGGER competition_entry_representative_changes_current_state_integrit AFTER INSERT ON public.competition_entry_representative_changes DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION public.rivalhub_assert_competition_entry_current_state();


CREATE CONSTRAINT TRIGGER competition_entry_revisions_event_roster_source_integrity AFTER INSERT OR DELETE OR UPDATE ON public.competition_entry_roster_revisions DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION public.rivalhub_assert_event_roster_approved_source();


CREATE TRIGGER competition_entry_roster_members_entry_integrity BEFORE INSERT OR UPDATE ON public.competition_entry_roster_members FOR EACH ROW EXECUTE FUNCTION public.rivalhub_assert_competition_entry_aggregate();


CREATE CONSTRAINT TRIGGER competition_entry_roster_revisions_current_state_integrity AFTER INSERT OR DELETE OR UPDATE ON public.competition_entry_roster_revisions DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION public.rivalhub_assert_competition_entry_current_state();


CREATE TRIGGER event_roster_members_entry_integrity BEFORE INSERT OR UPDATE ON public.event_roster_members FOR EACH ROW EXECUTE FUNCTION public.rivalhub_assert_competition_entry_aggregate();


CREATE TRIGGER event_roster_members_frozen_immutable BEFORE INSERT OR DELETE OR UPDATE ON public.event_roster_members FOR EACH ROW EXECUTE FUNCTION public.rivalhub_assert_event_roster_mutable();


CREATE CONSTRAINT TRIGGER event_rosters_approved_source_integrity AFTER INSERT OR DELETE OR UPDATE ON public.event_rosters DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION public.rivalhub_assert_event_roster_approved_source();


CREATE TRIGGER event_rosters_entry_integrity BEFORE INSERT OR UPDATE ON public.event_rosters FOR EACH ROW EXECUTE FUNCTION public.rivalhub_assert_competition_entry_aggregate();


CREATE TRIGGER event_rosters_frozen_not_thawed BEFORE UPDATE OF status ON public.event_rosters FOR EACH ROW EXECUTE FUNCTION public.rivalhub_assert_event_roster_not_thawed();


CREATE TRIGGER free_prediction_bp_start AFTER INSERT OR UPDATE OF started_at, completed_at ON public.match_veto_sessions FOR EACH ROW EXECUTE FUNCTION public.capture_free_prediction_start();


CREATE TRIGGER free_prediction_map_start AFTER INSERT OR UPDATE OF started_at, completed_at ON public.match_maps FOR EACH ROW EXECUTE FUNCTION public.capture_free_prediction_start();


CREATE TRIGGER free_prediction_match_start AFTER INSERT OR UPDATE OF gameplay_started_at, status, is_forfeit ON public.matches FOR EACH ROW EXECUTE FUNCTION public.capture_free_prediction_start();


CREATE TRIGGER gameplay_start_permanent BEFORE UPDATE ON public.match_maps FOR EACH ROW EXECUTE FUNCTION public.rivalhub_gameplay_start_is_permanent();


CREATE TRIGGER gameplay_start_permanent BEFORE UPDATE ON public.matches FOR EACH ROW EXECUTE FUNCTION public.rivalhub_gameplay_start_is_permanent();


CREATE CONSTRAINT TRIGGER lineup_population_alias_identity AFTER INSERT OR DELETE OR UPDATE ON public.user_gameplay_steam_ids DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION public.advance_lineup_population_revision();


CREATE CONSTRAINT TRIGGER lineup_population_match_delete AFTER DELETE ON public.matches DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN (((old.status = 'finished'::public.match_status) AND (old.test_config IS NULL))) EXECUTE FUNCTION public.advance_lineup_population_revision();


CREATE CONSTRAINT TRIGGER lineup_population_match_insert AFTER INSERT ON public.match_veto_invalidations DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN ((new.affected_facts ?| ARRAY['statistics'::text, 'map_plan'::text, 'lineups'::text])) EXECUTE FUNCTION public.advance_lineup_population_revision();


CREATE CONSTRAINT TRIGGER lineup_population_match_leaves AFTER UPDATE ON public.matches DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN (((old.status = 'finished'::public.match_status) AND (old.test_config IS NULL) AND ((new.status <> 'finished'::public.match_status) OR (new.test_config IS NOT NULL) OR (old.season_id IS DISTINCT FROM new.season_id) OR (old.completed_at IS DISTINCT FROM new.completed_at)))) EXECUTE FUNCTION public.advance_lineup_population_revision();


CREATE CONSTRAINT TRIGGER lineup_population_match_update AFTER UPDATE ON public.match_veto_invalidations DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN (((new.affected_facts ?| ARRAY['statistics'::text, 'map_plan'::text, 'lineups'::text]) AND ((old.generation IS DISTINCT FROM new.generation) OR (old.affected_facts IS DISTINCT FROM new.affected_facts)))) EXECUTE FUNCTION public.advance_lineup_population_revision();


CREATE CONSTRAINT TRIGGER lineup_population_new_primary_identity AFTER INSERT ON public.users DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN (((new.status = 'active'::public.user_status) AND (new.steam64 IS NOT NULL))) EXECUTE FUNCTION public.advance_lineup_population_revision();


CREATE CONSTRAINT TRIGGER lineup_population_primary_identity AFTER UPDATE ON public.users DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN (((old.status IS DISTINCT FROM new.status) OR (old.steam64 IS DISTINCT FROM new.steam64))) EXECUTE FUNCTION public.advance_lineup_population_revision();


CREATE CONSTRAINT TRIGGER lineup_population_removed_primary_identity AFTER DELETE ON public.users DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN (((old.status = 'active'::public.user_status) AND (old.steam64 IS NOT NULL))) EXECUTE FUNCTION public.advance_lineup_population_revision();


CREATE CONSTRAINT TRIGGER lineup_population_roster_identity AFTER UPDATE ON public.event_roster_members DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN ((old.user_id IS DISTINCT FROM new.user_id)) EXECUTE FUNCTION public.advance_lineup_population_revision();


CREATE CONSTRAINT TRIGGER lineup_population_visibility AFTER UPDATE ON public.seasons DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN (((old.status = 'draft'::public.season_status) IS DISTINCT FROM (new.status = 'draft'::public.season_status))) EXECUTE FUNCTION public.advance_lineup_population_revision();


CREATE CONSTRAINT TRIGGER major_final_results_placement_integrity AFTER INSERT OR UPDATE OF placement_groups, champion_entry_id, season_id ON public.major_final_results DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION public.validate_major_final_result();


CREATE TRIGGER match_commentators_scope_guard BEFORE INSERT OR DELETE OR UPDATE ON public.match_commentators FOR EACH ROW EXECUTE FUNCTION public.enforce_post_match_scope();


CREATE TRIGGER match_roster_players_entry_integrity BEFORE INSERT OR UPDATE ON public.match_roster_players FOR EACH ROW EXECUTE FUNCTION public.rivalhub_assert_competition_entry_aggregate();


CREATE TRIGGER match_rosters_entry_integrity BEFORE INSERT OR UPDATE ON public.match_rosters FOR EACH ROW EXECUTE FUNCTION public.rivalhub_assert_competition_entry_aggregate();


CREATE TRIGGER post_match_reports_scope_guard BEFORE INSERT OR UPDATE ON public.post_match_reports FOR EACH ROW EXECUTE FUNCTION public.enforce_post_match_scope();


CREATE TRIGGER prediction_append_only BEFORE DELETE OR UPDATE ON public.prediction_accounts FOR EACH ROW EXECUTE FUNCTION public.rivalhub_prediction_append_only();


CREATE TRIGGER prediction_append_only BEFORE DELETE OR UPDATE ON public.prediction_judgements FOR EACH ROW EXECUTE FUNCTION public.rivalhub_prediction_append_only();


CREATE TRIGGER prediction_append_only BEFORE DELETE OR UPDATE ON public.prediction_ledger FOR EACH ROW EXECUTE FUNCTION public.rivalhub_prediction_append_only();


CREATE TRIGGER prediction_append_only BEFORE DELETE OR UPDATE ON public.prediction_market_options FOR EACH ROW EXECUTE FUNCTION public.rivalhub_prediction_append_only();


CREATE TRIGGER prediction_append_only BEFORE DELETE OR UPDATE ON public.prediction_picks FOR EACH ROW EXECUTE FUNCTION public.rivalhub_prediction_append_only();


CREATE TRIGGER prediction_append_only BEFORE DELETE OR UPDATE ON public.prediction_settlements FOR EACH ROW EXECUTE FUNCTION public.rivalhub_prediction_append_only();


CREATE TRIGGER prediction_append_only BEFORE DELETE OR UPDATE ON public.prediction_stage_milestones FOR EACH ROW EXECUTE FUNCTION public.rivalhub_prediction_append_only();


CREATE TRIGGER prediction_append_only BEFORE DELETE OR UPDATE ON public.prediction_stakes FOR EACH ROW EXECUTE FUNCTION public.rivalhub_prediction_append_only();


CREATE TRIGGER prediction_frozen_config BEFORE UPDATE ON public.prediction_contests FOR EACH ROW EXECUTE FUNCTION public.rivalhub_prediction_frozen_config();


CREATE TRIGGER prediction_frozen_config BEFORE UPDATE ON public.prediction_markets FOR EACH ROW EXECUTE FUNCTION public.rivalhub_prediction_frozen_config();


CREATE TRIGGER prediction_frozen_config BEFORE UPDATE ON public.prediction_programs FOR EACH ROW EXECUTE FUNCTION public.rivalhub_prediction_frozen_config();


CREATE TRIGGER prediction_official_outbox AFTER INSERT OR DELETE OR UPDATE ON public.major_final_results FOR EACH ROW EXECUTE FUNCTION public.rivalhub_enqueue_predictions();


CREATE TRIGGER prediction_official_outbox AFTER INSERT OR DELETE OR UPDATE ON public.major_prestart_states FOR EACH ROW EXECUTE FUNCTION public.rivalhub_enqueue_predictions();


CREATE TRIGGER prediction_official_outbox AFTER INSERT OR DELETE OR UPDATE ON public.major_stage_entrants FOR EACH ROW EXECUTE FUNCTION public.rivalhub_enqueue_predictions();


CREATE TRIGGER prediction_official_outbox AFTER INSERT OR DELETE OR UPDATE ON public.major_stage_runs FOR EACH ROW EXECUTE FUNCTION public.rivalhub_enqueue_predictions();


CREATE TRIGGER prediction_official_outbox AFTER INSERT OR DELETE OR UPDATE ON public.major_tournament_entrants FOR EACH ROW EXECUTE FUNCTION public.rivalhub_enqueue_predictions();


CREATE TRIGGER prediction_official_outbox AFTER INSERT OR DELETE OR UPDATE ON public.major_tournament_seeds FOR EACH ROW EXECUTE FUNCTION public.rivalhub_enqueue_predictions();


CREATE TRIGGER prediction_official_outbox AFTER INSERT OR DELETE OR UPDATE OF status, score_a, score_b, completed_at, entry_a_id, entry_b_id, scheduled_at, major_stage_run_id, stage ON public.matches FOR EACH ROW EXECUTE FUNCTION public.rivalhub_enqueue_predictions();


CREATE TRIGGER seasons_close_recruitment_on_delete BEFORE DELETE ON public.seasons FOR EACH ROW EXECUTE FUNCTION public.close_recruitment_intents_for_deleted_target_season();


CREATE TRIGGER statistics_invalidation_import AFTER INSERT OR DELETE OR UPDATE OF status, evidence_revision, validated_revision, demo_sha256, payload_sha256, semantic_profile, analysis_version, created_at, match_id, match_map_id ON public.match_demo_imports FOR EACH ROW EXECUTE FUNCTION public.enqueue_match_veto_invalidation('statistics');


CREATE TRIGGER statistics_invalidation_projection AFTER INSERT OR DELETE OR UPDATE ON public.match_demo_stat_projections FOR EACH ROW EXECUTE FUNCTION public.enqueue_match_veto_invalidation('statistics');


CREATE TRIGGER statistics_invalidation_result AFTER UPDATE OF status, score_a, score_b, entry_a_id, entry_b_id, season_id, stage, round, format, major_stage_run_id, is_forfeit, completed_at, test_config, mvp_winner_user_id ON public.matches FOR EACH ROW WHEN ((((old.status = ANY (ARRAY['in_progress'::public.match_status, 'finished'::public.match_status])) OR (new.status = ANY (ARRAY['in_progress'::public.match_status, 'finished'::public.match_status]))) AND ((((((((((((((old.status IS DISTINCT FROM new.status) OR (old.score_a IS DISTINCT FROM new.score_a)) OR (old.score_b IS DISTINCT FROM new.score_b)) OR (old.entry_a_id IS DISTINCT FROM new.entry_a_id)) OR (old.entry_b_id IS DISTINCT FROM new.entry_b_id)) OR (old.season_id IS DISTINCT FROM new.season_id)) OR (old.stage IS DISTINCT FROM new.stage)) OR (old.round IS DISTINCT FROM new.round)) OR (old.format IS DISTINCT FROM new.format)) OR (old.major_stage_run_id IS DISTINCT FROM new.major_stage_run_id)) OR (old.is_forfeit IS DISTINCT FROM new.is_forfeit)) OR (old.completed_at IS DISTINCT FROM new.completed_at)) OR ((old.test_config IS NULL) IS DISTINCT FROM (new.test_config IS NULL))) OR (old.mvp_winner_user_id IS DISTINCT FROM new.mvp_winner_user_id)))) EXECUTE FUNCTION public.enqueue_match_veto_invalidation('statistics');


CREATE TRIGGER statistics_invalidation_scoreboard_delete AFTER DELETE ON public.match_player_stats FOR EACH ROW WHEN ((old.verified_by_admin IS NOT NULL)) EXECUTE FUNCTION public.enqueue_match_veto_invalidation('statistics');


CREATE TRIGGER statistics_invalidation_scoreboard_update AFTER UPDATE OF match_id, map_id, perfect_name, user_id, kills, deaths, assists, hs_percent, first_kills, first_deaths, multi_kills, trade_kills, kast_rounds, clutches, adr, rws, rating_pro, we, dak_import_id, verified_by_admin ON public.match_player_stats FOR EACH ROW WHEN ((((old.verified_by_admin IS NOT NULL) OR (new.verified_by_admin IS NOT NULL)) AND ((((((((((((((((((((old.match_id IS DISTINCT FROM new.match_id) OR (old.map_id IS DISTINCT FROM new.map_id)) OR (old.perfect_name IS DISTINCT FROM new.perfect_name)) OR (old.user_id IS DISTINCT FROM new.user_id)) OR (old.kills IS DISTINCT FROM new.kills)) OR (old.deaths IS DISTINCT FROM new.deaths)) OR (old.assists IS DISTINCT FROM new.assists)) OR (old.hs_percent IS DISTINCT FROM new.hs_percent)) OR (old.first_kills IS DISTINCT FROM new.first_kills)) OR (old.first_deaths IS DISTINCT FROM new.first_deaths)) OR (old.multi_kills IS DISTINCT FROM new.multi_kills)) OR (old.trade_kills IS DISTINCT FROM new.trade_kills)) OR (old.kast_rounds IS DISTINCT FROM new.kast_rounds)) OR (old.clutches IS DISTINCT FROM new.clutches)) OR (old.adr IS DISTINCT FROM new.adr)) OR (old.rws IS DISTINCT FROM new.rws)) OR (old.rating_pro IS DISTINCT FROM new.rating_pro)) OR (old.we IS DISTINCT FROM new.we)) OR (old.dak_import_id IS DISTINCT FROM new.dak_import_id)) OR ((old.verified_by_admin IS NOT NULL) IS DISTINCT FROM (new.verified_by_admin IS NOT NULL))))) EXECUTE FUNCTION public.enqueue_match_veto_invalidation('statistics');


CREATE TRIGGER statistics_invalidation_scoreboard_write AFTER INSERT ON public.match_player_stats FOR EACH ROW WHEN ((new.verified_by_admin IS NOT NULL)) EXECUTE FUNCTION public.enqueue_match_veto_invalidation('statistics');


CREATE TRIGGER team_captain_changes_append_only BEFORE DELETE OR UPDATE ON public.team_captain_changes FOR EACH ROW EXECUTE FUNCTION public.rivalhub_assert_team_entry_history_append_only();


CREATE CONSTRAINT TRIGGER team_captain_changes_current_state_integrity AFTER INSERT ON public.team_captain_changes DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION public.rivalhub_assert_team_current_state();


CREATE CONSTRAINT TRIGGER team_memberships_current_state_integrity AFTER INSERT OR DELETE OR UPDATE ON public.team_memberships DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION public.rivalhub_assert_team_current_state();


CREATE TRIGGER team_name_changes_append_only BEFORE DELETE OR UPDATE ON public.team_name_changes FOR EACH ROW EXECUTE FUNCTION public.rivalhub_assert_team_entry_history_append_only();


CREATE CONSTRAINT TRIGGER team_name_changes_current_state_integrity AFTER INSERT ON public.team_name_changes DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION public.rivalhub_assert_team_current_state();


CREATE CONSTRAINT TRIGGER teams_current_state_integrity AFTER INSERT OR DELETE OR UPDATE ON public.teams DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION public.rivalhub_assert_team_current_state();


CREATE TRIGGER test_match_identity BEFORE UPDATE ON public.matches FOR EACH ROW EXECUTE FUNCTION public.rivalhub_test_match_identity();


CREATE TRIGGER veto_invalidation_delivery AFTER INSERT OR DELETE OR UPDATE ON public.match_maps FOR EACH ROW EXECUTE FUNCTION public.enqueue_match_veto_invalidation();


CREATE TRIGGER veto_invalidation_delivery AFTER INSERT OR DELETE OR UPDATE ON public.match_roster_players FOR EACH ROW EXECUTE FUNCTION public.enqueue_match_veto_invalidation();


CREATE TRIGGER veto_invalidation_delivery AFTER INSERT OR DELETE OR UPDATE ON public.match_rosters FOR EACH ROW EXECUTE FUNCTION public.enqueue_match_veto_invalidation();


CREATE TRIGGER veto_invalidation_delivery AFTER INSERT OR DELETE OR UPDATE ON public.match_veto_appeals FOR EACH ROW EXECUTE FUNCTION public.enqueue_match_veto_invalidation();


CREATE TRIGGER veto_invalidation_delivery AFTER INSERT OR DELETE OR UPDATE ON public.match_veto_sessions FOR EACH ROW EXECUTE FUNCTION public.enqueue_match_veto_invalidation();


CREATE TRIGGER veto_invalidation_delivery AFTER INSERT OR DELETE OR UPDATE ON public.match_veto_steps FOR EACH ROW EXECUTE FUNCTION public.enqueue_match_veto_invalidation();


CREATE TRIGGER veto_invalidation_delivery AFTER INSERT OR DELETE OR UPDATE ON public.match_veto_timeout_incidents FOR EACH ROW EXECUTE FUNCTION public.enqueue_match_veto_invalidation();


ALTER TABLE ONLY public.admin_invite_claims
    ADD CONSTRAINT admin_invite_claims_invite_id_admin_invites_id_fk FOREIGN KEY (invite_id) REFERENCES public.admin_invites(id) ON DELETE CASCADE;


ALTER TABLE ONLY public.admin_invite_claims
    ADD CONSTRAINT admin_invite_claims_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


ALTER TABLE ONLY public.admin_invites
    ADD CONSTRAINT admin_invites_season_id_seasons_id_fk FOREIGN KEY (season_id) REFERENCES public.seasons(id);


ALTER TABLE ONLY public.announcements
    ADD CONSTRAINT announcements_created_by_users_id_fk FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;


ALTER TABLE ONLY public.announcements
    ADD CONSTRAINT announcements_season_id_seasons_id_fk FOREIGN KEY (season_id) REFERENCES public.seasons(id) ON DELETE CASCADE;


ALTER TABLE ONLY public.announcements
    ADD CONSTRAINT announcements_updated_by_users_id_fk FOREIGN KEY (updated_by) REFERENCES public.users(id) ON DELETE SET NULL;


ALTER TABLE ONLY public.application_session_controls
    ADD CONSTRAINT application_session_controls_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


ALTER TABLE ONLY public.application_sessions
    ADD CONSTRAINT application_sessions_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


ALTER TABLE ONLY public.audit_logs
    ADD CONSTRAINT audit_logs_season_id_seasons_id_fk FOREIGN KEY (season_id) REFERENCES public.seasons(id) ON DELETE SET NULL;


ALTER TABLE ONLY public.auth_credentials
    ADD CONSTRAINT auth_credentials_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE RESTRICT;


ALTER TABLE ONLY public.auth_email_tokens
    ADD CONSTRAINT auth_email_tokens_credential_id_auth_credentials_id_fk FOREIGN KEY (credential_id) REFERENCES public.auth_credentials(id) ON DELETE CASCADE;


ALTER TABLE ONLY public.auth_email_tokens
    ADD CONSTRAINT auth_email_tokens_link_request_id_identity_link_requests_id_fk FOREIGN KEY (link_request_id) REFERENCES public.identity_link_requests(id) ON DELETE CASCADE;


ALTER TABLE ONLY public.auth_email_tokens
    ADD CONSTRAINT auth_email_tokens_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


ALTER TABLE ONLY public.bet_accounts
    ADD CONSTRAINT bet_accounts_season_id_bet_programs_season_id_fk FOREIGN KEY (season_id) REFERENCES public.bet_programs(season_id);


ALTER TABLE ONLY public.bet_accounts
    ADD CONSTRAINT bet_accounts_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id);


ALTER TABLE ONLY public.bet_ledger
    ADD CONSTRAINT bet_ledger_account_id_season_id_bet_accounts_id_season_id_fk FOREIGN KEY (account_id, season_id) REFERENCES public.bet_accounts(id, season_id);


ALTER TABLE ONLY public.bet_markets
    ADD CONSTRAINT bet_markets_season_id_bet_programs_season_id_fk FOREIGN KEY (season_id) REFERENCES public.bet_programs(season_id);


ALTER TABLE ONLY public.bet_options
    ADD CONSTRAINT bet_options_market_id_bet_markets_id_fk FOREIGN KEY (market_id) REFERENCES public.bet_markets(id);


ALTER TABLE ONLY public.bet_programs
    ADD CONSTRAINT bet_programs_season_id_seasons_id_fk FOREIGN KEY (season_id) REFERENCES public.seasons(id);


ALTER TABLE ONLY public.bet_settlements
    ADD CONSTRAINT bet_settlements_market_id_bet_markets_id_fk FOREIGN KEY (market_id) REFERENCES public.bet_markets(id);


ALTER TABLE ONLY public.bet_stage_milestones
    ADD CONSTRAINT bet_stage_milestones_season_id_bet_programs_season_id_fk FOREIGN KEY (season_id) REFERENCES public.bet_programs(season_id);


ALTER TABLE ONLY public.bet_stakes
    ADD CONSTRAINT bet_stakes_account_id_season_id_bet_accounts_id_season_id_fk FOREIGN KEY (account_id, season_id) REFERENCES public.bet_accounts(id, season_id);


ALTER TABLE ONLY public.bet_stakes
    ADD CONSTRAINT bet_stakes_market_id_season_id_bet_markets_id_season_id_fk FOREIGN KEY (market_id, season_id) REFERENCES public.bet_markets(id, season_id);


ALTER TABLE ONLY public.bet_stakes
    ADD CONSTRAINT bet_stakes_option_id_market_id_bet_options_id_market_id_fk FOREIGN KEY (option_id, market_id) REFERENCES public.bet_options(id, market_id);


ALTER TABLE ONLY public.captain_votes
    ADD CONSTRAINT captain_votes_candidate_registration_id_season_registrations_id FOREIGN KEY (candidate_registration_id) REFERENCES public.season_registrations(id);


ALTER TABLE ONLY public.captain_votes
    ADD CONSTRAINT captain_votes_voter_registration_id_season_registrations_id_fk FOREIGN KEY (voter_registration_id) REFERENCES public.season_registrations(id);


ALTER TABLE ONLY public.community_award_evidence
    ADD CONSTRAINT community_award_evidence_award_id_community_awards_id_fk FOREIGN KEY (award_id) REFERENCES public.community_awards(id) ON DELETE CASCADE;


ALTER TABLE ONLY public.community_award_evidence
    ADD CONSTRAINT community_award_evidence_candidate_user_id_users_id_fk FOREIGN KEY (candidate_user_id) REFERENCES public.users(id) ON DELETE SET NULL;


ALTER TABLE ONLY public.community_award_evidence
    ADD CONSTRAINT community_award_evidence_match_id_matches_id_fk FOREIGN KEY (match_id) REFERENCES public.matches(id) ON DELETE SET NULL;


ALTER TABLE ONLY public.community_award_evidence
    ADD CONSTRAINT community_award_evidence_submitted_by_user_id_users_id_fk FOREIGN KEY (submitted_by_user_id) REFERENCES public.users(id) ON DELETE RESTRICT;


ALTER TABLE ONLY public.community_award_evidence
    ADD CONSTRAINT community_award_evidence_verified_by_user_id_users_id_fk FOREIGN KEY (verified_by_user_id) REFERENCES public.users(id) ON DELETE RESTRICT;


ALTER TABLE ONLY public.community_award_recipients
    ADD CONSTRAINT community_award_recipients_award_id_community_awards_id_fk FOREIGN KEY (award_id) REFERENCES public.community_awards(id) ON DELETE CASCADE;


ALTER TABLE ONLY public.community_award_recipients
    ADD CONSTRAINT community_award_recipients_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE RESTRICT;


ALTER TABLE ONLY public.community_awards
    ADD CONSTRAINT community_awards_outcome_by_user_id_users_id_fk FOREIGN KEY (outcome_by_user_id) REFERENCES public.users(id) ON DELETE SET NULL;


ALTER TABLE ONLY public.community_awards
    ADD CONSTRAINT community_awards_recipient_user_id_users_id_fk FOREIGN KEY (recipient_user_id) REFERENCES public.users(id) ON DELETE SET NULL;


ALTER TABLE ONLY public.community_awards
    ADD CONSTRAINT community_awards_reviewed_by_user_id_users_id_fk FOREIGN KEY (reviewed_by_user_id) REFERENCES public.users(id) ON DELETE SET NULL;


ALTER TABLE ONLY public.community_awards
    ADD CONSTRAINT community_awards_season_id_seasons_id_fk FOREIGN KEY (season_id) REFERENCES public.seasons(id) ON DELETE CASCADE;


ALTER TABLE ONLY public.community_awards
    ADD CONSTRAINT community_awards_submitted_by_user_id_users_id_fk FOREIGN KEY (submitted_by_user_id) REFERENCES public.users(id) ON DELETE RESTRICT;


ALTER TABLE ONLY public.community_groups
    ADD CONSTRAINT community_groups_season_id_seasons_id_fk FOREIGN KEY (season_id) REFERENCES public.seasons(id) ON DELETE CASCADE;


ALTER TABLE ONLY public.competition_entries
    ADD CONSTRAINT competition_entries_approved_roster_revision_scope_fk FOREIGN KEY (approved_roster_revision_id, id) REFERENCES public.competition_entry_roster_revisions(id, entry_id) DEFERRABLE INITIALLY DEFERRED;


ALTER TABLE ONLY public.competition_entries
    ADD CONSTRAINT competition_entries_competition_id_seasons_id_fk FOREIGN KEY (competition_id) REFERENCES public.seasons(id);


ALTER TABLE ONLY public.competition_entries
    ADD CONSTRAINT competition_entries_current_roster_revision_scope_fk FOREIGN KEY (current_roster_revision_id, id) REFERENCES public.competition_entry_roster_revisions(id, entry_id) DEFERRABLE INITIALLY DEFERRED;


ALTER TABLE ONLY public.competition_entries
    ADD CONSTRAINT competition_entries_representative_user_id_users_id_fk FOREIGN KEY (representative_user_id) REFERENCES public.users(id);


ALTER TABLE ONLY public.competition_entries
    ADD CONSTRAINT competition_entries_source_registration_id_season_registrations FOREIGN KEY (source_registration_id) REFERENCES public.season_registrations(id);


ALTER TABLE ONLY public.competition_entries
    ADD CONSTRAINT competition_entries_team_id_teams_id_fk FOREIGN KEY (team_id) REFERENCES public.teams(id);


ALTER TABLE ONLY public.competition_entry_active_claims
    ADD CONSTRAINT competition_entry_active_claims_competition_id_seasons_id_fk FOREIGN KEY (competition_id) REFERENCES public.seasons(id);


ALTER TABLE ONLY public.competition_entry_active_claims
    ADD CONSTRAINT competition_entry_active_claims_entry_competition_scope_fk FOREIGN KEY (entry_id, competition_id) REFERENCES public.competition_entries(id, competition_id);


ALTER TABLE ONLY public.competition_entry_active_claims
    ADD CONSTRAINT competition_entry_active_claims_entry_id_competition_entries_id FOREIGN KEY (entry_id) REFERENCES public.competition_entries(id);


ALTER TABLE ONLY public.competition_entry_active_claims
    ADD CONSTRAINT competition_entry_active_claims_participant_id_competition_entr FOREIGN KEY (participant_id) REFERENCES public.competition_entry_participants(id);


ALTER TABLE ONLY public.competition_entry_active_claims
    ADD CONSTRAINT competition_entry_active_claims_participant_scope_fk FOREIGN KEY (participant_id, entry_id, user_id) REFERENCES public.competition_entry_participants(id, entry_id, user_id);


ALTER TABLE ONLY public.competition_entry_active_claims
    ADD CONSTRAINT competition_entry_active_claims_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id);


ALTER TABLE ONLY public.competition_entry_legacy_identities
    ADD CONSTRAINT competition_entry_legacy_identities_entry_id_competition_entrie FOREIGN KEY (entry_id) REFERENCES public.competition_entries(id);


ALTER TABLE ONLY public.competition_entry_participants
    ADD CONSTRAINT competition_entry_participants_entry_id_competition_entries_id_ FOREIGN KEY (entry_id) REFERENCES public.competition_entries(id);


ALTER TABLE ONLY public.competition_entry_participants
    ADD CONSTRAINT competition_entry_participants_invited_by_user_id_users_id_fk FOREIGN KEY (invited_by_user_id) REFERENCES public.users(id);


ALTER TABLE ONLY public.competition_entry_participants
    ADD CONSTRAINT competition_entry_participants_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id);


ALTER TABLE ONLY public.competition_entry_representative_changes
    ADD CONSTRAINT competition_entry_representative_changes_entry_id_competition_e FOREIGN KEY (entry_id) REFERENCES public.competition_entries(id);


ALTER TABLE ONLY public.competition_entry_representative_changes
    ADD CONSTRAINT competition_entry_representative_changes_from_user_id_users_id_ FOREIGN KEY (from_user_id) REFERENCES public.users(id);


ALTER TABLE ONLY public.competition_entry_representative_changes
    ADD CONSTRAINT competition_entry_representative_changes_to_user_id_users_id_fk FOREIGN KEY (to_user_id) REFERENCES public.users(id);


ALTER TABLE ONLY public.competition_entry_restriction_overrides
    ADD CONSTRAINT competition_entry_restriction_overrides_competition_id_seasons_ FOREIGN KEY (competition_id) REFERENCES public.seasons(id);


ALTER TABLE ONLY public.competition_entry_restriction_overrides
    ADD CONSTRAINT competition_entry_restriction_overrides_entry_competition_scope FOREIGN KEY (entry_id, competition_id) REFERENCES public.competition_entries(id, competition_id);


ALTER TABLE ONLY public.competition_entry_restriction_overrides
    ADD CONSTRAINT competition_entry_restriction_overrides_entry_id_competition_en FOREIGN KEY (entry_id) REFERENCES public.competition_entries(id);


ALTER TABLE ONLY public.competition_entry_restriction_overrides
    ADD CONSTRAINT competition_entry_restriction_overrides_revision_entry_scope_fk FOREIGN KEY (roster_revision_id, entry_id) REFERENCES public.competition_entry_roster_revisions(id, entry_id);


ALTER TABLE ONLY public.competition_entry_restriction_overrides
    ADD CONSTRAINT competition_entry_restriction_overrides_roster_revision_id_comp FOREIGN KEY (roster_revision_id) REFERENCES public.competition_entry_roster_revisions(id);


ALTER TABLE ONLY public.competition_entry_roster_members
    ADD CONSTRAINT competition_entry_roster_members_participant_id_competition_ent FOREIGN KEY (participant_id) REFERENCES public.competition_entry_participants(id);


ALTER TABLE ONLY public.competition_entry_roster_members
    ADD CONSTRAINT competition_entry_roster_members_revision_id_competition_entry_ FOREIGN KEY (revision_id) REFERENCES public.competition_entry_roster_revisions(id);


ALTER TABLE ONLY public.competition_entry_roster_members
    ADD CONSTRAINT competition_entry_roster_members_team_membership_id_team_member FOREIGN KEY (team_membership_id) REFERENCES public.team_memberships(id);


ALTER TABLE ONLY public.competition_entry_roster_members
    ADD CONSTRAINT competition_entry_roster_members_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id);


ALTER TABLE ONLY public.competition_entry_roster_revisions
    ADD CONSTRAINT competition_entry_roster_revisions_entry_id_competition_entries FOREIGN KEY (entry_id) REFERENCES public.competition_entries(id);


ALTER TABLE ONLY public.competition_entry_submissions
    ADD CONSTRAINT competition_entry_submissions_entry_id_competition_entries_id_f FOREIGN KEY (entry_id) REFERENCES public.competition_entries(id);


ALTER TABLE ONLY public.competition_entry_submissions
    ADD CONSTRAINT competition_entry_submissions_roster_revision_entry_scope_fk FOREIGN KEY (roster_revision_id, entry_id) REFERENCES public.competition_entry_roster_revisions(id, entry_id);


ALTER TABLE ONLY public.competition_entry_submissions
    ADD CONSTRAINT competition_entry_submissions_roster_revision_id_competition_en FOREIGN KEY (roster_revision_id) REFERENCES public.competition_entry_roster_revisions(id);


ALTER TABLE ONLY public.competition_qualification_drafts
    ADD CONSTRAINT competition_qualification_drafts_season_id_seasons_id_fk FOREIGN KEY (season_id) REFERENCES public.seasons(id);


ALTER TABLE ONLY public.competition_qualification_entrants
    ADD CONSTRAINT competition_qualification_entrants_entry_season_scope_fk FOREIGN KEY (competition_entry_id, season_id) REFERENCES public.competition_entries(id, competition_id);


ALTER TABLE ONLY public.competition_qualification_entrants
    ADD CONSTRAINT competition_qualification_entrants_run_season_scope_fk FOREIGN KEY (run_id, season_id) REFERENCES public.competition_qualification_runs(id, season_id);


ALTER TABLE ONLY public.competition_qualification_runs
    ADD CONSTRAINT competition_qualification_runs_season_id_seasons_id_fk FOREIGN KEY (season_id) REFERENCES public.seasons(id);


ALTER TABLE ONLY public.competition_stage_bracket_states
    ADD CONSTRAINT competition_stage_bracket_states_competition_id_seasons_id_fk FOREIGN KEY (competition_id) REFERENCES public.seasons(id) ON DELETE CASCADE;


ALTER TABLE ONLY public.competitive_platform_ranks
    ADD CONSTRAINT competitive_platform_ranks_platform_key_competitive_platforms_k FOREIGN KEY (platform_key) REFERENCES public.competitive_platforms(key) ON DELETE RESTRICT;


ALTER TABLE ONLY public.competitive_platform_seasons
    ADD CONSTRAINT competitive_platform_seasons_platform_competitive_platforms_key FOREIGN KEY (platform) REFERENCES public.competitive_platforms(key) ON DELETE RESTRICT;


ALTER TABLE ONLY public.competitive_rank_facts
    ADD CONSTRAINT competitive_rank_facts_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


ALTER TABLE ONLY public.coverage_allocations
    ADD CONSTRAINT coverage_allocations_match_id_matches_id_fk FOREIGN KEY (match_id) REFERENCES public.matches(id) ON DELETE CASCADE;


ALTER TABLE ONLY public.coverage_allocations
    ADD CONSTRAINT coverage_allocations_slot_id_official_coverage_slots_id_fk FOREIGN KEY (slot_id) REFERENCES public.official_coverage_slots(id);


ALTER TABLE ONLY public.coverage_holds
    ADD CONSTRAINT coverage_holds_match_id_matches_id_fk FOREIGN KEY (match_id) REFERENCES public.matches(id) ON DELETE CASCADE;


ALTER TABLE ONLY public.coverage_holds
    ADD CONSTRAINT coverage_holds_slot_id_official_coverage_slots_id_fk FOREIGN KEY (slot_id) REFERENCES public.official_coverage_slots(id);


ALTER TABLE ONLY public.dak_pairing_intents
    ADD CONSTRAINT dak_pairing_intents_authorized_by_user_id_users_id_fk FOREIGN KEY (authorized_by_user_id) REFERENCES public.users(id) ON DELETE SET NULL;


ALTER TABLE ONLY public.dak_pairings
    ADD CONSTRAINT dak_pairings_pairing_intent_id_dak_pairing_intents_id_fk FOREIGN KEY (pairing_intent_id) REFERENCES public.dak_pairing_intents(id) ON DELETE RESTRICT;


ALTER TABLE ONLY public.dak_pairings
    ADD CONSTRAINT dak_pairings_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE RESTRICT;


ALTER TABLE ONLY public.disciplinary_case_idempotency
    ADD CONSTRAINT disciplinary_case_idempotency_case_id_disciplinary_cases_id_fk FOREIGN KEY (case_id) REFERENCES public.disciplinary_cases(id) ON DELETE CASCADE;


ALTER TABLE ONLY public.disciplinary_cases
    ADD CONSTRAINT disciplinary_cases_season_id_seasons_id_fk FOREIGN KEY (season_id) REFERENCES public.seasons(id);


ALTER TABLE ONLY public.disciplinary_cases
    ADD CONSTRAINT disciplinary_cases_subject_user_id_users_id_fk FOREIGN KEY (subject_user_id) REFERENCES public.users(id);


ALTER TABLE ONLY public.draft_picks
    ADD CONSTRAINT draft_picks_entry_id_competition_entries_id_fk FOREIGN KEY (entry_id) REFERENCES public.competition_entries(id);


ALTER TABLE ONLY public.draft_picks
    ADD CONSTRAINT draft_picks_registration_id_season_registrations_id_fk FOREIGN KEY (registration_id) REFERENCES public.season_registrations(id);


ALTER TABLE ONLY public.draft_picks
    ADD CONSTRAINT draft_picks_season_id_seasons_id_fk FOREIGN KEY (season_id) REFERENCES public.seasons(id);


ALTER TABLE ONLY public.draft_state
    ADD CONSTRAINT draft_state_current_entry_id_competition_entries_id_fk FOREIGN KEY (current_entry_id) REFERENCES public.competition_entries(id);


ALTER TABLE ONLY public.draft_state
    ADD CONSTRAINT draft_state_season_id_seasons_id_fk FOREIGN KEY (season_id) REFERENCES public.seasons(id);


ALTER TABLE ONLY public.education_verifications
    ADD CONSTRAINT education_verifications_institution_id_institutions_id_fk FOREIGN KEY (institution_id) REFERENCES public.institutions(id);


ALTER TABLE ONLY public.education_verifications
    ADD CONSTRAINT education_verifications_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id);


ALTER TABLE ONLY public.event_roster_members
    ADD CONSTRAINT event_roster_members_education_verification_id_education_verifi FOREIGN KEY (education_verification_id) REFERENCES public.education_verifications(id);


ALTER TABLE ONLY public.event_roster_members
    ADD CONSTRAINT event_roster_members_event_roster_id_event_rosters_id_fk FOREIGN KEY (event_roster_id) REFERENCES public.event_rosters(id);


ALTER TABLE ONLY public.event_roster_members
    ADD CONSTRAINT event_roster_members_participant_id_competition_entry_participa FOREIGN KEY (participant_id) REFERENCES public.competition_entry_participants(id);


ALTER TABLE ONLY public.event_roster_members
    ADD CONSTRAINT event_roster_members_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id);


ALTER TABLE ONLY public.event_rosters
    ADD CONSTRAINT event_rosters_entry_id_competition_entries_id_fk FOREIGN KEY (entry_id) REFERENCES public.competition_entries(id);


ALTER TABLE ONLY public.event_rosters
    ADD CONSTRAINT event_rosters_source_roster_revision_entry_scope_fk FOREIGN KEY (source_roster_revision_id, entry_id) REFERENCES public.competition_entry_roster_revisions(id, entry_id);


ALTER TABLE ONLY public.event_rosters
    ADD CONSTRAINT event_rosters_source_roster_revision_id_competition_entry_roste FOREIGN KEY (source_roster_revision_id) REFERENCES public.competition_entry_roster_revisions(id);


ALTER TABLE ONLY public.feedback_reports
    ADD CONSTRAINT feedback_reports_season_id_seasons_id_fk FOREIGN KEY (season_id) REFERENCES public.seasons(id) ON DELETE SET NULL;


ALTER TABLE ONLY public.feedback_reports
    ADD CONSTRAINT feedback_reports_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE SET NULL;


ALTER TABLE ONLY public.free_prediction_choices
    ADD CONSTRAINT free_prediction_choices_season_id_seasons_id_fk FOREIGN KEY (season_id) REFERENCES public.seasons(id);


ALTER TABLE ONLY public.free_prediction_choices
    ADD CONSTRAINT free_prediction_choices_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id);


ALTER TABLE ONLY public.free_prediction_locks
    ADD CONSTRAINT free_prediction_locks_season_id_seasons_id_fk FOREIGN KEY (season_id) REFERENCES public.seasons(id);


ALTER TABLE ONLY public.free_prediction_requests
    ADD CONSTRAINT free_prediction_requests_choice_id_free_prediction_choices_id_f FOREIGN KEY (choice_id) REFERENCES public.free_prediction_choices(id);


ALTER TABLE ONLY public.free_prediction_requests
    ADD CONSTRAINT free_prediction_requests_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id);


ALTER TABLE ONLY public.identity_link_requests
    ADD CONSTRAINT identity_link_requests_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


ALTER TABLE ONLY public.institution_email_domains
    ADD CONSTRAINT institution_email_domains_institution_id_institutions_id_fk FOREIGN KEY (institution_id) REFERENCES public.institutions(id);


ALTER TABLE ONLY public.major_final_results
    ADD CONSTRAINT major_final_results_champion_entry_id_competition_entries_id_fk FOREIGN KEY (champion_entry_id) REFERENCES public.competition_entries(id);


ALTER TABLE ONLY public.major_final_results
    ADD CONSTRAINT major_final_results_champion_entry_season_scope_fk FOREIGN KEY (champion_entry_id, season_id) REFERENCES public.competition_entries(id, competition_id);


ALTER TABLE ONLY public.major_final_results
    ADD CONSTRAINT major_final_results_playoff_run_season_scope_fk FOREIGN KEY (playoff_stage_run_id, season_id) REFERENCES public.major_stage_runs(id, season_id);


ALTER TABLE ONLY public.major_final_results
    ADD CONSTRAINT major_final_results_playoff_stage_run_id_major_stage_runs_id_fk FOREIGN KEY (playoff_stage_run_id) REFERENCES public.major_stage_runs(id);


ALTER TABLE ONLY public.major_final_results
    ADD CONSTRAINT major_final_results_season_id_seasons_id_fk FOREIGN KEY (season_id) REFERENCES public.seasons(id);


ALTER TABLE ONLY public.major_prestart_issues
    ADD CONSTRAINT major_prestart_issues_season_id_seasons_id_fk FOREIGN KEY (season_id) REFERENCES public.seasons(id);


ALTER TABLE ONLY public.major_prestart_states
    ADD CONSTRAINT major_prestart_states_season_id_seasons_id_fk FOREIGN KEY (season_id) REFERENCES public.seasons(id);


ALTER TABLE ONLY public.major_seed_recommendation_snapshots
    ADD CONSTRAINT major_seed_recommendation_snapshots_season_id_seasons_id_fk FOREIGN KEY (season_id) REFERENCES public.seasons(id);


ALTER TABLE ONLY public.major_stage_entrants
    ADD CONSTRAINT major_stage_entrants_run_season_scope_fk FOREIGN KEY (stage_run_id, season_id) REFERENCES public.major_stage_runs(id, season_id);


ALTER TABLE ONLY public.major_stage_entrants
    ADD CONSTRAINT major_stage_entrants_season_id_seasons_id_fk FOREIGN KEY (season_id) REFERENCES public.seasons(id);


ALTER TABLE ONLY public.major_stage_entrants
    ADD CONSTRAINT major_stage_entrants_stage_run_id_major_stage_runs_id_fk FOREIGN KEY (stage_run_id) REFERENCES public.major_stage_runs(id) ON DELETE CASCADE;


ALTER TABLE ONLY public.major_stage_entrants
    ADD CONSTRAINT major_stage_entrants_tournament_entrant_id_major_tournament_ent FOREIGN KEY (tournament_entrant_id) REFERENCES public.major_tournament_entrants(id);


ALTER TABLE ONLY public.major_stage_entrants
    ADD CONSTRAINT major_stage_entrants_tournament_entrant_season_scope_fk FOREIGN KEY (tournament_entrant_id, season_id) REFERENCES public.major_tournament_entrants(id, season_id);


ALTER TABLE ONLY public.major_stage_runs
    ADD CONSTRAINT major_stage_runs_season_id_seasons_id_fk FOREIGN KEY (season_id) REFERENCES public.seasons(id);


ALTER TABLE ONLY public.major_tournament_entrants
    ADD CONSTRAINT major_tournament_entrants_competition_entry_id_competition_entr FOREIGN KEY (competition_entry_id) REFERENCES public.competition_entries(id);


ALTER TABLE ONLY public.major_tournament_entrants
    ADD CONSTRAINT major_tournament_entrants_entry_season_scope_fk FOREIGN KEY (competition_entry_id, season_id) REFERENCES public.competition_entries(id, competition_id);


ALTER TABLE ONLY public.major_tournament_entrants
    ADD CONSTRAINT major_tournament_entrants_season_id_seasons_id_fk FOREIGN KEY (season_id) REFERENCES public.seasons(id);


ALTER TABLE ONLY public.major_tournament_seeds
    ADD CONSTRAINT major_tournament_seeds_entrant_season_scope_fk FOREIGN KEY (tournament_entrant_id, season_id) REFERENCES public.major_tournament_entrants(id, season_id);


ALTER TABLE ONLY public.major_tournament_seeds
    ADD CONSTRAINT major_tournament_seeds_season_id_seasons_id_fk FOREIGN KEY (season_id) REFERENCES public.seasons(id);


ALTER TABLE ONLY public.major_tournament_seeds
    ADD CONSTRAINT major_tournament_seeds_tournament_entrant_id_major_tournament_e FOREIGN KEY (tournament_entrant_id) REFERENCES public.major_tournament_entrants(id);


ALTER TABLE ONLY public.match_commentators
    ADD CONSTRAINT match_commentators_added_by_user_id_users_id_fk FOREIGN KEY (added_by_user_id) REFERENCES public.users(id) ON DELETE RESTRICT;


ALTER TABLE ONLY public.match_commentators
    ADD CONSTRAINT match_commentators_match_id_matches_id_fk FOREIGN KEY (match_id) REFERENCES public.matches(id) ON DELETE CASCADE;


ALTER TABLE ONLY public.match_commentators
    ADD CONSTRAINT match_commentators_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE RESTRICT;


ALTER TABLE ONLY public.match_demo_imports
    ADD CONSTRAINT match_demo_imports_match_id_matches_id_fk FOREIGN KEY (match_id) REFERENCES public.matches(id) ON DELETE RESTRICT;


ALTER TABLE ONLY public.match_demo_imports
    ADD CONSTRAINT match_demo_imports_match_map_id_match_maps_id_fk FOREIGN KEY (match_map_id) REFERENCES public.match_maps(id) ON DELETE RESTRICT;


ALTER TABLE ONLY public.match_demo_imports
    ADD CONSTRAINT match_demo_imports_submitted_by_pairing_id_dak_pairings_id_fk FOREIGN KEY (submitted_by_pairing_id) REFERENCES public.dak_pairings(id) ON DELETE RESTRICT;


ALTER TABLE ONLY public.match_demo_stat_projections
    ADD CONSTRAINT match_demo_stat_projections_import_id_match_demo_imports_id_fk FOREIGN KEY (import_id) REFERENCES public.match_demo_imports(id) ON DELETE CASCADE;


ALTER TABLE ONLY public.match_lineup_incidents
    ADD CONSTRAINT match_lineup_incidents_entry_id_competition_entries_id_fk FOREIGN KEY (entry_id) REFERENCES public.competition_entries(id);


ALTER TABLE ONLY public.match_lineup_incidents
    ADD CONSTRAINT match_lineup_incidents_match_id_matches_id_fk FOREIGN KEY (match_id) REFERENCES public.matches(id) ON DELETE CASCADE;


ALTER TABLE ONLY public.match_live_sessions
    ADD CONSTRAINT match_live_sessions_installation_id_mizar_installations_id_fk FOREIGN KEY (installation_id) REFERENCES public.mizar_installations(id);


ALTER TABLE ONLY public.match_live_sessions
    ADD CONSTRAINT match_live_sessions_match_id_matches_id_fk FOREIGN KEY (match_id) REFERENCES public.matches(id) ON DELETE CASCADE;


ALTER TABLE ONLY public.match_maps
    ADD CONSTRAINT match_maps_match_id_matches_id_fk FOREIGN KEY (match_id) REFERENCES public.matches(id);


ALTER TABLE ONLY public.match_maps
    ADD CONSTRAINT match_maps_picked_by_entry_id_competition_entries_id_fk FOREIGN KEY (picked_by_entry_id) REFERENCES public.competition_entries(id);


ALTER TABLE ONLY public.match_mvp_votes
    ADD CONSTRAINT match_mvp_votes_match_id_matches_id_fk FOREIGN KEY (match_id) REFERENCES public.matches(id);


ALTER TABLE ONLY public.match_mvp_votes
    ADD CONSTRAINT match_mvp_votes_player_user_id_users_id_fk FOREIGN KEY (player_user_id) REFERENCES public.users(id);


ALTER TABLE ONLY public.match_mvp_votes
    ADD CONSTRAINT match_mvp_votes_voter_user_id_users_id_fk FOREIGN KEY (voter_user_id) REFERENCES public.users(id);


ALTER TABLE ONLY public.match_player_stats
    ADD CONSTRAINT match_player_stats_dak_import_id_match_demo_imports_id_fk FOREIGN KEY (dak_import_id) REFERENCES public.match_demo_imports(id) ON DELETE SET NULL;


ALTER TABLE ONLY public.match_player_stats
    ADD CONSTRAINT match_player_stats_map_id_match_maps_id_fk FOREIGN KEY (map_id) REFERENCES public.match_maps(id);


ALTER TABLE ONLY public.match_player_stats
    ADD CONSTRAINT match_player_stats_match_id_matches_id_fk FOREIGN KEY (match_id) REFERENCES public.matches(id);


ALTER TABLE ONLY public.match_player_stats
    ADD CONSTRAINT match_player_stats_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id);


ALTER TABLE ONLY public.match_roster_players
    ADD CONSTRAINT match_roster_players_event_roster_member_id_event_roster_member FOREIGN KEY (event_roster_member_id) REFERENCES public.event_roster_members(id);


ALTER TABLE ONLY public.match_roster_players
    ADD CONSTRAINT match_roster_players_roster_id_match_rosters_id_fk FOREIGN KEY (roster_id) REFERENCES public.match_rosters(id) ON DELETE CASCADE;


ALTER TABLE ONLY public.match_rosters
    ADD CONSTRAINT match_rosters_entry_id_competition_entries_id_fk FOREIGN KEY (entry_id) REFERENCES public.competition_entries(id);


ALTER TABLE ONLY public.match_rosters
    ADD CONSTRAINT match_rosters_match_id_matches_id_fk FOREIGN KEY (match_id) REFERENCES public.matches(id);


ALTER TABLE ONLY public.match_rosters
    ADD CONSTRAINT match_rosters_submitted_by_users_id_fk FOREIGN KEY (submitted_by) REFERENCES public.users(id);


ALTER TABLE ONLY public.match_round_facts
    ADD CONSTRAINT match_round_facts_import_id_match_demo_imports_id_fk FOREIGN KEY (import_id) REFERENCES public.match_demo_imports(id) ON DELETE CASCADE;


ALTER TABLE ONLY public.match_time_proposals
    ADD CONSTRAINT match_time_proposals_force_assigned_by_users_id_fk FOREIGN KEY (force_assigned_by) REFERENCES public.users(id);


ALTER TABLE ONLY public.match_time_proposals
    ADD CONSTRAINT match_time_proposals_match_id_matches_id_fk FOREIGN KEY (match_id) REFERENCES public.matches(id);


ALTER TABLE ONLY public.match_time_proposals
    ADD CONSTRAINT match_time_proposals_proposed_by_entry_id_competition_entries_i FOREIGN KEY (proposed_by_entry_id) REFERENCES public.competition_entries(id);


ALTER TABLE ONLY public.match_time_proposals
    ADD CONSTRAINT match_time_proposals_proposed_by_users_id_fk FOREIGN KEY (proposed_by) REFERENCES public.users(id);


ALTER TABLE ONLY public.match_veto_appeals
    ADD CONSTRAINT match_veto_appeals_resolved_by_users_id_fk FOREIGN KEY (resolved_by) REFERENCES public.users(id) ON DELETE SET NULL;


ALTER TABLE ONLY public.match_veto_appeals
    ADD CONSTRAINT match_veto_appeals_submitted_by_users_id_fk FOREIGN KEY (submitted_by) REFERENCES public.users(id);


ALTER TABLE ONLY public.match_veto_appeals
    ADD CONSTRAINT match_veto_appeals_timeout_incident_id_match_veto_timeout_incid FOREIGN KEY (timeout_incident_id) REFERENCES public.match_veto_timeout_incidents(id) ON DELETE CASCADE;


ALTER TABLE ONLY public.match_veto_invalidations
    ADD CONSTRAINT match_veto_invalidations_match_id_matches_id_fk FOREIGN KEY (match_id) REFERENCES public.matches(id) ON DELETE CASCADE;


ALTER TABLE ONLY public.match_veto_sessions
    ADD CONSTRAINT match_veto_sessions_entry_a_start_requested_by_users_id_fk FOREIGN KEY (entry_a_start_requested_by) REFERENCES public.users(id) ON DELETE SET NULL;


ALTER TABLE ONLY public.match_veto_sessions
    ADD CONSTRAINT match_veto_sessions_entry_b_start_requested_by_users_id_fk FOREIGN KEY (entry_b_start_requested_by) REFERENCES public.users(id) ON DELETE SET NULL;


ALTER TABLE ONLY public.match_veto_sessions
    ADD CONSTRAINT match_veto_sessions_match_id_matches_id_fk FOREIGN KEY (match_id) REFERENCES public.matches(id) ON DELETE CASCADE;


ALTER TABLE ONLY public.match_veto_sessions
    ADD CONSTRAINT match_veto_sessions_paused_by_users_id_fk FOREIGN KEY (paused_by) REFERENCES public.users(id) ON DELETE SET NULL;


ALTER TABLE ONLY public.match_veto_sessions
    ADD CONSTRAINT match_veto_sessions_privileged_entry_id_competition_entries_id_ FOREIGN KEY (privileged_entry_id) REFERENCES public.competition_entries(id);


ALTER TABLE ONLY public.match_veto_sessions
    ADD CONSTRAINT match_veto_sessions_veto_team_a_entry_id_competition_entries_id FOREIGN KEY (veto_team_a_entry_id) REFERENCES public.competition_entries(id);


ALTER TABLE ONLY public.match_veto_steps
    ADD CONSTRAINT match_veto_steps_actor_user_id_users_id_fk FOREIGN KEY (actor_user_id) REFERENCES public.users(id) ON DELETE SET NULL;


ALTER TABLE ONLY public.match_veto_steps
    ADD CONSTRAINT match_veto_steps_entry_id_competition_entries_id_fk FOREIGN KEY (entry_id) REFERENCES public.competition_entries(id);


ALTER TABLE ONLY public.match_veto_steps
    ADD CONSTRAINT match_veto_steps_match_id_matches_id_fk FOREIGN KEY (match_id) REFERENCES public.matches(id);


ALTER TABLE ONLY public.match_veto_timeout_incidents
    ADD CONSTRAINT match_veto_timeout_incidents_entry_id_competition_entries_id_fk FOREIGN KEY (entry_id) REFERENCES public.competition_entries(id);


ALTER TABLE ONLY public.match_veto_timeout_incidents
    ADD CONSTRAINT match_veto_timeout_incidents_match_id_matches_id_fk FOREIGN KEY (match_id) REFERENCES public.matches(id) ON DELETE CASCADE;


ALTER TABLE ONLY public.match_veto_timeout_incidents
    ADD CONSTRAINT match_veto_timeout_incidents_representative_user_id_users_id_fk FOREIGN KEY (representative_user_id) REFERENCES public.users(id) ON DELETE SET NULL;


ALTER TABLE ONLY public.matches
    ADD CONSTRAINT matches_entry_a_id_competition_entries_id_fk FOREIGN KEY (entry_a_id) REFERENCES public.competition_entries(id);


ALTER TABLE ONLY public.matches
    ADD CONSTRAINT matches_entry_a_season_scope_fk FOREIGN KEY (entry_a_id, season_id) REFERENCES public.competition_entries(id, competition_id);


ALTER TABLE ONLY public.matches
    ADD CONSTRAINT matches_entry_b_id_competition_entries_id_fk FOREIGN KEY (entry_b_id) REFERENCES public.competition_entries(id);


ALTER TABLE ONLY public.matches
    ADD CONSTRAINT matches_entry_b_season_scope_fk FOREIGN KEY (entry_b_id, season_id) REFERENCES public.competition_entries(id, competition_id);


ALTER TABLE ONLY public.matches
    ADD CONSTRAINT matches_major_stage_run_id_major_stage_runs_id_fk FOREIGN KEY (major_stage_run_id) REFERENCES public.major_stage_runs(id);


ALTER TABLE ONLY public.matches
    ADD CONSTRAINT matches_major_stage_run_season_stage_scope_fk FOREIGN KEY (major_stage_run_id, season_id, stage) REFERENCES public.major_stage_runs(id, season_id, stage_key);


ALTER TABLE ONLY public.matches
    ADD CONSTRAINT matches_qualification_run_season_scope_fk FOREIGN KEY (qualification_run_id, season_id) REFERENCES public.competition_qualification_runs(id, season_id);


ALTER TABLE ONLY public.matches
    ADD CONSTRAINT matches_season_id_seasons_id_fk FOREIGN KEY (season_id) REFERENCES public.seasons(id);


ALTER TABLE ONLY public.mizar_claim_receipts
    ADD CONSTRAINT mizar_claim_receipts_installation_id_mizar_installations_id_fk FOREIGN KEY (installation_id) REFERENCES public.mizar_installations(id);


ALTER TABLE ONLY public.mizar_claim_receipts
    ADD CONSTRAINT mizar_claim_receipts_match_id_matches_id_fk FOREIGN KEY (match_id) REFERENCES public.matches(id) ON DELETE CASCADE;


ALTER TABLE ONLY public.mizar_claim_receipts
    ADD CONSTRAINT mizar_claim_receipts_source_id_match_live_sessions_id_fk FOREIGN KEY (source_id) REFERENCES public.match_live_sessions(id);


ALTER TABLE ONLY public.mizar_installations
    ADD CONSTRAINT mizar_installations_authorized_by_user_id_users_id_fk FOREIGN KEY (authorized_by_user_id) REFERENCES public.users(id) ON DELETE RESTRICT;


ALTER TABLE ONLY public.mizar_installations
    ADD CONSTRAINT mizar_installations_competition_id_seasons_id_fk FOREIGN KEY (competition_id) REFERENCES public.seasons(id);


ALTER TABLE ONLY public.mizar_installations
    ADD CONSTRAINT mizar_installations_pairing_intent_id_mizar_pairing_intents_id_ FOREIGN KEY (pairing_intent_id) REFERENCES public.mizar_pairing_intents(id) ON DELETE RESTRICT;


ALTER TABLE ONLY public.mizar_legacy_claim_fences
    ADD CONSTRAINT mizar_legacy_claim_fences_installation_id_mizar_installations_i FOREIGN KEY (installation_id) REFERENCES public.mizar_installations(id) ON DELETE CASCADE;


ALTER TABLE ONLY public.mizar_legacy_claim_fences
    ADD CONSTRAINT mizar_legacy_claim_fences_match_id_matches_id_fk FOREIGN KEY (match_id) REFERENCES public.matches(id) ON DELETE CASCADE;


ALTER TABLE ONLY public.mizar_pairing_intents
    ADD CONSTRAINT mizar_pairing_intents_authorized_by_user_id_users_id_fk FOREIGN KEY (authorized_by_user_id) REFERENCES public.users(id) ON DELETE RESTRICT;


ALTER TABLE ONLY public.mizar_pairing_intents
    ADD CONSTRAINT mizar_pairing_intents_competition_id_seasons_id_fk FOREIGN KEY (competition_id) REFERENCES public.seasons(id);


ALTER TABLE ONLY public.mizar_reliable_receipts
    ADD CONSTRAINT mizar_reliable_receipts_session_id_match_live_sessions_id_fk FOREIGN KEY (session_id) REFERENCES public.match_live_sessions(id) ON DELETE CASCADE;


ALTER TABLE ONLY public.official_coverage_slots
    ADD CONSTRAINT official_coverage_slots_season_id_seasons_id_fk FOREIGN KEY (season_id) REFERENCES public.seasons(id);


ALTER TABLE ONLY public.operator_scoreboard_receipts
    ADD CONSTRAINT operator_scoreboard_receipts_actor_user_id_users_id_fk FOREIGN KEY (actor_user_id) REFERENCES public.users(id) ON DELETE CASCADE;


ALTER TABLE ONLY public.operator_scoreboard_receipts
    ADD CONSTRAINT operator_scoreboard_receipts_map_id_match_maps_id_fk FOREIGN KEY (map_id) REFERENCES public.match_maps(id) ON DELETE CASCADE;


ALTER TABLE ONLY public.post_event_adjudications
    ADD CONSTRAINT post_event_adjudications_season_id_seasons_id_fk FOREIGN KEY (season_id) REFERENCES public.seasons(id);


ALTER TABLE ONLY public.post_event_adjudications
    ADD CONSTRAINT post_event_adjudications_target_entry_id_competition_entries_id FOREIGN KEY (target_entry_id) REFERENCES public.competition_entries(id);


ALTER TABLE ONLY public.post_event_adjudications
    ADD CONSTRAINT post_event_adjudications_target_match_id_matches_id_fk FOREIGN KEY (target_match_id) REFERENCES public.matches(id);


ALTER TABLE ONLY public.post_event_adjudications
    ADD CONSTRAINT post_event_adjudications_target_user_id_users_id_fk FOREIGN KEY (target_user_id) REFERENCES public.users(id);


ALTER TABLE ONLY public.post_match_reports
    ADD CONSTRAINT post_match_reports_match_id_matches_id_fk FOREIGN KEY (match_id) REFERENCES public.matches(id) ON DELETE CASCADE;


ALTER TABLE ONLY public.post_match_reports
    ADD CONSTRAINT post_match_reports_submitted_by_user_id_users_id_fk FOREIGN KEY (submitted_by_user_id) REFERENCES public.users(id) ON DELETE RESTRICT;


ALTER TABLE ONLY public.prediction_accounts
    ADD CONSTRAINT prediction_accounts_season_id_prediction_programs_season_id_fk FOREIGN KEY (season_id) REFERENCES public.prediction_programs(season_id);


ALTER TABLE ONLY public.prediction_accounts
    ADD CONSTRAINT prediction_accounts_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id);


ALTER TABLE ONLY public.prediction_contests
    ADD CONSTRAINT prediction_contests_season_id_prediction_programs_season_id_fk FOREIGN KEY (season_id) REFERENCES public.prediction_programs(season_id);


ALTER TABLE ONLY public.prediction_jobs
    ADD CONSTRAINT prediction_jobs_season_id_prediction_programs_season_id_fk FOREIGN KEY (season_id) REFERENCES public.prediction_programs(season_id);


ALTER TABLE ONLY public.prediction_judgements
    ADD CONSTRAINT prediction_judgements_contest_id_prediction_contests_id_fk FOREIGN KEY (contest_id) REFERENCES public.prediction_contests(id);


ALTER TABLE ONLY public.prediction_ledger
    ADD CONSTRAINT prediction_ledger_account_id_season_id_prediction_accounts_id_s FOREIGN KEY (account_id, season_id) REFERENCES public.prediction_accounts(id, season_id);


ALTER TABLE ONLY public.prediction_market_options
    ADD CONSTRAINT prediction_market_options_market_id_prediction_markets_id_fk FOREIGN KEY (market_id) REFERENCES public.prediction_markets(id);


ALTER TABLE ONLY public.prediction_markets
    ADD CONSTRAINT prediction_markets_season_id_prediction_programs_season_id_fk FOREIGN KEY (season_id) REFERENCES public.prediction_programs(season_id);


ALTER TABLE ONLY public.prediction_picks
    ADD CONSTRAINT prediction_picks_account_id_season_id_prediction_accounts_id_se FOREIGN KEY (account_id, season_id) REFERENCES public.prediction_accounts(id, season_id);


ALTER TABLE ONLY public.prediction_picks
    ADD CONSTRAINT prediction_picks_contest_id_season_id_prediction_contests_id_se FOREIGN KEY (contest_id, season_id) REFERENCES public.prediction_contests(id, season_id);


ALTER TABLE ONLY public.prediction_programs
    ADD CONSTRAINT prediction_programs_season_id_seasons_id_fk FOREIGN KEY (season_id) REFERENCES public.seasons(id);


ALTER TABLE ONLY public.prediction_settlements
    ADD CONSTRAINT prediction_settlements_market_id_prediction_markets_id_fk FOREIGN KEY (market_id) REFERENCES public.prediction_markets(id);


ALTER TABLE ONLY public.prediction_stage_milestones
    ADD CONSTRAINT prediction_stage_milestones_season_id_prediction_programs_seaso FOREIGN KEY (season_id) REFERENCES public.prediction_programs(season_id);


ALTER TABLE ONLY public.prediction_stakes
    ADD CONSTRAINT prediction_stakes_account_id_season_id_prediction_accounts_id_s FOREIGN KEY (account_id, season_id) REFERENCES public.prediction_accounts(id, season_id);


ALTER TABLE ONLY public.prediction_stakes
    ADD CONSTRAINT prediction_stakes_market_id_season_id_prediction_markets_id_sea FOREIGN KEY (market_id, season_id) REFERENCES public.prediction_markets(id, season_id);


ALTER TABLE ONLY public.prediction_stakes
    ADD CONSTRAINT prediction_stakes_option_id_market_id_prediction_market_options FOREIGN KEY (option_id, market_id) REFERENCES public.prediction_market_options(id, market_id);


ALTER TABLE ONLY public.recruitment_intents
    ADD CONSTRAINT recruitment_intents_target_season_id_seasons_id_fk FOREIGN KEY (target_season_id) REFERENCES public.seasons(id) ON DELETE SET NULL;


ALTER TABLE ONLY public.recruitment_intents
    ADD CONSTRAINT recruitment_intents_team_id_teams_id_fk FOREIGN KEY (team_id) REFERENCES public.teams(id) ON DELETE CASCADE;


ALTER TABLE ONLY public.recruitment_intents
    ADD CONSTRAINT recruitment_intents_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


ALTER TABLE ONLY public.recruitment_interests
    ADD CONSTRAINT recruitment_interests_recruitment_intent_id_recruitment_intents FOREIGN KEY (recruitment_intent_id) REFERENCES public.recruitment_intents(id) ON DELETE CASCADE;


ALTER TABLE ONLY public.recruitment_interests
    ADD CONSTRAINT recruitment_interests_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


ALTER TABLE ONLY public.registration_drafts
    ADD CONSTRAINT registration_drafts_season_id_seasons_id_fk FOREIGN KEY (season_id) REFERENCES public.seasons(id) ON DELETE CASCADE;


ALTER TABLE ONLY public.season_admin_grants
    ADD CONSTRAINT season_admin_grants_granted_by_user_id_users_id_fk FOREIGN KEY (granted_by_user_id) REFERENCES public.users(id) ON DELETE SET NULL;


ALTER TABLE ONLY public.season_admin_grants
    ADD CONSTRAINT season_admin_grants_season_id_seasons_id_fk FOREIGN KEY (season_id) REFERENCES public.seasons(id) ON DELETE CASCADE;


ALTER TABLE ONLY public.season_admin_grants
    ADD CONSTRAINT season_admin_grants_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


ALTER TABLE ONLY public.season_contacts
    ADD CONSTRAINT season_contacts_season_id_seasons_id_fk FOREIGN KEY (season_id) REFERENCES public.seasons(id) ON DELETE CASCADE;


ALTER TABLE ONLY public.season_public_info
    ADD CONSTRAINT season_public_info_season_id_seasons_id_fk FOREIGN KEY (season_id) REFERENCES public.seasons(id) ON DELETE CASCADE;


ALTER TABLE ONLY public.season_registrations
    ADD CONSTRAINT season_registrations_season_id_seasons_id_fk FOREIGN KEY (season_id) REFERENCES public.seasons(id);


ALTER TABLE ONLY public.season_registrations
    ADD CONSTRAINT season_registrations_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id);


ALTER TABLE ONLY public.team_captain_changes
    ADD CONSTRAINT team_captain_changes_from_user_id_users_id_fk FOREIGN KEY (from_user_id) REFERENCES public.users(id);


ALTER TABLE ONLY public.team_captain_changes
    ADD CONSTRAINT team_captain_changes_team_id_teams_id_fk FOREIGN KEY (team_id) REFERENCES public.teams(id);


ALTER TABLE ONLY public.team_captain_changes
    ADD CONSTRAINT team_captain_changes_to_user_id_users_id_fk FOREIGN KEY (to_user_id) REFERENCES public.users(id);


ALTER TABLE ONLY public.team_invitations
    ADD CONSTRAINT team_invitations_invited_by_user_id_users_id_fk FOREIGN KEY (invited_by_user_id) REFERENCES public.users(id);


ALTER TABLE ONLY public.team_invitations
    ADD CONSTRAINT team_invitations_invited_user_id_users_id_fk FOREIGN KEY (invited_user_id) REFERENCES public.users(id);


ALTER TABLE ONLY public.team_invitations
    ADD CONSTRAINT team_invitations_responded_by_user_id_users_id_fk FOREIGN KEY (responded_by_user_id) REFERENCES public.users(id);


ALTER TABLE ONLY public.team_invitations
    ADD CONSTRAINT team_invitations_team_id_teams_id_fk FOREIGN KEY (team_id) REFERENCES public.teams(id);


ALTER TABLE ONLY public.team_memberships
    ADD CONSTRAINT team_memberships_invited_by_user_id_users_id_fk FOREIGN KEY (invited_by_user_id) REFERENCES public.users(id);


ALTER TABLE ONLY public.team_memberships
    ADD CONSTRAINT team_memberships_team_id_teams_id_fk FOREIGN KEY (team_id) REFERENCES public.teams(id);


ALTER TABLE ONLY public.team_memberships
    ADD CONSTRAINT team_memberships_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id);


ALTER TABLE ONLY public.team_name_changes
    ADD CONSTRAINT team_name_changes_team_id_teams_id_fk FOREIGN KEY (team_id) REFERENCES public.teams(id);


ALTER TABLE ONLY public.team_slug_aliases
    ADD CONSTRAINT team_slug_aliases_team_id_teams_id_fk FOREIGN KEY (team_id) REFERENCES public.teams(id);


ALTER TABLE ONLY public.teams
    ADD CONSTRAINT teams_captain_user_id_users_id_fk FOREIGN KEY (captain_user_id) REFERENCES public.users(id);


ALTER TABLE ONLY public.teams
    ADD CONSTRAINT teams_creator_user_id_users_id_fk FOREIGN KEY (creator_user_id) REFERENCES public.users(id);


ALTER TABLE ONLY public.tournament_honors
    ADD CONSTRAINT tournament_honors_adjudication_id_post_event_adjudications_id_f FOREIGN KEY (adjudication_id) REFERENCES public.post_event_adjudications(id);


ALTER TABLE ONLY public.tournament_honors
    ADD CONSTRAINT tournament_honors_entry_id_competition_entries_id_fk FOREIGN KEY (entry_id) REFERENCES public.competition_entries(id);


ALTER TABLE ONLY public.tournament_honors
    ADD CONSTRAINT tournament_honors_season_id_seasons_id_fk FOREIGN KEY (season_id) REFERENCES public.seasons(id);


ALTER TABLE ONLY public.tournament_honors
    ADD CONSTRAINT tournament_honors_source_final_result_id_major_final_results_id FOREIGN KEY (source_final_result_id) REFERENCES public.major_final_results(id);


ALTER TABLE ONLY public.tournament_honors
    ADD CONSTRAINT tournament_honors_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id);


ALTER TABLE ONLY public.user_competitive_roles
    ADD CONSTRAINT user_competitive_roles_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


ALTER TABLE ONLY public.user_gameplay_steam_ids
    ADD CONSTRAINT user_gameplay_steam_ids_confirmed_by_user_id_users_id_fk FOREIGN KEY (confirmed_by_user_id) REFERENCES public.users(id) ON DELETE RESTRICT;


ALTER TABLE ONLY public.user_gameplay_steam_ids
    ADD CONSTRAINT user_gameplay_steam_ids_retired_by_user_id_users_id_fk FOREIGN KEY (retired_by_user_id) REFERENCES public.users(id) ON DELETE RESTRICT;


ALTER TABLE ONLY public.user_gameplay_steam_ids
    ADD CONSTRAINT user_gameplay_steam_ids_source_import_id_match_demo_imports_id_ FOREIGN KEY (source_import_id) REFERENCES public.match_demo_imports(id) ON DELETE SET NULL;


ALTER TABLE ONLY public.user_gameplay_steam_ids
    ADD CONSTRAINT user_gameplay_steam_ids_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE RESTRICT;


ALTER TABLE ONLY public.user_identities
    ADD CONSTRAINT user_identities_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE RESTRICT;


ALTER TABLE ONLY public.user_map_preferences
    ADD CONSTRAINT user_map_preferences_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


ALTER TABLE ONLY public.user_merge_authorizations
    ADD CONSTRAINT user_merge_authorizations_counterparty_user_id_users_id_fk FOREIGN KEY (counterparty_user_id) REFERENCES public.users(id) ON DELETE RESTRICT;


ALTER TABLE ONLY public.user_merge_authorizations
    ADD CONSTRAINT user_merge_authorizations_initiating_user_id_users_id_fk FOREIGN KEY (initiating_user_id) REFERENCES public.users(id) ON DELETE RESTRICT;


ALTER TABLE ONLY public.user_merge_authorizations
    ADD CONSTRAINT user_merge_authorizations_proven_identity_id_user_identities_id FOREIGN KEY (proven_identity_id) REFERENCES public.user_identities(id) ON DELETE RESTRICT;


ALTER TABLE ONLY public.user_merge_ledger
    ADD CONSTRAINT user_merge_ledger_authorization_id_user_merge_authorizations_id FOREIGN KEY (authorization_id) REFERENCES public.user_merge_authorizations(id) ON DELETE RESTRICT;


ALTER TABLE ONLY public.user_merge_ledger
    ADD CONSTRAINT user_merge_ledger_canonical_user_id_users_id_fk FOREIGN KEY (canonical_user_id) REFERENCES public.users(id) ON DELETE RESTRICT;


ALTER TABLE ONLY public.user_merge_ledger
    ADD CONSTRAINT user_merge_ledger_executed_by_user_id_users_id_fk FOREIGN KEY (executed_by_user_id) REFERENCES public.users(id) ON DELETE RESTRICT;


ALTER TABLE ONLY public.user_merge_ledger
    ADD CONSTRAINT user_merge_ledger_merged_user_id_users_id_fk FOREIGN KEY (merged_user_id) REFERENCES public.users(id) ON DELETE RESTRICT;


ALTER TABLE ONLY public.user_sessions
    ADD CONSTRAINT user_sessions_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id);


ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_merged_into_user_id_users_id_fk FOREIGN KEY (merged_into_user_id) REFERENCES public.users(id) ON DELETE RESTRICT;


ALTER TABLE public.admin_invite_claims ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.admin_invites ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.application_session_controls ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.application_sessions ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.auth_credentials ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.auth_email_tokens ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.auth_pending_signups ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.bet_accounts ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.bet_ledger ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.bet_markets ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.bet_options ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.bet_programs ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.bet_settlements ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.bet_stage_milestones ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.bet_stakes ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.captain_votes ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.community_award_evidence ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.community_award_recipients ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.community_awards ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.community_groups ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.competition_entries ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.competition_entry_active_claims ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.competition_entry_legacy_identities ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.competition_entry_participants ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.competition_entry_representative_changes ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.competition_entry_restriction_overrides ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.competition_entry_roster_members ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.competition_entry_roster_revisions ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.competition_entry_submissions ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.competition_qualification_drafts ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.competition_qualification_entrants ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.competition_qualification_runs ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.competition_stage_bracket_states ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.competitive_platform_ranks ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.competitive_platform_seasons ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.competitive_platforms ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.competitive_rank_facts ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.conversion_policies ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.coverage_allocations ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.coverage_holds ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.dak_pairing_intents ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.dak_pairings ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.disciplinary_case_idempotency ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.disciplinary_cases ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.draft_picks ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.draft_state ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.education_verifications ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.event_roster_members ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.event_rosters ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.feedback_reports ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.free_prediction_choices ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.free_prediction_locks ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.free_prediction_requests ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.identity_link_requests ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.institution_email_domains ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.institutions ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.lineup_population_state ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.major_final_results ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.major_prestart_issues ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.major_prestart_states ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.major_seed_recommendation_snapshots ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.major_stage_entrants ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.major_stage_runs ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.major_tournament_entrants ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.major_tournament_seeds ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.match_commentators ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.match_demo_imports ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.match_demo_stat_projections ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.match_lineup_incidents ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.match_live_sessions ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.match_maps ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.match_mvp_votes ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.match_player_stats ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.match_roster_players ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.match_rosters ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.match_round_facts ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.match_time_proposals ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.match_veto_appeals ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.match_veto_invalidations ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.match_veto_sessions ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.match_veto_steps ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.match_veto_timeout_incidents ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.matches ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.mizar_claim_receipts ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.mizar_installations ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.mizar_legacy_claim_fences ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.mizar_pairing_intents ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.mizar_reliable_receipts ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.official_coverage_slots ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.operator_scoreboard_receipts ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.post_event_adjudications ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.post_match_reports ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.prediction_accounts ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.prediction_contests ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.prediction_jobs ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.prediction_judgements ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.prediction_ledger ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.prediction_market_options ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.prediction_markets ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.prediction_picks ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.prediction_programs ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.prediction_settlements ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.prediction_stage_milestones ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.prediction_stakes ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.recruitment_intents ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.recruitment_interests ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.registration_drafts ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.scheduled_job_health ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.season_admin_grants ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.season_contacts ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.season_public_info ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.season_registrations ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.seasons ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.statistics_projection_repair_cursors ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.steam_profiles ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.stored_assets ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.team_captain_changes ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.team_invitations ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.team_memberships ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.team_name_changes ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.team_slug_aliases ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.teams ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.tournament_honors ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.user_competitive_roles ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.user_gameplay_steam_ids ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.user_identities ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.user_map_preferences ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.user_merge_authorizations ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.user_merge_ledger ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.user_sessions ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;

-- Preserve explicit execution restrictions for application-owned functions.
REVOKE ALL ON FUNCTION public.advance_lineup_population_revision() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.close_recruitment_intents_for_deleted_target_season() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.community_award_recipients_lock() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.community_awards_advance_result_version() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.community_awards_check_recipient_trigger() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.community_awards_check_recipients(target uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.enforce_post_match_scope() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.enqueue_match_veto_invalidation() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.prediction_reconciliation_is_due(target_season_id uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.rivalhub_assert_competition_entry_aggregate() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.rivalhub_assert_competition_entry_current_state() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.rivalhub_assert_event_roster_approved_source() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.rivalhub_assert_event_roster_mutable() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.rivalhub_assert_event_roster_not_thawed() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.rivalhub_assert_team_current_state() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.rivalhub_assert_team_entry_history_append_only() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.rivalhub_bet_frozen_market() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.rivalhub_bet_official_outbox() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.rivalhub_gameplay_start_is_permanent() FROM PUBLIC;
