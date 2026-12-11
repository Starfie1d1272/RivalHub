#!/usr/bin/env bash
set -euo pipefail
umask 077

# Restricted host maintenance worker invoked by systemd oneshot + timer.
# Consumes whitelisted requests from $MAINT_ROOT/requests/req-*.json and
# publishes sanitized status to $MAINT_ROOT/state/worker-status.json.
# Never accepts arbitrary images, commands, or paths outside staging.

# shellcheck source=backup-common.sh
source "$(dirname "$0")/backup-common.sh"

root_dir="${RIVALHUB_ROOT_DIR:-$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)}"
cd "$root_dir"
root_dir="$(pwd -P)"
env_file="$root_dir/.env"
[[ -f "$env_file" ]] || { echo "Missing $env_file" >&2; exit 1; }

maint_root="$(read_env_scalar "$env_file" RIVALHUB_MAINTENANCE_HOST_DIR)"
maint_root="${maint_root:-/var/lib/rivalhub/maintenance}"
public_dir="$maint_root/public"
state_dir="$maint_root/state"
downloads_dir="$state_dir/downloads"
requests_dir="$maint_root/requests"
staging_dir="$requests_dir/staging"
status_file="$state_dir/worker-status.json"
upgrade_policy_file="$maint_root/policy-upgrade.json"
last_backup_file="$maint_root/last-backup.json"
last_result_file="$maint_root/last-result.json"
daily_stamp_file="$maint_root/last-daily-backup.date"
daily_retry_file="$maint_root/last-daily-backup-fail.epoch"
auto_upgrade_stamp_file="$maint_root/last-auto-upgrade-check.epoch"

mkdir -p "$public_dir" "$state_dir" "$downloads_dir" "$requests_dir" "$staging_dir"
if [[ "$maint_root" == "/var/lib/rivalhub/maintenance" && -d "/var/lib/rivalhub" ]]; then
  chmod 755 /var/lib/rivalhub
fi
exec 8>"$maint_root/worker.lock"
flock -n 8 || exit 0

compose_files=(compose.yaml)
if [[ "$(read_env_scalar "$env_file" COMPOSE_FILE)" == "compose.yaml:compose.host-caddy.yaml" ]]; then
  compose_files+=(compose.host-caddy.yaml)
fi
dc() {
  local args=(--project-directory "$root_dir" --env-file "$env_file")
  local f
  for f in "${compose_files[@]}"; do args+=(-f "$root_dir/$f"); done
  docker compose "${args[@]}" "$@"
}

shred_file() {
  local f="${1:-}"
  [[ -n "$f" && -f "$f" ]] || return 0
  if command -v shred >/dev/null 2>&1; then
    shred -u -- "$f" 2>/dev/null || rm -f -- "$f"
  else
    rm -f -- "$f"
  fi
}

read_json_or_null() {
  local f="$1"
  if [[ -f "$f" ]] && jq -e . "$f" >/dev/null 2>&1; then
    cat "$f"
  else
    printf 'null'
  fi
}

age_fingerprint() {
  local pub
  pub="$(read_env_scalar "$env_file" RIVALHUB_BACKUP_RECIPIENT)"
  if [[ -n "$pub" ]]; then
    printf '%s' "$pub" | sha256sum | awk '{print substr($1, 1, 16)}'
  fi
}

write_worker_status() {
  local current_job_json="${1:-null}"
  local now_iso local_copies retention_days r2_bucket r2_account pending_key fp
  local backup_policy_json upgrade_policy_json last_backup_json last_result_json payload
  now_iso="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
  local_copies="$(read_env_scalar "$env_file" RIVALHUB_BACKUP_LOCAL_COPIES)"
  local_copies="${local_copies:-7}"
  retention_days="$(read_env_scalar "$env_file" RIVALHUB_BACKUP_RETENTION_DAYS)"
  retention_days="${retention_days:-21}"
  r2_bucket="$(read_env_scalar "$env_file" RIVALHUB_R2_BUCKET)"
  r2_account="$(read_env_scalar "$env_file" RIVALHUB_R2_ACCOUNT_ID)"
  fp="$(age_fingerprint)"
  pending_key=''
  if [[ -f "$state_dir/pending-setup-age.key" ]]; then
    pending_key="/run/rivalhub-maintenance/state/pending-setup-age.key"
  fi

  backup_policy_json="$(jq -n \
    --argjson localCopies "${local_copies:-7}" \
    --argjson retentionDays "${retention_days:-21}" \
    --arg bucket "$r2_bucket" \
    --arg accountId "$r2_account" \
    '{
      enabled: true,
      schedule: "daily",
      localCopies: $localCopies,
      retentionDays: $retentionDays,
      r2: (if $bucket != "" and $accountId != "" then {bucket: $bucket, accountId: $accountId} else null end)
    }')"

  upgrade_policy_json="$(read_json_or_null "$upgrade_policy_file")"
  if [[ "$upgrade_policy_json" == "null" ]]; then
    upgrade_policy_json='{"enabled":false,"windowStart":"03:00","windowEnd":"05:00","timezone":"Asia/Shanghai"}'
  fi
  last_backup_json="$(read_json_or_null "$last_backup_file")"
  last_result_json="$(read_json_or_null "$last_result_file")"

  payload="$(jq -n \
    --arg heartbeat "$now_iso" \
    --argjson currentJob "$current_job_json" \
    --argjson lastResult "$last_result_json" \
    --argjson backupPolicy "$backup_policy_json" \
    --argjson upgradePolicy "$upgrade_policy_json" \
    --argjson lastBackup "$last_backup_json" \
    --arg fp "$fp" \
    --arg pendingKey "$pending_key" \
    '{
      protocolVersion: 1,
      installed: true,
      workerHeartbeatAt: $heartbeat,
      currentJob: $currentJob,
      lastResult: $lastResult,
      backupPolicy: $backupPolicy,
      upgradePolicy: $upgradePolicy,
      lastBackup: $lastBackup,
      ageKeyFingerprint: (if $fp == "" then null else $fp end),
      pendingSetupKeyPath: (if $pendingKey == "" then null else $pendingKey end)
    }')"
  atomic_write_file "$status_file" 644 "$payload"
}

record_result() {
  local req_id="$1" action="$2" ok_bool="$3" summary="$4"
  local now_iso result_json
  now_iso="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
  result_json="$(jq -n \
    --arg requestId "$req_id" \
    --arg action "$action" \
    --argjson ok "$ok_bool" \
    --arg status "$( [[ "$ok_bool" == "true" ]] && echo succeeded || echo failed )" \
    --arg summary "$summary" \
    --arg finishedAt "$now_iso" \
    '{requestId: $requestId, action: $action, ok: $ok, status: $status, summary: $summary, finishedAt: $finishedAt}')"
  atomic_write_file "$last_result_file" 600 "$result_json"
}

record_last_backup() {
  local ok_bool="$1" bytes="$2" summary="$3"
  local now_iso json
  now_iso="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
  json="$(jq -n \
    --arg finishedAt "$now_iso" \
    --argjson bytes "$bytes" \
    --argjson ok "$ok_bool" \
    --arg summary "$summary" \
    '{finishedAt: $finishedAt, bytes: $bytes, ok: $ok, summary: $summary}')"
  atomic_write_file "$last_backup_file" 600 "$json"
}

# Shared upgrade execution for manual requests and the off-peak schedule.
# update.sh reports through the RIVALHUB_RESULT_FILE side channel; a noop
# (already up to date) keeps the previous effective maintenance record.
run_update_with_result() {
  local trigger="$1" req_id="$2"
  shift 2
  local result_file out rc=0 status phase site_state summary raw_detail ok_bool json
  result_file="$(mktemp "${TMPDIR:-/tmp}/rivalhub-update-result.XXXXXXXX")"
  if out="$(RIVALHUB_RESULT_FILE="$result_file" bash "$root_dir/scripts/ops/update.sh" "$@" 2>&1)"; then
    rc=0
  else
    rc=$?
  fi
  if [[ -s "$result_file" ]] &&
    jq -e '.status == "succeeded" or .status == "failed" or .status == "noop"' "$result_file" >/dev/null 2>&1; then
    status="$(jq -r '.status' "$result_file")"
    phase="$(jq -r '.phase // empty' "$result_file")"
    site_state="$(jq -r '.siteState // "unknown"' "$result_file")"
    summary="$(jq -r '.summary // empty' "$result_file")"
    raw_detail="$(jq -r '.rawDetail // empty' "$result_file")"
  else
    # The updater exited before writing a result file.
    if (( rc == 0 )); then status=succeeded; else status=failed; fi
    phase=''
    site_state=unknown
    summary="$(tail -n 3 <<< "$out" | tr '\n' ' ')"
    raw_detail=''
  fi
  rm -f -- "$result_file"
  # Only the off-peak schedule stays silent on noop; a manual "already up to
  # date" request still deserves a visible succeeded result.
  if [[ "$status" == noop ]]; then
    if [[ "$trigger" == auto ]]; then return 0; fi
    status=succeeded
  fi
  if [[ "$status" == failed ]]; then
    local tail_lines
    tail_lines="$(tail -n 3 <<< "$out" | tr '\n' ' ')"
    if [[ -n "${tail_lines// /}" && "$raw_detail" != *"$tail_lines"* ]]; then
      raw_detail="$(printf '%s | %s' "$raw_detail" "$tail_lines" | cut -c1-400)"
    fi
  fi
  if [[ "$status" == succeeded ]]; then ok_bool=true; else ok_bool=false; fi
  if [[ -z "$summary" ]]; then
    if [[ "$ok_bool" == true ]]; then summary='升级完成'; else summary='升级失败，请查看技术详情'; fi
  fi
  json="$(jq -n \
    --arg requestId "$req_id" \
    --argjson ok "$ok_bool" \
    --arg status "$status" \
    --arg trigger "$trigger" \
    --arg phase "$phase" \
    --arg siteState "$site_state" \
    --arg summary "$summary" \
    --arg rawDetail "$raw_detail" \
    --arg finishedAt "$(date -u +%Y-%m-%dT%H:%M:%SZ)" \
    '{requestId: $requestId, action: "upgrade", ok: $ok, status: $status, trigger: $trigger,
      phase: (if $phase == "" then null else $phase end),
      siteState: $siteState, summary: $summary,
      rawDetail: (if $rawDetail == "" then null else $rawDetail end),
      finishedAt: $finishedAt}')"
  atomic_write_file "$last_result_file" 600 "$json"
}

validate_staging_name() {
  local name="$1" pattern="$2"
  [[ ! -L "$maint_root" && ! -L "$requests_dir" && ! -L "$staging_dir" ]] || return 1
  [[ "$name" =~ $pattern && ! -L "$staging_dir/$name" && -f "$staging_dir/$name" ]]
}

handle_upgrade() {
  local req_id="$1" payload="$2"
  local target_tag force_match args=()
  target_tag="$(jq -r '.targetTag // empty' <<< "$payload")"
  force_match="$(jq -r '.forceDuringMatch // false' <<< "$payload")"
  if [[ -n "$target_tag" && ! "$target_tag" =~ ^v[0-9]+\.[0-9]+\.[0-9]+$ ]]; then
    record_result "$req_id" "upgrade" false "非法的目标版本号：$target_tag"
    return 0
  fi
  [[ -n "$target_tag" ]] && args+=("$target_tag")
  [[ "$force_match" == "true" ]] && args+=(--force-during-match)
  run_update_with_result manual "$req_id" "${args[@]}"
}

handle_configure_upgrade() {
  local req_id="$1" payload="$2"
  local enabled start end tz
  enabled="$(jq -r 'if (.enabled | type) == "boolean" then .enabled else empty end' <<< "$payload")"
  start="$(jq -r '.windowStart // empty' <<< "$payload")"
  end="$(jq -r '.windowEnd // empty' <<< "$payload")"
  tz="$(jq -r '.timezone // "Asia/Shanghai"' <<< "$payload")"
  if [[ -z "$enabled" || ! "$start" =~ ^([01][0-9]|2[0-3]):[0-5][0-9]$ || ! "$end" =~ ^([01][0-9]|2[0-3]):[0-5][0-9]$ || "$start" == "$end" ]]; then
    record_result "$req_id" "configure_upgrade" false "自动更新时段参数非法"
    return 0
  fi
  local json
  json="$(jq -n --argjson enabled "$enabled" --arg windowStart "$start" --arg windowEnd "$end" --arg timezone "$tz" \
    '{enabled: $enabled, windowStart: $windowStart, windowEnd: $windowEnd, timezone: $timezone}')"
  atomic_write_file "$upgrade_policy_file" 600 "$json"
  record_result "$req_id" "configure_upgrade" true "已更新自动升级策略"
}

handle_backup_now() {
  local req_id="$1" payload="$2"
  local prepare_download out latest_file size_bytes
  prepare_download="$(jq -r '.prepareDownload // false' <<< "$payload")"
  if out="$(RIVALHUB_BACKUP_ENV_FILE="$env_file" bash "$root_dir/scripts/ops/backup.sh" --local-rolling 2>&1)"; then
    latest_file="$(find "$root_dir/.backups/daily" -maxdepth 1 -type f -name 'rivalhub-*.tar.age' -printf '%T@ %p\n' 2>/dev/null | sort -rn | head -n 1 | awk '{print $2}')"
    size_bytes=0
    if [[ -n "$latest_file" && -f "$latest_file" ]]; then
      size_bytes="$(stat -c %s "$latest_file" 2>/dev/null || stat -f %z "$latest_file")"
      if [[ "$prepare_download" == "true" ]]; then
        local dl_name
        dl_name="$(basename "$latest_file")"
        install -m 644 -- "$latest_file" "$downloads_dir/$dl_name"
        # Keep only the 3 most recent downloadable artifacts.
        find "$downloads_dir" -maxdepth 1 -type f -name 'rivalhub-*.tar.age' -printf '%T@ %p\0' 2>/dev/null |
          sort -zrn | tail -z -n +4 | cut -z -d ' ' -f 2- | xargs -0r rm -f --
      fi
    fi
    record_last_backup true "$size_bytes" "手动备份完成"
    record_result "$req_id" "backup_now" true "备份已生成并可供下载"
  else
    record_last_backup false 0 "手动备份失败"
    record_result "$req_id" "backup_now" false "$(tail -n 3 <<< "$out" | tr '\n' ' ')"
  fi
}

handle_configure_backup() {
  local req_id="$1" payload="$2"
  local local_copies retention_days clear_r2 r2_file
  local_copies="$(jq -r '.localCopies // empty' <<< "$payload")"
  retention_days="$(jq -r '.retentionDays // empty' <<< "$payload")"
  clear_r2="$(jq -r '.clearR2 // false' <<< "$payload")"
  r2_file="$(jq -r '.r2CredentialsFile // empty' <<< "$payload")"

  if [[ ! "$local_copies" =~ ^([1-9]|[12][0-9]|30)$ || ! "$retention_days" =~ ^([1-9]|[12][0-9]|30)$ ]]; then
    if [[ -n "$r2_file" ]] && validate_staging_name "$r2_file" '^backup-[0-9a-f-]{36}\.r2\.json$'; then
      shred_file "$staging_dir/$r2_file"
    fi
    record_result "$req_id" "configure_backup" false "备份保留天数或份数超出范围（1-30）"
    return 0
  fi

  upsert_env_scalar "$env_file" RIVALHUB_BACKUP_LOCAL_COPIES "$local_copies"
  upsert_env_scalar "$env_file" RIVALHUB_BACKUP_RETENTION_DAYS "$retention_days"

  if [[ "$clear_r2" == "true" ]]; then
    upsert_env_scalar "$env_file" RIVALHUB_R2_ACCOUNT_ID ""
    upsert_env_scalar "$env_file" RIVALHUB_R2_BUCKET ""
    upsert_env_scalar "$env_file" AWS_ACCESS_KEY_ID ""
    upsert_env_scalar "$env_file" AWS_SECRET_ACCESS_KEY ""
  elif [[ -n "$r2_file" ]]; then
    if ! validate_staging_name "$r2_file" '^backup-[0-9a-f-]{36}\.r2\.json$'; then
      record_result "$req_id" "configure_backup" false "R2 临时凭据文件无效"
      return 0
    fi
    local acc bucket ak sk
    acc="$(jq -r '.accountId // empty' "$staging_dir/$r2_file")"
    bucket="$(jq -r '.bucket // empty' "$staging_dir/$r2_file")"
    ak="$(jq -r '.accessKeyId // empty' "$staging_dir/$r2_file")"
    sk="$(jq -r '.secretAccessKey // empty' "$staging_dir/$r2_file")"
    shred_file "$staging_dir/$r2_file"
    if [[ ! "$acc" =~ ^[a-f0-9]{32}$ || -z "$bucket" || -z "$ak" || -z "$sk" ]]; then
      record_result "$req_id" "configure_backup" false "R2 凭据格式无效（Account ID 需为 32 位十六进制）"
      return 0
    fi
    upsert_env_scalar "$env_file" RIVALHUB_R2_ACCOUNT_ID "$acc"
    upsert_env_scalar "$env_file" RIVALHUB_R2_BUCKET "$bucket"
    upsert_env_scalar "$env_file" AWS_ACCESS_KEY_ID "$ak"
    upsert_env_scalar "$env_file" AWS_SECRET_ACCESS_KEY "$sk"
  fi
  record_result "$req_id" "configure_backup" true "备份策略已保存"
}

handle_test_r2() {
  local req_id="$1" payload="$2"
  local r2_file acc bucket ak sk inst test_key
  r2_file="$(jq -r '.r2CredentialsFile // empty' <<< "$payload")"
  if [[ -n "$r2_file" ]]; then
    if ! validate_staging_name "$r2_file" '^backup-[0-9a-f-]{36}\.r2\.json$'; then
      record_result "$req_id" "test_r2" false "R2 临时凭据文件无效"
      return 0
    fi
    acc="$(jq -r '.accountId // empty' "$staging_dir/$r2_file")"
    bucket="$(jq -r '.bucket // empty' "$staging_dir/$r2_file")"
    ak="$(jq -r '.accessKeyId // empty' "$staging_dir/$r2_file")"
    sk="$(jq -r '.secretAccessKey // empty' "$staging_dir/$r2_file")"
    shred_file "$staging_dir/$r2_file"
  else
    acc="$(read_env_scalar "$env_file" RIVALHUB_R2_ACCOUNT_ID)"
    bucket="$(read_env_scalar "$env_file" RIVALHUB_R2_BUCKET)"
    ak="$(read_env_scalar "$env_file" AWS_ACCESS_KEY_ID)"
    sk="$(read_env_scalar "$env_file" AWS_SECRET_ACCESS_KEY)"
  fi

  if [[ ! "$acc" =~ ^[a-f0-9]{32}$ || -z "$bucket" || -z "$ak" || -z "$sk" ]]; then
    record_result "$req_id" "test_r2" false "R2 配置不完整"
    return 0
  fi

  inst="$(read_env_scalar "$env_file" RIVALHUB_BACKUP_INSTANCE_ID)"
  test_key="rivalhub-self-hosted/${inst:+${inst}/}.connectivity-test-${req_id}.txt"
  local tmp_obj
  tmp_obj="$(mktemp)"
  printf 'rivalhub-r2-test %s\n' "$req_id" > "$tmp_obj"
  if out="$(
    AWS_ACCESS_KEY_ID="$ak" AWS_SECRET_ACCESS_KEY="$sk" \
      RIVALHUB_R2_ACCOUNT_ID="$acc" RIVALHUB_R2_BUCKET="$bucket" \
      bash -c 'source "$1"; r2 put-object --bucket "$RIVALHUB_R2_BUCKET" --key "$2" --body "$3" >/dev/null && r2 delete-object --bucket "$RIVALHUB_R2_BUCKET" --key "$2" >/dev/null' \
      _ "$root_dir/scripts/ops/backup-common.sh" "$test_key" "$tmp_obj" 2>&1
  )"; then
    rm -f -- "$tmp_obj"
    record_result "$req_id" "test_r2" true "R2 上传与删除测试对象成功"
  else
    rm -f -- "$tmp_obj"
    record_result "$req_id" "test_r2" false "R2 连接测试失败：$(tail -n 2 <<< "$out" | tr '\n' ' ')"
  fi
}

handle_clear_setup_age_key() {
  local req_id="$1"
  shred_file "$state_dir/pending-setup-age.key"
  record_result "$req_id" "clear_setup_age_key" true "服务器临时恢复私钥副本已安全清除"
}

handle_restore() {
  local req_id="$1" payload="$2"
  local source archive_file age_key_file r2_file started_at
  source="$(jq -r '.source // empty' <<< "$payload")"
  archive_file="$(jq -r '.archiveFile // empty' <<< "$payload")"
  age_key_file="$(jq -r '.ageKeyFile // empty' <<< "$payload")"
  r2_file="$(jq -r '.r2CredentialsFile // empty' <<< "$payload")"
  started_at="$(date -u +%Y-%m-%dT%H:%M:%SZ)"

  cleanup_restore_secrets() {
    if [[ -n "$age_key_file" ]] && validate_staging_name "$age_key_file" '^restore-[0-9a-f-]{36}\.agekey$'; then
      shred_file "$staging_dir/$age_key_file"
    fi
    if [[ -n "$r2_file" ]] && validate_staging_name "$r2_file" '^restore-[0-9a-f-]{36}\.r2\.json$'; then
      shred_file "$staging_dir/$r2_file"
    fi
    if [[ -n "$archive_file" ]] && validate_staging_name "$archive_file" '^restore-[0-9a-f-]{36}\.tar\.age$'; then
      rm -f -- "$staging_dir/$archive_file"
    fi
  }

  if [[ "$source" != "upload" && "$source" != "r2" ]]; then
    cleanup_restore_secrets
    record_result "$req_id" "restore" false "不支持的恢复来源"
    return 0
  fi
  if ! validate_staging_name "$age_key_file" '^restore-[0-9a-f-]{36}\.agekey$'; then
    cleanup_restore_secrets
    record_result "$req_id" "restore" false "缺少有效的离线恢复私钥暂存文件"
    return 0
  fi
  if [[ "$source" == "upload" ]]; then
    if ! validate_staging_name "$archive_file" '^restore-[0-9a-f-]{36}\.tar\.age$'; then
      cleanup_restore_secrets
      record_result "$req_id" "restore" false "缺少有效的备份上传文件"
      return 0
    fi
  else
    if ! validate_staging_name "$r2_file" '^restore-[0-9a-f-]{36}\.r2\.json$'; then
      cleanup_restore_secrets
      record_result "$req_id" "restore" false "缺少有效的 R2 凭据暂存文件"
      return 0
    fi
  fi

  # Verify the target instance is still unclaimed and bound to this exact requestId.
  local eligible
  eligible="$(dc exec -T postgres psql -X -U rivalhub -d rivalhub -At -v ON_ERROR_STOP=1 -v req_id="$req_id" <<'SQL' 2>/dev/null || echo f
SELECT (setup_claimed_at IS NULL AND setup_completed_at IS NULL AND setup_restore_request_id = :'req_id') FROM public.instance_settings WHERE id = 1;
SQL
)"
  if [[ "$eligible" != "t" ]]; then
    cleanup_restore_secrets
    record_result "$req_id" "restore" false "目标实例已认领或恢复请求已失效，拒绝覆盖"
    return 0
  fi

  set_maintenance_lock "$maint_root" "restore" "restoring" "正在停止应用并在独立空库中解密恢复备份…" "$started_at"
  dc stop rivalhub </dev/null

  local meta_dir restore_target restore_rc=0 restore_out=''
  meta_dir="$(mktemp -d "${TMPDIR:-/tmp}/rivalhub-restore-meta.XXXXXXXX")"
  rm -rf -- "$meta_dir"

  # Create a fresh empty database so restore.sh's strict empty-DB contract is honored.
  dc exec -T postgres psql -X -U postgres -d postgres -v ON_ERROR_STOP=1 <<'SQL'
DROP DATABASE IF EXISTS rivalhub_restore_staging;
CREATE DATABASE rivalhub_restore_staging OWNER rivalhub;
SQL

  if [[ "$source" == "upload" ]]; then
    restore_target="$staging_dir/$archive_file"
    restore_out="$(
      RIVALHUB_BACKUP_ENV_FILE="$env_file" \
      RIVALHUB_BACKUP_KEY_FILE="$staging_dir/$age_key_file" \
      RIVALHUB_RESTORE_DB="rivalhub_restore_staging" \
      bash "$root_dir/scripts/ops/restore.sh" "$restore_target" "$meta_dir" 2>&1
    )" || restore_rc=$?
  else
    local r2_acc r2_bucket r2_ak r2_sk r2_key
    r2_acc="$(jq -r '.accountId // empty' "$staging_dir/$r2_file")"
    r2_bucket="$(jq -r '.bucket // empty' "$staging_dir/$r2_file")"
    r2_ak="$(jq -r '.accessKeyId // empty' "$staging_dir/$r2_file")"
    r2_sk="$(jq -r '.secretAccessKey // empty' "$staging_dir/$r2_file")"
    r2_key="$(jq -r '.objectKey // empty' "$staging_dir/$r2_file")"
    restore_out="$(
      RIVALHUB_BACKUP_ENV_FILE="$env_file" \
      RIVALHUB_BACKUP_KEY_FILE="$staging_dir/$age_key_file" \
      RIVALHUB_RESTORE_DB="rivalhub_restore_staging" \
      RIVALHUB_R2_ACCOUNT_ID="$r2_acc" \
      RIVALHUB_R2_BUCKET="$r2_bucket" \
      AWS_ACCESS_KEY_ID="$r2_ak" \
      AWS_SECRET_ACCESS_KEY="$r2_sk" \
      bash "$root_dir/scripts/ops/restore.sh" "$r2_key" "$meta_dir" 2>&1
    )" || restore_rc=$?
  fi

  if (( restore_rc != 0 )); then
    dc exec -T postgres psql -X -U postgres -d postgres -c "DROP DATABASE IF EXISTS rivalhub_restore_staging;" </dev/null 2>/dev/null || true
    rm -rf -- "$meta_dir"
    cleanup_restore_secrets
    dc up -d --no-deps --no-build --pull never --wait --wait-timeout 120 rivalhub </dev/null 2>/dev/null || true
    clear_maintenance_lock "$maint_root"
    record_result "$req_id" "restore" false "恢复失败：$(tail -n 3 <<< "$restore_out" | tr '\n' ' ')"
    return 0
  fi

  # Rename original unclaimed database to rivalhub_pre_restore and swap restored DB in.
  dc exec -T postgres psql -X -U postgres -d postgres -v ON_ERROR_STOP=1 <<'SQL'
SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = 'rivalhub' AND pid <> pg_backend_pid();
DROP DATABASE IF EXISTS rivalhub_pre_restore;
ALTER DATABASE rivalhub RENAME TO rivalhub_pre_restore;
ALTER DATABASE rivalhub_restore_staging RENAME TO rivalhub;
SQL

  # Restore config master key (v2.30.0+) or generate a fresh one (v2.29.x legacy backup).
  if [[ -f "$meta_dir/config-master.key" ]]; then
    upsert_env_scalar "$env_file" RIVALHUB_CONFIG_MASTER_KEY "$(tr -d '\r\n' < "$meta_dir/config-master.key")"
  else
    upsert_env_scalar "$env_file" RIVALHUB_CONFIG_MASTER_KEY "$(openssl rand -hex 32)"
  fi

  # Always rotate ADMIN_SESSION_SECRET and clear one-time setup token.
  upsert_env_scalar "$env_file" ADMIN_SESSION_SECRET "$(openssl rand -hex 32)"
  upsert_env_scalar "$env_file" RIVALHUB_SETUP_TOKEN ""
  upsert_env_scalar "$env_file" RIVALHUB_SETUP_TOKEN_EXPIRES_AT ""

  # Derive age public key from the restored offline private key to keep key continuity.
  local derived_pub
  derived_pub="$(age-keygen -y "$staging_dir/$age_key_file" 2>/dev/null | tr -d '\r\n' || true)"
  if [[ "$derived_pub" == age1* ]]; then
    upsert_env_scalar "$env_file" RIVALHUB_BACKUP_RECIPIENT "$derived_pub"
  fi

  rm -rf -- "$meta_dir"
  shred_file "$state_dir/pending-setup-age.key"
  cleanup_restore_secrets

  # Run forward migrations and start the restored application.
  set_maintenance_lock "$maint_root" "restore" "verifying" "数据已恢复，正在补齐数据库迁移并验活站点…" "$started_at"
  if ! dc run --rm --no-deps --pull never rivalhub node /app/migrate.cjs </dev/null; then
    dc stop rivalhub </dev/null 2>/dev/null || true
    set_maintenance_lock "$maint_root" "restore" "failed" "恢复后迁移失败，站点已停机，原数据库保留在 rivalhub_pre_restore。" "$started_at"
    record_result "$req_id" "restore" false "恢复后数据库迁移失败（原库已保留在 rivalhub_pre_restore）"
    return 0
  fi

  if ! dc up -d --no-deps --no-build --pull never --wait --wait-timeout 120 rivalhub </dev/null; then
    dc stop rivalhub </dev/null 2>/dev/null || true
    set_maintenance_lock "$maint_root" "restore" "failed" "恢复后应用启动失败，站点已停机，原数据库保留在 rivalhub_pre_restore。" "$started_at"
    record_result "$req_id" "restore" false "恢复后应用启动验活失败（原库已保留在 rivalhub_pre_restore）"
    return 0
  fi

  dc exec -T postgres psql -X -U postgres -d postgres -c "DROP DATABASE IF EXISTS rivalhub_pre_restore;" </dev/null 2>/dev/null || true
  clear_maintenance_lock "$maint_root"
  record_result "$req_id" "restore" true "备份恢复完成，请使用原账号登录"
}

process_requests() {
  local req_file req_id action payload job_json
  shopt -s nullglob
  for req_file in "$requests_dir"/req-*.json; do
    [[ ! -L "$req_file" && -f "$req_file" ]] || continue
    if ! jq -e '.protocolVersion == 1 and (.requestId | type == "string") and (.action | type == "string") and (.payload | type == "object")' "$req_file" >/dev/null 2>&1; then
      rm -f -- "$req_file"
      continue
    fi
    req_id="$(jq -r .requestId "$req_file")"
    action="$(jq -r .action "$req_file")"
    payload="$(jq -c .payload "$req_file")"
    if [[ ! "$req_id" =~ ^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$ ]]; then
      rm -f -- "$req_file"
      continue
    fi

    job_json="$(jq -n --arg requestId "$req_id" --arg action "$action" --arg startedAt "$(date -u +%Y-%m-%dT%H:%M:%SZ)" \
      '{requestId: $requestId, action: $action, phase: "running", startedAt: $startedAt}')"
    # Publish the job before consuming the request file so observers never see
    # a request that is neither queued, running nor finished.
    write_worker_status "$job_json"
    rm -f -- "$req_file"

    case "$action" in
      upgrade) handle_upgrade "$req_id" "$payload" ;;
      configure_upgrade) handle_configure_upgrade "$req_id" "$payload" ;;
      backup_now) handle_backup_now "$req_id" "$payload" ;;
      configure_backup) handle_configure_backup "$req_id" "$payload" ;;
      test_r2) handle_test_r2 "$req_id" "$payload" ;;
      clear_setup_age_key) handle_clear_setup_age_key "$req_id" ;;
      restore) handle_restore "$req_id" "$payload" ;;
      *) record_result "$req_id" "$action" false "拒绝不在白名单内的维护指令" ;;
    esac
    write_worker_status "null"
  done
}

run_scheduled_tasks() {
  # 1. Clean stale unconsumed staging files older than 24 hours.
  find "$staging_dir" -mindepth 1 -maxdepth 1 -type f -mmin +1440 -delete 2>/dev/null || true

  # 2. Daily local rolling backup (+ R2 if configured), once per calendar day (Asia/Shanghai).
  local today_cn now_hm now_epoch recipient last_fail_epoch=0
  today_cn="$(TZ=Asia/Shanghai date +%Y-%m-%d)"
  now_hm="$(TZ=Asia/Shanghai date +%H:%M)"
  now_epoch="$(date +%s)"
  recipient="$(read_env_scalar "$env_file" RIVALHUB_BACKUP_RECIPIENT)"
  if [[ -f "$daily_retry_file" ]]; then
    last_fail_epoch="$(cat "$daily_retry_file" 2>/dev/null || echo 0)"
    [[ "$last_fail_epoch" =~ ^[0-9]+$ ]] || last_fail_epoch=0
  fi
  if [[ -n "$recipient" && ( ! -f "$daily_stamp_file" || "$(cat "$daily_stamp_file" 2>/dev/null)" != "$today_cn" ) ]]; then
    if [[ "$now_hm" > "02:30" || "$now_hm" == "02:30" ]] && (( now_epoch - last_fail_epoch >= 3600 )); then
      if RIVALHUB_BACKUP_ENV_FILE="$env_file" bash "$root_dir/scripts/ops/backup.sh" --local-rolling >/dev/null 2>&1; then
        printf '%s\n' "$today_cn" > "$daily_stamp_file"
        rm -f -- "$daily_retry_file"
        local latest_file size_bytes=0
        latest_file="$(find "$root_dir/.backups/daily" -maxdepth 1 -type f -name 'rivalhub-*.tar.age' -printf '%T@ %p\n' 2>/dev/null | sort -rn | head -n 1 | awk '{print $2}')"
        [[ -n "$latest_file" && -f "$latest_file" ]] && size_bytes="$(stat -c %s "$latest_file" 2>/dev/null || stat -f %z "$latest_file")"
        record_last_backup true "$size_bytes" "每日自动备份完成"
      else
        printf '%s\n' "$now_epoch" > "$daily_retry_file"
        record_last_backup false 0 "每日自动备份失败，将在 1 小时后重试"
      fi
    fi
  fi

  # 3. Off-peak automatic upgrade if enabled and inside configured window (Asia/Shanghai), throttled to every 15m.
  if [[ -f "$upgrade_policy_file" ]] && jq -e '.enabled == true' "$upgrade_policy_file" >/dev/null 2>&1; then
    local w_start w_end in_window=0 last_check_epoch=0
    w_start="$(jq -r '.windowStart' "$upgrade_policy_file")"
    w_end="$(jq -r '.windowEnd' "$upgrade_policy_file")"
    if [[ "$w_start" < "$w_end" ]]; then
      [[ ! "$now_hm" < "$w_start" && "$now_hm" < "$w_end" ]] && in_window=1
    else
      [[ ! "$now_hm" < "$w_start" || "$now_hm" < "$w_end" ]] && in_window=1
    fi
    if [[ -f "$auto_upgrade_stamp_file" ]]; then
      last_check_epoch="$(cat "$auto_upgrade_stamp_file" 2>/dev/null || echo 0)"
      [[ "$last_check_epoch" =~ ^[0-9]+$ ]] || last_check_epoch=0
    fi
    if (( in_window && now_epoch - last_check_epoch >= 900 )); then
      printf '%s\n' "$now_epoch" > "$auto_upgrade_stamp_file"
      local auto_req_id auto_job_json
      auto_req_id="$(cat /proc/sys/kernel/random/uuid)"
      auto_job_json="$(jq -n --arg requestId "$auto_req_id" --arg startedAt "$(date -u +%Y-%m-%dT%H:%M:%SZ)" \
        '{requestId: $requestId, action: "upgrade", phase: "running", startedAt: $startedAt}')"
      write_worker_status "$auto_job_json"
      run_update_with_result auto "$auto_req_id"
      write_worker_status "null"
    fi
  fi
}

write_worker_status "null"
process_requests
run_scheduled_tasks
write_worker_status "null"
