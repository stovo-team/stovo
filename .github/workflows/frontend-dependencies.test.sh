#!/usr/bin/env bash
set -euo pipefail

if [[ "$(node -p 'process.platform')" != win32 ]]; then
  tmp=$(mktemp -d)
  trap 'rm -rf "$tmp"' EXIT
  project="$tmp/project"
  mkdir -p "$project/frontend" "$project/.github/workflows" "$tmp/bin"
  cp .github/workflows/frontend-dependencies.mjs "$project/.github/workflows/frontend-dependencies.mjs"
  printf '{"name":"fixture","version":"1.0.0"}\n' > "$project/frontend/package.json"
  printf '{"name":"fixture","lockfileVersion":3,"packages":{}}\n' > "$project/frontend/package-lock.json"
  cat > "$tmp/bin/npm" <<'SCRIPT'
#!/usr/bin/env sh
if [ "$1" = --version ]; then
  printf '10.9.8\n'
elif [ "$1" = ci ]; then
  printf '%s\n' "$PWD" >> "$NPM_CALLS"
  rm -rf node_modules
  mkdir -p node_modules
  printf '{}\n' > node_modules/.package-lock.json
  printf 'installed\n' > node_modules/example.txt
else
  exit 1
fi
SCRIPT
  chmod +x "$tmp/bin/npm"
  export PATH="$tmp/bin:$PATH" NPM_CALLS="$tmp/npm-calls" XDG_CACHE_HOME="$tmp/cache"
  cd "$project"

  FRONTEND_DEPENDENCY_CACHE_WRITE=true node .github/workflows/frontend-dependencies.mjs prepare
  test "$(wc -l < "$NPM_CALLS")" -eq 1
  test -f frontend/node_modules/example.txt
  test "$(realpath frontend/node_modules)" = "$(realpath "$(find "$tmp/cache" -type f -name .package-lock.json -printf '%h\n' | head -1)")"

  node .github/workflows/frontend-dependencies.mjs restore
  test "$(wc -l < "$NPM_CALLS")" -eq 1

  printf '\n' >> frontend/package-lock.json
  FRONTEND_DEPENDENCY_CACHE_WRITE=true node .github/workflows/frontend-dependencies.mjs restore
  test "$(wc -l < "$NPM_CALLS")" -eq 2
  test "$(find "$tmp/cache" -type f -name .stovo-cache-key | wc -l)" -eq 2

  printf '\n' >> frontend/package.json
  FRONTEND_DEPENDENCY_CACHE_WRITE=false node .github/workflows/frontend-dependencies.mjs restore
  test "$(wc -l < "$NPM_CALLS")" -eq 3
  test "$(find "$tmp/cache" -type f -name .stovo-cache-key | wc -l)" -eq 2
  test -f frontend/node_modules/example.txt
  cd - >/dev/null
fi

for workflow in .github/workflows/pipeline.yml .github/workflows/trusted-pr-tests.yml; do
  shards=$(sed -n '/^  frontend_test_shards:/,/^  frontend-ci:/p' "$workflow")
  grep -Fq '.github/workflows/frontend-dependencies.mjs restore' <<< "$shards"
  if grep -Fq '.github/workflows/frontend-dependencies.mjs prepare' "$workflow"; then
    echo "Frontend dependencies must be restored on the test runner, without a serial preparation job." >&2
    exit 1
  fi
  if grep -Eiq 'frontend-dependencies\.tar\.gz|node_modules\.tar\.gz|name:[[:space:]]*(frontend-dependencies|frontend-node-modules)' <<< "$shards"; then
    echo "Frontend dependencies must stay unpacked in the runner-local cache." >&2
    exit 1
  fi
done

grep -Fq "FRONTEND_DEPENDENCY_CACHE_WRITE: \${{ github.ref == 'refs/heads/master' }}" .github/workflows/pipeline.yml
grep -Fq "FRONTEND_DEPENDENCY_CACHE_WRITE: 'false'" .github/workflows/trusted-pr-tests.yml
grep -Fq '  pull_request:' .github/workflows/trusted-pr-tests.yml
if grep -Fq '  pull_request_target:' .github/workflows/trusted-pr-tests.yml; then
  echo "PR dependency restore must stay on unprivileged hosted runners." >&2
  exit 1
fi
for job in frontend_light_tests frontend_test_shards; do
  contract=$(sed -n "/^  ${job}:/,/^  [[:alnum:]_-][[:alnum:]_-]*:/p" .github/workflows/trusted-pr-tests.yml)
  grep -Fq 'cache: npm' <<< "$contract"
done

echo 'Frontend runner-local dependency cache contract passed.'
