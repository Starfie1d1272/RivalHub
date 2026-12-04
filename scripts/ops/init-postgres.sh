#!/usr/bin/env bash
set -euo pipefail

if [[ ! ${RIVALHUB_DB_PASSWORD:-} =~ ^[[:xdigit:]]{64}$ ]]; then
  echo "RIVALHUB_DB_PASSWORD must be 64 hex characters (openssl rand -hex 32)." >&2
  exit 1
fi

psql --no-psqlrc --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" --set ON_ERROR_STOP=1 <<'SQL'
\getenv password RIVALHUB_DB_PASSWORD
CREATE ROLE rivalhub LOGIN PASSWORD :'password';
ALTER DATABASE rivalhub OWNER TO rivalhub;
ALTER SCHEMA public OWNER TO rivalhub;
CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
-- The active migration chain checks this role before creating the preview schema.
CREATE ROLE rivalhub_preview_exporter NOLOGIN NOINHERIT CONNECTION LIMIT 1;
ALTER ROLE rivalhub_preview_exporter SET default_transaction_read_only = on;
ALTER ROLE rivalhub_preview_exporter SET statement_timeout = '60s';
SQL
