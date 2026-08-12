#!/usr/bin/env bash
# Runs the Chicken Born test suite. Uses the Windows Node install reachable
# from WSL (no Linux node present in this environment).
set -euo pipefail
cd "$(dirname "$0")"
NODE="${NODE:-/mnt/c/Program Files/nodejs/node.exe}"
"$NODE" --test tests/
