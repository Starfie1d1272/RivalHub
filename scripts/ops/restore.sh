#!/usr/bin/env bash
set -euo pipefail
umask 077
source "$(dirname "$0")/backup-common.sh"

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
if [[ ! -f "$artifact" ]]; then
  if [[ ! "$artifact" =~ $backup_key_pattern ]]; then
    echo "Specify an existing encrypted file or a RivalHub backup object key." >&2
    exit 1
  fi
  : "${RIVALHUB_R2_BUCKET:?Set RIVALHUB_R2_BUCKET}"
  artifact="$workdir/backup.tar.age"
  r2 get-object --bucket "$RIVALHUB_R2_BUCKET" --key "$1" "$artifact" >/dev/null
fi

# Authenticate the entire archive before inspecting or restoring its content.
age -d -i "$RIVALHUB_BACKUP_KEY_FILE" -o "$workdir/backup.tar" -- "$artifact"
for member in db.dump instance.json version.txt; do
  tar -xOf "$workdir/backup.tar" "$member" > "$workdir/$member"
  test -s "$workdir/$member"
done

running="$(docker compose ps --status running -q rivalhub)"
if [[ -n "$running" ]]; then
  echo "Stop rivalhub before restoring." >&2
  exit 1
fi

database_empty="$(docker compose exec -T postgres psql --no-psqlrc --username=rivalhub --dbname=rivalhub --set ON_ERROR_STOP=1 --tuples-only --no-align <<'SQL'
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
  echo "The target database is not empty. Restore into a fresh Compose project." >&2
  exit 1
fi

mkdir -- "$2"
cp -- "$workdir/instance.json" "$workdir/version.txt" "$2/"
docker compose exec -T postgres pg_restore --username=rivalhub --dbname=rivalhub \
  --single-transaction --no-owner < "$workdir/db.dump"

printf 'Database restored. Instance configuration and application version: %s\n' "$2"
cat <<'CHECKS'
Before accepting traffic:
  1. Select the matching image and compare the saved instance settings.
  2. Rotate ADMIN_SESSION_SECRET and verify old sessions are rejected.
  3. With the restored app stopped, clear all restored email proofs and pending signups.
     In the restored database, run:
       BEGIN;
       DELETE FROM public.auth_email_tokens;
       DELETE FROM public.auth_pending_signups;
       UPDATE public.identity_link_requests SET status = 'cancelled', completed_at = now()
         WHERE status = 'pending';
       COMMIT;
     Verify both auth tables are empty before sending new email.
  4. Start in isolation with RIVALHUB_SCHEDULER_ENABLED=0. Check auth, match data
     and stored images, then enable scheduling and verify a successful run.
CHECKS
