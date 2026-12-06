#!/usr/bin/env bash
set -euo pipefail
umask 077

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
  curl --insecure --fail --silent --show-error --max-time 5 https://localhost/api/public/v1/openapi.json |
    jq -e '.openapi == "3.1.0" and (.paths | length == 11)'
  curl --insecure --fail --silent --show-error --max-time 5 https://localhost/api/public/v1/seasons |
    jq -e '(.items | type) == "array"'
  test "$(curl --insecure --silent --show-error --max-time 5 -X POST -o "$directory/public-method.json"     -w '%{http_code}' https://localhost/api/public/v1/seasons)" = 405
  jq -e '.type == "about:blank" and .status == 405' "$directory/public-method.json"
}

docker compose up -d --wait --wait-timeout 60 postgres
docker compose run --rm --no-deps --pull never rivalhub node /app/migrate.cjs
test "$(sql "SELECT NOT (rolsuper OR rolcreaterole OR rolcreatedb) FROM pg_roles WHERE rolname = current_user")" = t
test "$(sql 'SELECT count(*) FROM public.competitive_platforms')" -gt 0
sql 'UPDATE public.lineup_population_state SET last_transaction_id = 23' >/dev/null
expected_ledger="$(sql 'SELECT hash FROM drizzle.__drizzle_migrations ORDER BY created_at')"
test -n "$expected_ledger"
check_http

sql "
  INSERT INTO users (email) VALUES ('restore-smoke@example.invalid');
  INSERT INTO auth_pending_signups (email, password_hash, expires_at)
    VALUES ('restore-smoke@example.invalid', 'fixture', now() + interval '1 hour');
  INSERT INTO auth_email_tokens (purpose, token_hash, email, expires_at)
    VALUES ('signup', repeat('a', 64), 'restore-smoke@example.invalid', now() + interval '1 hour');
  INSERT INTO identity_link_requests (user_id, normalized_email, state_token_hash, expires_at)
    SELECT id, 'secondary@example.invalid', repeat('b', 64), now() + interval '1 hour'
    FROM users WHERE email = 'restore-smoke@example.invalid';
" >/dev/null

age-keygen -o "$directory/age-key.txt"
export RIVALHUB_BACKUP_RECIPIENT="$(age-keygen -y "$directory/age-key.txt")"
bash scripts/ops/backup.sh "$directory/backup.tar.age"
docker compose stop postgres
test "$(curl --insecure --silent --show-error --max-time 6 -o "$directory/unready.json" \
  -w '%{http_code}' https://localhost/api/health)" = 503
jq -e '.ok == false' "$directory/unready.json"
docker compose stop rivalhub
test "$(curl --insecure --silent --show-error --max-time 6 -D "$directory/public-maintenance.headers"   -o "$directory/public-maintenance.json" -w '%{http_code}' https://localhost/api/public/v1/seasons)" = 503
jq -e '.type == "about:blank" and .status == 503' "$directory/public-maintenance.json"
grep -iq '^content-type: application/problem+json' "$directory/public-maintenance.headers"
grep -iq '^retry-after: 60' "$directory/public-maintenance.headers"
docker compose down -v

export COMPOSE_PROJECT_NAME="$restore_project"
export RIVALHUB_BACKUP_KEY_FILE="$directory/age-key.txt"
export ADMIN_SESSION_SECRET="$(openssl rand -hex 32)"
docker compose up -d --wait --wait-timeout 60 postgres
bash scripts/ops/restore.sh "$directory/backup.tar.age" "$directory/restored"
test "$(sql 'SELECT last_transaction_id FROM public.lineup_population_state')" = 23
test "$(sql 'SELECT hash FROM drizzle.__drizzle_migrations ORDER BY created_at')" = "$expected_ledger"
test "$(sql "SELECT count(*) FROM auth_email_tokens")" = 0
test "$(sql "SELECT count(*) FROM auth_pending_signups")" = 0
test "$(sql "SELECT status FROM identity_link_requests WHERE normalized_email = 'secondary@example.invalid' AND completed_at IS NOT NULL")" = cancelled
grep -Fx "image_ref=$RIVALHUB_IMAGE" "$directory/restored/version.txt"
check_http
