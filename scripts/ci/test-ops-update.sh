#!/usr/bin/env bash
set -Eeuo pipefail
umask 077
cd "$(dirname "$0")/../.."

ops=(scripts/ops/{update,backup,restore}.sh)
for script in "${ops[@]}" scripts/ops/backup-common.sh; do bash -n "$script"; done
shellcheck --shell=bash --external-sources --source-path=SCRIPTDIR "${ops[@]}"
# The sourced library defines backup_key_pattern for its callers.
shellcheck --shell=bash --exclude=SC2034 scripts/ops/backup-common.sh

work="$(mktemp -d)"
trap 'rm -rf -- "$work"' EXIT
export TMPDIR="$work"
REAL_DOCKER="$(command -v docker)"
REAL_INSTALL="$(command -v install)"
docker compose version

old_tag=v2.29.0
export RELEASE_TAG=v2.31.0 GITHUB_REPOSITORY=Starfie1d1272/RivalHub
printf -v RELEASE_SHA '%040d' 2
printf -v old_commit '%040d' 1
printf -v digest '%064d' 3
export RELEASE_SHA DIGEST_REF="ghcr.io/starfie1d1272/rivalhub@sha256:$digest"
old_image=ghcr.io/starfie1d1272/rivalhub:v2.29.0
jq -n --arg releaseTag "$old_tag" --arg releaseCommit "$old_commit" '{ $releaseTag, $releaseCommit }' > "$work/current.json"
jq -n --arg releaseTag "$RELEASE_TAG" --arg releaseCommit "$RELEASE_SHA" '{ $releaseTag, $releaseCommit }' > "$work/target.json"
printf '%s\n' "$old_image" > "$work/old-image"
printf '%s\n' "$DIGEST_REF" > "$work/target-image"

# Run the actual workflow's manifest and release block with a local gh double.
# The workflow attaches the manifest to `gh release create`, which uploads it to a
# draft release before publishing; the double stands in for that API surface.
sed -n '/^          assets=()$/,$p' .github/workflows/oci-release.yml > "$work/publish.sh"
test -s "$work/publish.sh"
publish_manifest() (
  export work_dir="$work" notes_file="$work/notes" has_changelog=1 manifest_file="$work/manifest.generated"
  : > "$notes_file"
  gh() {
    case "$1 $2" in
      "release view") return 1 ;;
      "release create")
        for arg in "$@"; do
          case "$arg" in
            *.generated|*release-manifest.json) cp "$arg" "$TMPDIR/manifest.json" ;;
            *.tar.gz) cp "$arg" "$TMPDIR/deploy-bundle.tar.gz" ;;
          esac
        done ;;
      *) return 1 ;;
    esac
  }
  export -f gh
  bash -e "$work/publish.sh"
)
publish_manifest
jq -e --arg tag "$RELEASE_TAG" --arg commit "$RELEASE_SHA" --arg image "$DIGEST_REF" \
  --arg bundleUrl "https://github.com/$GITHUB_REPOSITORY/releases/download/$RELEASE_TAG/rivalhub-deploy-$RELEASE_TAG.tar.gz" \
  --arg upgradeNotice "$(jq -r '.upgradeNotice // empty' scripts/ops/release-compatibility.json)" \
  '.schemaVersion == 2 and .tag == $tag and .commit == $commit and .image == $image and .deployBundleUrl == $bundleUrl and (.deployBundleSha256 | test("\\A[0-9a-f]{64}\\z")) and .minAutoUpgradeFrom == "v2.29.0" and .backwardCompatibleSince == "v2.31.0" and .upgradeNotice == $upgradeNotice and ($upgradeNotice | length > 0)' \
  "$work/manifest.json" >/dev/null
cp "$work/manifest.json" "$work/manifest.expected"
for invalid in 'RELEASE_TAG=v2.30' 'RELEASE_SHA=bad' 'DIGEST_REF=ghcr.io/other/image@sha256:bad'; do
  if (export "$invalid"; publish_manifest) >"$work/invalid.log" 2>&1; then
    echo "publisher accepted $invalid" >&2
    exit 1
  fi
  cmp "$work/manifest.expected" "$work/manifest.json"
done

mkdir -p "$work/bin" "$work/release/scripts/ops"
cp compose.yaml compose.host-caddy.yaml Caddyfile .env.example "$work/release/"
cp scripts/ops/*.sh "$work/release/scripts/ops/"
cp -a "$work/release" "$work/deployment"
root="$work/deployment"
# Exercise bootstrap from a deployment that has no backup local-copy support.
rm "$root/scripts/ops/backup.sh"
echo '# obsolete' > "$root/scripts/ops/obsolete.sh"
echo '# target release' >> "$work/release/scripts/ops/update.sh"
echo '# changed in the target release' >> "$work/release/Caddyfile"
tar -czf "$work/release.tar.gz" -C "$work" release
age-keygen -o "$work/age.key"
recipient="$(age-keygen -y "$work/age.key")"
cat > "$root/.env" <<ENV
COMPOSE_FILE=compose.yaml:compose.host-caddy.yaml
RIVALHUB_DOMAIN=match.example.invalid
RIVALHUB_IMAGE='$old_image'
POSTGRES_PASSWORD=actual-postgres
RIVALHUB_DB_PASSWORD=actual-app-db
ADMIN_SESSION_SECRET=actual-session-secret
RIVALHUB_BACKUP_RECIPIENT=$recipient
RIVALHUB_R2_BUCKET=ops-fixture
RIVALHUB_R2_ACCOUNT_ID=0123456789abcdef0123456789abcdef
ENV
cp -a "$root" "$work/baseline"

cat > "$work/bin/curl" <<'MOCK'
#!/usr/bin/env bash
set -euo pipefail
out=''
while [[ "$1" == -* ]]; do
  case "$1" in
    -o) out="$2"; shift ;;
    --max-time|--retry|--retry-delay) shift ;;
  esac
  shift
done
echo "$1" >> "$TMPDIR/trace"
case "$1" in
  http://fixture/manifest) cat "$TMPDIR/manifest.json" ;;
  http://fixture/archive|https://github.com/Starfie1d1272/RivalHub/archive/*.tar.gz)
    [[ "$1" == http://fixture/archive || "${1##*/}" == "$(jq -r .releaseCommit "$TMPDIR/target.json").tar.gz" ]]
    cp "$TMPDIR/release.tar.gz" "$out" ;;
  https://github.com/Starfie1d1272/RivalHub/releases/download/*/rivalhub-deploy-*.tar.gz)
    cp "$TMPDIR/deploy-bundle.tar.gz" "$out" ;;
  https://api.github.com/repos/Starfie1d1272/RivalHub/releases/latest)
    if [[ "$(cat "$TMPDIR/scenario")" == missing-manifest ]]; then
      jq -n --arg tag "$(jq -r .releaseTag "$TMPDIR/target.json")" '{tag_name:$tag, draft:false, prerelease:false, assets:[]}'
    else
      jq -n --arg tag "$(jq -r .releaseTag "$TMPDIR/target.json")" '{tag_name:$tag, draft:false, prerelease:false, assets:[{name:"release-manifest.json", browser_download_url:"http://fixture/manifest"}]}'
    fi ;;
  http://fixture/api/health) echo '{"ok":true}' ;;
  http://fixture/api/system/release) cat "$TMPDIR/$(cat "$TMPDIR/running").json" ;;
  *) echo "unexpected URL $1" >&2; exit 1 ;;
esac
MOCK

cat > "$work/bin/docker" <<'MOCK'
#!/usr/bin/env bash
set -euo pipefail
scenario="$(cat "$TMPDIR/scenario")"
old_image="$(cat "$TMPDIR/old-image")"
target_image="$(cat "$TMPDIR/target-image")"
rendered_image() { "$(< "$TMPDIR/real-docker")" "${compose_args[@]}" config --format json | jq -er '.services.rivalhub.image'; }
case "$1 $2" in
  'image inspect') jq -c '{"org.opencontainers.image.revision":.releaseCommit,"org.opencontainers.image.version":.releaseTag}' "$TMPDIR/target.json"; exit ;;
  'inspect -f')
    case "$4" in
      pg-id) echo healthy ;;
      app-id) cat "$TMPDIR/$(cat "$TMPDIR/running")-image" ;;
      *) exit 1 ;;
    esac
    exit ;;
  'inspect --format') echo 'image_ref=fixture'; exit ;;
esac
[[ "$1" == compose ]]
compose_args=("$1")
shift
while [[ "$1" == -* ]]; do
  compose_args+=("$1" "$2")
  [[ "$1" != --env-file ]] || env_file="$2"
  shift 2
done
# A host-Caddy backup must use the active project's .env from staging.
[[ -z "${RIVALHUB_IMAGE+x}${COMPOSE_FILE+x}${POSTGRES_PASSWORD+x}${SMTP_HOST+x}" ]]
[[ "$(sed -n 's/^COMPOSE_FILE=//p' "${env_file:?}")" == compose.yaml:compose.host-caddy.yaml ]]
case "$1" in
  config)
    echo "config $env_file" >> "$TMPDIR/trace"
    if [[ "$scenario" == config-restore-failure && "$*" == *--quiet* ]]; then exit 1; fi
    "$(< "$TMPDIR/real-docker")" "${compose_args[@]}" "$@" ;;
  ps)
    if [[ "$3" == postgres ]]; then echo pg-id; else echo app-id; fi ;;
  exec)
    case "$3 $4" in
      'postgres psql')
        echo guard >> "$TMPDIR/trace"
        [[ "${*: -1}" == *"status = 'in_progress'"* && "${*: -1}" == *'closed_at IS NULL AND lease_expires_at > now()'* ]]
        if [[ "$scenario" == live-match ]]; then echo 'match-1|in_progress|'; fi
        if [[ "$scenario" == live-session ]]; then echo 'match-2|active_mizar_session|2099-01-01 00:00:00+00'; fi ;;
      'postgres pg_dump')
        echo pg_dump >> "$TMPDIR/trace"
        [[ "$(rendered_image)" == "$old_image" && "$scenario" != backup-failure ]]
        echo 'dump fixture' ;;
      'rivalhub node')
        if [[ "$*" == *maintenance/readiness* ]]; then
          case "$scenario" in
            readiness-401) echo 'readiness HTTP 401: {"error":"unauthorized"}' >&2; exit 1 ;;
            not-ready) echo '{"ready":false,"drained":false,"inFlightSchedulerJobs":0,"inFlightMatchAdmissions":0}' ;;
            *) echo '{"ready":true,"drained":true,"inFlightSchedulerJobs":0,"inFlightMatchAdmissions":0}' ;;
          esac
        else
          echo '{}'
        fi ;;
      *) exit 1 ;;
    esac ;;
  stop) echo "stop $2" >> "$TMPDIR/trace" ;;
  run|up)
    echo "$*" >> "$TMPDIR/trace"
    if [[ "$1" == up && "$(rendered_image)" == "$old_image" ]]; then
      [[ "$scenario" == backup-failure || "$scenario" == rollback-startup-failure ]]
      echo current > "$TMPDIR/running"
      exit 0
    fi
    [[ "$(rendered_image)" == "$target_image" ]]
    if [[ "$1" == run ]]; then
      [[ "${*: -1}" == /app/migrate.cjs && "$scenario" != migration-failure ]]
    else
      [[ "$scenario" != startup-failure && "$scenario" != rollback-startup-failure ]]
      echo target > "$TMPDIR/running"
    fi ;;
  *) exit 1 ;;
esac
MOCK
cat > "$work/bin/aws" <<'MOCK'
#!/usr/bin/env bash
set -euo pipefail
case "$7" in
  put-object)
    echo r2-upload >> "$TMPDIR/trace"
    cp "${*: -1}" "$TMPDIR/r2.tar.age" ;;
  list-objects-v2) : ;;
  *) exit 1 ;;
esac
MOCK
cat > "$work/bin/install" <<'MOCK'
#!/usr/bin/env bash
set -euo pipefail
# Fail only when restoring files from a pre-upgrade snapshot.
if [[ "$(cat "$TMPDIR/scenario")" == config-restore-failure && "$*" == *preupgrade-* ]]; then
  exit 1
fi
exec "$(< "$TMPDIR/real-install")" "$@"
MOCK
chmod +x "$work/bin/"*
printf '%s\n' "$REAL_DOCKER" > "$work/real-docker"
printf '%s\n' "$REAL_INSTALL" > "$work/real-install"
cp "$work/old-image" "$work/current-image"
export PATH="$work/bin:$PATH"
export RIVALHUB_ROOT_DIR="$root" RIVALHUB_BACKUP_DIR="$work/backups" RIVALHUB_LOCAL_ORIGIN=http://fixture
export RIVALHUB_RELEASE_MANIFEST_URL=http://fixture/manifest RIVALHUB_ARCHIVE_URL=http://fixture/archive RIVALHUB_SKIP_PULL=1
export RIVALHUB_RESULT_FILE="$work/result.json"
export RIVALHUB_IMAGE=wrong COMPOSE_FILE=wrong POSTGRES_PASSWORD=wrong SMTP_HOST=wrong

reset() {
  rm -rf "$root" "$RIVALHUB_BACKUP_DIR"
  rm -f "$work/result.json"
  cp -a "$work/baseline" "$root"
  printf '%s\n' "$1" > "$work/scenario"
  echo current > "$work/running"
  : > "$work/trace"
}
enable_token() { printf 'RIVALHUB_MAINTENANCE_TOKEN=fixture-token\n' >> "$root/.env"; }
result_is() {
  jq -e --arg s "$1" --arg p "$2" --arg site "$3" \
    '.status == $s and .phase == $p and .siteState == $site' "$work/result.json" >/dev/null
}
run_update() { bash "$root/scripts/ops/update.sh" "$@" >"$work/update.log" 2>&1; }
assert_fails() {
  local message="$1"
  shift
  if run_update "$@"; then echo "expected failure: $message" >&2; return 1; fi
  grep -F -- "$message" "$work/update.log"
}
no_cutover() { ! grep -E '^(stop |run |up )' "$work/trace"; }
trap 'cat "$work/update.log" "$work/trace" >&2' ERR

reset missing-manifest
(RIVALHUB_RELEASE_MANIFEST_URL= assert_fails 'does not support the automatic updater' --check)
result_is failed preflight unchanged
reset check
jq '.imageTag = "extra"' "$work/manifest.expected" > "$work/manifest.json"
assert_fails 'invalid release-manifest.json' --check
cp "$work/manifest.expected" "$work/manifest.json"
(RIVALHUB_RELEASE_MANIFEST_URL= RIVALHUB_ARCHIVE_URL= run_update --check --ack-caddy-change)
grep -F 'Preflight passed' "$work/update.log"
grep -Fx guard "$work/trace"
grep -E '^config .*/stage/\.env$' "$work/trace"
grep -F "releases/download/$RELEASE_TAG/rivalhub-deploy-$RELEASE_TAG.tar.gz" "$work/trace"
diff -r "$work/baseline" "$root"
test ! -e "$RIVALHUB_BACKUP_DIR"
no_cutover
assert_fails '--ack-caddy-change' --check

reset live-match
assert_fails 'match-1|in_progress|' --check
no_cutover
reset live-session
assert_fails 'match-2|active_mizar_session|2099-01-01 00:00:00+00' --check
no_cutover

reset backup-failure
assert_fails 'FAILED phase=backing_up' --ack-caddy-change
test "$(grep -cx pg_dump "$work/trace")" = 1
grep -Fx 'stop rivalhub' "$work/trace"
diff -r "$work/baseline" "$root"
result_is failed backing_up recovered

reset startup-failure
assert_fails 'FAILED phase=starting' --ack-caddy-change --local-only
grep -Fx 'stop rivalhub' "$work/trace"
grep -F "FAILED phase=starting snapshot=$RIVALHUB_BACKUP_DIR/preupgrade-" "$work/update.log"
test -s "$RIVALHUB_BACKUP_DIR"/preupgrade-*/database.tar.age
grep -F 'RIVALHUB_BACKUP_KEY_FILE' "$work/update.log"
grep -Fx "RIVALHUB_IMAGE=$DIGEST_REF" "$root/.env"
result_is failed starting maintenance
jq -e '.summary | contains("停机保护")' "$work/result.json" >/dev/null

reset migration-failure
assert_fails 'FAILED phase=migrating' --ack-caddy-change --local-only
grep -Fx 'stop rivalhub' "$work/trace"
grep -F "FAILED phase=migrating snapshot=$RIVALHUB_BACKUP_DIR/preupgrade-" "$work/update.log"
test -s "$RIVALHUB_BACKUP_DIR"/preupgrade-*/database.tar.age
grep -F 'RIVALHUB_BACKUP_KEY_FILE' "$work/update.log"
if grep -E '^up ' "$work/trace"; then exit 1; fi
grep -Fx "RIVALHUB_IMAGE=$DIGEST_REF" "$root/.env"
result_is failed migrating maintenance
jq -e '.rawDetail | contains("database migration failed")' "$work/result.json" >/dev/null
jq -e '.summary | contains("停机保护")' "$work/result.json" >/dev/null

reset config-restore-failure
assert_fails 'target Compose configuration is invalid' --ack-caddy-change --local-only
grep -F 'CONFIG RESTORE FAILED' "$work/update.log"
# A half-restored deployment is never restarted or declared recovered.
if grep -E '^up ' "$work/trace"; then exit 1; fi
result_is failed migrating maintenance
jq -e '.summary | contains("停机保护")' "$work/result.json" >/dev/null
grep -Fx "RIVALHUB_IMAGE=$DIGEST_REF" "$root/.env"

reset success
mkdir -p "$RIVALHUB_BACKUP_DIR"/preupgrade-{oldest,previous,incomplete}
touch "$RIVALHUB_BACKUP_DIR/preupgrade-oldest/database.tar.age" \
  "$RIVALHUB_BACKUP_DIR/preupgrade-previous/database.tar.age"
touch -t 202001010000 "$RIVALHUB_BACKUP_DIR/preupgrade-oldest"
touch -t 202001020000 "$RIVALHUB_BACKUP_DIR/preupgrade-previous"
inode="$(stat -c %i "$root/scripts/ops/update.sh")"
run_update "$RELEASE_TAG" --ack-caddy-change
grep -F "UPDATED $old_tag -> $RELEASE_TAG" "$work/update.log"
grep -F 'sync and reload the host Caddy' "$work/update.log"
grep -Fx "RIVALHUB_IMAGE=$DIGEST_REF" "$root/.env"
test "$(stat -c %i "$root/scripts/ops/update.sh")" != "$inode"
test ! -e "$root/scripts/ops/obsolete.sh"
test ! -d "$RIVALHUB_BACKUP_DIR/preupgrade-oldest"
test -d "$RIVALHUB_BACKUP_DIR/preupgrade-previous"
# An interrupted run's incomplete snapshot is never auto-deleted.
test -d "$RIVALHUB_BACKUP_DIR/preupgrade-incomplete"
test "$(grep -cx pg_dump "$work/trace")" = 1
test "$(grep -cx r2-upload "$work/trace")" = 1
cmp "$work/r2.tar.age" "$RIVALHUB_BACKUP_DIR"/preupgrade-"$old_tag"-*/database.tar.age
age -d -i "$work/age.key" "$work/r2.tar.age" | tar -xOf - db.dump | grep -Fx 'dump fixture'

: > "$work/trace"
run_update "$RELEASE_TAG"
grep -F "Already running $RELEASE_TAG" "$work/update.log"
test "$(wc -l < "$work/trace")" -eq 3
no_cutover
result_is noop preflight unchanged

reset check-token
enable_token
run_update --check --ack-caddy-change
grep -F 'Preflight passed' "$work/update.log"
result_is noop preflight unchanged
test ! -e "$RIVALHUB_BACKUP_DIR"
no_cutover

reset not-ready
enable_token
assert_fails 'upgrade deferred' --check --ack-caddy-change
result_is failed preflight unchanged
run_update --check --ack-caddy-change --force-during-match
result_is noop preflight unchanged
no_cutover

reset readiness-401
enable_token
assert_fails 'could not read application readiness' --ack-caddy-change
grep -F 'readiness HTTP 401' "$work/update.log"
result_is failed preflight unchanged
jq -e '.rawDetail | contains("HTTP 401")' "$work/result.json" >/dev/null
test ! -e "$RIVALHUB_BACKUP_DIR"
no_cutover

reset success-token
enable_token
run_update "$RELEASE_TAG" --ack-caddy-change
grep -F "UPDATED $old_tag -> $RELEASE_TAG" "$work/update.log"
result_is succeeded starting unchanged

reset rollback-startup-failure
jq '.backwardCompatibleSince = "v2.29.0"' "$work/manifest.expected" > "$work/manifest.json"
assert_fails 'FAILED phase=starting' --ack-caddy-change --local-only
grep -F "Rolled back to $old_tag" "$work/update.log"
grep -F "RIVALHUB_IMAGE='$old_image'" "$root/.env"
# Rollback restores the whole old deployment through sync_managed.
test -f "$root/scripts/ops/obsolete.sh"
result_is failed starting recovered
cp "$work/manifest.expected" "$work/manifest.json"
