#!/usr/bin/env bash
set -euo pipefail
umask 077

migration_image="${1:?Provide the migration image built from the dependencies stage}"
: "${RIVALHUB_IMAGE:?Provide the candidate runtime image}"
: "${RELEASE_TAG:?Provide the expected release tag}"
: "${RELEASE_SHA:?Provide the expected release commit}"
export COMPOSE_PROJECT_NAME="rivalhub-oci-$(openssl rand -hex 6)"
original_project="$COMPOSE_PROJECT_NAME"
restore_project="$COMPOSE_PROJECT_NAME-restore"
directory="$(mktemp -d)"
cleanup() {
  if [[ "$1" != 0 ]]; then
    docker compose -p "$original_project" logs --tail 100 >&2 || true
    docker compose -p "$restore_project" logs --tail 100 >&2 || true
  fi
  docker compose -p "$original_project" down -v >/dev/null || true
  docker compose -p "$restore_project" down -v >/dev/null || true
  rm -rf -- "$directory"
}
trap 'cleanup "$?"' EXIT

export RIVALHUB_DOMAIN=localhost
export RIVALHUB_PULL_POLICY=never RIVALHUB_SCHEDULER_ENABLED=0 PRODUCT_TELEMETRY_ENABLED=0
export POSTGRES_PASSWORD="$(openssl rand -hex 32)"
export RIVALHUB_DB_PASSWORD="$(openssl rand -hex 32)"
export ADMIN_SESSION_SECRET="$(openssl rand -hex 32)"

sql() {
  docker compose exec -T postgres psql -X -v ON_ERROR_STOP=1 -U rivalhub -d rivalhub -Atc "$1"
}

check_http() {
  docker compose up -d --no-build --wait --wait-timeout 120
  # localhost uses Caddy's ephemeral internal CA on the isolated runner.
  curl --insecure --fail --silent --show-error --retry 10 --retry-all-errors --max-time 5 \
    https://localhost/api/health | jq -e '.ok == true'
  curl --insecure --fail --silent --show-error --max-time 5 https://localhost/api/system/release |
    jq -e --arg tag "$RELEASE_TAG" --arg sha "$RELEASE_SHA" '.releaseTag == $tag and .releaseCommit == $sha'
}

docker compose up -d --wait --wait-timeout 60 postgres
docker run --rm --network "${COMPOSE_PROJECT_NAME}_database" -e RIVALHUB_DB_PASSWORD \
  "$migration_image" pnpm exec tsx scripts/db/canonical-migrate-cli.ts scripts/db/self-hosted.config.ts drizzle/migrations
test "$(sql "SELECT NOT (rolsuper OR rolcreaterole OR rolcreatedb) FROM pg_roles WHERE rolname = current_user")" = t
test "$(sql 'SELECT count(*) FROM public.competitive_platforms')" -gt 0
sql 'UPDATE public.lineup_population_state SET last_transaction_id = 23' >/dev/null
expected_ledger="$(sql 'SELECT hash FROM drizzle.__drizzle_migrations ORDER BY created_at')"
test -n "$expected_ledger"
check_http

age-keygen -o "$directory/age-key.txt"
export RIVALHUB_BACKUP_RECIPIENT="$(age-keygen -y "$directory/age-key.txt")"
bash scripts/ops/backup.sh "$directory/backup.tar.age"
docker compose down -v

export COMPOSE_PROJECT_NAME="$restore_project"
export RIVALHUB_BACKUP_KEY_FILE="$directory/age-key.txt"
export ADMIN_SESSION_SECRET="$(openssl rand -hex 32)"
docker compose up -d --wait --wait-timeout 60 postgres
bash scripts/ops/restore.sh "$directory/backup.tar.age" "$directory/restored"
test "$(sql 'SELECT last_transaction_id FROM public.lineup_population_state')" = 23
test "$(sql 'SELECT hash FROM drizzle.__drizzle_migrations ORDER BY created_at')" = "$expected_ledger"
grep -Fx "image_ref=$RIVALHUB_IMAGE" "$directory/restored/version.txt"
check_http
