import { assertActiveChainPrefix, readExpectedMigrations, type ExpectedMigration, type Migration } from "../production-preflight";
import { PreviewMirrorError } from "./diagnostics";

/** Redacted text audit actor, not a user/FK or a login-capable persona. */
const PREVIEW_REDACTED_ACTOR = "preview:redacted";

export function sanitizedRequiredFields(table: string, row: Record<string, unknown>): Record<string, string | null> {
  if (table === "disciplinary_cases") return { issued_by: PREVIEW_REDACTED_ACTOR };
  if (table === "competition_qualification_drafts") return { updated_by: PREVIEW_REDACTED_ACTOR };
  if (table === "competition_qualification_runs") return {
    configured_by: PREVIEW_REDACTED_ACTOR,
    started_by: row.started_at === null ? null : PREVIEW_REDACTED_ACTOR,
  };
  if (table === "match_veto_appeals" || table === "post_event_adjudications") return { reason: "预览已脱敏" };
  return {};
}

/** Reviewed export projections. No SELECT *, Auth rows, opaque dump or private bucket. */
export const PREVIEW_COLUMNS: Record<string, string> = {
  users: "id status merged_into_user_id merged_at perfect_name display_name steam64 gameplay_style competition_history created_at updated_at",
  steam_profiles: "steam64 persona_name profile_url avatar_url fetched_at",
  institutions: "id moe_institution_code name province education_level category source source_version created_at updated_at",
  education_verifications: "id user_id institution_id academic_status evidence_type status submitted_at reviewed_at created_at updated_at",
  competitive_platforms: "key display_name rating_label created_at updated_at",
  competitive_platform_seasons: "id platform season_key label active sort_order is_current created_at updated_at",
  competitive_platform_ranks: "id platform_key rank_key label sort_order star_min star_max created_at updated_at",
  competitive_rank_facts: "id user_id platform kind platform_season_key status rank rating stars achieved_season_key provenance declared_at updated_at",
  user_competitive_roles: "id user_id role is_primary created_at updated_at",
  user_map_preferences: "user_id map_preferences updated_at",
  seasons: "id slug name kind competition_template status theme_color registration_mode has_captain_voting has_draft has_community_awards stage_plan registration_config team_registration_config affiliation_rules min_team_size max_team_size starter_count positions registration_opens_at registration_opened_at registration_closes_at roster_change_closes_at end_at created_at updated_at",
  season_registrations: "id user_id season_id player_type primary_position secondary_position peak_rank peak_rank_season peak_rating peak_we current_season_peak_rank current_rating current_we map_preferences gameplay_style competition_history status willing_to_be_captain created_at updated_at",
  teams: "id slug name logo_url description status creator_user_id captain_user_id created_at updated_at disbanded_at disbanded_by",
  team_memberships: "id team_id user_id status started_at ended_at invited_by_user_id created_at updated_at",
  team_slug_aliases: "slug team_id created_at",
  team_name_changes: "id team_id old_name new_name changed_at changed_by_actor_id",
  team_captain_changes: "id team_id from_user_id to_user_id changed_at changed_by_actor_id",
  recruitment_intents: "id kind team_id user_id positions target_season_id status expires_at created_at updated_at",
  competition_entries: "id competition_id source team_id source_registration_id formation_order name logo_url representative_user_id registration_status perfect_team_id current_roster_revision_id approved_roster_revision_id submitted_at reviewed_at created_at updated_at",
  competition_entry_participants: "id entry_id user_id status invited_by_user_id confirmed_at withdrawn_at created_at updated_at",
  competition_entry_active_claims: "competition_id user_id entry_id participant_id created_at",
  competition_entry_roster_members: "id revision_id participant_id user_id team_membership_id is_primary_starter created_at",
  competition_entry_roster_revisions: "id entry_id revision_number status origin created_by created_at submitted_at approved_at",
  competition_entry_submissions: "id entry_id roster_revision_id sequence decision submitted_by submitted_at decided_by decided_at",
  competition_entry_representative_changes: "id entry_id from_user_id to_user_id changed_at changed_by_actor_id",
  competition_qualification_drafts: "season_id order format target_entrant_count version updated_at",
  competition_qualification_runs: "id season_id format target_entrant_count candidate_count direct_entry_count play_in_entry_count qualifier_count configured_at started_at completed_at created_at updated_at",
  competition_qualification_entrants: "id run_id season_id competition_entry_id preliminary_seed created_at",
  event_rosters: "id entry_id source_roster_revision_id status confirmed_at confirmed_by frozen_at frozen_by created_at updated_at",
  event_roster_members: "id event_roster_id user_id participant_id education_verification_id is_primary_starter is_current created_at",
  major_prestart_states: "id season_id entrants_locked_at entrants_locked_by seeds_confirmed_at seeds_confirmed_by seeds_locked_at seeds_locked_by main_event_planned_start_at created_at updated_at",
  major_tournament_entrants: "id season_id competition_entry_id created_at",
  major_tournament_seeds: "id season_id tournament_entrant_id seed created_at",
  major_stage_runs: "id season_id stage_key rule_snapshot finalized_round started_at started_by",
  major_stage_entrants: "id stage_run_id season_id tournament_entrant_id stage_seed created_at",
  major_final_results: "id season_id playoff_stage_run_id champion_entry_id placement_groups status finalized_at finalized_by confirmed_at confirmed_by",
  captain_votes: "id voter_registration_id candidate_registration_id created_at",
  draft_picks: "id season_id entry_id registration_id round pick_number auto_picked created_at",
  draft_state: "id season_id current_round current_entry_id round_deadline is_active updated_at",
  dak_pairing_intents: "id poll_token_hash status authorized_by_user_id expires_at authorized_at delivered_at created_at",
  dak_pairings: "id pairing_intent_id user_id token_hash scopes season_ids status revoked_at last_used_at created_at",
  matches: "id season_id entry_a_id entry_b_id execution_context result_disposition test_config stage round format entry_round score_a score_b status is_forfeit bracket_node_id ownership major_stage_run_id qualification_run_id managed_key scheduled_at started_at gameplay_started_at completion_deadline completed_at mvp_winner_user_id created_at updated_at",
  match_maps: "id match_id map_order map_name picked_by_entry_id team_a_start_side score_a score_b started_at completed_at created_at",
  match_demo_imports: "id season_id match_id match_map_id stage_key stage_run_id demo_sha256 payload_sha256 contract_version semantic_profile analysis_version evidence_revision validated_revision status payload submitted_by_pairing_id idempotency_key supersedes_import_id issues submitted_at confirmed_at created_at",
  match_demo_stat_projections: "import_id projection_version payload_sha256 demo_sha256 semantic_profile analysis_version evidence_revision identity_bindings facts created_at",
  match_player_stats: "id match_id map_id perfect_name user_id kills deaths assists hs_percent first_kills first_deaths multi_kills trade_kills kast_rounds clutches adr rws rating_pro we dak_import_id verified_by_admin verified_at created_at",
  match_round_facts: "id import_id round_seq source_round_number phase start_tick freeze_end_tick end_tick team_a_side team_b_side team_a_score_before team_b_score_before team_a_economy team_b_economy winner_team_key winner_side end_reason created_at",
  match_rosters: "id match_id entry_id submitted_by source status locked_at confirmed_at confirmed_by created_at updated_at",
  match_roster_players: "roster_id event_roster_member_id is_starter is_veto_representative",
  match_veto_sessions: "match_id privileged_entry_id veto_team_a_entry_id entry_a_start_requested_at entry_a_start_requested_by entry_b_start_requested_at entry_b_start_requested_by map_pool_snapshot started_at completed_at current_turn_key turn_started_at turn_deadline_at paused_at paused_by revision created_at updated_at",
  match_veto_steps: "id match_id step_order action_type map_name entry_id side source actor_user_id turn_key created_at",
  match_veto_timeout_incidents: "id match_id turn_key entry_id representative_user_id deadline_at resolved_at eligible_options selected_options created_at",
  match_veto_appeals: "id timeout_incident_id submitted_by status resolution_scope resolved_by created_at resolved_at",
  match_commentators: "match_id user_id added_by_user_id added_at",
  post_match_reports: "match_id submitted_by_user_id submitted_at",
  community_awards: "id season_id submitted_by_user_id name condition prize public_note status reviewed_by_user_id reviewed_at recipient_policy recipient_limit settlement_policy settlement_stage_key result_version recipient_user_id outcome_note outcome_by_user_id outcome_at created_at updated_at",
  community_award_recipients: "award_id user_id position",
  announcements: "id scope season_id type title body status requires_attention attention_until published_at created_by updated_by created_at updated_at",
  season_public_info: "id season_id rules_label rules_href created_at updated_at",
  community_groups: "id season_id label audience group_number qr_image_path join_url note status sort_order created_at updated_at",
  season_contacts: "id season_id label public_name value href note sort_order created_at updated_at",
  competition_stage_bracket_states: "competition_id stage_key data updated_at",
  post_event_adjudications: "id season_id status kind target impacts target_entry_id target_user_id target_match_id public_explanation created_by created_at revoked_by revoked_at",
  tournament_honors: "id season_id honor_key type label state basis placement_from placement_to entry_id user_id source_final_result_id adjudication_id awarded_by awarded_at revoked_by revoked_at created_at updated_at",
  disciplinary_cases: "id season_id subject_user_id status effects public_explanation effective_from effective_until revoked_at created_at updated_at",
  user_gameplay_steam_ids: "id user_id steam64 status provenance source_import_id confirmed_by_user_id confirmed_at reason retired_by_user_id retired_at retired_reason created_at",
};

/** Known columns deliberately not exported. New columns require an explicit review. */
export const OMITTED_COLUMNS: Record<string, string> = {
  users: "auth_id email email_verified_at email_verification_source role student_id qq live_stream_url",
  education_verifications: "evidence_code evidence_object_key reviewed_by review_note",
  season_registrations: "screenshot_urls highlight_video_url notes",
  team_memberships: "ended_reason",
  competition_entries: "review_reason",
  competition_entry_submissions: "reason",
  competition_qualification_drafts: "updated_by",
  event_rosters: "eligibility_snapshot",
  competition_qualification_runs: "configured_by started_by eligibility_policy",
  major_prestart_states: "seed_override_reason",
  draft_picks: "client_request_id",
  matches: "video_url recordings",
  match_maps: "provisional_players",
  seasons: "logo_url",
  community_awards: "supplementary_note review_note",
  match_veto_steps: "client_request_id",
  match_veto_sessions: "pause_reason",
  match_veto_appeals: "reason resolution_note",
  post_event_adjudications: "client_request_id reason internal_evidence revocation_reason",
  tournament_honors: "client_request_id revocation_reason",
  disciplinary_cases: "internal_evidence issued_by revoked_by revocation_reason",
  recruitment_intents: "note",
};

type PreviewSchemaColumnLifecycle = {
  name: string;
  introducedAt?: string;
  removedAt?: string;
  compatibility?: "legacy-shadow";
};

type PreviewSchemaLifecycleTable = {
  table: string;
  introducedAt?: string;
  removedAt?: string;
  columns?: readonly PreviewSchemaColumnLifecycle[];
};

/**
 * Preview policy changes are keyed to the migration lifecycle that makes a
 * table/column available or removes a legacy compatibility owner. The current
 * policy remains the latest-main projection; previewPolicyFor() removes future
 * entries for a lagging source and rejects columns past their removal marker.
 */
export const PREVIEW_SCHEMA_LIFECYCLE: readonly PreviewSchemaLifecycleTable[] = [
  { table: "disciplinary_cases", introducedAt: "0010_same_the_order" },
  { table: "community_award_recipients", introducedAt: "0090_yellow_blink" },
  {
    table: "community_awards",
    columns: ["recipient_policy", "recipient_limit", "settlement_policy", "settlement_stage_key", "result_version"]
      .map((name) => ({ name, introducedAt: "0090_yellow_blink" })),
  },
  { table: "competition_qualification_drafts", introducedAt: "0072_petite_iron_man" },
  { table: "event_rosters", columns: [{ name: "eligibility_snapshot", introducedAt: "0072_petite_iron_man" }] },
  { table: "competition_qualification_runs", introducedAt: "0056_competition-qualification-playin", columns: [{ name: "eligibility_policy", introducedAt: "0072_petite_iron_man" }] },
  { table: "competition_qualification_entrants", introducedAt: "0056_competition-qualification-playin" },
  {
    table: "event_roster_members",
    columns: [{ name: "is_current", introducedAt: "0057_event_roster_member_history" }],
  },
  {
    table: "match_roster_players",
    columns: [{ name: "is_veto_representative", introducedAt: "0058_bright_mikhail_rasputin" }],
  },
  { table: "match_veto_sessions", introducedAt: "0058_bright_mikhail_rasputin" },
  {
    table: "match_veto_steps",
    columns: [
      { name: "source", introducedAt: "0058_bright_mikhail_rasputin" },
      { name: "actor_user_id", introducedAt: "0058_bright_mikhail_rasputin" },
      { name: "client_request_id", introducedAt: "0058_bright_mikhail_rasputin" },
      { name: "turn_key", introducedAt: "0058_bright_mikhail_rasputin" },
    ],
  },
  { table: "match_veto_timeout_incidents", introducedAt: "0058_bright_mikhail_rasputin" },
  { table: "match_veto_appeals", introducedAt: "0058_bright_mikhail_rasputin" },
  { table: "dak_pairing_intents", introducedAt: "0051_sour_grim_reaper" },
  { table: "dak_pairings", introducedAt: "0051_sour_grim_reaper" },
  {
    table: "match_demo_imports",
    introducedAt: "0051_sour_grim_reaper",
    columns: [{ name: "validated_revision", introducedAt: "0106_vengeful_paibok" }],
  },
  { table: "match_demo_stat_projections", introducedAt: "0067_chief_midnight" },
  { table: "match_round_facts", introducedAt: "0051_sour_grim_reaper" },
  {
    table: "match_player_stats",
    columns: [
      { name: "first_deaths", introducedAt: "0051_sour_grim_reaper" },
      { name: "trade_kills", introducedAt: "0051_sour_grim_reaper" },
      { name: "kast_rounds", introducedAt: "0051_sour_grim_reaper" },
      { name: "dak_import_id", introducedAt: "0051_sour_grim_reaper" },
    ],
  },
  {
    table: "steam_profiles",
    introducedAt: "0052_gray_supernaut",
  },
  {
    table: "major_prestart_states",
    columns: [{ name: "main_event_planned_start_at", introducedAt: "0060_calm_matthew_murdock" }],
  },
  {
    table: "matches",
    columns: [
      { name: "qualification_run_id", introducedAt: "0056_competition-qualification-playin" },
      { name: "started_at", introducedAt: "0065_match_runtime_foundation" },
      { name: "gameplay_started_at", introducedAt: "0076_slim_weapon_omega" },
      { name: "execution_context", introducedAt: "0077_match_execution_context" },
      { name: "result_disposition", introducedAt: "0077_match_execution_context" },
      { name: "test_config", introducedAt: "0079_test-matches" },
    ],
  },
  { table: "match_maps", columns: [
    { name: "started_at", introducedAt: "0075_lowly_sersi" },
    { name: "provisional_players", introducedAt: "0100_ambitious_switch" },
  ] },
  { table: "seasons", columns: [{ name: "logo_url", introducedAt: "0066_mizar_backend_contracts" }] },
  { table: "user_gameplay_steam_ids", introducedAt: "0052_gray_supernaut" },
  {
    table: "users",
    columns: [
      { name: "steam_name", compatibility: "legacy-shadow", removedAt: "0055_steam_profile_shadow_cleanup" },
      { name: "steam_profile_url", compatibility: "legacy-shadow", removedAt: "0055_steam_profile_shadow_cleanup" },
      { name: "avatar_url", compatibility: "legacy-shadow", removedAt: "0055_steam_profile_shadow_cleanup" },
    ],
  },
] as const;

export const EXCLUDED_TABLES = new Set(`stored_assets auth_credentials auth_pending_signups auth_email_tokens identity_link_requests user_identities user_merge_authorizations user_merge_ledger
  institution_email_domains conversion_policies registration_drafts team_invitations recruitment_interests
  competition_entry_legacy_identities competition_entry_restriction_overrides major_prestart_issues major_seed_recommendation_snapshots
  audit_logs admin_invites admin_invite_claims season_admin_grants match_mvp_votes match_time_proposals
  application_sessions application_session_controls statistics_projection_repair_cursors lineup_population_state user_sessions disciplinary_case_idempotency community_award_evidence
  prediction_programs prediction_accounts prediction_contests prediction_picks prediction_judgements
  prediction_markets prediction_market_options prediction_stakes prediction_settlements prediction_ledger prediction_jobs prediction_stage_milestones
  free_prediction_choices free_prediction_requests free_prediction_locks
  bet_programs bet_accounts bet_markets bet_options bet_stakes bet_settlements bet_ledger bet_stage_milestones
  scheduled_job_health feedback_reports coverage_allocations coverage_holds match_lineup_incidents
  match_veto_invalidations operator_scoreboard_receipts
  official_coverage_slots match_live_sessions mizar_installations mizar_pairing_intents mizar_reliable_receipts mizar_claim_receipts mizar_legacy_claim_fences`.split(/\s+/));

export interface PreviewTablePolicy {
  exportedColumns: readonly string[];
  omittedColumns: readonly string[];
  removedColumns: readonly string[];
}

export interface PreviewPolicy {
  sourceMigrations: readonly Migration[];
  sourceMigrationTags: readonly string[];
  tables: Readonly<Record<string, PreviewTablePolicy>>;
  futureTables: readonly string[];
  futureColumns: Readonly<Record<string, readonly string[]>>;
}

type PreviewPolicyInput = readonly Migration[] | PreviewPolicy;

export function previewPolicyFor(
  sourceMigrations: readonly Migration[],
  expectedMigrations: readonly ExpectedMigration[] = readExpectedMigrations(),
): PreviewPolicy {
  try {
    assertActiveChainPrefix(sourceMigrations, expectedMigrations);
  } catch (error) {
    throw new PreviewMirrorError("PREVIEW_MIGRATION_LEDGER_FAILED", "Preview source migration ledger is not an active chain prefix.", {
      cause: error,
      context: { phase: "migration ledger" },
    });
  }

  assertPolicyDefinition(expectedMigrations);
  const sourceMigrationTags = expectedMigrations.slice(0, sourceMigrations.length).map((migration) => migration.tag);
  const applied = new Set(sourceMigrationTags);
  const tables: Record<string, PreviewTablePolicy> = {};
  const futureTables: string[] = [];
  const futureColumns: Record<string, readonly string[]> = {};

  for (const [table, exported] of Object.entries(PREVIEW_COLUMNS)) {
    const tableLifecycle = PREVIEW_SCHEMA_LIFECYCLE.find((event) => event.table === table);
    if (tableLifecycle && !isLifecycleActive(tableLifecycle, applied)) {
      futureTables.push(table);
      continue;
    }

    const exportedColumns = exported.split(" ").filter((column) => isColumnAvailable(table, column, applied));
    const legacyOmittedColumns = lifecycleColumns(table)
      .filter((column) => column.compatibility === "legacy-shadow" && isLifecycleActive(column, applied))
      .map((column) => column.name);
    const omittedColumns = uniqueColumns([
      ...(OMITTED_COLUMNS[table]?.split(" ") ?? []).filter((column) => isColumnAvailable(table, column, applied)),
      ...legacyOmittedColumns,
    ]);
    const removedColumns = lifecycleColumns(table)
      .filter((column) => isLifecycleRemoved(column, applied))
      .map((column) => column.name);
    tables[table] = { exportedColumns, omittedColumns, removedColumns };

    const future = uniqueColumns([
      ...exported.split(" "),
      ...(OMITTED_COLUMNS[table]?.split(" ") ?? []),
      ...lifecycleColumns(table).map((column) => column.name),
    ]).filter((column) => isColumnFuture(table, column, applied));
    if (future.length) futureColumns[table] = future;
  }

  return {
    sourceMigrations,
    sourceMigrationTags,
    tables,
    futureTables: futureTables.sort(),
    futureColumns,
  };
}

export function quoteIdentifier(value: string): string {
  if (!/^[a-z][a-z0-9_]*$/.test(value)) throw new Error("Invalid mirror identifier");
  return `"${value}"`;
}

export function assertReviewedColumns(
  table: string,
  columns: readonly string[],
  source: PreviewPolicyInput = readExpectedMigrations(),
): void {
  if (EXCLUDED_TABLES.has(table)) return;
  const policy = resolvePolicy(source);
  const tablePolicy = policy.tables[table];
  if (!tablePolicy) {
    throw new PreviewMirrorError(
      Object.hasOwn(PREVIEW_COLUMNS, table) ? "FUTURE_MIRROR_TABLE" : "UNREVIEWED_MIRROR_TABLE",
      "Preview source schema contains a table outside the active source policy.",
      { context: { phase: "schema inventory-policy", table } },
    );
  }

  const actual = new Set(columns);
  const removed = [...actual].find((column) => tablePolicy.removedColumns.includes(column));
  if (removed) {
    throw new PreviewMirrorError("REMOVED_MIRROR_COLUMNS", "Preview source schema contains a removed mirror column.", {
      context: { phase: "schema inventory-policy", table, column: removed },
    });
  }
  const reviewed = new Set([...tablePolicy.exportedColumns, ...tablePolicy.omittedColumns]);
  const unknown = [...actual].find((column) => !reviewed.has(column));
  if (unknown) {
    throw new PreviewMirrorError("UNREVIEWED_MIRROR_COLUMNS", "Preview source schema contains an unreviewed column.", {
      context: { phase: "schema inventory-policy", table, column: unknown },
    });
  }

  const missingExported = tablePolicy.exportedColumns.find((column) => !actual.has(column));
  if (missingExported) {
    throw new PreviewMirrorError("MISSING_MIRROR_COLUMNS", "Preview source schema is missing an exported column.", {
      context: { phase: "schema inventory-policy", table, column: missingExported },
    });
  }
}

function visibleSeason(seasonId: string): string {
  return `EXISTS (SELECT 1 FROM public.seasons s WHERE s.id = ${seasonId} AND s.status <> 'draft')`;
}

function visibleEntry(entryId: string): string {
  return `EXISTS (SELECT 1 FROM public.competition_entries e WHERE e.id = ${entryId} AND ${visibleSeason("e.competition_id")})`;
}

function visibleMatch(matchId: string): string {
  return `EXISTS (SELECT 1 FROM public.matches m WHERE m.id = ${matchId} AND ${visibleSeason("m.season_id")})`;
}

function visibleImport(importId: string): string {
  return `EXISTS (SELECT 1 FROM public.match_demo_imports d WHERE d.id = ${importId} AND ${visibleSeason("d.season_id")})`;
}

function exportRowScope(table: string, columns: readonly string[]): string[] {
  const scope: string[] = [];
  if (table === "seasons") scope.push("source.status <> 'draft'");
  if (columns.includes("season_id")) {
    const visible = visibleSeason("source.season_id");
    scope.push(table === "announcements" ? `(source.season_id IS NULL OR ${visible})` : visible);
  }
  if (columns.includes("competition_id")) scope.push(visibleSeason("source.competition_id"));
  if (columns.includes("target_season_id")) {
    scope.push(`(source.target_season_id IS NULL OR ${visibleSeason("source.target_season_id")})`);
  }
  if (columns.includes("match_id")) scope.push(visibleMatch("source.match_id"));
  if (columns.includes("entry_id") && scope.length === 0) scope.push(visibleEntry("source.entry_id"));
  if (columns.includes("import_id")) scope.push(visibleImport("source.import_id"));
  switch (table) {
    case "education_verifications":
      return ["false"];
    case "competition_entry_roster_members":
      scope.push(`EXISTS (SELECT 1 FROM public.competition_entry_roster_revisions r WHERE r.id = source.revision_id AND ${visibleEntry("r.entry_id")})`);
      break;
    case "event_roster_members":
      scope.push(`EXISTS (SELECT 1 FROM public.event_rosters r WHERE r.id = source.event_roster_id AND ${visibleEntry("r.entry_id")})`);
      break;
    case "match_roster_players":
      scope.push(`EXISTS (SELECT 1 FROM public.match_rosters r WHERE r.id = source.roster_id AND ${visibleMatch("r.match_id")})`);
      break;
    case "match_veto_appeals":
      scope.push(`EXISTS (SELECT 1 FROM public.match_veto_timeout_incidents i WHERE i.id = source.timeout_incident_id AND ${visibleMatch("i.match_id")})`);
      break;
    case "captain_votes":
      for (const column of ["voter_registration_id", "candidate_registration_id"]) {
        scope.push(`EXISTS (SELECT 1 FROM public.season_registrations r WHERE r.id = source.${column} AND ${visibleSeason("r.season_id")})`);
      }
      break;
    case "disciplinary_cases":
      scope.push("source.status <> 'draft'", "source.effective_from <= now()");
      break;
    case "announcements":
      scope.push("source.status = 'published'");
      break;
    case "community_awards":
      scope.push("source.status IN ('approved', 'awarded', 'not_awarded', 'cancelled')");
      break;
    case "community_award_recipients":
      scope.push(`EXISTS (SELECT 1 FROM public.community_awards a WHERE a.id = source.award_id AND a.status = 'awarded' AND ${visibleSeason("a.season_id")})`);
      break;
    case "dak_pairings":
      scope.push(`EXISTS (SELECT 1 FROM public.match_demo_imports d WHERE d.submitted_by_pairing_id = source.id AND ${visibleSeason("d.season_id")})`);
      break;
    case "dak_pairing_intents":
      scope.push(`EXISTS (SELECT 1 FROM public.dak_pairings p JOIN public.match_demo_imports d ON d.submitted_by_pairing_id = p.id WHERE p.pairing_intent_id = source.id AND ${visibleSeason("d.season_id")})`);
      break;
  }
  return scope;
}

export function exportQuery(table: string, source: PreviewPolicyInput = readExpectedMigrations()): string {
  const policy = resolvePolicy(source);
  const tablePolicy = policy.tables[table];
  if (!tablePolicy) throw new PreviewMirrorError("FUTURE_MIRROR_TABLE", "Table is not permitted in mirror export.", { context: { table } });
  const expressions = tablePolicy.exportedColumns.map((column) => {
    if (table === "user_gameplay_steam_ids" && column === "source_import_id") {
      return `CASE WHEN ${visibleImport("source.source_import_id")} THEN source.source_import_id END AS source_import_id`;
    }
    if (table === "event_roster_members" && column === "education_verification_id") return "NULL AS education_verification_id";
    if (table === "dak_pairing_intents") {
      if (column === "poll_token_hash") return "'preview:' || id::text AS poll_token_hash";
      if (column === "status") return "'expired' AS status";
      if (["authorized_by_user_id", "authorized_at", "delivered_at"].includes(column)) return `NULL AS ${quoteIdentifier(column)}`;
    }
    if (table === "dak_pairings") {
      if (column === "token_hash") return "'preview:' || id::text AS token_hash";
      if (column === "status") return "'revoked' AS status";
      if (column === "revoked_at") return "created_at AS revoked_at";
      if (column === "last_used_at") return "NULL AS last_used_at";
      if (column === "scopes" || column === "season_ids") return `ARRAY[]::text[] AS ${quoteIdentifier(column)}`;
    }
    // Keep the independent variant valid without copying arbitrary side labels, URLs or JSON keys.
    if (table === "matches" && column === "execution_context") return `CASE WHEN execution_context IS NULL THEN NULL ELSE jsonb_build_object(
      'version', 1, 'sides', jsonb_build_object(
        'a', jsonb_build_object('name', 'Preview A', 'logoUrl', NULL),
        'b', jsonb_build_object('name', 'Preview B', 'logoUrl', NULL)
      ), 'mapPool', execution_context->'mapPool'
    ) END AS execution_context`;
    // Preserve test identity and operation routing, never copy private eligibility/override evidence.
    if (table === "matches" && column === "test_config") return `CASE WHEN test_config IS NULL THEN NULL ELSE jsonb_build_object(
      'mapPool', test_config->'mapPool',
      'operatorAId', test_config->'operatorAId', 'operatorBId', test_config->'operatorBId'
    ) END AS test_config`;
    return quoteIdentifier(column);
  });
  if (table === "users") expressions.push(`id::text || '@preview.invalid' AS email`, `'user' AS role`);
  if (table === "disciplinary_cases") expressions.push(`'${PREVIEW_REDACTED_ACTOR}'::text AS issued_by`);
  if (table === "season_registrations") expressions.push(`ARRAY[]::text[] AS screenshot_urls`);
  if (table === "team_memberships") expressions.push(`CASE WHEN "ended_at" IS NOT NULL THEN 'left'::public.team_membership_end_reason ELSE NULL END AS ended_reason`);
  if (table === "post_event_adjudications" || table === "tournament_honors") expressions.push(`id AS client_request_id`);
  if (table === "post_event_adjudications" || table === "match_veto_appeals") expressions.push(`'预览已脱敏' AS reason`);
  if (table === "competition_qualification_drafts") expressions.push(`'${PREVIEW_REDACTED_ACTOR}'::text AS updated_by`);
  if (table === "competition_qualification_runs") expressions.push(
    `'${PREVIEW_REDACTED_ACTOR}'::text AS configured_by`,
    `CASE WHEN "started_at" IS NULL THEN NULL ELSE '${PREVIEW_REDACTED_ACTOR}'::text END AS started_by`,
  );
  const conditions = exportRowScope(table, tablePolicy.exportedColumns);
  const filter = conditions.length ? ` WHERE ${conditions.join(" AND ")}` : "";
  return `SELECT ${expressions.join(", ")} FROM public.${quoteIdentifier(table)} AS source${filter}`;
}

function resolvePolicy(source: PreviewPolicyInput): PreviewPolicy {
  return isPreviewPolicy(source) ? source : previewPolicyFor(source);
}

function isPreviewPolicy(value: PreviewPolicyInput): value is PreviewPolicy {
  return !Array.isArray(value) && typeof value === "object" && Object.hasOwn(value, "tables");
}

function isColumnAvailable(table: string, column: string, applied: ReadonlySet<string>): boolean {
  const lifecycle = lifecycleColumns(table).find((candidate) => candidate.name === column);
  return !lifecycle || isLifecycleActive(lifecycle, applied);
}

function isColumnFuture(table: string, column: string, applied: ReadonlySet<string>): boolean {
  const lifecycle = lifecycleColumns(table).find((candidate) => candidate.name === column);
  return Boolean(lifecycle?.introducedAt && !applied.has(lifecycle.introducedAt));
}

function lifecycleColumns(table: string): readonly PreviewSchemaColumnLifecycle[] {
  return PREVIEW_SCHEMA_LIFECYCLE.find((event) => event.table === table)?.columns ?? [];
}

function isLifecycleActive(
  lifecycle: PreviewSchemaLifecycleTable | PreviewSchemaColumnLifecycle,
  applied: ReadonlySet<string>,
): boolean {
  return (!lifecycle.introducedAt || applied.has(lifecycle.introducedAt))
    && (!lifecycle.removedAt || !applied.has(lifecycle.removedAt));
}

function isLifecycleRemoved(lifecycle: PreviewSchemaColumnLifecycle, applied: ReadonlySet<string>): boolean {
  return Boolean(lifecycle.removedAt && applied.has(lifecycle.removedAt));
}

function uniqueColumns(columns: readonly string[]): string[] {
  return [...new Set(columns)];
}

function assertPolicyDefinition(expectedMigrations: readonly ExpectedMigration[]): void {
  const knownMigrationIndexes = new Map(expectedMigrations.map((migration, index) => [migration.tag, index]));
  const seenColumns = new Set<string>();
  for (const event of PREVIEW_SCHEMA_LIFECYCLE) {
    if (!Object.hasOwn(PREVIEW_COLUMNS, event.table) && !EXCLUDED_TABLES.has(event.table)) {
      throw new PreviewMirrorError("PREVIEW_SCHEMA_POLICY_INVALID", "Preview schema policy references an unknown table.", {
        context: { phase: "schema inventory-policy", table: event.table },
      });
    }
    const introducedIndex = event.introducedAt ? knownMigrationIndexes.get(event.introducedAt) : undefined;
    const removedIndex = event.removedAt ? knownMigrationIndexes.get(event.removedAt) : undefined;
    if (introducedIndex !== undefined && removedIndex !== undefined && introducedIndex >= removedIndex) {
      throw new PreviewMirrorError("PREVIEW_SCHEMA_POLICY_INVALID", "Preview schema lifecycle has an invalid migration interval.", {
        context: { phase: "schema inventory-policy", table: event.table },
      });
    }
    for (const column of event.columns ?? []) {
      const key = `${event.table}.${column.name}`;
      if (seenColumns.has(key)) {
        throw new PreviewMirrorError("PREVIEW_SCHEMA_POLICY_INVALID", "Preview schema lifecycle declares a column more than once.", {
          context: { phase: "schema inventory-policy", table: event.table, column: column.name },
        });
      }
      seenColumns.add(key);
      const known = PREVIEW_COLUMNS[event.table]?.split(" ").includes(column.name) || OMITTED_COLUMNS[event.table]?.split(" ").includes(column.name);
      if (column.compatibility === "legacy-shadow") {
        if (known) {
          throw new PreviewMirrorError("PREVIEW_SCHEMA_POLICY_INVALID", "Preview legacy shadow must not remain in permanent preview columns.", {
            context: { phase: "schema inventory-policy", table: event.table, column: column.name },
          });
        }
        if (column.removedAt && !knownMigrationIndexes.has(column.removedAt)) {
          throw new PreviewMirrorError("PREVIEW_SCHEMA_POLICY_INVALID", "Preview schema lifecycle references an unknown migration tag.", {
            context: { phase: "schema inventory-policy", table: event.table, column: column.name },
          });
        }
      } else if (!known) {
        throw new PreviewMirrorError("PREVIEW_SCHEMA_POLICY_INVALID", "Preview schema policy references an unknown column owner.", {
          context: { phase: "schema inventory-policy", table: event.table, column: column.name },
        });
      }
    }
  }
}
