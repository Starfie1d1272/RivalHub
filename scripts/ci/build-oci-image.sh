#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")/../.."
node_version="$(cat .nvmrc)"
if [[ ! "$node_version" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]]; then
  echo "Expected an exact Node version in .nvmrc, got: $node_version" >&2
  exit 1
fi

docker build "$@" --build-arg "NODE_VERSION=$node_version" .
