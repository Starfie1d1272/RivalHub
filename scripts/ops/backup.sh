#!/usr/bin/env bash
set -euo pipefail
umask 077
# shellcheck source=backup-common.sh
source "$(dirname "$0")/backup-common.sh"
backup_env_file="${RIVALHUB_BACKUP_ENV_FILE:-}"
load_env_file "${backup_env_file:-$(dirname "$0")/../../.env}"
configure_backup_paths

# The updater runs the target backup script from staging against the current project.
backup_compose() (
  if [[ -n "$backup_env_file" ]]; then
    unset "${!RIVALHUB_@}" "${!COMPOSE_@}" "${!POSTGRES_@}" "${!AWS_@}"
    docker compose --env-file "$backup_env_file" "$@"
  else
    docker compose "$@"
  fi
)

if [[ $# -gt 1 ]]; then
  echo "Usage: $0 [new local .tar.age file]" >&2
  exit 1
fi
local_artifact="${1:-}"
if [[ -z "$local_artifact" ]]; then
  : "${RIVALHUB_R2_BUCKET:?Set RIVALHUB_R2_BUCKET}"
fi
: "${RIVALHUB_BACKUP_RECIPIENT:?Set RIVALHUB_BACKUP_RECIPIENT to the age public key}"
retention="${RIVALHUB_BACKUP_RETENTION_DAYS:-21}"
if [[ ! "$retention" =~ ^([1-9]|[12][0-9]|30)$ ]]; then
  echo "RIVALHUB_BACKUP_RETENTION_DAYS must be between 1 and 30." >&2
  exit 1
fi
workdir="$(mktemp -d "${TMPDIR:-/tmp}/rivalhub-backup.XXXXXXXX")"
trap 'rm -rf -- "$workdir"' EXIT
trap 'exit 1' HUP INT TERM

container="$(backup_compose ps -q rivalhub)"
docker inspect --format 'image_ref={{.Config.Image}}{{println}}image_id={{.Image}}' "$container" > "$workdir/version.txt"
backup_compose exec -T rivalhub node -p '"app_version=" + require("./package.json").version' >> "$workdir/version.txt"
backup_compose exec -T rivalhub node -e '
  const keys = [
    "NEXT_PUBLIC_APP_URL", "RIVALHUB_OWNER_EMAIL", "RIVALHUB_SCHEDULER_ENABLED",
    "SMTP_HOST", "SMTP_PORT", "SMTP_SECURE", "SMTP_FROM",
    "NEXT_PUBLIC_AUTH_EMAIL_RESEND_COOLDOWN_SECONDS", "NEXT_PUBLIC_TURNSTILE_SITE_KEY",
  ];
  console.log(JSON.stringify(Object.fromEntries(keys.map(key => [key, process.env[key]])), null, 2));
' > "$workdir/instance.json"

created="$(date +%s)"
backup_compose exec -T postgres pg_dump --username=rivalhub --dbname=rivalhub --format=custom > "$workdir/db.dump"
tar -cf - -C "$workdir" db.dump instance.json version.txt |
  age -r "$RIVALHUB_BACKUP_RECIPIENT" -o "$workdir/backup.tar.age"

if [[ -n "$local_artifact" ]]; then
  (set -o noclobber; cat "$workdir/backup.tar.age" > "$local_artifact")
  printf 'Saved %s\n' "$local_artifact"
  exit 0
fi

if [[ -n "${RIVALHUB_BACKUP_LOCAL_COPY:-}" ]]; then
  (set -o noclobber; cat "$workdir/backup.tar.age" > "$RIVALHUB_BACKUP_LOCAL_COPY")
  printf 'Saved %s\n' "$RIVALHUB_BACKUP_LOCAL_COPY"
fi

key="${backup_prefix}${created}-$(openssl rand -hex 8).tar.age"
r2 put-object --bucket "$RIVALHUB_R2_BUCKET" --key "$key" --body "$workdir/backup.tar.age" >/dev/null
printf 'Uploaded %s\n' "$key"

cutoff=$((created - retention * 86400))
r2 list-objects-v2 --bucket "$RIVALHUB_R2_BUCKET" --prefix "$backup_prefix" \
  --query 'Contents[].Key' --output text > "$workdir/keys"
while IFS= read -r candidate; do
  if [[ "$candidate" =~ $backup_key_pattern ]] && (( 10#${BASH_REMATCH[1]} < cutoff )); then
    r2 delete-object --bucket "$RIVALHUB_R2_BUCKET" --key "$candidate" >/dev/null
    printf 'Expired %s\n' "$candidate"
  fi
done < <(tr '\t' '\n' < "$workdir/keys")
