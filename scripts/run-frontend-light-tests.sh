#!/usr/bin/env bash
set -euo pipefail

exec npm test -- \
  --project frontend-light \
  --reporter=default \
  --reporter=json \
  --outputFile=frontend-test-timings-light.json
