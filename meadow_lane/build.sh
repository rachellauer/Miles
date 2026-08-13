#!/usr/bin/env bash
# Regenerates bundle.js from src/*.js + game.js. Run after editing either.
set -euo pipefail
cd "$(dirname "$0")"
NODE="${NODE:-$(command -v node || echo /mnt/c/Program\ Files/nodejs/node.exe)}"
"$NODE" build.mjs
