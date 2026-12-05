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
SQL
