#!/usr/bin/env bash
set -euo pipefail
umask 077

if [[ $# -ne 2 ]]; then
  echo "Usage: $0 <release-tag> <output-tar-gz>" >&2
  exit 1
fi

tag="$1"
output="$2"
root_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
prefix="rivalhub-deploy-${tag}"

for required in compose.yaml compose.host-caddy.yaml Caddyfile .env.example scripts/ops/update.sh scripts/ops/backup.sh scripts/ops/restore.sh scripts/ops/maintenance.html; do
  [[ -f "$root_dir/$required" ]] || {
    echo "Missing required deployment file: $required" >&2
    exit 1
  }
done

mkdir -p "$(dirname "$output")"
tar -C "$root_dir" --transform "s|^|${prefix}/|" -czf "$output" \
  compose.yaml \
  compose.host-caddy.yaml \
  Caddyfile \
  .env.example \
  scripts/ops

sha256sum "$output" | awk '{print $1}'
