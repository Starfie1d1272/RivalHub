# Sourced by backup.sh, restore.sh, update.sh, install.sh and maintenance-worker.sh.

# Read a single literal scalar from an .env file without executing or exporting.
read_env_scalar() {
  local file="$1" key="$2" line value=''
  local assignment="^[[:space:]]*${key}[[:space:]]*=[[:space:]]*(.*)$"
  local dquoted='^"(.*)"([[:space:]]*#.*)?[[:space:]]*$'
  local squoted="^'(.*)'([[:space:]]*#.*)?[[:space:]]*$"
  [[ -n "$file" && -f "$file" ]] || return 0
  while IFS= read -r line || [[ -n "$line" ]]; do
    line="${line%$'\r'}"
    [[ "$line" =~ $assignment ]] || continue
    value="${BASH_REMATCH[1]}"
  done < "$file"
  if [[ "$value" =~ $dquoted ]]; then
    value="${BASH_REMATCH[1]}"
  elif [[ "$value" =~ $squoted ]]; then
    value="${BASH_REMATCH[1]}"
  else
    value="$(sed -E 's/[[:space:]]+#.*$//; s/[[:space:]]+$//' <<< "$value")"
  fi
  printf '%s\n' "$value"
}

# Atomically update or append KEY=VALUE in an .env file (mode 0600).
upsert_env_scalar() {
  local file="$1" key="$2" value="$3" tmp
  [[ "$key" =~ ^[A-Za-z_][A-Za-z0-9_]*$ ]] || {
    echo "Invalid env key: $key" >&2
    return 1
  }
  [[ "$value" != *$'\n'* && "$value" != *$'\r'* ]] || {
    echo "Env value for $key must be single-line" >&2
    return 1
  }
  tmp="$(mktemp -- "${file}.tmp.XXXXXXXX")"
  if [[ -f "$file" ]]; then
    awk -v k="$key" -v v="$value" '
      BEGIN { found = 0 }
      $0 ~ "^[[:space:]]*" k "[[:space:]]*=" {
        if (!found) {
          print k "=" v
          found = 1
        }
        next
      }
      { print }
      END { if (!found) print k "=" v }
    ' "$file" > "$tmp"
  else
    printf '%s=%s\n' "$key" "$value" > "$tmp"
  fi
  chmod 600 "$tmp"
  mv -f "$tmp" "$file"
}

# Parse standard KEY=VALUE lines without executing the file. Only fields used
# by backup/restore/Compose are exported; existing environment variables win.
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

# Compare two stable SemVer tags (vX.Y.Z). Returns 0 iff left >= right.
semver_ge() {
  local left="${1#v}" right="${2#v}"
  local re='^([0-9]+)\.([0-9]+)\.([0-9]+)$'
  [[ "$left" =~ $re ]] || return 1
  local l1="${BASH_REMATCH[1]}" l2="${BASH_REMATCH[2]}" l3="${BASH_REMATCH[3]}"
  [[ "$right" =~ $re ]] || return 1
  local r1="${BASH_REMATCH[1]}" r2="${BASH_REMATCH[2]}" r3="${BASH_REMATCH[3]}"
  if (( 10#$l1 != 10#$r1 )); then (( 10#$l1 > 10#$r1 )); return; fi
  if (( 10#$l2 != 10#$r2 )); then (( 10#$l2 > 10#$r2 )); return; fi
  (( 10#$l3 >= 10#$r3 ))
}

# Atomically write content to destination with the given mode.
atomic_write_file() {
  local dst="$1" mode="$2" content="$3" tmp
  mkdir -p "$(dirname "$dst")"
  tmp="$(mktemp -- "${dst}.tmp.XXXXXXXX")"
  printf '%s' "$content" > "$tmp"
  chmod "$mode" "$tmp"
  mv -f "$tmp" "$dst"
}

# Publish or update the public maintenance lock and sanitized status JSON.
# Never write secrets or stack traces into the public directory.
set_maintenance_lock() {
  local maint_root="$1" action="$2" phase="$3" message="$4" started_at="${5:-}"
  [[ -n "$maint_root" ]] || return 0
  local public_dir="$maint_root/public"
  mkdir -p "$public_dir"
  chmod 755 "$public_dir" 2>/dev/null || true
  if [[ -z "$started_at" ]]; then
    started_at="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
  fi
  local json
  json="$(jq -n \
    --arg action "$action" \
    --arg phase "$phase" \
    --arg message "$message" \
    --arg startedAt "$started_at" \
    '{active: true, action: $action, phase: $phase, message: $message, startedAt: $startedAt}')"
  atomic_write_file "$public_dir/maintenance.json" 644 "$json"
  atomic_write_file "$public_dir/active" 644 "${started_at}"$'\n'
}

clear_maintenance_lock() {
  local maint_root="$1"
  [[ -n "$maint_root" ]] || return 0
  local public_dir="$maint_root/public"
  rm -f -- "$public_dir/active"
  if [[ -d "$public_dir" ]]; then
    atomic_write_file "$public_dir/maintenance.json" 644 '{"active":false,"action":null,"phase":null,"message":null,"startedAt":null}'
  fi
}

# Keep keys under one bucket without mixing instances.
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
