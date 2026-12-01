#!/usr/bin/env bash
set -euo pipefail

shard="${1:-}"
if [[ ! "$shard" =~ ^[12]$ ]]; then
  echo "Usage: $0 <shard 1|2>" >&2
  exit 2
fi

exec npm test -- \
  --project frontend-heavy \
  "--shard=${shard}/2" \
  --reporter=default \
  --reporter=json \
  "--outputFile=frontend-test-timings-${shard}.json"
