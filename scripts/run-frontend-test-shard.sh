#!/usr/bin/env bash
set -uo pipefail

shard="${1:-}"
if [[ ! "$shard" =~ ^[12]$ ]]; then
  echo "Usage: $0 <shard 1|2>" >&2
  exit 2
fi

test_command=(
  npm test --
  "--shard=${shard}/2"
  --reporter=default
  --reporter=json
  "--outputFile=frontend-test-timings-${shard}.json"
)
log_file="$(mktemp)"
trap 'rm -f "$log_file"' EXIT

set +e
"${test_command[@]}" 2>&1 | tee "$log_file"
status=${PIPESTATUS[0]}
set -e

if (( status == 0 )); then
  exit 0
fi

if ! grep -Fq '[vitest-pool-runner]: Timeout waiting for worker to respond' "$log_file" \
  || ! grep -Fq '[vitest-pool]: Failed to start forks worker' "$log_file"; then
  exit "$status"
fi

echo "Vitest reported a fork worker startup timeout; retrying shard ${shard}/2 once."
"${test_command[@]}"
