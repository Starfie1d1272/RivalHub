#!/usr/bin/env bash
set -euo pipefail
umask 077
# shellcheck source=backup-common.sh
source "$(dirname "$0")/backup-common.sh"
restore_env_file="${RIVALHUB_BACKUP_ENV_FILE:-}"
load_env_file "${restore_env_file:-$(dirname "$0")/../../.env}"
configure_backup_paths

restore_compose() (
  if [[ -n "$restore_env_file" ]]; then
    unset "${!RIVALHUB_@}" "${!COMPOSE_@}" "${!POSTGRES_@}" "${!AWS_@}"
    docker compose --env-file "$restore_env_file" "$@"
  else
    docker compose "$@"
  fi
)

if [[ $# != 2 ]]; then
  echo "Usage: $0 <local .tar.age file or R2 object key> <new metadata directory>" >&2
  exit 1
fi

: "${RIVALHUB_BACKUP_KEY_FILE:?Set RIVALHUB_BACKUP_KEY_FILE to the offline age identity file}"
if [[ ! -f "$RIVALHUB_BACKUP_KEY_FILE" || ! -r "$RIVALHUB_BACKUP_KEY_FILE" || ! -s "$RIVALHUB_BACKUP_KEY_FILE" ]]; then
  echo "The age identity file must be readable and non-empty." >&2
  exit 1
fi

workdir="$(mktemp -d "${TMPDIR:-/tmp}/rivalhub-restore.XXXXXXXX")"
trap 'rm -rf -- "$workdir"' EXIT
trap 'exit 1' HUP INT TERM

artifact="$1"
downloaded_artifact=0
any_instance_backup_key_pattern='^rivalhub-self-hosted/([A-Za-z0-9_-]+/)?([0-9]{10})-[a-f0-9]{16}\.tar\.age$'
if [[ ! -f "$artifact" ]]; then
  if [[ ! "$artifact" =~ $backup_key_pattern && ! "$artifact" =~ $any_instance_backup_key_pattern ]]; then
    echo "Specify an existing encrypted file or a RivalHub backup object key." >&2
    exit 1
  fi
  : "${RIVALHUB_R2_BUCKET:?Set RIVALHUB_R2_BUCKET}"
  artifact="$workdir/backup.tar.age"
  r2 get-object --bucket "$RIVALHUB_R2_BUCKET" --key "$1" "$artifact" >/dev/null
  downloaded_artifact=1
fi

# Pre-check free disk space before decryption (need room for tar + extracted dump + PG WAL).
archive_bytes="$(stat -c %s "$artifact" 2>/dev/null || stat -f %z "$artifact")"
free_kb="$(df -Pk "$workdir" | awk 'NR == 2 {print $4}')"
required_kb=$(( (archive_bytes * 3 / 1024) + 262144 ))
if [[ "$free_kb" =~ ^[0-9]+$ ]] && (( free_kb < required_kb )); then
  echo "Insufficient free disk space to decrypt and restore this archive." >&2
  exit 1
fi

# Authenticate the entire archive before inspecting or restoring its content.
age -d -i "$RIVALHUB_BACKUP_KEY_FILE" -o "$workdir/backup.tar" -- "$artifact"
if (( downloaded_artifact )); then
  rm -f -- "$artifact"
fi

for member in db.dump instance.json version.txt; do
  tar -xOf "$workdir/backup.tar" "$member" > "$workdir/$member"
  test -s "$workdir/$member"
done

# Extract optional config-master.key (required for v2.30.0+ backups, absent in v2.29.x legacy backups).
has_config_master_key=0
if tar -tf "$workdir/backup.tar" | grep -Fxq 'config-master.key'; then
  tar -xOf "$workdir/backup.tar" config-master.key > "$workdir/config-master.key"
  chmod 600 "$workdir/config-master.key"
  test -s "$workdir/config-master.key"
  has_config_master_key=1
fi

# Release decrypted tar immediately after unpacking to keep peak disk usage low.
rm -f -- "$workdir/backup.tar"

# Enforce v2.30.0+ config-master.key presence; allow v2.29.x legacy archives without it.
archive_version="$(awk -F= '$1 == "app_version" {print $2; exit}' "$workdir/version.txt" | tr -d '\r')"
if [[ "$archive_version" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]]; then
  if semver_ge "v${archive_version}" "v2.30.0" && (( ! has_config_master_key )); then
    echo "Backup version v${archive_version} is missing required config-master.key; aborting restore." >&2
    exit 1
  fi
fi

running="$(restore_compose ps --status running -q rivalhub)"
if [[ -n "$running" ]]; then
  echo "Stop rivalhub before restoring." >&2
  exit 1
fi

target_db="${RIVALHUB_RESTORE_DB:-rivalhub}"
database_empty="$(restore_compose exec -T postgres psql --no-psqlrc --username=rivalhub --dbname="$target_db" --set ON_ERROR_STOP=1 --tuples-only --no-align <<'SQL'
SELECT NOT EXISTS (
  SELECT 1 FROM pg_namespace
  WHERE nspname NOT IN ('public', 'pg_catalog', 'information_schema')
    AND nspname NOT LIKE 'pg\_%'
) AND NOT EXISTS (
  SELECT 1 FROM pg_class WHERE relnamespace = 'public'::regnamespace
  UNION ALL
  SELECT 1 FROM pg_proc WHERE pronamespace = 'public'::regnamespace
  UNION ALL
  SELECT 1 FROM pg_type WHERE typnamespace = 'public'::regnamespace
);
SQL
)"
if [[ "$database_empty" != t ]]; then
  echo "The target database ($target_db) is not empty. Restore into a fresh empty database." >&2
  exit 1
fi

mkdir -- "$2"
cp -- "$workdir/instance.json" "$workdir/version.txt" "$2/"
if (( has_config_master_key )); then
  install -m 600 -- "$workdir/config-master.key" "$2/config-master.key"
else
  printf 'legacy\n' > "$2/legacy-v229.flag"
fi

restore_compose exec -T postgres pg_restore --username=rivalhub --dbname="$target_db" \
  --single-transaction --no-owner < "$workdir/db.dump"

# Release db.dump right after pg_restore finishes.
rm -f -- "$workdir/db.dump"

restore_compose exec -T postgres psql -X -v ON_ERROR_STOP=1 --username=rivalhub --dbname="$target_db" <<'SQL'
BEGIN;
DELETE FROM public.auth_email_tokens;
DELETE FROM public.auth_pending_signups;
UPDATE public.identity_link_requests SET status = 'cancelled', completed_at = now()
  WHERE status = 'pending';
COMMIT;
SQL

printf 'Database restored and outstanding authentication proofs cleared. Instance metadata: %s\n' "$2"
cat <<'CHECKS'
Before accepting traffic:
  1. Select the matching image and restore config-master.key (or generate a new key for v2.29.x legacy backups).
  2. Rotate ADMIN_SESSION_SECRET and verify old sessions are rejected.
  3. Run /app/migrate.cjs if restoring into a newer release, then start and verify health.
CHECKS
