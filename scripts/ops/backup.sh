#!/usr/bin/env bash
set -euo pipefail
umask 077
# shellcheck source=backup-common.sh
source "$(dirname "$0")/backup-common.sh"

backup_env_file="${RIVALHUB_BACKUP_ENV_FILE:-}"
resolved_env_file="${backup_env_file:-$(dirname "$0")/../../.env}"
load_env_file "$resolved_env_file"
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

local_rolling=0
local_artifact=''
while (( $# )); do
  case "$1" in
    --local-rolling) local_rolling=1 ;;
    -h|--help)
      echo "Usage: $0 [--local-rolling] [new local .tar.age file]" >&2
      exit 0 ;;
    -*)
      echo "Unknown option: $1" >&2
      exit 1 ;;
    *)
      if [[ -n "$local_artifact" ]]; then
        echo "Usage: $0 [--local-rolling] [new local .tar.age file]" >&2
        exit 1
      fi
      local_artifact="$1" ;;
  esac
  shift
done

if [[ -z "$local_artifact" && "$local_rolling" -eq 0 ]]; then
  : "${RIVALHUB_R2_BUCKET:?Set RIVALHUB_R2_BUCKET or pass a local .tar.age path or --local-rolling}"
fi
: "${RIVALHUB_BACKUP_RECIPIENT:?Set RIVALHUB_BACKUP_RECIPIENT to the age public key}"

retention="${RIVALHUB_BACKUP_RETENTION_DAYS:-21}"
if [[ ! "$retention" =~ ^([1-9]|[12][0-9]|30)$ ]]; then
  echo "RIVALHUB_BACKUP_RETENTION_DAYS must be between 1 and 30." >&2
  exit 1
fi
local_copies="${RIVALHUB_BACKUP_LOCAL_COPIES:-7}"
if [[ ! "$local_copies" =~ ^([1-9]|[12][0-9]|30)$ ]]; then
  echo "RIVALHUB_BACKUP_LOCAL_COPIES must be between 1 and 30." >&2
  exit 1
fi

workdir="$(mktemp -d "${TMPDIR:-/tmp}/rivalhub-backup.XXXXXXXX")"
trap 'rm -rf -- "$workdir"' EXIT
trap 'exit 1' HUP INT TERM

# Collect version & instance metadata WITHOUT requiring a running rivalhub container
# so post-stop quiescent pre-upgrade backups succeed cleanly.
image_ref="${RIVALHUB_IMAGE:-$(read_env_scalar "$resolved_env_file" RIVALHUB_IMAGE)}"
image_id=''
app_version="${RIVALHUB_RELEASE_TAG:-$(read_env_scalar "$resolved_env_file" RIVALHUB_RELEASE_TAG)}"
app_version="${app_version#v}"

if [[ -n "$image_ref" ]]; then
  image_id="$(docker image inspect --format '{{.Id}}' "$image_ref" 2>/dev/null || true)"
  if [[ -z "$app_version" ]]; then
    app_version="$(docker image inspect --format '{{index .Config.Labels "org.opencontainers.image.version"}}' "$image_ref" 2>/dev/null || true)"
    app_version="${app_version#v}"
  fi
fi

# Fallback to container inspect (works even when the container is stopped) if image_ref was empty.
if [[ -z "$image_ref" || -z "$image_id" ]]; then
  container="$(backup_compose ps -a -q rivalhub 2>/dev/null | head -n 1 || true)"
  if [[ -n "$container" ]]; then
    [[ -n "$image_ref" ]] || image_ref="$(docker inspect --format '{{.Config.Image}}' "$container" 2>/dev/null || true)"
    [[ -n "$image_id" ]] || image_id="$(docker inspect --format '{{.Image}}' "$container" 2>/dev/null || true)"
    if [[ -z "$app_version" ]]; then
      app_version="$(docker inspect --format '{{index .Config.Labels "org.opencontainers.image.version"}}' "$container" 2>/dev/null || true)"
      app_version="${app_version#v}"
    fi
  fi
fi

if [[ -z "$app_version" ]]; then
  app_version="unknown"
fi

{
  printf 'image_ref=%s\n' "$image_ref"
  printf 'image_id=%s\n' "$image_id"
  printf 'app_version=%s\n' "$app_version"
} > "$workdir/version.txt"

env_or_file() {
  local key="$1"
  if [[ -n "${!key:-}" ]]; then
    printf '%s' "${!key}"
  else
    read_env_scalar "$resolved_env_file" "$key"
  fi
}

domain_val="$(env_or_file RIVALHUB_DOMAIN)"
app_url_val=""
if [[ -n "$domain_val" ]]; then
  app_url_val="https://${domain_val}"
fi

jq -n \
  --arg appUrl "$app_url_val" \
  --arg ownerEmail "$(env_or_file RIVALHUB_OWNER_EMAIL)" \
  --arg schedulerEnabled "$(env_or_file RIVALHUB_SCHEDULER_ENABLED)" \
  --arg smtpHost "$(env_or_file SMTP_HOST)" \
  --arg smtpPort "$(env_or_file SMTP_PORT)" \
  --arg smtpSecure "$(env_or_file SMTP_SECURE)" \
  --arg smtpFrom "$(env_or_file SMTP_FROM)" \
  --arg resendCooldown "$(env_or_file NEXT_PUBLIC_AUTH_EMAIL_RESEND_COOLDOWN_SECONDS)" \
  --arg turnstileSiteKey "$(env_or_file NEXT_PUBLIC_TURNSTILE_SITE_KEY)" \
  --arg backupInstanceId "$(env_or_file RIVALHUB_BACKUP_INSTANCE_ID)" \
  '{
    NEXT_PUBLIC_APP_URL: (if $appUrl == "" then null else $appUrl end),
    RIVALHUB_OWNER_EMAIL: (if $ownerEmail == "" then null else $ownerEmail end),
    RIVALHUB_SCHEDULER_ENABLED: (if $schedulerEnabled == "" then null else $schedulerEnabled end),
    SMTP_HOST: (if $smtpHost == "" then null else $smtpHost end),
    SMTP_PORT: (if $smtpPort == "" then null else $smtpPort end),
    SMTP_SECURE: (if $smtpSecure == "" then null else $smtpSecure end),
    SMTP_FROM: (if $smtpFrom == "" then null else $smtpFrom end),
    NEXT_PUBLIC_AUTH_EMAIL_RESEND_COOLDOWN_SECONDS: (if $resendCooldown == "" then null else $resendCooldown end),
    NEXT_PUBLIC_TURNSTILE_SITE_KEY: (if $turnstileSiteKey == "" then null else $turnstileSiteKey end),
    RIVALHUB_BACKUP_INSTANCE_ID: (if $backupInstanceId == "" then null else $backupInstanceId end)
  }' > "$workdir/instance.json"

# Include the AES-256-GCM application config master key inside the outer age-encrypted
# archive so v2.30.0+ restores decrypt stored external service credentials out of the box.
archive_members=(db.dump instance.json version.txt)
config_master_key="$(env_or_file RIVALHUB_CONFIG_MASTER_KEY)"
if [[ -z "$config_master_key" ]] && semver_ge "v${app_version}" "v2.30.0"; then
  echo "RIVALHUB_CONFIG_MASTER_KEY is required to back up v${app_version}: without it a restore cannot decrypt stored external service credentials." >&2
  exit 1
fi
if [[ -n "$config_master_key" ]]; then
  printf '%s\n' "$config_master_key" > "$workdir/config-master.key"
  chmod 600 "$workdir/config-master.key"
  archive_members+=(config-master.key)
fi

created="$(date +%s)"
backup_compose exec -T postgres pg_dump --username=rivalhub --dbname=rivalhub --format=custom > "$workdir/db.dump"
tar -cf - -C "$workdir" "${archive_members[@]}" |
  age -r "$RIVALHUB_BACKUP_RECIPIENT" -o "$workdir/backup.tar.age"

# Free uncompressed dump immediately to reduce peak disk usage on 40 GB hosts.
rm -f -- "$workdir/db.dump" "$workdir/config-master.key"

if [[ -n "$local_artifact" ]]; then
  (set -o noclobber; cat "$workdir/backup.tar.age" > "$local_artifact")
  printf 'Saved %s\n' "$local_artifact"
  exit 0
fi

if [[ -n "${RIVALHUB_BACKUP_LOCAL_COPY:-}" ]]; then
  (set -o noclobber; cat "$workdir/backup.tar.age" > "$RIVALHUB_BACKUP_LOCAL_COPY")
  printf 'Saved %s\n' "$RIVALHUB_BACKUP_LOCAL_COPY"
fi

if [[ "$local_rolling" -eq 1 ]]; then
  rolling_dir="${RIVALHUB_BACKUP_LOCAL_DIR:-$(dirname "$resolved_env_file")/.backups/daily}"
  mkdir -p "$rolling_dir"
  rolling_file="${rolling_dir}/rivalhub-${created}-$(openssl rand -hex 4).tar.age"
  rolling_tmp="$(mktemp -- "${rolling_dir}/.rivalhub-tmp.XXXXXXXX")"
  chmod 600 "$rolling_tmp"
  cp -- "$workdir/backup.tar.age" "$rolling_tmp"
  mv -f -- "$rolling_tmp" "$rolling_file"
  printf 'Saved %s\n' "$rolling_file"

  # Prune old local rolling copies ONLY after the new backup succeeded, and never
  # delete the only remaining backup.
  mapfile -t existing_rolling < <(find "$rolling_dir" -mindepth 1 -maxdepth 1 -type f -name 'rivalhub-*.tar.age' -printf '%T@ %p\n' 2>/dev/null | sort -rn | awk '{print $2}')
  if (( ${#existing_rolling[@]} > local_copies )); then
    for (( i = local_copies; i < ${#existing_rolling[@]}; i++ )); do
      rm -f -- "${existing_rolling[$i]}"
      printf 'Pruned local %s\n' "${existing_rolling[$i]}"
    done
  fi
fi

# Upload to Cloudflare R2 when configured.
if [[ -n "${RIVALHUB_R2_BUCKET:-}" ]]; then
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
fi
