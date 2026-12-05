# Sourced by backup.sh and restore.sh.

# Parse standard KEY=VALUE lines without executing the file. Only fields used
# by backup/restore/Compose are exported; existing environment variables win.
# Comments, blank lines, and one layer of matching quotes are handled. Never
# uses source or eval.
load_env_file() {
  local file="${1:-}" line key value
  [[ -n "$file" && -f "$file" ]] || return 0
  while IFS= read -r line || [[ -n "$line" ]]; do
    line="${line%$'\r'}"
    [[ "$line" =~ ^[[:space:]]*$ || "$line" =~ ^[[:space:]]*# ]] && continue
    [[ "$line" == *=* ]] || continue
    key="${line%%=*}"
    value="${line#*=}"
    [[ "$key" =~ ^[A-Za-z_][A-Za-z0-9_]*$ ]] || continue
    case "$key" in
      RIVALHUB_*|AWS_*|COMPOSE_*|POSTGRES_*) ;;
      *) continue ;;
    esac
    [[ -n "${!key+x}" ]] && continue
    if (( ${#value} >= 2 )) && [[ "${value:0:1}" == "'" && "${value: -1}" == "'" ]]; then
      value="${value:1:${#value}-2}"
    elif (( ${#value} >= 2 )) && [[ "${value:0:1}" == '"' && "${value: -1}" == '"' ]]; then
      value="${value:1:${#value}-2}"
    fi
    export "$key=$value"
  done < "$file"
}

# Keep keys under one bucket without mixing instances. The instance id is
# restricted to characters that are literal in the key regex.
backup_prefix='rivalhub-self-hosted/'
configure_backup_paths() {
  local instance="${RIVALHUB_BACKUP_INSTANCE_ID:-}"
  if [[ -n "$instance" ]]; then
    if [[ ! "$instance" =~ ^[A-Za-z0-9_-]+$ ]]; then
      echo "RIVALHUB_BACKUP_INSTANCE_ID must match [A-Za-z0-9_-]+." >&2
      return 1
    fi
    backup_prefix="rivalhub-self-hosted/${instance}/"
  else
    backup_prefix='rivalhub-self-hosted/'
  fi
  printf -v backup_key_pattern '^%s([0-9]{10})-[a-f0-9]{16}\.tar\.age$' "$backup_prefix"
}

r2() {
  : "${RIVALHUB_R2_BUCKET:?Set RIVALHUB_R2_BUCKET}"
  if [[ ! ${RIVALHUB_R2_ACCOUNT_ID:-} =~ ^[a-f0-9]{32}$ ]]; then
    echo "RIVALHUB_R2_ACCOUNT_ID must be the Cloudflare account ID." >&2
    return 1
  fi
  aws --no-cli-pager --region auto \
    --endpoint-url "https://${RIVALHUB_R2_ACCOUNT_ID}.r2.cloudflarestorage.com" s3api "$@"
}
