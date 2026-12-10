#!/usr/bin/env bash
set -euo pipefail
umask 077

# RivalHub v2.30.0+ One-Command Installer & Takeover Script (Ubuntu 24.04 linux/amd64)
# Supports:
#   - Fresh installation (installs Docker/age/jq, generates secrets, starts stack, prints /setup token)
#   - v2.29.x takeover (preserves existing .env & database, installs maintenance worker)
#   - --reissue-setup-token (issues a new 24h setup token if instance is still unclaimed)

fail() { printf 'ERROR: %s\n' "$*" >&2; exit 1; }
info() { printf '==> %s\n' "$*"; }

repo="${RIVALHUB_GITHUB_REPO:-Starfie1d1272/RivalHub}"
install_dir="${RIVALHUB_ROOT_DIR:-/opt/rivalhub}"
maint_root="${RIVALHUB_MAINTENANCE_HOST_DIR:-/var/lib/rivalhub/maintenance}"
domain=''
target_tag=''
host_caddy=0
reissue_token=0
non_interactive=0
skip_systemd=0
force_during_match=0
stable='^v[0-9]+\.[0-9]+\.[0-9]+$'

usage() {
  cat <<'EOF'
Usage: sudo bash install.sh [options]

Options:
  --dir <path>            Install directory (default: /opt/rivalhub)
  --domain <domain>       Public domain name (e.g. match.example.edu.cn)
  --tag <vX.Y.Z>          Specific stable release tag (default: latest)
  --host-caddy            Use host Caddy reverse proxy (compose.host-caddy.yaml)
  --reissue-setup-token   Reissue a 24h setup token for an unclaimed instance
  --force-during-match    Allow takeover even if a match, BP or live session is active
  --non-interactive       Do not prompt for missing values
  --skip-systemd          Skip installing systemd maintenance service/timer
  -h, --help              Show this help message
EOF
}

while (( $# )); do
  case "$1" in
    -h|--help) usage; exit 0 ;;
    --dir) install_dir="${2:?--dir requires a value}"; shift ;;
    --domain) domain="${2:?--domain requires a value}"; shift ;;
    --tag) target_tag="${2:?--tag requires a value}"; shift ;;
    --host-caddy) host_caddy=1 ;;
    --reissue-setup-token) reissue_token=1 ;;
    --force-during-match) force_during_match=1 ;;
    --non-interactive) non_interactive=1 ;;
    --skip-systemd) skip_systemd=1 ;;
    *) fail "unknown argument: $1" ;;
  esac
  shift
done

[[ "$(id -u)" == "0" ]] || fail 'please run install.sh as root (e.g. sudo bash install.sh)'
[[ "$(uname -s)" == "Linux" ]] || fail 'RivalHub installer supports Linux (Ubuntu 24.04) only'
arch="$(uname -m)"
[[ "$arch" == "x86_64" || "$arch" == "amd64" ]] || fail "unsupported architecture: $arch (requires linux/amd64)"
[[ -z "$target_tag" || "$target_tag" =~ $stable ]] || fail "invalid release tag: $target_tag"
[[ "$repo" =~ ^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$ ]] || fail 'invalid GitHub repository'

read_scalar() {
  local file="$1" key="$2" line value=''
  local assignment="^[[:space:]]*${key}[[:space:]]*=[[:space:]]*(.*)$"
  local dquoted='^"(.*)"([[:space:]]*#.*)?[[:space:]]*$'
  local squoted="^'(.*)'([[:space:]]*#.*)?[[:space:]]*$"
  [[ -f "$file" ]] || return 0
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

upsert_scalar() {
  local file="$1" key="$2" value="$3" tmp
  tmp="$(mktemp -- "${file}.tmp.XXXXXXXX")"
  if [[ -f "$file" ]]; then
    awk -v k="$key" -v v="$value" '
      BEGIN { found = 0 }
      $0 ~ "^[[:space:]]*" k "[[:space:]]*=" {
        if (!found) { print k "=" v; found = 1 }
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

dc_in() {
  local dir="$1"
  local cf
  cf="$(read_scalar "$dir/.env" COMPOSE_FILE)"
  local args=(--project-directory "$dir" --env-file "$dir/.env" -f "$dir/compose.yaml")
  if [[ "$cf" == "compose.yaml:compose.host-caddy.yaml" ]]; then
    args+=(-f "$dir/compose.host-caddy.yaml")
  fi
  shift
  docker compose "${args[@]}" "$@"
}

# Reissue setup token mode (for expired 24h token on an unclaimed instance).
if (( reissue_token )); then
  [[ -f "$install_dir/.env" && -f "$install_dir/compose.yaml" ]] || fail "no RivalHub installation found in $install_dir"
  eligible="$(dc_in "$install_dir" exec -T postgres psql -X -U rivalhub -d rivalhub -At -v ON_ERROR_STOP=1 -c \
    "SELECT (setup_claimed_at IS NULL AND setup_completed_at IS NULL) FROM public.instance_settings WHERE id = 1;" </dev/null 2>/dev/null || echo f)"
  [[ "$eligible" == "t" ]] || fail 'instance has already been claimed or completed setup; cannot reissue setup token'
  dc_in "$install_dir" exec -T postgres psql -X -U rivalhub -d rivalhub -v ON_ERROR_STOP=1 -c \
    "UPDATE public.instance_settings SET setup_token_consumed_at = NULL WHERE id = 1 AND setup_claimed_at IS NULL AND setup_completed_at IS NULL;" </dev/null >/dev/null
  new_token="$(openssl rand -hex 16)"
  expires_at="$(date -u -d '+24 hours' +%Y-%m-%dT%H:%M:%SZ)"
  upsert_scalar "$install_dir/.env" RIVALHUB_SETUP_TOKEN "$new_token"
  upsert_scalar "$install_dir/.env" RIVALHUB_SETUP_TOKEN_EXPIRES_AT "$expires_at"
  dc_in "$install_dir" up -d --no-deps --no-build --pull never --wait --wait-timeout 120 rivalhub </dev/null
  inst_domain="$(read_scalar "$install_dir/.env" RIVALHUB_DOMAIN)"
  cat <<EOF

============================================================
已重新签发 RivalHub 初始化令牌（24 小时内有效）

请直接打开下面这条链接完成初始化：
https://${inst_domain}/setup?token=${new_token}

有效期至（北京时间）：$(TZ=Asia/Shanghai date -d "$expires_at" +'%Y-%m-%d %H:%M:%S')
============================================================
EOF
  exit 0
fi

# Install required host packages on Ubuntu/Debian.
ensure_packages() {
  local missing=()
  for cmd in curl jq tar openssl age; do
    command -v "$cmd" >/dev/null 2>&1 || missing+=("$cmd")
  done
  if (( ${#missing[@]} > 0 )); then
    command -v apt-get >/dev/null 2>&1 || fail "missing commands (${missing[*]}) and apt-get is unavailable"
    info "安装基础依赖：${missing[*]}"
    DEBIAN_FRONTEND=noninteractive apt-get update -qq
    DEBIAN_FRONTEND=noninteractive apt-get install -y -qq ca-certificates curl jq tar openssl age
  fi
  if ! command -v aws >/dev/null 2>&1 && command -v apt-get >/dev/null 2>&1; then
    info '安装可选 R2 备份依赖：awscli'
    DEBIAN_FRONTEND=noninteractive apt-get install -y -qq awscli >/dev/null 2>&1 || true
  fi
  if ! command -v docker >/dev/null 2>&1; then
    command -v apt-get >/dev/null 2>&1 || fail 'Docker is not installed and apt-get is unavailable'
    info '安装 Docker Engine 与 Compose 插件'
    DEBIAN_FRONTEND=noninteractive apt-get update -qq
    DEBIAN_FRONTEND=noninteractive apt-get install -y -qq ca-certificates gnupg
    install -m 0755 -d /etc/apt/keyrings
    if [[ ! -f /etc/apt/keyrings/docker.asc ]]; then
      curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
      chmod a+r /etc/apt/keyrings/docker.asc
    fi
    # shellcheck disable=SC1091
    source /etc/os-release
    printf 'deb [arch=amd64 signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu %s stable\n' \
      "${VERSION_CODENAME:-noble}" > /etc/apt/sources.list.d/docker.list
    DEBIAN_FRONTEND=noninteractive apt-get update -qq
    DEBIAN_FRONTEND=noninteractive apt-get install -y -qq docker-ce docker-ce-cli containerd.io docker-compose-plugin
    systemctl enable --now docker >/dev/null 2>&1 || true
  fi
  docker compose version >/dev/null 2>&1 || fail 'Docker Compose v2 plugin is required'
}

ensure_packages

work="$(mktemp -d)"
trap 'rm -rf -- "$work"' EXIT

info '获取最新稳定版本清单 (release-manifest.json)'
release_ref='latest'
[[ -n "$target_tag" ]] && release_ref="tags/$target_tag"
release_json="$(curl -fsSL --max-time 30 "https://api.github.com/repos/$repo/releases/$release_ref")"
release_tag="$(jq -er 'select(.draft == false and .prerelease == false) | .tag_name | strings' <<< "$release_json")" ||
  fail 'could not resolve a stable GitHub Release'
manifest_url="$(jq -er '.assets[] | select(.name == "release-manifest.json") | .browser_download_url' <<< "$release_json")" ||
  fail "$release_tag is missing release-manifest.json"
curl -fsSL --max-time 30 "$manifest_url" > "$work/release-manifest.json"

tag="$(jq -er .tag "$work/release-manifest.json")"
commit="$(jq -er .commit "$work/release-manifest.json")"
image="$(jq -er .image "$work/release-manifest.json")"
bundle_url="$(jq -er '.deployBundleUrl // empty' "$work/release-manifest.json")"
bundle_sha="$(jq -er '.deployBundleSha256 // empty' "$work/release-manifest.json")"
[[ -n "$bundle_url" && -n "$bundle_sha" ]] || fail "$tag does not publish a slim deploy bundle"

info "下载并校验部署包 ($tag)"
curl -fsSL --max-time 120 -o "$work/deploy-bundle.tar.gz" "$bundle_url"
actual_sha="$(sha256sum "$work/deploy-bundle.tar.gz" | awk '{print $1}')"
[[ "$actual_sha" == "$bundle_sha" ]] || fail 'deploy bundle sha256 verification failed'

tar -tzf "$work/deploy-bundle.tar.gz" > "$work/bundle-files"
IFS=/ read -r bundle_root _ < "$work/bundle-files"
[[ "$bundle_root" =~ ^[A-Za-z0-9_.-]+$ && "$bundle_root" != . && "$bundle_root" != .. ]] || fail 'invalid deploy bundle root'
mkdir -p "$work/bundle"
tar -xzf "$work/deploy-bundle.tar.gz" -C "$work/bundle" --strip-components=1
chmod 755 "$work/bundle"/scripts/ops/*.sh
chmod 644 "$work/bundle/scripts/ops/backup-common.sh"

# Prepare 3-directory host maintenance protocol layout.
info "初始化宿主机维护目录：$maint_root"
maint_parent="$(dirname "$maint_root")"
maint_parent_existed=0
[[ -d "$maint_parent" ]] && maint_parent_existed=1
mkdir -p "$maint_root/public" "$maint_root/state/downloads" "$maint_root/requests/staging"
if [[ "$maint_root" == "/var/lib/rivalhub/maintenance" || ( "$maint_parent_existed" -eq 0 && "$maint_parent" != "/" && "$maint_parent" != "." ) ]]; then
  chmod 755 "$maint_parent"
fi
chmod 755 "$maint_root" "$maint_root/public" "$maint_root/state" "$maint_root/state/downloads"
chown -R 1000:1000 "$maint_root/requests"
chmod 700 "$maint_root/requests" "$maint_root/requests/staging"
if [[ ! -f "$maint_root/public/maintenance.json" ]]; then
  printf '{"active":false,"action":null,"phase":null,"message":null,"startedAt":null}' > "$maint_root/public/maintenance.json"
  chmod 644 "$maint_root/public/maintenance.json"
fi

mkdir -p "$install_dir"
env_file="$install_dir/.env"
is_takeover=0
if [[ -f "$env_file" ]]; then
  is_takeover=1
  info "检测到已有 .env，进入接管/升级模式"
else
  install -m 600 "$work/bundle/.env.example" "$env_file"
fi

existing_domain="$(read_scalar "$env_file" RIVALHUB_DOMAIN)"
if [[ -n "$domain" ]]; then
  upsert_scalar "$env_file" RIVALHUB_DOMAIN "$domain"
elif [[ -z "$existing_domain" || "$existing_domain" == "match.example.org" ]]; then
  if (( non_interactive )); then
    fail 'pass --domain <your-domain> when running with --non-interactive'
  fi
  read -r -p '请输入 RivalHub 站点域名（例如 match.example.edu.cn）：' domain
  [[ -n "$domain" ]] || fail 'domain cannot be empty'
  upsert_scalar "$env_file" RIVALHUB_DOMAIN "$domain"
else
  domain="$existing_domain"
fi

if (( host_caddy )); then
  upsert_scalar "$env_file" COMPOSE_FILE "compose.yaml:compose.host-caddy.yaml"
fi

upsert_scalar "$env_file" RIVALHUB_MAINTENANCE_HOST_DIR "$maint_root"
for secret_key in POSTGRES_PASSWORD RIVALHUB_DB_PASSWORD ADMIN_SESSION_SECRET RIVALHUB_CONFIG_MASTER_KEY RIVALHUB_MAINTENANCE_TOKEN; do
  if [[ -z "$(read_scalar "$env_file" "$secret_key")" ]]; then
    upsert_scalar "$env_file" "$secret_key" "$(openssl rand -hex 32)"
  fi
done
if [[ -z "$(read_scalar "$env_file" RIVALHUB_BACKUP_INSTANCE_ID)" ]]; then
  upsert_scalar "$env_file" RIVALHUB_BACKUP_INSTANCE_ID "$(openssl rand -hex 4)"
fi

# Generate backup age keypair if not already configured, persisting the private key
# to a protected host path BEFORE publishing the public recipient to .env.
new_age_key_generated=0
pending_age_key_path="$maint_root/state/pending-setup-age.key"
if [[ -z "$(read_scalar "$env_file" RIVALHUB_BACKUP_RECIPIENT)" ]]; then
  info '生成默认加密备份 age 密钥对'
  age_tmp="$work/age.key"
  age-keygen -o "$age_tmp" >/dev/null 2>&1
  age_pub="$(age-keygen -y "$age_tmp" | tr -d '\r\n')"
  install -m 400 -o 1000 -g 1000 "$age_tmp" "$pending_age_key_path"
  rm -f -- "$age_tmp"
  upsert_scalar "$env_file" RIVALHUB_BACKUP_RECIPIENT "$age_pub"
  new_age_key_generated=1
fi

pg_running=''
if (( is_takeover )) && [[ -f "$install_dir/compose.yaml" ]]; then
  pg_running="$(dc_in "$install_dir" ps --status running -q postgres)"
  if [[ -n "$pg_running" ]] && (( ! force_during_match )); then
    active_rows="$(dc_in "$install_dir" exec -T postgres psql -X -U rivalhub -d rivalhub -At -v ON_ERROR_STOP=1 -c "
      SELECT id::text || '|in_progress' FROM public.matches WHERE status = 'in_progress'
      UNION ALL
      SELECT match_id::text || '|active_veto' FROM public.match_veto_sessions WHERE started_at IS NOT NULL AND completed_at IS NULL
      UNION ALL
      SELECT match_id::text || '|active_mizar' FROM public.match_live_sessions WHERE closed_at IS NULL AND lease_expires_at > now();" </dev/null)"
    [[ -z "$active_rows" ]] || fail "takeover blocked by active match, BP or live session (rerun with --force-during-match to override): $active_rows"
  fi
fi

info "预先拉取目标镜像 ($image)"
docker pull "$image"
docker compose --project-directory "$work/bundle" --env-file "$env_file" -f "$work/bundle/compose.yaml" pull postgres
if [[ "$(read_scalar "$env_file" COMPOSE_FILE)" != "compose.yaml:compose.host-caddy.yaml" ]]; then
  docker compose --project-directory "$work/bundle" --env-file "$env_file" -f "$work/bundle/compose.yaml" pull caddy
fi

takeover_backup=''
if [[ -n "$pg_running" ]]; then
  info '停止旧版应用并生成接管前加密快照'
  dc_in "$install_dir" stop rivalhub </dev/null
  mkdir -p "$install_dir/.backups"
  takeover_backup="$install_dir/.backups/takeover-$(date -u +%Y%m%dT%H%M%SZ).tar.age"
  (cd "$install_dir" && RIVALHUB_BACKUP_ENV_FILE="$env_file" bash "$work/bundle/scripts/ops/backup.sh" "$takeover_backup" </dev/null)
  [[ -s "$takeover_backup" ]] || fail 'takeover pre-upgrade encrypted backup missing'
fi

tar -xzf "$work/deploy-bundle.tar.gz" -C "$install_dir" --strip-components=1
chmod 755 "$install_dir"/scripts/ops/*.sh
chmod 644 "$install_dir/scripts/ops/backup-common.sh"

# umask 077 would leave the tree unreadable for a non-root host Caddy that has
# to serve the static maintenance page; only these public assets are relaxed.
chmod 755 "$install_dir" "$install_dir/scripts" "$install_dir/scripts/ops"
for asset in maintenance.html host-caddy-maintenance.snippet; do
  if [[ -f "$install_dir/scripts/ops/$asset" ]]; then
    chmod 644 "$install_dir/scripts/ops/$asset"
  fi
done
chmod 600 "$env_file"

upsert_scalar "$env_file" RIVALHUB_IMAGE "$image"
upsert_scalar "$env_file" RIVALHUB_RELEASE_TAG "$tag"
upsert_scalar "$env_file" RIVALHUB_RELEASE_COMMIT "$commit"

info '启动 PostgreSQL 并等待就绪'
dc_in "$install_dir" up -d --pull never --wait postgres </dev/null

info '执行数据库迁移'
dc_in "$install_dir" run --rm --no-deps --pull never rivalhub node /app/migrate.cjs </dev/null

# Determine if this instance already has a claimed/completed setup or existing super_admin.
already_initialized="$(dc_in "$install_dir" exec -T postgres psql -X -U rivalhub -d rivalhub -At -v ON_ERROR_STOP=1 -c \
  "SELECT (setup_claimed_at IS NOT NULL OR setup_completed_at IS NOT NULL OR EXISTS (SELECT 1 FROM public.users WHERE role = 'super_admin')) FROM public.instance_settings WHERE id = 1;" </dev/null 2>/dev/null || echo f)"

takeover_key_path=''
if [[ -f "$pending_age_key_path" ]]; then
  if [[ "$already_initialized" == "t" ]]; then
    takeover_key_path="/root/rivalhub-backup-age-$(date -u +%Y%m%dT%H%M%SZ).key"
    install -m 600 "$pending_age_key_path" "$takeover_key_path"
    shred -u "$pending_age_key_path" 2>/dev/null || rm -f -- "$pending_age_key_path"
  fi
fi

setup_token=''
setup_expires=''
if [[ "$already_initialized" != "t" ]]; then
  setup_token="$(openssl rand -hex 16)"
  setup_expires="$(date -u -d '+24 hours' +%Y-%m-%dT%H:%M:%SZ)"
  upsert_scalar "$env_file" RIVALHUB_SETUP_TOKEN "$setup_token"
  upsert_scalar "$env_file" RIVALHUB_SETUP_TOKEN_EXPIRES_AT "$setup_expires"
fi

info '启动 RivalHub 服务'
dc_in "$install_dir" up -d --no-build --pull never --wait --wait-timeout 120 </dev/null

if (( ! skip_systemd )) && command -v systemctl >/dev/null 2>&1 && [[ -d /run/systemd/system ]]; then
  info '安装并启用宿主机维护定时任务 (systemd)'
  sed -e "s|__RIVALHUB_ROOT_DIR__|$install_dir|g" -e "s|/opt/rivalhub|$install_dir|g" \
    "$install_dir/scripts/ops/systemd/rivalhub-maintenance.service" \
    > /etc/systemd/system/rivalhub-maintenance.service
  chmod 644 /etc/systemd/system/rivalhub-maintenance.service
  install -m 644 "$install_dir/scripts/ops/systemd/rivalhub-maintenance.timer" \
    /etc/systemd/system/rivalhub-maintenance.timer
  systemctl daemon-reload
  systemctl enable --now rivalhub-maintenance.timer
  systemctl start rivalhub-maintenance.service || true
fi

if [[ "$already_initialized" == "t" ]]; then
  cat <<EOF

============================================================
RivalHub ${tag} 接管与维护器安装完成！
站点地址：https://${domain}
后台系统管理：https://${domain}/admin/settings
EOF
  if [[ -n "$takeover_backup" ]]; then
    printf '接管前快照：%s\n' "$takeover_backup"
  fi
  printf '============================================================\n'
  if [[ -n "$takeover_key_path" ]]; then
    cat <<EOF

【重要】本次接管为你新生成了加密备份私钥，由于站点已初始化（/setup 已关闭），
私钥已暂存到：${takeover_key_path}
请立即离线下载妥善保管，保存完成后在服务器执行清除：
  shred -u ${takeover_key_path}
EOF
  fi
else
  cat <<EOF

============================================================
RivalHub ${tag} 安装完成！

请直接打开下面这条链接完成初始化（24 小时内有效）：
https://${domain}/setup?token=${setup_token}

有效期至（北京时间）：$(TZ=Asia/Shanghai date -d "$setup_expires" +'%Y-%m-%d %H:%M:%S')

提示：
1. 若从旧服务器迁移，请在向导首步选择「从备份恢复」并上传加密备份与离线私钥。
2. 若令牌过期，可重新执行：
   sudo bash ${install_dir}/scripts/ops/install.sh --dir ${install_dir} --reissue-setup-token
============================================================
EOF
fi
