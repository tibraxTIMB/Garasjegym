#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
tmp="$(mktemp -d)"
export GG_J_CACHE_DIR="$tmp/cache" GG_J_FULL_RESULT=1
./node_modules/.bin/vite --config scripts/qa-emom-chain/vite.config.mjs --host 127.0.0.1 --port 4234 --strictPort >"$tmp/vite.log" 2>&1 & server=$!
cleanup() { kill "$server" 2>/dev/null || true; rm -rf "$tmp"; }
trap cleanup EXIT
ready=0
for _ in {1..60}; do
  if ! kill -0 "$server" 2>/dev/null; then cat "$tmp/vite.log"; exit 1; fi
  if curl -fsS http://127.0.0.1:4234/scripts/qa-emom-chain/index.html >/dev/null 2>&1; then ready=1; break; fi
  sleep .3
done
if [[ "$ready" != 1 ]]; then cat "$tmp/vite.log"; exit 1; fi
python3 scripts/qa-emom-chain/check.py
