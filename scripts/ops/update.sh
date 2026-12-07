#!/usr/bin/env bash
set -euo pipefail
umask 077

fail() { printf 'ERROR: %s\n' "$*" >&2; exit 1; }

root_dir="${RIVALHUB_ROOT_DIR:-}"
repo="${RIVALHUB_GITHUB_REPO:-Starfie1d1272/RivalHub}"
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

target_tag='' check_only=0 local_only=0 ack_caddy=0
stable='^v[0-9]+\.[0-9]+\.[0-9]+$'
while (( $# )); do
  case "$1" in
    -h|--help)
      echo 'Usage: bash scripts/ops/update.sh [vX.Y.Z] [--check] [--local-only] [--ack-caddy-change]'
      exit 0 ;;
    --check) check_only=1 ;;
    --local-only) local_only=1 ;;
    --ack-caddy-change) ack_caddy=1 ;;
    v*) [[ -z "$target_tag" && "$1" =~ $stable ]] || fail 'expected one stable vX.Y.Z tag'
        target_tag="$1" ;;
    *) fail "unknown argument: $1" ;;
  esac
  shift
done
[[ "$repo" =~ ^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$ ]] || fail 'invalid GitHub repository'
if [[ -z "$root_dir" ]]; then
  root_dir="$PWD"
  if [[ ! -f .env || ! -f compose.yaml ]]; then
    root_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
  fi
fi
cd "$root_dir"
root_dir="$(pwd -P)"
backup_dir="${backup_dir:-$root_dir/.backups}"
[[ -f .env && -f compose.yaml ]] || fail "compose.yaml and .env must exist in $root_dir"
for cmd in docker curl jq tar flock sha256sum; do
  command -v "$cmd" >/dev/null || fail "missing required command: $cmd"
done
exec 9<"$root_dir"
flock -n 9 || fail 'another rivalhub update is already running for this directory'

# Read only literal deployment scalars, without evaluating or exporting .env.
env_value() {
  local line value='' assignment="^[[:space:]]*$1[[:space:]]*=[[:space:]]*(.*)$"
  local quoted="^(['\"])(.*)\1([[:space:]]*#.*)?[[:space:]]*$"
  while IFS= read -r line || [[ -n "$line" ]]; do
    [[ "${line%$'\r'}" =~ $assignment ]] || continue
    value="${BASH_REMATCH[1]}"
  done < .env
  if [[ "$value" =~ $quoted ]]; then
    value="${BASH_REMATCH[2]}"
  else
    value="$(sed -E 's/[[:space:]]+#.*$//; s/[[:space:]]+$//' <<< "$value")"
  fi
  printf '%s\n' "$value"
}

domain="$(env_value RIVALHUB_DOMAIN)"
old_image="$(env_value RIVALHUB_IMAGE)"
bucket="$(env_value RIVALHUB_R2_BUCKET)"
[[ -n "$domain" && -n "$old_image" ]] || fail 'set RIVALHUB_DOMAIN and RIVALHUB_IMAGE in .env'
compose_files=(compose.yaml)
case "$(env_value COMPOSE_FILE)" in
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
probe() { curl -fsS --retry 3 --retry-delay 1 --max-time 15 "$local_origin/api/$1"; }

work="$(mktemp -d)"
stage="$work/stage"
phase=preflight snap='' config_written=0
managed=(compose.yaml compose.host-caddy.yaml Caddyfile .env.example)
shopt -s nullglob

atomic_install() {
  local src="$1" dst="$2" mode="$3" tmp
  tmp="$(mktemp -- "$dst.update.XXXXXXXX")" || return
  if install -m "$mode" -- "$src" "$tmp" && mv -fT -- "$tmp" "$dst"; then
    return 0
  fi
  rm -f -- "$tmp"
  return 1
}

sync_managed() {
  local from="$1" file path mode
  for file in "${managed[@]}" scripts/ops/*; do
    [[ -f "$from/$file" ]] || rm -f -- "$file" || return
  done
  for path in "${managed[@]/#/$from/}" "$from"/scripts/ops/*; do
    [[ -f "$path" ]] || continue
    file="${path#"$from"/}"
    mode=644
    if [[ "$file" == scripts/ops/*.sh && "$file" != scripts/ops/backup-common.sh ]]; then mode=755; fi
    atomic_install "$path" "$file" "$mode" || return
  done
  atomic_install "$from/.env" .env 600
}

onexit() {
  local rc=$?
  trap - EXIT
  if (( rc != 0 )); then
    printf '\nFAILED phase=%s snapshot=%s\n' "$phase" "${snap:-none}" >&2
    if [[ "$phase" == cutover ]]; then
      echo 'Inspect Compose status and logs, then follow docs/operations/release.md for manual recovery.' >&2
    elif (( config_written )); then
      sync_managed "$snap" || echo 'CONFIG RESTORE FAILED; restore files from the snapshot.' >&2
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
manifest="$(jq -ces --arg tag "$target_tag" --arg prefix "ghcr.io/${repo,,}@sha256:" '
  select(length == 1) | .[0] |
  select(keys == ["commit", "image", "schemaVersion", "tag"] and .schemaVersion == 1
    and (.tag | test("\\Av[0-9]+\\.[0-9]+\\.[0-9]+\\z"))
    and ($tag == "" or .tag == $tag)
    and (.commit | test("\\A[0-9a-f]{40}\\z"))
    and (.image | startswith($prefix) and (ltrimstr($prefix) | test("\\A[0-9a-f]{64}\\z"))))
' "$work/release-manifest.json")" || fail 'invalid release-manifest.json'
tag="$(jq -r .tag <<< "$manifest")"
commit="$(jq -r .commit <<< "$manifest")"
image="$(jq -r .image <<< "$manifest")"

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

[[ "$(stat -c %a .env)" == 600 ]] || fail '.env must have mode 600'
free_kb="$(df -Pk . "$work" | awk 'NR > 1 && ($4 < minimum || NR == 2) {minimum=$4} END {print minimum}')"
if [[ ! "$free_kb" =~ ^[0-9]+$ ]] || (( free_kb < 2097152 )); then
  fail 'less than 2 GiB free disk space'
fi
pg_id="$(dc ps -q postgres)"
[[ -n "$pg_id" && "$(docker inspect -f '{{.State.Health.Status}}' "$pg_id")" == healthy ]] ||
  fail 'postgres container is not healthy'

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
idle_guard

mkdir -p "$stage"
curl -fsSL --max-time 120 -o "$work/release.tar.gz" "${archive_url:-https://github.com/$repo/archive/$commit.tar.gz}"
tar -tzf "$work/release.tar.gz" > "$work/archive-files"
IFS=/ read -r archive_root _ < "$work/archive-files"
[[ "$archive_root" =~ ^[A-Za-z0-9_.-]+$ && "$archive_root" != . && "$archive_root" != .. ]] || fail 'invalid archive root'
tar -xzf "$work/release.tar.gz" -C "$stage" --strip-components=1 \
  "${managed[@]/#/$archive_root/}" "$archive_root/scripts/ops"
[[ -f "$stage/scripts/ops/backup.sh" && -f "$stage/scripts/ops/backup-common.sh" ]] ||
  fail 'release archive is missing the backup scripts'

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
idle_guard

mkdir -p -- "$backup_dir"
snap="$(mktemp -d "$backup_dir/preupgrade-$old_tag-$(date -u +%Y%m%dT%H%M%SZ).XXXXXXXX")"
mkdir -p "$snap/scripts"
for file in .env "${managed[@]}"; do
  if [[ -f "$file" ]]; then cp -p -- "$file" "$snap/"; fi
done
cp -a scripts/ops "$snap/scripts/"
printf '%s\n' "$old_image" > "$snap/previous-image.txt"
backup_args=() local_copy="$snap/database.tar.age"
if (( local_only )) || [[ -z "$bucket" ]]; then
  backup_args=("$local_copy")
  local_copy=''
fi
RIVALHUB_BACKUP_ENV_FILE="$root_dir/.env" RIVALHUB_BACKUP_LOCAL_COPY="$local_copy" \
  bash "$stage/scripts/ops/backup.sh" "${backup_args[@]}" </dev/null
[[ -s "$snap/database.tar.age" ]] || fail 'pre-upgrade encrypted backup missing'
(cd "$snap" && sha256sum database.tar.age > database.tar.age.sha256)

config_written=1
sync_managed "$stage"
dc config --quiet
idle_guard

phase=cutover
dc stop rivalhub </dev/null
dc run --rm --no-deps --pull never rivalhub node /app/migrate.cjs </dev/null
dc up -d --no-deps --no-build --pull never --wait --wait-timeout 120 rivalhub </dev/null
if (( caddy_changed && ${#compose_files[@]} == 1 )); then
  dc up -d --no-deps --no-build --pull never --wait --force-recreate caddy </dev/null
fi
probe health | jq -e '.ok == true' >/dev/null || fail 'upgraded instance failed health check'
probe system/release | jq -e --arg t "$tag" --arg c "$commit" '.releaseTag == $t and .releaseCommit == $c' >/dev/null ||
  fail 'running release does not match the manifest'
[[ "$(app_image)" == "$image" ]] || fail 'running rivalhub image does not match target digest'
[[ "$(dc ps -q postgres)" == "$pg_id" ]] || fail 'postgres container unexpectedly changed'

find "$backup_dir" -mindepth 1 -maxdepth 1 -type d -name 'preupgrade-*' -printf '%T@ %p\0' |
  sort -zrn | tail -z -n +3 | cut -z -d ' ' -f 2- | xargs -0r rm -rf -- ||
  echo 'WARNING: could not prune old snapshots.' >&2
if (( caddy_changed && ${#compose_files[@]} == 2 )); then
  echo 'REMINDER: sync and reload the host Caddy site configuration.'
fi
printf 'UPDATED %s -> %s\nSnapshot: %s\n' "$old_tag" "$tag" "$snap"
