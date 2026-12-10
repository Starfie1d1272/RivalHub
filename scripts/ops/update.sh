#!/usr/bin/env bash
set -euo pipefail
umask 077

script_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)"
# shellcheck source=backup-common.sh
source "$script_dir/backup-common.sh"

fail() { printf 'ERROR: %s\n' "$*" >&2; exit 1; }

root_dir="${RIVALHUB_ROOT_DIR:-}"
caller_repo="${RIVALHUB_GITHUB_REPO:-}"
repo="${caller_repo:-Starfie1d1272/RivalHub}"
backup_dir="${RIVALHUB_BACKUP_DIR:-}"
local_origin="${RIVALHUB_LOCAL_ORIGIN:-http://127.0.0.1:3000}"
manifest_url="${RIVALHUB_RELEASE_MANIFEST_URL:-}"
archive_url="${RIVALHUB_ARCHIVE_URL:-}"
skip_pull="${RIVALHUB_SKIP_PULL:-0}"
# Preserve host CLI settings while dropping inherited application settings.
while IFS= read -r key; do
  case "$key" in
    PATH|HOME|PWD|USER|LOGNAME|TMPDIR|DOCKER_*|XDG_*|SSH_AUTH_SOCK|AWS_*|SSL_CERT_*|CURL_CA_BUNDLE|HTTP_PROXY|HTTPS_PROXY|ALL_PROXY|NO_PROXY|http_proxy|https_proxy|all_proxy|no_proxy) ;;
    *) unset "$key" ;;
  esac
done < <(compgen -e)
export LC_ALL=C

target_tag='' check_only=0 local_only=0 ack_caddy=0 force_during_match=0
stable='^v[0-9]+\.[0-9]+\.[0-9]+$'
while (( $# )); do
  case "$1" in
    -h|--help)
      echo 'Usage: bash scripts/ops/update.sh [vX.Y.Z] [--check] [--local-only] [--ack-caddy-change] [--force-during-match]'
      exit 0 ;;
    --check) check_only=1 ;;
    --local-only) local_only=1 ;;
    --ack-caddy-change) ack_caddy=1 ;;
    --force-during-match) force_during_match=1 ;;
    v*) [[ -z "$target_tag" && "$1" =~ $stable ]] || fail 'expected one stable vX.Y.Z tag'
        target_tag="$1" ;;
    *) fail "unknown argument: $1" ;;
  esac
  shift
done
if [[ -z "$root_dir" ]]; then
  root_dir="$PWD"
  if [[ ! -f .env || ! -f compose.yaml ]]; then
    root_dir="$(cd "$script_dir/../.." && pwd)"
  fi
fi
cd "$root_dir"
root_dir="$(pwd -P)"
backup_dir="${backup_dir:-$root_dir/.backups}"
[[ -f .env && -f compose.yaml ]] || fail "compose.yaml and .env must exist in $root_dir"
for cmd in docker curl jq tar flock sha256sum find; do
  command -v "$cmd" >/dev/null || fail "missing required command: $cmd"
done
exec 9<"$root_dir"
flock -n 9 || fail 'another rivalhub update is already running for this directory'

# Read only literal deployment scalars, without evaluating or exporting .env.
domain="$(read_env_scalar .env RIVALHUB_DOMAIN)"
old_image="$(read_env_scalar .env RIVALHUB_IMAGE)"
bucket="$(read_env_scalar .env RIVALHUB_R2_BUCKET)"
maint_root="$(read_env_scalar .env RIVALHUB_MAINTENANCE_HOST_DIR)"
maintenance_token="$(read_env_scalar .env RIVALHUB_MAINTENANCE_TOKEN)"
if [[ -z "$caller_repo" ]]; then
  env_repo="$(read_env_scalar .env RIVALHUB_RELEASE_REPO)"
  [[ -n "$env_repo" ]] && repo="$env_repo"
fi
[[ "$repo" =~ ^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$ ]] || fail 'invalid GitHub repository'
if [[ -z "$manifest_url" ]]; then
  manifest_url="$(read_env_scalar .env RIVALHUB_RELEASE_MANIFEST_URL)"
fi
[[ -n "$domain" && -n "$old_image" ]] || fail 'set RIVALHUB_DOMAIN and RIVALHUB_IMAGE in .env'
compose_files=(compose.yaml)
case "$(read_env_scalar .env COMPOSE_FILE)" in
  ""|compose.yaml) local_origin="https://$domain" ;;
  compose.yaml:compose.host-caddy.yaml) compose_files+=(compose.host-caddy.yaml) ;;
  *) fail 'unsupported COMPOSE_FILE in .env; use the bundled or host-Caddy configuration' ;;
esac

compose_at() {
  local dir="$1" env_file="$2" file
  shift 2
  local args=(--project-directory "$root_dir" --env-file "$env_file")
  for file in "${compose_files[@]}"; do
    args+=(-f "$dir/$file")
  done
  docker compose "${args[@]}" "$@"
}
dc() { compose_at "$root_dir" "$root_dir/.env" "$@"; }
probe_internal() {
  dc exec -T rivalhub node -e '
    fetch("http://127.0.0.1:3000/api/" + process.argv[1])
      .then(async (r) => {
        const text = await r.text();
        if (!r.ok) process.exit(1);
        process.stdout.write(text);
      })
      .catch((err) => { process.stderr.write(String(err)); process.exit(1); });
  ' "$1" </dev/null
}
probe() {
  if (( ${#compose_files[@]} == 1 )); then
    local attempt
    for attempt in 1 2 3; do
      if probe_internal "$1"; then return 0; fi
      (( attempt < 3 )) && sleep 1
    done
    return 1
  fi
  curl -fsS --retry 3 --retry-delay 1 --max-time 15 "$local_origin/api/$1"
}

work="$(mktemp -d)"
stage="$work/stage"
phase=preflight snap='' config_written=0 app_stopped=0 migration_started=0 migration_succeeded=0
lock_started_at=''
old_tag='' old_commit=''
schema_version=1 bundle_url='' bundle_sha='' min_auto_upgrade_from='' backward_compatible_since=''
managed=(compose.yaml compose.host-caddy.yaml Caddyfile .env.example)
shopt -s nullglob

atomic_install() {
  local src="$1" dst="$2" mode="$3" tmp
  mkdir -p -- "$(dirname "$dst")"
  tmp="$(mktemp -- "$dst.update.XXXXXXXX")" || return
  if install -m "$mode" -- "$src" "$tmp" && mv -fT -- "$tmp" "$dst"; then
    return 0
  fi
  rm -f -- "$tmp"
  return 1
}

# Mirror the managed deployment files and the whole scripts/ops tree, including
# the systemd units, and drop anything the target release no longer ships.
sync_managed() {
  local from="$1" file path mode
  local wanted_files=() present_files=()
  for file in "${managed[@]}"; do
    [[ -f "$from/$file" ]] || rm -f -- "$file" || return
    wanted_files+=("$file")
  done
  while IFS= read -r path; do
    wanted_files+=("${path#"$from"/}")
  done < <(find "$from/scripts/ops" -type f 2>/dev/null | sort)
  while IFS= read -r path; do
    present_files+=("${path#./}")
  done < <(find scripts/ops -type f 2>/dev/null | sort)
  for file in "${present_files[@]}"; do
    [[ -f "$from/$file" ]] || rm -f -- "$file" || return
  done
  for file in "${wanted_files[@]}"; do
    [[ -f "$from/$file" ]] || continue
    mode=644
    if [[ "$file" == scripts/ops/*.sh && "$file" != scripts/ops/backup-common.sh ]]; then mode=755; fi
    atomic_install "$from/$file" "$file" "$mode" || return
  done
  atomic_install "$from/.env" .env 600
}

# The application owns the authoritative admission facts; the host only reads them.
readiness_json() {
  dc exec -T rivalhub node -e '
    const token = process.env.RIVALHUB_MAINTENANCE_TOKEN || "";
    fetch("http://127.0.0.1:3000/api/internal/maintenance/readiness", {
      headers: { authorization: "Bearer " + token },
    })
      .then(async (response) => {
        const text = await response.text();
        if (!response.ok) process.exit(1);
        process.stdout.write(text);
      })
      .catch((error) => { process.stderr.write(String(error)); process.exit(1); });
  ' </dev/null
}

wait_for_drain() {
  local deadline=$(( SECONDS + 30 )) json ready in_flight
  while (( SECONDS < deadline )); do
    json="$(readiness_json 2>/dev/null || true)"
    if [[ -n "$json" ]] && jq -e '(.ready | type == "boolean") and (.inFlightSchedulerJobs | type == "number") and (.inFlightMatchAdmissions | type == "number")' >/dev/null 2>&1 <<< "$json"; then
      ready="$(jq -r '.ready' <<< "$json")"
      if [[ "$ready" != "true" ]] && (( ! force_during_match )); then
        return 1
      fi
      in_flight="$(jq -r '(.inFlightSchedulerJobs > 0) or (.inFlightMatchAdmissions > 0)' <<< "$json")"
      if [[ "$in_flight" == "false" ]]; then
        return 0
      fi
    fi
    sleep 2
  done
  return 1
}

lock_phase() {
  set_maintenance_lock "$maint_root" upgrade "$1" "$2" "$lock_started_at"
}

rollback_to_previous() {
  upsert_env_scalar "$root_dir/.env" RIVALHUB_IMAGE "$old_image" || return 1
  upsert_env_scalar "$root_dir/.env" RIVALHUB_RELEASE_TAG "$old_tag" || return 1
  upsert_env_scalar "$root_dir/.env" RIVALHUB_RELEASE_COMMIT "$old_commit" || return 1
  dc up -d --no-deps --no-build --pull never --wait --wait-timeout 120 rivalhub </dev/null || return 1
  probe health | jq -e '.ok == true' >/dev/null || return 1
  probe system/release |
    jq -e --arg t "$old_tag" --arg c "$old_commit" '.releaseTag == $t and .releaseCommit == $c' >/dev/null ||
    return 1
}

print_manual_recovery() {
  cat >&2 <<EOF

站点已保持停机与维护页，避免在不确定状态下继续写入。
升级前加密快照：${snap:-none}

离线恢复（需要初始化时离线保管的 age 私钥）：
  RIVALHUB_BACKUP_ENV_FILE="$root_dir/.env" \\
  RIVALHUB_BACKUP_KEY_FILE=/path/to/offline-age.key \\
  bash "$root_dir/scripts/ops/restore.sh" <备份文件或 R2 key> /tmp/rivalhub-restore-meta
EOF
}

onexit() {
  local rc=$?
  trap - EXIT
  if (( rc != 0 )); then
    printf '\nFAILED phase=%s snapshot=%s\n' "$phase" "${snap:-none}" >&2
    if (( migration_started && ! migration_succeeded )); then
      # A migration that stopped midway may leave the schema in an unknown state.
      dc stop rivalhub </dev/null 2>/dev/null || true
      lock_phase failed "数据库迁移中途失败，站点已停机，请按提示使用离线私钥恢复。"
      print_manual_recovery
    elif (( migration_succeeded )); then
      if [[ -n "$backward_compatible_since" ]] && semver_ge "$old_tag" "$backward_compatible_since"; then
        if rollback_to_previous; then
          echo "Rolled back to $old_tag; the instance is healthy again." >&2
          clear_maintenance_lock "$maint_root"
        else
          dc stop rivalhub </dev/null 2>/dev/null || true
          lock_phase failed "自动回退到 $old_tag 失败，站点已停机，请按提示使用离线私钥恢复。"
          print_manual_recovery
        fi
      else
        dc stop rivalhub </dev/null 2>/dev/null || true
        lock_phase failed "本次升级不兼容自动回退，站点已停机，请按提示使用离线私钥恢复。"
        print_manual_recovery
      fi
    else
      if (( config_written )); then
        sync_managed "$snap" || echo 'CONFIG RESTORE FAILED; restore files from the snapshot.' >&2
      fi
      if (( app_stopped )); then
        dc up -d --no-deps --no-build --pull never --wait --wait-timeout 120 rivalhub </dev/null ||
          echo 'FAILED to restart rivalhub; inspect Compose status and logs.' >&2
      fi
      if [[ -n "$lock_started_at" ]]; then
        clear_maintenance_lock "$maint_root"
      fi
    fi
  fi
  rm -rf -- "$work"
  exit "$rc"
}
trap onexit EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

if [[ -z "$manifest_url" ]]; then
  release_ref=latest
  if [[ -n "$target_tag" ]]; then release_ref="tags/$target_tag"; fi
  release="$(curl -fsSL --max-time 30 "https://api.github.com/repos/$repo/releases/$release_ref")"
  release_tag="$(jq -er 'select(.draft == false and .prerelease == false) | .tag_name | strings' <<< "$release")" ||
    fail 'could not resolve a stable GitHub Release'
  [[ "$release_tag" =~ $stable && ( -z "$target_tag" || "$target_tag" == "$release_tag" ) ]] ||
    fail 'GitHub Release tag does not match the requested stable tag'
  target_tag="$release_tag"
  manifest_url="$(jq -er '.assets[] | select(.name == "release-manifest.json") | .browser_download_url' <<< "$release")" ||
    fail "$target_tag does not support the automatic updater (missing release-manifest.json)"
fi
curl -fsSL --max-time 30 "$manifest_url" > "$work/release-manifest.json"
# Manifest v1 carries the identity only; v2 adds the slim deploy bundle and the
# compatibility bounds the automatic updater must respect.
manifest="$(jq -ces --arg tag "$target_tag" --arg prefix "ghcr.io/${repo,,}@sha256:" '
  def stable: test("\\Av[0-9]+\\.[0-9]+\\.[0-9]+\\z");
  def identity:
    (.tag | stable) and ($tag == "" or .tag == $tag)
    and (.commit | test("\\A[0-9a-f]{40}\\z"))
    and (.image | startswith($prefix) and (ltrimstr($prefix) | test("\\A[0-9a-f]{64}\\z")));
  def v1:
    .schemaVersion == 1 and (keys | sort) == (["commit", "image", "schemaVersion", "tag"] | sort);
  def v2:
    .schemaVersion == 2
    and (keys | sort) == (["backwardCompatibleSince", "commit", "deployBundleSha256", "deployBundleUrl", "image", "minAutoUpgradeFrom", "schemaVersion", "tag", "upgradeNotice"] | sort)
    and (.deployBundleUrl | type == "string" and test("^https://"))
    and (.deployBundleSha256 | test("\\A[0-9a-f]{64}\\z"))
    and (.minAutoUpgradeFrom == null or (.minAutoUpgradeFrom | stable))
    and (.backwardCompatibleSince == null or (.backwardCompatibleSince | stable))
    and (.upgradeNotice == null or (.upgradeNotice | type == "string"));
  select(length == 1) | .[0] | select(identity and (v1 or v2))
' "$work/release-manifest.json")" || fail 'invalid release-manifest.json'
tag="$(jq -r .tag <<< "$manifest")"
commit="$(jq -r .commit <<< "$manifest")"
image="$(jq -r .image <<< "$manifest")"
schema_version="$(jq -r .schemaVersion <<< "$manifest")"
bundle_url="$(jq -r '.deployBundleUrl // empty' <<< "$manifest")"
bundle_sha="$(jq -r '.deployBundleSha256 // empty' <<< "$manifest")"
min_auto_upgrade_from="$(jq -r '.minAutoUpgradeFrom // empty' <<< "$manifest")"
backward_compatible_since="$(jq -r '.backwardCompatibleSince // empty' <<< "$manifest")"
upgrade_notice="$(jq -r '.upgradeNotice // empty' <<< "$manifest")"

probe health | jq -e '.ok == true' >/dev/null || fail 'current instance failed health check'
current="$(probe system/release)"
old_tag="$(jq -er '.releaseTag | strings' <<< "$current")"
old_commit="$(jq -er '.releaseCommit | strings' <<< "$current")"
[[ "$old_tag" =~ $stable && "$old_commit" =~ ^[0-9a-f]{40}$ ]] || fail 'invalid current release identity'
app_image() { docker inspect -f '{{.Config.Image}}' "$(dc ps -q rivalhub)"; }
if [[ "$tag" == "$old_tag" && "$commit" == "$old_commit" && "$image" == "$old_image" && "$(app_image)" == "$image" ]]; then
  echo "Already running $tag ($image)"
  exit 0
fi
[[ "$tag" != "$old_tag" && "$(printf '%s\n' "$old_tag" "$tag" | sort -V | head -n 1)" == "$old_tag" ]] ||
  fail "downgrade or same-tag mismatch ($old_tag -> $tag)"

if [[ "$schema_version" == 2 && -z "$min_auto_upgrade_from" ]]; then
  fail "$tag does not allow automatic upgrades (minAutoUpgradeFrom is null); follow docs/operations/release.md"
fi
if [[ -n "$min_auto_upgrade_from" ]] && ! semver_ge "$old_tag" "$min_auto_upgrade_from"; then
  fail "$tag requires a manual upgrade from $min_auto_upgrade_from or newer (current $old_tag); follow docs/operations/release.md"
fi

[[ "$(stat -c %a .env)" == 600 ]] || fail '.env must have mode 600'
free_kb="$(df -Pk . "$work" | awk 'NR > 1 && ($4 < minimum || NR == 2) {minimum=$4} END {print minimum}')"
if [[ ! "$free_kb" =~ ^[0-9]+$ ]] || (( free_kb < 2097152 )); then
  fail 'less than 2 GiB free disk space'
fi
pg_id="$(dc ps -q postgres)"
[[ -n "$pg_id" && "$(docker inspect -f '{{.State.Health.Status}}' "$pg_id")" == healthy ]] ||
  fail 'postgres container is not healthy'

# Legacy fallback for deployments that never issued a maintenance token.
idle_guard() {
  local rows
  rows="$(dc exec -T postgres psql -X -U rivalhub -d rivalhub -At -v ON_ERROR_STOP=1 -c "
    SELECT id AS match_id, status::text, NULL::timestamptz AS lease_expires_at
      FROM matches WHERE status = 'in_progress'
    UNION ALL
    SELECT match_id, 'active_mizar_session', lease_expires_at FROM match_live_sessions
      WHERE closed_at IS NULL AND lease_expires_at > now();" </dev/null)"
  if [[ -n "$rows" ]]; then
    printf 'match_id|status|lease_expires_at\n%s\n' "$rows" >&2
    fail 'upgrade blocked by ongoing matches or active Mizar sessions'
  fi
}
if [[ -z "$maintenance_token" ]] && (( ! force_during_match )); then
  idle_guard
fi

mkdir -p "$stage"
if [[ -n "$archive_url" || "$schema_version" == 1 ]]; then
  curl -fsSL --max-time 120 -o "$work/release.tar.gz" "${archive_url:-https://github.com/$repo/archive/$commit.tar.gz}"
  tar -tzf "$work/release.tar.gz" > "$work/archive-files"
  IFS=/ read -r archive_root _ < "$work/archive-files"
  [[ "$archive_root" =~ ^[A-Za-z0-9_.-]+$ && "$archive_root" != . && "$archive_root" != .. ]] || fail 'invalid archive root'
  tar -xzf "$work/release.tar.gz" -C "$stage" --strip-components=1 \
    "${managed[@]/#/$archive_root/}" "$archive_root/scripts/ops"
else
  curl -fsSL --max-time 120 -o "$work/deploy-bundle.tar.gz" "$bundle_url"
  actual_sha="$(sha256sum "$work/deploy-bundle.tar.gz" | awk '{print $1}')"
  [[ "$actual_sha" == "$bundle_sha" ]] || fail 'deploy bundle sha256 verification failed'
  tar -tzf "$work/deploy-bundle.tar.gz" > "$work/bundle-files"
  IFS=/ read -r bundle_root _ < "$work/bundle-files"
  [[ "$bundle_root" =~ ^[A-Za-z0-9_.-]+$ && "$bundle_root" != . && "$bundle_root" != .. ]] || fail 'invalid deploy bundle root'
  tar -xzf "$work/deploy-bundle.tar.gz" -C "$stage" --strip-components=1
fi
[[ -f "$stage/scripts/ops/backup.sh" && -f "$stage/scripts/ops/backup-common.sh" ]] ||
  fail 'release payload is missing the backup scripts'

# Keep the original .env intact and write the candidate identity only in staging.
awk -v image="$image" -v tag="$tag" -v commit="$commit" '
  /^[[:space:]]*RIVALHUB_IMAGE[[:space:]]*=/ {print "RIVALHUB_IMAGE=" image; count++; next}
  /^[[:space:]]*RIVALHUB_RELEASE_TAG[[:space:]]*=/ {print "RIVALHUB_RELEASE_TAG=" tag; next}
  /^[[:space:]]*RIVALHUB_RELEASE_COMMIT[[:space:]]*=/ {print "RIVALHUB_RELEASE_COMMIT=" commit; next}
  {print}
  END {if (count != 1) exit 1}
' .env > "$stage/.env" || fail 'expected exactly one RIVALHUB_IMAGE in .env'
candidate="$(compose_at "$stage" "$stage/.env" config --format json)"
topology='{name,postgres:.services.postgres,networks,volumes}'
[[ "$(dc config --format json | jq -cS "$topology")" == "$(jq -cS "$topology" <<< "$candidate")" ]] ||
  fail 'PostgreSQL, network or volume configuration changed; schedule separate maintenance'
cmp -s scripts/ops/init-postgres.sh "$stage/scripts/ops/init-postgres.sh" ||
  fail 'scripts/ops/init-postgres.sh changed; schedule separate maintenance'
jq -e --arg image "$image" '.services.rivalhub.image == $image' <<< "$candidate" >/dev/null ||
  fail 'candidate Compose image does not match target digest'

caddy_changed=0
if ! cmp -s Caddyfile "$stage/Caddyfile"; then
  caddy_changed=1
  echo 'NOTICE: Caddyfile changed in the target release.'
  if (( ${#compose_files[@]} == 2 && ! ack_caddy )); then
    fail 'review the host Caddy config and rerun with --ack-caddy-change'
  fi
fi
printf 'Preflight passed: %s -> %s (%s)\n' "$old_tag" "$tag" "$image"
[[ -z "$upgrade_notice" ]] || printf 'Release notice: %s\n' "$upgrade_notice"
(( ! check_only )) || exit 0

if [[ "$skip_pull" != 1 ]]; then
  for attempt in 1 2 3; do
    docker pull "$image" && break
    (( attempt < 3 )) || fail "failed to pull $image"
    sleep 5
  done
fi
docker image inspect "$image" --format '{{json .Config.Labels}}' |
  jq -e --arg c "$commit" --arg t "$tag" '
    ."org.opencontainers.image.revision" == $c and ."org.opencontainers.image.version" == $t
  ' >/dev/null || fail 'target OCI labels do not match the release manifest'

mkdir -p -- "$backup_dir"
snap="$(mktemp -d "$backup_dir/preupgrade-$old_tag-$(date -u +%Y%m%dT%H%M%SZ).XXXXXXXX")"
mkdir -p "$snap/scripts"
for file in .env "${managed[@]}"; do
  if [[ -f "$file" ]]; then cp -p -- "$file" "$snap/"; fi
done
cp -a scripts/ops "$snap/scripts/"
printf '%s\n' "$old_image" > "$snap/previous-image.txt"

# Pre-check full readiness (including upcoming matches) before raising the public maintenance lock
# so active or imminent matches defer cleanly without flashing the maintenance page.
if [[ -n "$maintenance_token" ]] && (( ! force_during_match )); then
  pre_json="$(readiness_json 2>/dev/null || true)"
  if [[ -z "$pre_json" ]] || ! jq -e . >/dev/null 2>&1 <<< "$pre_json"; then
    fail 'upgrade aborted: could not read application readiness'
  fi
  if [[ "$(jq -r '.ready // false' <<< "$pre_json")" != "true" ]]; then
    fail 'upgrade deferred: matches, BP, upcoming matches or live sessions are currently active (rerun with --force-during-match to override)'
  fi
fi

lock_started_at="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
phase=draining
lock_phase draining "正在等待进行中的比赛、BP 与直播会话排空…"
if [[ -n "$maintenance_token" ]]; then
  if ! wait_for_drain; then
    clear_maintenance_lock "$maint_root"
    fail 'upgrade aborted: instance did not drain cleanly or matches are active'
  fi
fi

phase=backing_up
lock_phase backing_up "正在停止应用并生成升级前加密备份…"
dc stop rivalhub </dev/null
app_stopped=1

backup_args=() local_copy="$snap/database.tar.age"
if (( local_only )) || [[ -z "$bucket" ]]; then
  backup_args=("$local_copy")
  local_copy=''
fi
RIVALHUB_BACKUP_ENV_FILE="$root_dir/.env" RIVALHUB_BACKUP_LOCAL_COPY="$local_copy" \
  bash "$stage/scripts/ops/backup.sh" "${backup_args[@]}" </dev/null
[[ -s "$snap/database.tar.age" ]] || fail 'pre-upgrade encrypted backup missing'
(cd "$snap" && sha256sum database.tar.age > database.tar.age.sha256)

phase=migrating
lock_phase migrating "正在同步部署配置并执行数据库迁移…"
config_written=1
sync_managed "$stage"
dc config --quiet
migration_started=1
dc run --rm --no-deps --pull never rivalhub node /app/migrate.cjs </dev/null
migration_succeeded=1

phase=starting
lock_phase starting "正在启动新版本并验活站点…"
dc up -d --no-deps --no-build --pull never --wait --wait-timeout 120 rivalhub </dev/null
app_stopped=0
if (( caddy_changed && ${#compose_files[@]} == 1 )); then
  dc up -d --no-deps --no-build --pull never --wait --force-recreate caddy </dev/null
fi
probe health | jq -e '.ok == true' >/dev/null || fail 'upgraded instance failed health check'
probe system/release | jq -e --arg t "$tag" --arg c "$commit" '.releaseTag == $t and .releaseCommit == $c' >/dev/null ||
  fail 'running release does not match the manifest'
[[ "$(app_image)" == "$image" ]] || fail 'running rivalhub image does not match target digest'
[[ "$(dc ps -q postgres)" == "$pg_id" ]] || fail 'postgres container unexpectedly changed'
clear_maintenance_lock "$maint_root"

find "$backup_dir" -mindepth 1 -maxdepth 1 -type d -name 'preupgrade-*' -printf '%T@ %p\0' |
  sort -zrn | tail -z -n +3 | cut -z -d ' ' -f 2- | xargs -0r rm -rf -- ||
  echo 'WARNING: could not prune old snapshots.' >&2
if (( caddy_changed && ${#compose_files[@]} == 2 )); then
  echo 'REMINDER: sync and reload the host Caddy site configuration.'
fi
printf 'UPDATED %s -> %s\nSnapshot: %s\n' "$old_tag" "$tag" "$snap"
