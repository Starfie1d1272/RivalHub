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
# Exercise the production Caddyfile on a loopback HTTPS port allocated by Docker.
# The logical public origin remains https://localhost for every assertion.
cat > "$directory/compose.smoke.yaml" <<'YAML'
services:
  caddy:
    ports: !override
      - target: 443
        host_ip: 127.0.0.1
        protocol: tcp
YAML
export COMPOSE_FILE="compose.yaml:$directory/compose.smoke.yaml"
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
export RIVALHUB_PULL_POLICY=never RIVALHUB_SCHEDULER_ENABLED=0
export POSTGRES_PASSWORD="$(openssl rand -hex 32)"
export RIVALHUB_DB_PASSWORD="$(openssl rand -hex 32)"
export ADMIN_SESSION_SECRET="$(openssl rand -hex 32)"
export RIVALHUB_CONFIG_MASTER_KEY="$(openssl rand -hex 32)"
export RIVALHUB_MAINTENANCE_TOKEN="$(openssl rand -hex 32)"

sql() {
  docker compose exec -T postgres psql -X -v ON_ERROR_STOP=1 -U rivalhub -d rivalhub -Atc "$1"
}

footer_api_anchor='<a[[:space:]][^>]*href="/llms\.txt"[^>]*>[[:space:]]*DATA API[^<]*</a>'

curl_caddy() {
  curl --insecure --connect-to "localhost:443:$caddy_https" "$@"
}

check_http() {
  docker compose up -d --no-build --wait --wait-timeout 120
  caddy_https="$(docker compose port caddy 443)"
  if [[ ! "$caddy_https" =~ ^127[.]0[.]0[.]1:[0-9]+$ ]]; then
    echo "Smoke Caddy must publish HTTPS on an isolated loopback port" >&2
    exit 1
  fi
  # localhost uses Caddy's ephemeral internal CA on the isolated runner.
  curl_caddy --fail --silent --show-error --retry 10 --retry-all-errors --max-time 5 \
    https://localhost/api/health | jq -e '.ok == true'
  curl_caddy --fail --silent --show-error --max-time 5 https://localhost/api/system/release |
    jq -e --arg tag "$RELEASE_TAG" --arg sha "$RELEASE_SHA" '.releaseTag == $tag and .releaseCommit == $sha'

  # Readiness accepts the deployment token from inside the container even though
  # Next.js adds forwarding headers on loopback, and Caddy never exposes the path.
  docker compose exec -T rivalhub node -e '
    fetch("http://127.0.0.1:3000/api/internal/maintenance/readiness", {
      headers: { authorization: "Bearer " + process.env.RIVALHUB_MAINTENANCE_TOKEN },
    })
      .then(async (response) => {
        if (response.status !== 200) process.exit(1);
        const body = await response.json();
        if (typeof body.ready !== "boolean" || typeof body.drained !== "boolean") process.exit(1);
      })
      .catch(() => process.exit(1));
  '
  test "$(docker compose exec -T rivalhub node -e '
    fetch("http://127.0.0.1:3000/api/internal/maintenance/readiness", {
      headers: { authorization: "Bearer wrong-token" },
    })
      .then((response) => process.stdout.write(String(response.status)))
      .catch(() => process.exit(1));
  ')" = 401
  test "$(curl_caddy --silent --show-error --max-time 5 -o /dev/null -w '%{http_code}' \
    -H "Authorization: Bearer $RIVALHUB_MAINTENANCE_TOKEN" \
    https://localhost/api/internal/maintenance/readiness)" = 404
  curl_caddy --fail --silent --show-error --max-time 5 https://localhost/api/public/v1/openapi.json |
    jq -e '.openapi == "3.1.0" and (.paths | length == 13) and (.paths["/maps/{mapId}/data/package"] | has("get") and has("head"))'
  test "$(curl_caddy --silent --show-error --max-time 5 -D "$directory/root.headers" -o "$directory/root.json" -w '%{http_code}' https://localhost/api/public/v1)" = 200
  grep -iq '^content-type: application/json' "$directory/root.headers"
  grep -iq '^cache-control: public, max-age=300' "$directory/root.headers"
  grep -iq '^access-control-allow-origin: \*' "$directory/root.headers"
  jq -e '. == {
    name: "RivalHub Public Data API",
    apiVersion: "v1",
    links: {
      meta: "/api/public/v1/meta",
      seasons: "/api/public/v1/seasons",
      openapi: "/api/public/v1/openapi.json",
      guide: "/llms.txt",
      catalog: "/.well-known/api-catalog"
    }
  }' "$directory/root.json"
  curl_caddy --fail --silent --show-error --max-time 5 https://localhost/api/public/v1/seasons |
    jq -e '(.items | type) == "array"'
  test "$(curl_caddy --silent --show-error --max-time 5 -X POST -o "$directory/public-method.json"     -w '%{http_code}' https://localhost/api/public/v1/seasons)" = 405
  jq -e '.type == "about:blank" and .status == 405' "$directory/public-method.json"

  curl_caddy --fail --silent --show-error --max-time 5 https://localhost/robots.txt >"$directory/robots.txt"
  grep -Fxq 'Allow: /api/public/v1$' "$directory/robots.txt"
  grep -Fxq 'Allow: /api/public/v1/' "$directory/robots.txt"
  grep -qx 'Disallow: /api' "$directory/robots.txt"
  test "$(curl_caddy --silent --show-error --max-time 5 -D "$directory/llms.headers" -o "$directory/llms.txt" -w '%{http_code}' https://localhost/llms.txt)" = 200
  grep -iq '^content-type: text/plain; charset=utf-8' "$directory/llms.headers"
  grep -iq '^cache-control: public, max-age=300' "$directory/llms.headers"
  grep -iq '^access-control-allow-origin: \*' "$directory/llms.headers"
  grep -q '/api/public/v1/meta' "$directory/llms.txt"
  test "$(curl_caddy --silent --show-error --max-time 5 -D "$directory/api-catalog.headers" -o "$directory/api-catalog.json" -w '%{http_code}' https://localhost/.well-known/api-catalog)" = 200
  grep -iq '^content-type: application/linkset+json; profile="https://www.rfc-editor.org/info/rfc9727"' "$directory/api-catalog.headers"
  grep -iq '^access-control-allow-origin: \*' "$directory/api-catalog.headers"
  jq -e --arg origin https://localhost '
    .linkset[0].anchor == ($origin + "/.well-known/api-catalog") and
    .linkset[0].item[0].href == ($origin + "/api/public/v1/meta") and
    .linkset[1]["service-desc"][0].href == ($origin + "/api/public/v1/openapi.json") and
    .linkset[1].describedby[0].href == ($origin + "/llms.txt")
  ' "$directory/api-catalog.json"
  test "$(curl_caddy --silent --show-error --max-time 5 -I -D "$directory/api-catalog-head.headers" -o /dev/null -w '%{http_code}' https://localhost/.well-known/api-catalog)" = 200
  grep -iq '^content-type: application/linkset+json; profile="https://www.rfc-editor.org/info/rfc9727"' "$directory/api-catalog-head.headers"
  grep -iq '^link: <https://localhost/.well-known/api-catalog>; rel="api-catalog"' "$directory/api-catalog-head.headers"
  curl_caddy --fail --silent --show-error --max-time 5 https://localhost/ >"$directory/home.html"
  grep -Eq "$footer_api_anchor" "$directory/home.html"
  for rel in service-desc service-meta describedby api-catalog; do
    grep -q "<link rel=\"$rel\"" "$directory/home.html"
  done
  curl_caddy --fail --silent --show-error --max-time 5 https://localhost/smoke-public-season >"$directory/season.html"
  grep -o '<script type="application/ld+json">[^<]*</script>' "$directory/season.html" |
    sed 's|^<script type="application/ld+json">||; s|</script>$||' |
    jq -e --arg origin https://localhost '
      .["@context"] == "https://schema.org" and
      .["@type"] == "Dataset" and
      .name == "Smoke Public Season" and
      (.description | length) >= 50 and
      .url == ($origin + "/smoke-public-season") and
      .distribution.contentUrl == ($origin + "/api/public/v1/seasons/smoke-public-season/dataset")
    '
}

check_disabled() {
  test "$(curl_caddy --silent --show-error --max-time 5 -D "$directory/root-disabled.headers" -o "$directory/root-disabled.json" -w '%{http_code}' https://localhost/api/public/v1)" = 404
  grep -iq '^cache-control: no-store' "$directory/root-disabled.headers"
  jq -e '.type == "about:blank" and .status == 404' "$directory/root-disabled.json"
  test "$(curl_caddy --silent --show-error --max-time 5 -o "$directory/robots-disabled.txt" -w '%{http_code}' https://localhost/robots.txt)" = 200
  if grep -Fxq -e 'Allow: /api/public/v1/' -e 'Allow: /api/public/v1$' "$directory/robots-disabled.txt"; then
    echo "Public API remains allowed in robots.txt when disabled" >&2
    exit 1
  fi
  grep -qx 'Disallow: /api' "$directory/robots-disabled.txt"
  test "$(curl_caddy --silent --show-error --max-time 5 -D "$directory/llms-disabled.headers" -o "$directory/llms-disabled.json" -w '%{http_code}' https://localhost/llms.txt)" = 404
  grep -iq '^cache-control: no-store' "$directory/llms-disabled.headers"
  test "$(curl_caddy --silent --show-error --max-time 5 -I -D "$directory/api-catalog-disabled.headers" -o /dev/null -w '%{http_code}' https://localhost/.well-known/api-catalog)" = 404
  if grep -iq '^link:' "$directory/api-catalog-disabled.headers"; then
    echo "API catalog Link header remains present when disabled" >&2
    exit 1
  fi
  curl_caddy --fail --silent --show-error --max-time 5 https://localhost/ >"$directory/home-disabled.html"
  if grep -Eq "$footer_api_anchor" "$directory/home-disabled.html"; then
    echo "Footer Data API anchor remains present when disabled" >&2
    exit 1
  fi
  for rel in service-desc service-meta describedby api-catalog; do
    if grep -q "<link rel=\"$rel\"" "$directory/home-disabled.html"; then
      echo "Discovery link remains enabled: $rel" >&2
      exit 1
    fi
  done
  test "$(curl_caddy --silent --show-error --max-time 5 -o "$directory/season-disabled.html" -w '%{http_code}' https://localhost/smoke-public-season)" = 200
  if grep -q 'application/ld+json' "$directory/season-disabled.html"; then
    echo "Dataset JSON-LD remains enabled on season page" >&2
    exit 1
  fi
}

check_scheduler() {
  local status=""
  for _ in $(seq 1 30); do
    status="$(sql 'SELECT count(*) FILTER (WHERE last_primary_endpoint_succeeded_at IS NOT NULL), count(*) FILTER (WHERE last_failure_at IS NOT NULL) FROM public.scheduled_job_health')"
    if [[ "$status" = "9|0" ]]; then
      break
    fi
    sleep 1
  done
  if [[ "$status" != "9|0" ]]; then
    echo "In-process scheduler did not succeed all 9 jobs: $status" >&2
    sql 'SELECT job_key, last_primary_endpoint_succeeded_at, last_failure_at, last_failure_code FROM public.scheduled_job_health ORDER BY job_key' >&2 || true
    exit 1
  fi

  if docker compose logs rivalhub 2>&1 |
    grep -Eq 'headers\(\)|cookies\(\)|revalidatePath|outside a request scope'; then
    echo "Scheduler logs expose a missing Next.js request-context failure" >&2
    exit 1
  fi

  local drained=""
  for _ in $(seq 1 10); do
    if docker compose exec -T rivalhub node -e '
      fetch("http://127.0.0.1:3000/api/internal/maintenance/readiness", {
        headers: { authorization: "Bearer " + process.env.RIVALHUB_MAINTENANCE_TOKEN },
      })
        .then(async (response) => {
          if (response.status !== 200) process.exit(1);
          const body = await response.json();
          process.exit(body.ready === true && body.drained === true ? 0 : 1);
        })
        .catch(() => process.exit(1));
    '; then
      drained=true
      break
    fi
    sleep 1
  done
  test "$drained" = true
}

docker compose up -d --wait --wait-timeout 60 postgres
docker compose run --rm --no-deps --pull never rivalhub node /app/migrate.cjs
test "$(sql "SELECT NOT (rolsuper OR rolcreaterole OR rolcreatedb) FROM pg_roles WHERE rolname = current_user")" = t
test "$(sql 'SELECT count(*) FROM public.competitive_platforms')" -gt 0
sql 'UPDATE public.lineup_population_state SET last_transaction_id = 23' >/dev/null
expected_ledger="$(sql 'SELECT hash FROM drizzle.__drizzle_migrations ORDER BY created_at')"
test -n "$expected_ledger"
sql "INSERT INTO public.seasons (slug, name, kind, status) VALUES ('smoke-public-season', 'Smoke Public Season', 'league', 'playing')" >/dev/null
check_http

# Prove the shipped image runs all nine jobs inside the process (no loopback
# HTTP) and leaves a fully succeeded, drained scheduler projection behind.
export RIVALHUB_SCHEDULER_ENABLED=1
docker compose up -d --no-build --force-recreate --wait --wait-timeout 120 rivalhub
check_scheduler
export RIVALHUB_SCHEDULER_ENABLED=0

RIVALHUB_PUBLIC_API_ENABLED=0 docker compose up -d --no-build --force-recreate --wait --wait-timeout 120 rivalhub
check_disabled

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

# The archive must carry the application config master key verbatim, otherwise a
# restore cannot decrypt the stored external service credentials.
age -d -i "$directory/age-key.txt" -o "$directory/backup.tar" -- "$directory/backup.tar.age"
tar -tf "$directory/backup.tar" | grep -Fxq 'config-master.key'
tar -xOf "$directory/backup.tar" config-master.key > "$directory/backup-config-master.key"
rm -f -- "$directory/backup.tar"
if ! grep -Fxq "$RIVALHUB_CONFIG_MASTER_KEY" "$directory/backup-config-master.key"; then
  echo "Backup archive does not carry the application config master key" >&2
  exit 1
fi

docker compose stop postgres
test "$(curl_caddy --silent --show-error --max-time 6 -o "$directory/unready.json" \
  -w '%{http_code}' https://localhost/api/health)" = 503
jq -e '.ok == false' "$directory/unready.json"
docker compose stop rivalhub
test "$(curl_caddy --silent --show-error --max-time 6 -D "$directory/public-maintenance.headers"   -o "$directory/public-maintenance.json" -w '%{http_code}' https://localhost/api/public/v1/seasons)" = 503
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
if ! cmp -s "$directory/restored/config-master.key" "$directory/backup-config-master.key"; then
  echo "Restored config master key differs from the backed-up one" >&2
  exit 1
fi
test "$(sql "SELECT count(*) FROM auth_email_tokens")" = 0
test "$(sql "SELECT count(*) FROM auth_pending_signups")" = 0
test "$(sql "SELECT status FROM identity_link_requests WHERE normalized_email = 'secondary@example.invalid' AND completed_at IS NOT NULL")" = cancelled
grep -Fx "image_ref=$RIVALHUB_IMAGE" "$directory/restored/version.txt"
check_http
