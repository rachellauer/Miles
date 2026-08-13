#!/usr/bin/env bash
# Runs the Meadow Lane test suite. Prefers a node on PATH; falls back to the
# Windows Node install reachable from WSL if this environment has no Linux node.
set -euo pipefail
cd "$(dirname "$0")"
if [[ -n "${NODE:-}" ]]; then
  :
elif command -v node >/dev/null 2>&1; then
  NODE="$(command -v node)"
else
  NODE="/mnt/c/Program Files/nodejs/node.exe"
fi
"$NODE" --test tests/*.test.js
