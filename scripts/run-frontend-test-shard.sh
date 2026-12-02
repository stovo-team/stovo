#!/usr/bin/env bash
set -euo pipefail

shard="${1:-}"
if [[ ! "$shard" =~ ^[1-4]$ ]]; then
  echo "Usage: $0 <shard 1|2|3|4>" >&2
  exit 2
fi

exec npm test -- \
  --project frontend-heavy \
  "--shard=${shard}/4" \
  --reporter=default \
  --reporter=json \
  "--outputFile=frontend-test-timings-${shard}.json"
