#!/usr/bin/env bash
set -euo pipefail

bash .github/workflows/trusted-pr-permissions.test.sh

if command -v powershell.exe >/dev/null 2>&1; then
  powershell.exe -NoProfile -NonInteractive -File .github/workflows/kiri-forge-arguments.test.ps1
fi

grep -Fq '      skip_checks:' .github/workflows/pipeline.yml || { echo "Manual publishing must offer skip_checks." >&2; exit 1; }

if grep -Eq '^  deploy-android:' .github/workflows/pipeline.yml; then
  echo "Android APK builds must run only from the standalone Android repository." >&2
  exit 1
fi

grep -Fq 'frontend/** text eol=lf' .gitattributes || {
  echo "Frontend sources must keep LF line endings on every runner OS." >&2
  exit 1
}

bash .github/workflows/backend-dockerfiles.test.sh
bash .github/workflows/frontend-dependencies.test.sh
node .github/workflows/multiserver-routing.test.mjs
node --test .github/intelligence-deployment.test.mjs
bash deploy/scripts/ensure-tenant-proxy-network.test.sh

awk '
  function fail(message) {
    print message > "/dev/stderr"
    failed = 1
  }

  /^jobs:$/ {
    in_jobs = 1
    in_global_permissions = 0
    next
  }

  !in_jobs {
    if ($0 == "  pull_request:") fail("Untrusted pull requests must not run on self-hosted pipeline runners.")

    if ($0 == "permissions:") {
      in_global_permissions = 1
      next
    }
    if (in_global_permissions && $0 == "  contents: read") {
      global_contents_read = 1
    }
    next
  }

  /^  [[:alnum:]_-]+:$/ {
    job = $0
    sub(/^  /, "", job)
    sub(/:$/, "", job)
    in_job_permissions = 0
    next
  }

  /^    needs:/ {
    needs = $0
    sub(/^    needs:[[:space:]]*/, "", needs)
    job_needs[job] = needs
  }

  /^    permissions:$/ {
    in_job_permissions = 1
    next
  }
  in_job_permissions && /^    [[:alnum:]_-]+:/ {
    in_job_permissions = 0
  }
  in_job_permissions && job == "changes" && $0 == "      contents: read" {
    changes_contents_read = 1
  }
  in_job_permissions && job == "backend-ci" && $0 == "      actions: read" {
    backend_actions_read = 1
  }

  /^    if:/ {
    condition = $0
    sub(/^    if:[[:space:]]*/, "", condition)
    job_condition[job] = condition
  }
  /^    runs-on:/ {
    runner = $0
    sub(/^    runs-on:[[:space:]]*/, "", runner)
    job_runner[job] = runner
  }
  job == "changes" && /^      - name: Detect available shell$/ { shell_detection_step = 1 }
  job == "changes" && shell_detection_step && /^        shell: powershell$/ { shell_detection_shell = 1 }
  job == "changes" && shell_detection_step && /Get-Command git/ { git_command_lookup = 1 }
  job == "changes" && shell_detection_step && /bin\\bash\.exe/ { git_bash_path = 1 }
  job == "changes" && shell_detection_step && /Add-Content.*GITHUB_PATH/ { git_bash_added_to_path = 1 }
  job == "changes" && shell_detection_step && /^[[:space:]]+fi[[:space:]]*$/ { shell_uses_bash_fi = 1 }
  job == "backend-ci" && /^      - name: Detect available shell$/ { backend_shell_detection_step = 1 }
  job == "backend-ci" && backend_shell_detection_step && /^        shell: powershell$/ { backend_shell_detection_shell = 1 }
  job == "backend-ci" && backend_shell_detection_step && /Get-Command git/ { backend_git_command_lookup = 1 }
  job == "backend-ci" && backend_shell_detection_step && /bin\\bash\.exe/ { backend_git_bash_path = 1 }
  job == "backend-ci" && backend_shell_detection_step && /Add-Content.*GITHUB_PATH/ { backend_git_bash_added_to_path = 1 }
  job == "changes" && /GIT_CONFIG_COUNT: 3/ { checkout_git_config_count = 1 }
  job == "changes" && /GIT_CONFIG_KEY_0: core\.autocrlf/ { checkout_autocrlf_key = 1 }
  job == "changes" && /GIT_CONFIG_VALUE_0: .false./ { checkout_autocrlf_disabled = 1 }
  job == "changes" && /GIT_CONFIG_KEY_1: http\.version/ { checkout_http_version_key = 1 }
  job == "changes" && /GIT_CONFIG_VALUE_1: HTTP\/1\.1/ { checkout_http_version_http1 = 1 }
  job == "changes" && /GIT_CONFIG_KEY_2: core\.longpaths/ { checkout_longpaths_key = 1 }
  job == "changes" && /GIT_CONFIG_VALUE_2: .true./ { checkout_longpaths_enabled = 1 }
  (job == "frontend_light_tests" || job == "frontend_test_shards") && /GIT_CONFIG_COUNT: 2/ { frontend_git_config_count = 1 }
  (job == "frontend_light_tests" || job == "frontend_test_shards") && /GIT_CONFIG_KEY_0: core\.autocrlf/ { frontend_autocrlf_key = 1 }
  (job == "frontend_light_tests" || job == "frontend_test_shards") && /GIT_CONFIG_VALUE_0: .false./ { frontend_autocrlf_disabled = 1 }
  (job == "frontend_light_tests" || job == "frontend_test_shards") && /GIT_CONFIG_KEY_1: core\.longpaths/ { frontend_longpaths_key = 1 }
  (job == "frontend_light_tests" || job == "frontend_test_shards") && /GIT_CONFIG_VALUE_1: .true./ { frontend_longpaths_enabled = 1 }
  (job == "frontend_light_tests" || job == "frontend_test_shards") && /npm cache clean --force/ { frontend_npm_cache_cleaned = 1 }
  job == "changes" && /^      - name: Verify pipeline workflow contract$/ { pipeline_contract_step = 1 }
  job == "changes" && pipeline_contract_step && /^        shell: bash$/ { pipeline_contract_shell = 1 }
  job == "backend-ci" && /^[[:space:]]+cache:[[:space:]]+false$/ { go_cache_disabled = 1 }
  (job == "frontend-ci" || job == "frontend_test_shards") && /^[[:space:]]+cache:[[:space:]]+npm$/ { npm_remote_cache_enabled = 1 }
  job == "changes" && /^[[:space:]]+fetch-depth:[[:space:]]+0[[:space:]]*$/ { changes_fetches_full_history = 1 }
  job == "changes" && /^[[:space:]]+filter:[[:space:]]+blob:none[[:space:]]*$/ { changes_skips_historical_blobs = 1 }
  /dorny\/paths-filter@v4/ || /dorny\/paths-filter@[[:xdigit:]]{40}[[:space:]]+# v4/ { paths_filter_v4 = 1 }
  job == "changes" && /^[[:space:]]+- / && (/pipeline\.yml/ || /pipeline\.test\.sh/) { ci_workflow_triggers_product_jobs = 1 }
  /ACTIONS_ALLOW_USE_UNSECURE_NODE_VERSION/ { insecure_node_override = 1 }

  END {
    if (!global_contents_read) fail("The workflow token must have read-only contents access by default.")
    if (!changes_contents_read) fail("The changes job must retain contents: read permission.")
    if (!backend_actions_read) fail("The backend aggregate must use actions: read only to fetch coverage artifacts from the current run.")
    if (!changes_fetches_full_history) fail("Detect Changes must fetch full history so merge pushes can compare against the previous push commit.")
    if (!changes_skips_historical_blobs) fail("Detect Changes must avoid downloading historical blobs when fetching full history.")
    if (!paths_filter_v4) fail("The pipeline must use the Node.js 24-compatible paths-filter release.")
    if (ci_workflow_triggers_product_jobs) fail("CI workflow-only changes must not trigger product build/deploy jobs.")
    if (insecure_node_override) fail("The pipeline must not enable the insecure Node.js runtime override.")
    if (job_condition["frontend-ci"] != "${{ !cancelled() && needs.changes.outputs.frontend == '\''true'\'' && !inputs.skip_checks }}") {
      fail("Frontend CI must run only when frontend paths changed.")
    }
    if (job_condition["backend_test_shards"] != "${{ !cancelled() && needs.changes.outputs.backend == '\''true'\'' && !inputs.backend_deploy_only && !inputs.skip_checks }}") {
      fail("Backend test shards must run only when backend paths changed.")
    }
    if (job_needs["frontend_checks"] != "changes" || job_needs["frontend_light_tests"] != "[changes, frontend_checks]" || job_needs["frontend_build"] != "[changes, frontend_checks, frontend_light_tests]" || job_needs["frontend_test_shards"] != "[changes, frontend_checks, frontend_light_tests, frontend_build]" || job_needs["frontend-ci"] != "[changes, frontend_checks, frontend_light_tests, frontend_build, frontend_test_shards]") {
      fail("Frontend jobs must stop after the first failed stage and Frontend CI must aggregate all frontend jobs.")
    }
    if (job_needs["backend_test_shards"] != "changes" || job_needs["backend-ci"] != "[changes, backend_test_shards, backend_lint]") {
      fail("Backend shards must run independently of Frontend CI and Backend CI must aggregate the shards.")
    }
    if (job_runner["frontend_checks"] != "[self-hosted, e2e]" || job_runner["frontend_light_tests"] != "[self-hosted, e2e]" || job_runner["frontend_build"] != "[self-hosted, e2e]" || job_runner["frontend_test_shards"] != "[self-hosted, e2e]" || job_runner["frontend-ci"] != "[self-hosted, e2e]") {
      fail("Frontend jobs must stay on the runner pool labeled e2e.")
    }
    if (job_runner["changes"] != "[self-hosted, Windows, tests]") {
      fail("The changes job must use the Windows self-hosted tests runner instead of GitHub-hosted Windows.")
    }
    if (job_runner["backend_test_shards"] != "[self-hosted, tests, Windows]" || job_runner["backend-ci"] != "[self-hosted, tests, Windows]") {
      fail("Backend shards and aggregate must use the Windows tests runner.")
    }
    if (!shell_detection_step || !shell_detection_shell || !git_command_lookup || !git_bash_path || !git_bash_added_to_path) {
      fail("The changes job must use built-in Windows PowerShell and put Git for Windows Bash ahead of the broken WSL bash shim.")
    }
    if (!backend_shell_detection_step || !backend_shell_detection_shell || !backend_git_command_lookup || !backend_git_bash_path || !backend_git_bash_added_to_path) {
      fail("The backend aggregate must put Git for Windows Bash ahead of the broken WSL bash shim before running bash steps.")
    }
    if (shell_uses_bash_fi) fail("The PowerShell shell bootstrap must not contain Bash control syntax.")
    if (!checkout_git_config_count || !checkout_autocrlf_key || !checkout_autocrlf_disabled || !checkout_http_version_key || !checkout_http_version_http1 || !checkout_longpaths_key || !checkout_longpaths_enabled) {
      fail("The Windows checkout must preserve LF line endings and use HTTP/1.1 for reliable GitHub fetches.")
    }
    if (!frontend_git_config_count || !frontend_autocrlf_key || !frontend_autocrlf_disabled || !frontend_longpaths_key || !frontend_longpaths_enabled) {
      fail("Frontend CI must disable the Windows autocrlf conversion before checkout.")
    }
    if (frontend_npm_cache_cleaned) {
      fail("Frontend CI must not clear the shared runner-local npm cache before installing dependencies.")
    }
    if (!pipeline_contract_step || !pipeline_contract_shell) {
      fail("The pipeline workflow contract must run with the bash shell on every runner OS.")
    }
    if (!go_cache_disabled) fail("Backend CI must avoid the oversized remote Go cache on persistent self-hosted runners.")
    if (npm_remote_cache_enabled) fail("Frontend CI must use the runner-local npm cache.")
    expected_frontend = "${{ !cancelled() && github.ref == '\''refs/heads/master'\'' && needs.changes.result == '\''success'\'' && needs.changes.outputs.frontend == '\''true'\'' && (needs.frontend-ci.result == '\''success'\'' || (github.event_name == '\''workflow_dispatch'\'' && inputs.skip_checks)) }}"
    expected_backend = "${{ !cancelled() && github.ref == '\''refs/heads/master'\'' && needs.changes.result == '\''success'\'' && needs.changes.outputs.backend == '\''true'\'' && needs.publish-ghcr-images.result == '\''success'\'' && (needs.backend-ci.result == '\''success'\'' || (github.event_name == '\''workflow_dispatch'\'' && (inputs.backend_deploy_only || inputs.skip_checks))) }}"
    if (job_condition["deploy-frontend-web"] != expected_frontend) {
      fail("Frontend deploy must require a master push and the frontend path filter.")
    }
    if (job_condition["deploy-backend-web"] != expected_backend) {
      fail("Backend deploy must require a master push, backend path filter, and successful GHCR image publish.")
    }
    if (failed) exit 1
  }
' .github/workflows/pipeline.yml

for workflow in .github/workflows/pipeline.yml .github/workflows/trusted-pr-tests.yml; do
  shard_contract=$(sed -n '/^  backend_test_shards:/,/^  [[:alnum:]_-][[:alnum:]_-]*:/p' "$workflow")
  for required in 'Run three isolated backend test shards concurrently' 'bash ../.github/workflows/backend-test-shards.sh' 'BACKEND_TEST_SHARD_ZERO_LOAD:' 'BACKEND_TEST_WITH_COVERAGE:' 'backend-test-events-0' 'backend-test-events-1' 'backend-test-events-2' 'if: always()' 'Stop shared backend test containers'; do
    if ! grep -Fq -- "$required" <<< "$shard_contract"; then echo "Backend workflow $workflow must start, run and clean up the shards in one job ($required)." >&2; exit 1; fi
  done
  if [[ "$workflow" == .github/workflows/pipeline.yml ]]; then
    if ! grep -Fq -- 'needs: changes' <<< "$shard_contract"; then echo "Pipeline backend shards must depend on changes." >&2; exit 1; fi
  else
    if ! grep -Fq -- 'needs: [changes, pipeline-contract, backend_lint]' <<< "$shard_contract"; then echo "Trusted PR backend shards must depend on pipeline-contract and backend_lint." >&2; exit 1; fi
  fi
  if grep -Eq '^    strategy:|matrix\.shard|backend_test_services_cleanup:' <<< "$shard_contract"; then echo "Backend workflow $workflow must keep shards on the same runner without a job matrix or separate cleanup job." >&2; exit 1; fi
  for required in 'select -shard "$shard" -shards 3 -timings cmd/test-shard/test-durations.json' 'TEST_DATABASE_URL="postgres://family_user:family_password@127.0.0.1:${POSTGRES_PORT}/family_messenger_test_shard_${shard}?sslmode=disable"' 'TEST_REDIS_URL="redis://127.0.0.1:${REDIS_PORT}/${shard}"' 'go test -json' '-shard-zero-load "$BACKEND_TEST_SHARD_ZERO_LOAD"'; do
    if ! grep -Fq -- "$required" .github/workflows/backend-test-shards.sh; then echo "Backend shard runner must retain isolated and observable execution ($required)." >&2; exit 1; fi
  done
  expected_shard_zero_load=20
  if [[ "$workflow" == .github/workflows/pipeline.yml ]]; then expected_shard_zero_load=90; fi
  if ! grep -Fq "BACKEND_TEST_SHARD_ZERO_LOAD: $expected_shard_zero_load" <<< "$shard_contract"; then echo "Backend workflow $workflow must retain shard 0 overhead ($expected_shard_zero_load seconds)." >&2; exit 1; fi
  aggregate_contract=$(sed -n '/^  backend-ci:/,/^  [[:alnum:]_-][[:alnum:]_-]*:/p' "$workflow")
  if ! grep -Fq 'needs: [changes, backend_test_shards, backend_lint]' <<< "$aggregate_contract" || ! grep -Fq 'BACKEND_SHARD_RESULT: ${{ needs.backend_test_shards.result }}' <<< "$aggregate_contract" || ! grep -Fq 'BACKEND_LINT_RESULT: ${{ needs.backend_lint.result }}' <<< "$aggregate_contract" || ! grep -Fq 'did not succeed:' <<< "$aggregate_contract"; then echo "Backend workflow $workflow must aggregate shard and lint results." >&2; exit 1; fi
  if [[ "$workflow" == .github/workflows/pipeline.yml ]] && ! grep -Fq 'shell: bash' <<< "$aggregate_contract"; then echo "Master backend CI aggregate must use Bash." >&2; exit 1; fi
done

for workflow in .github/workflows/pipeline.yml .github/workflows/trusted-pr-tests.yml; do
  quick=$(sed -n '/^  frontend_checks:/,/^  frontend_light_tests:/p' "$workflow")
  light=$(sed -n '/^  frontend_light_tests:/,/^  frontend_test_shards:/p' "$workflow")
  heavy=$(sed -n '/^  frontend_test_shards:/,/^  frontend-ci:/p' "$workflow")
  aggregate=$(sed -n '/^  frontend-ci:/,/^  backend_test_shards:/p' "$workflow")
  if grep -Eq '^  frontend_dependencies:' "$workflow"; then
    echo "Frontend workflow $workflow must not serialize dependency preparation before tests." >&2
    exit 1
  fi
  for required in 'npm run check:css-size' 'npm run audit'; do
    if ! grep -Fq -- "$required" <<< "$quick"; then
      echo "Frontend quick checks in $workflow must retain independent CSS and dependency audit gates ($required)." >&2
      exit 1
    fi
  done
  for required in '.github/workflows/frontend-dependencies.mjs restore' "VITEST_MAX_WORKERS: '4'" 'timeout-minutes: 25' 'run: bash ../scripts/run-frontend-light-tests.sh'; do
    if ! grep -Fq -- "$required" <<< "$light"; then
      echo "Frontend light tests in $workflow must restore runner-local dependencies, use four workers, and have a hard timeout ($required)." >&2
      exit 1
    fi
  done
  for required in '.github/workflows/frontend-dependencies.mjs restore' "VITEST_MAX_WORKERS: '1'" 'timeout-minutes: 25' 'fail-fast: true' 'max-parallel: 2' 'shard: [1, 2]' 'needs.frontend_light_tests.result == '\''success'\''' 'run: bash ../scripts/run-frontend-test-shard.sh ${{ matrix.shard }}'; do
    if ! grep -Fq -- "$required" <<< "$heavy"; then
      echo "Frontend heavy shards in $workflow must stop on failures, wait for light tests, and use a bounded two-shard worker pool ($required)." >&2
      exit 1
    fi
  done
  for required in 'npm test --' '--project frontend-heavy' '--reporter=json' 'frontend-test-timings-${shard}.json'; do
    if ! grep -Fq -- "$required" scripts/run-frontend-test-shard.sh; then
      echo "Frontend heavy-shard runner must delegate to the Vitest heavy project ($required)." >&2
      exit 1
    fi
  done
  for required in 'shard="${1:-}"' '^[12]$' '"--shard=${shard}/2"'; do
    if ! grep -Fq -- "$required" scripts/run-frontend-test-shard.sh; then
      echo "Frontend heavy-shard runner must support two independently timed shards ($required)." >&2
      exit 1
    fi
  done
  for required in '"styles.*.test.ts"' '"src/pages/AppFrame.responsive-layout.test.ts"' '"src/pages/FilesPage.storage-prod-layout.test.ts"' '"src/components/ui/PopupControls.styles.test.ts"'; do
    if ! grep -Fq -- "$required" frontend/vite.config.ts; then
      echo "Frontend Node project must include DOM-free CSS and layout tests ($required)." >&2
      exit 1
    fi
  done
  for required in 'npm test --' '--project frontend-light' '--reporter=json' 'frontend-test-timings-light.json'; do
    if ! grep -Fq -- "$required" scripts/run-frontend-light-tests.sh; then
      echo "Frontend light-test runner must delegate to the Vitest light project ($required)." >&2
      exit 1
    fi
  done
  for required in 'Timeout waiting for worker to respond' '[vitest-pool]: Failed to start' 'process.env.CI === "true"' 'retrying the test command once' 'stdio: ["inherit", "pipe", "pipe"]' 'writeSync(logFd, chunk)' 'output.write(chunk)'; do
    if ! grep -Fq -- "$required" frontend/scripts/run-vitest.mjs; then
      echo "Frontend test command must retry only a CI worker startup timeout ($required)." >&2
      exit 1
    fi
  done
  for required in 'frontend_checks.result' 'frontend_light_tests.result' 'frontend_test_shards.result'; do
    if ! grep -Fq -- "$required" <<< "$aggregate"; then
      echo "Frontend CI in $workflow must require all parallel frontend jobs ($required)." >&2
      exit 1
    fi
  done
  for required in 'name: Upload frontend light test timing report' 'frontend/frontend-test-timings-light.json'; do
    if ! grep -Fq -- "$required" <<< "$light"; then
      echo "Frontend light tests in $workflow must upload the timing report ($required)." >&2
      exit 1
    fi
  done
  for required in 'name: Upload frontend test timing report' 'frontend/frontend-test-timings-${{ matrix.shard }}.json'; do
    if ! grep -Fq -- "$required" <<< "$heavy"; then
      echo "Frontend heavy shards in $workflow must upload per-file Vitest timing reports ($required)." >&2
      exit 1
    fi
  done
done
if ! grep -Fq "FRONTEND_DEPENDENCY_CACHE_WRITE: \${{ github.ref == 'refs/heads/master' }}" .github/workflows/pipeline.yml || ! grep -Fq "FRONTEND_DEPENDENCY_CACHE_WRITE: 'false'" .github/workflows/trusted-pr-tests.yml; then
  echo "Only master may populate the runner-local frontend dependency cache." >&2
  exit 1
fi

master_coverage_contract=$(sed -n '/^  backend-ci:/,/^  [[:alnum:]_-][[:alnum:]_-]*:/p' .github/workflows/pipeline.yml)
for required in 'backend-coverage-shard' 'Merge backend coverage profiles' 'go run ./cmd/test-shard merge' 'coverage-app-2.out' 'name: backend-coverage'; do
  if ! grep -Fq "$required" <<< "$master_coverage_contract"; then
    echo "Backend CI must merge and publish coverage from all shards ($required)." >&2
    exit 1
  fi
done
if ! grep -Fq 'name: Download backend coverage shard artifacts' <<< "$master_coverage_contract" || \
   ! grep -Fq 'archive_download_url' <<< "$master_coverage_contract" || \
   ! grep -Fq 'actions/runs/$env:GITHUB_RUN_ID/artifacts?per_page=100' <<< "$master_coverage_contract" || \
   grep -Fq 'actions/download-artifact@' <<< "$master_coverage_contract"; then
  echo "Backend coverage artifacts must be fetched through the GitHub REST API without an unapproved action." >&2
  exit 1
fi
grep -Fq 'RUN --mount=type=cache,target=/root/.npm \' frontend/Dockerfile || {
  echo "The frontend npm dependency install must retain its BuildKit cache mount." >&2
  exit 1
}
if [ "$(grep -Fc 'bash deploy/scripts/ensure-docker-buildx.sh' .github/workflows/pipeline.yml)" -lt 2 ]; then
  echo "Both production deployment jobs must ensure Docker Buildx before building images." >&2
  exit 1
fi
maintenance=$(cat .github/workflows/docker-runner-maintenance.yml)
for required in "cron: '17 4 * * *'" 'runs-on: [self-hosted, Windows, tests]' 'stovo-team/stovo-toolchain/actions/kiri-maintenance@f6c58547008f3346abce6982a83f5eac4ed99836' "forge-cache-limit-gb: '20'" 'docker-stale-after: 24h'; do
  if ! grep -Fq "$required" <<< "$maintenance"; then
    echo "Daily runner maintenance must reclaim Docker and Kiri data as configured ($required)." >&2
    exit 1
  fi
done
if grep -Eq 'docker (volume|system|network) prune' <<< "$maintenance"; then
  echo "Scheduled Docker runner maintenance must not remove volumes, all system data, or networks." >&2
  exit 1
fi
buildx_deploy_contract=$(sed -n '/- name: Build and publish multi-arch container images/,/^      - name:/p' .github/workflows/pipeline.yml | sed '$d')
if ! grep -Fq 'builder_name="ghcr-builder-${GITHUB_RUN_ID}-${GITHUB_RUN_ATTEMPT}"' <<< "$buildx_deploy_contract" || \
  ! grep -Fq 'trap cleanup_builder EXIT' <<< "$buildx_deploy_contract" || \
  ! grep -Fq 'docker buildx rm --force "$builder_name"' <<< "$buildx_deploy_contract" || \
  grep -Fq 'docker buildx prune' <<< "$buildx_deploy_contract" || \
  grep -Fq 'docker container prune' <<< "$buildx_deploy_contract"; then
  echo "Production Buildx must use and remove a run-scoped builder rather than pruning shared Docker resources." >&2
  exit 1
fi
bash deploy/scripts/ensure-docker-buildx.test.sh
kiri_arm64_setup=$(sed -n '/- name: Set up ARM64 emulation in Kiri/,/^      - name:/p' .github/workflows/pipeline.yml | sed '$d')
if ! grep -Fq 'STOVO_KIRI_WIN_CLI' <<< "$kiri_arm64_setup" || \
  ! grep -Fq 'Get-Process -Name' <<< "$kiri_arm64_setup" || \
  ! grep -Fq '$env:STOVO_KIRI_CLI ps' <<< "$kiri_arm64_setup" || \
  ! grep -Fq 'tonistiigi/binfmt --install arm64' <<< "$kiri_arm64_setup"; then
  echo "Kiri ARM64 setup must start kiri-win when present and wait for the Kiri Docker API before registering binfmt." >&2
  exit 1
fi

awk '
  /docker_with_space_recovery\(\)/ { in_recovery = 1; in_command = 0; in_failure_branch = 0 }
  in_recovery && /if "\$@" >"\$deploy_log" 2>&1; then/ { in_command = 1 }
  in_command && /else/ { in_failure_branch = 1; next }
  in_command && in_failure_branch && /deploy_status=\$\?/ { status_captured++ }
  in_recovery && /^            }$/ { in_recovery = 0 }
  END {
    if (status_captured < 2) {
      print "Every Docker deployment wrapper must capture command failures inside its failed-command branch." > "/dev/stderr"
      exit 1
    }
  }
' .github/workflows/pipeline.yml

trusted_pr_workflow=".github/workflows/trusted-pr-tests.yml"
frontend_quick_checks=$(sed -n '/^  frontend_checks:/,/^  frontend_light_tests:/p' "$trusted_pr_workflow")
if ! grep -Fq 'runs-on: ubuntu-24.04' <<< "$frontend_quick_checks"; then
  echo "PR-controlled frontend quick checks must run on an ephemeral GitHub-hosted runner." >&2
  exit 1
fi
if ! grep -Fq 'frontend_ui: ${{ steps.filter.outputs.frontend_ui }}' "$trusted_pr_workflow" || \
   ! grep -Fq -- '--frontend "${{ needs.changes.outputs.frontend_ui }}"' "$trusted_pr_workflow" || \
   ! grep -Fq -- "--allow-missing-visual-evidence \"\${{ contains(github.event.pull_request.labels.*.name, 'visual-evidence-waived') }}\"" "$trusted_pr_workflow" || \
   ! grep -Fq "predicate-quantifier: 'some-with-excludes'" "$trusted_pr_workflow" || \
   ! grep -Fq -- "- 'frontend/src/**'" "$trusted_pr_workflow" || \
   ! grep -Fq -- "- '!frontend/src/**/*.test.*'" "$trusted_pr_workflow" || \
   ! grep -Fq -- "- '!frontend/src/**/*.spec.*'" "$trusted_pr_workflow" || \
   ! grep -Fq -- "- '!frontend/src/**/__tests__/**'" "$trusted_pr_workflow"; then
  echo "Trusted PR descriptions must require screenshots only for visible frontend UI changes." >&2
  exit 1
fi
for workflow in .github/workflows/pipeline.yml "$trusted_pr_workflow"; do
  if [[ "$workflow" == .github/workflows/pipeline.yml ]]; then
    change_contract=$(sed -n '/^  changes:/,/^  frontend_test_shards:/p' "$workflow")
  else
    change_contract=$(sed -n '/^  changes:/,/^  pipeline-contract:/p' "$workflow")
  fi

  if grep -Eq 'solid-boundaries|size_baseline|check-solid-boundaries|pr-size' "$workflow"; then
    echo "Workflow $workflow must not retain PR-size or SOLID boundary gates." >&2
    exit 1
  fi

  frontend_filter=$(awk '
    /^            frontend:$/ { capture = 1; next }
    /^            [[:alnum:]_-]+:$/ && capture { exit }
    capture { print }
  ' <<< "$change_contract")
  backend_filter=$(awk '
    /^            backend:$/ { capture = 1; next }
    /^            [[:alnum:]_-]+:$/ && capture { exit }
    capture { print }
  ' <<< "$change_contract")

  if ! grep -Fq "scripts/run-frontend-test-shard.sh" <<< "$frontend_filter"; then
    echo "Changes to the frontend shard runner must schedule frontend CI in $workflow." >&2
    exit 1
  fi

  for product_filter in "$frontend_filter" "$backend_filter"; do
    if grep -Fq '.github/workflows/pipeline.yml' <<< "$product_filter" ||
       grep -Fq '.github/workflows/trusted-pr-tests.yml' <<< "$product_filter"; then
      echo "Workflow-only changes in $workflow must not schedule product test shards." >&2
      exit 1
    fi
  done
done

if [[ -f .github/workflows/pr-size.yml ]]; then
  echo "PR size policy workflow must be removed." >&2
  exit 1
fi
if [[ -f scripts/check-solid-boundaries.sh || -f scripts/check-solid-boundaries.ps1 ]]; then
  echo "SOLID boundary checker scripts must be removed from CI." >&2
  exit 1
fi
if grep -Fq 'pr-budget.test.mjs' "$trusted_pr_workflow" || [[ -f .github/pr-budget.test.mjs ]]; then
  echo "PR size budget regressions must be removed." >&2
  exit 1
fi
grep -Fq '  pull_request:' "$trusted_pr_workflow" || {
  echo "PR validation must use the unprivileged pull_request event." >&2
  exit 1
}
if grep -Fq '  pull_request_target:' "$trusted_pr_workflow" || grep -Eq '^    runs-on:.*self-hosted' "$trusted_pr_workflow"; then
  echo "PR-controlled code must not run in pull_request_target or on persistent self-hosted runners." >&2
  exit 1
fi
grep -Fq 'persist-credentials: false' "$trusted_pr_workflow" || {
  echo "PR checkout must not persist a write-capable GitHub token." >&2
  exit 1
}
trusted_pr_job_runner() {
  awk -v target="$1" '
    /^  [[:alnum:]_-]+:$/ {
      job = $0
      sub(/^  /, "", job)
      sub(/:$/, "", job)
    }
    job == target && /^    runs-on:/ {
      sub(/^    runs-on:[[:space:]]*/, "")
      print
      exit
    }
  ' "$trusted_pr_workflow"
}
for job in changes pipeline-contract frontend_checks frontend_light_tests frontend_build frontend_test_shards frontend-ci backend_test_shards backend_lint backend-ci; do
  if [[ "$(trusted_pr_job_runner "$job")" != 'ubuntu-24.04' ]]; then
    echo "PR-controlled job $job must run on an ephemeral GitHub-hosted Ubuntu runner." >&2
    exit 1
  fi
done
if grep -Fq 'author_association' "$trusted_pr_workflow"; then
  echo "PR runner selection must not rely on author association." >&2
  exit 1
fi
trusted_backend_shards_contract=$(sed -n '/^  backend_test_shards:/,/^  [[:alnum:]_-][[:alnum:]_-]*:/p' "$trusted_pr_workflow")
for required in 'Start shared test services on Windows runner' 'Start shared test services on hosted Linux runner' 'backend-test-services.ps1 -Action Start' 'Stop shared backend test containers' 'always()'; do
  if ! grep -Fq "$required" <<< "$trusted_backend_shards_contract"; then echo "Trusted PR backend shards must start and clean services on the same runner ($required)." >&2; exit 1; fi
done
trusted_linux_backend_services=$(sed -n '/^      - name: Start shared test services on hosted Linux runner/,/^      - name:/p' <<< "$trusted_backend_shards_contract")
if ! grep -Fq 'shell: bash' <<< "$trusted_linux_backend_services" || ! grep -Fq 'docker run --detach --name "$postgres_container"' <<< "$trusted_linux_backend_services"; then
  echo "Trusted PR Linux backend services must use Bash available on hosted Linux runners." >&2
  exit 1
fi
trusted_linux_backend_cleanup=$(sed -n '/^      - name: Stop shared backend test containers on Linux runner/,/^      - name:/p' <<< "$trusted_backend_shards_contract")
if ! grep -Fq 'if: always() && runner.os == '\''Linux'\''' <<< "$trusted_linux_backend_cleanup" || ! grep -Fq 'shell: bash' <<< "$trusted_linux_backend_cleanup"; then
  echo "Trusted PR Linux backend service cleanup must use Bash and run even after failure." >&2
  exit 1
fi
if grep -Fq 'Verify shared backend test service host' <<< "$trusted_backend_shards_contract" || grep -Eq '^    strategy:|matrix\.shard' <<< "$trusted_backend_shards_contract"; then echo "Trusted PR backend services and shards must stay in one non-matrix job." >&2; exit 1; fi

grep -Fq 'run: bash .github/workflows/pipeline.test.sh' "$trusted_pr_workflow" || {
  echo "Trusted PR checks must run pipeline.test.sh before merge." >&2
  exit 1
}

frontend_ci_contract=$(sed -n '/^  frontend_test_shards:/,/^  frontend-ci:/p' "$trusted_pr_workflow")
for required in 'cache: npm' '.github/workflows/frontend-dependencies.mjs restore' "VITEST_MAX_WORKERS: '1'" 'timeout-minutes: 25' 'fail-fast: true' 'max-parallel: 2' 'shard: [1, 2]' 'needs.frontend_light_tests.result == '\''success'\''' 'needs.frontend_build.result == '\''success'\''' 'run: bash ../scripts/run-frontend-test-shard.sh ${{ matrix.shard }}'; do
  if ! grep -Fq "$required" <<< "$frontend_ci_contract"; then
    echo "Trusted PR frontend checks must support both hosted Linux and the self-hosted Windows e2e runner ($required)." >&2
    exit 1
  fi
done
frontend_build_contract=$(sed -n '/^  frontend_build:/,/^  frontend_test_shards:/p' "$trusted_pr_workflow")
for required in 'needs: [changes, pipeline-contract, frontend_checks, frontend_light_tests]' 'cache: npm' 'working-directory: frontend' 'run: npm ci' 'run: npm run build'; do
  if ! grep -Fq "$required" <<< "$frontend_build_contract"; then
    echo "Trusted PR frontend build must complete before the heavy shards ($required)." >&2
    exit 1
  fi
done
frontend_light_contract=$(sed -n '/^  frontend_light_tests:/,/^  frontend_test_shards:/p' "$trusted_pr_workflow")
for required in 'needs: [changes, pipeline-contract, frontend_checks]' '.github/workflows/frontend-dependencies.mjs restore' "VITEST_MAX_WORKERS: '4'" 'FRONTEND_DEPENDENCY_CACHE_WRITE: '\''false'\''' 'run: bash ../scripts/run-frontend-light-tests.sh'; do
  if ! grep -Fq "$required" <<< "$frontend_light_contract"; then
    echo "Trusted PR light tests must use four workers and a read-only runner-local cache ($required)." >&2
    exit 1
  fi
done
if grep -Fq 'npm cache clean --force' <<< "$frontend_ci_contract"; then
  echo "Trusted PR frontend CI must not clear the shared runner-local npm cache before installing dependencies." >&2
  exit 1
fi

trusted_backend_aggregate=$(sed -n '/^  backend-ci:/,/^  [[:alnum:]_-][[:alnum:]_-]*:/p' "$trusted_pr_workflow")
if ! grep -Fq 'needs: [changes, backend_test_shards, backend_lint]' <<< "$trusted_backend_aggregate"; then
  echo "Trusted PR backend CI must be eligible independently of Frontend CI because it uses a separate runner pool." >&2
  exit 1
fi
if ! grep -Fq '!cancelled()' <<< "$trusted_backend_aggregate"; then
  echo "Trusted PR backend CI must still run when Frontend CI is skipped for backend-only changes." >&2
  exit 1
fi
trusted_backend_guard=$(sed -n '/^      - name: Require successful backend test shards/,/^      - name: Aggregate successful backend shards/p' <<< "$trusted_backend_aggregate")
if ! grep -Fq '          fi' <<< "$trusted_backend_guard" || grep -Fq '          }' <<< "$trusted_backend_guard"; then
  echo "Trusted PR Backend CI guard must use Bash syntax on Ubuntu." >&2
  exit 1
fi

trusted_pr_backend_shards=$(sed -n '/^  backend_test_shards:/,/^  backend-ci:/p' "$trusted_pr_workflow")
for required in 'Ensure Git Bash is available on Windows' 'shell: bash'; do
  if ! grep -Fq "$required" <<< "$trusted_pr_backend_shards"; then
    echo "Trusted PR backend CI test shards must run with Git Bash on Windows ($required)." >&2
    exit 1
  fi
done

trusted_pr_backend_lint=$(sed -n '/^  backend_lint:/,/^  backend-ci:/p' "$trusted_pr_workflow")
for required in 'Ensure Git Bash is available on Windows' "if: runner.os == 'Windows'"; do
  if ! grep -Fq "$required" <<< "$trusted_pr_backend_lint"; then
    echo "Trusted PR backend lint must ensure Git Bash is available on Windows ($required)." >&2
    exit 1
  fi
done

lint_config="backend/.golangci.yml"
if [[ ! -f "$lint_config" ]]; then
  echo "Missing pinned golangci-lint configuration at $lint_config" >&2
  exit 1
fi

grep -Eq '^version:[[:space:]]+"2"$' "$lint_config" || {
  echo "golangci-lint configuration must use the v2 schema." >&2
  exit 1
}
grep -Eq 'generated:[[:space:]]+strict' "$lint_config" || {
  echo "Generated Ent code must be excluded using generated-file detection." >&2
  exit 1
}
if grep -Eq '^[[:space:]]*-[[:space:]]+ent/' "$lint_config"; then
  echo "The full ent/ tree must stay linted so handwritten Ent schemas remain covered." >&2
  exit 1
fi
if [[ ! -d backend/ent/schema ]]; then
  echo "Expected handwritten Ent schemas to remain part of the backend source tree." >&2
  exit 1
fi
grep -Eq '^// Code generated .* DO NOT EDIT\.$' backend/ent/user.go || {
  echo "Generated Ent output must retain the marker recognized by strict generated-file detection." >&2
  exit 1
}
grep -Eq 'golangci-lint-action@v9|golangci-lint-action@[[:xdigit:]]{40}[[:space:]]+# v9' .github/workflows/pipeline.yml || {
  echo "Backend CI must use golangci-lint action v9." >&2
  exit 1
}
backend_workflow_contract=$(sed -n '/^  backend_lint:/,/^  [[:alnum:]_-][[:alnum:]_-]*:/p' .github/workflows/pipeline.yml)
for required in 'version: v2.14.0' 'install-mode: none' 'skip-cache: true' 'GOLANGCI_LINT_CACHE'; do
  if ! grep -Fq "$required" <<< "$backend_workflow_contract"; then
    echo "Backend CI must run the pinned golangci-lint binary with lint caching enabled ($required)." >&2
    exit 1
  fi
done
for workflow in .github/workflows/pipeline.yml .github/workflows/trusted-pr-tests.yml; do
  workflow_backend_contract=$(sed -n '/^  backend_lint:/,/^  [[:alnum:]_-][[:alnum:]_-]*:/p' "$workflow")
  if ! grep -Eq 'uses: actions/cache@(0057852bfaa89a56745cba8c7296529d2fc39830|55cc8345863c7cc4c66a329aec7e433d2d1c52a9)' <<< "$workflow_backend_contract"; then
    echo "Backend CI in $workflow must use the pinned actions/cache action." >&2
    exit 1
  fi
  for required in 'golangci-lint-${{ runner.os }}-${{ runner.arch }}-v2.14.0' 'golangci-lint-$version-windows-amd64.zip' 'Expand-Archive -LiteralPath $archivePath' 'golangci-lint.exe' 'Add-Content -Path $env:GITHUB_PATH' 'install-mode: none' 'skip-cache: true' 'GOLANGCI_LINT_CACHE'; do
    if ! grep -Fq "$required" <<< "$workflow_backend_contract"; then
      echo "Backend CI in $workflow must download and cache a named Windows golangci-lint archive before invoking the action ($required)." >&2
      exit 1
    fi
  done
  if grep -Fq 'install-mode: binary' <<< "$workflow_backend_contract"; then
    echo "Backend CI in $workflow must not use the action's extensionless Windows ZIP extraction path." >&2
    exit 1
  fi
  if [[ "$workflow" == .github/workflows/trusted-pr-tests.yml ]]; then
    for required in "Install golangci-lint binary on Linux" "if: runner.os == 'Linux'" 'linux-amd64.tar.gz' 'GITHUB_PATH' 'Configure Linux golangci-lint cache'; do
      if ! grep -Fq "$required" <<< "$workflow_backend_contract"; then
        echo "Fork PR backend lint must install the pinned Linux golangci-lint binary ($required)." >&2
        exit 1
      fi
    done
  fi
done
grep -Fq 'GOLANGCI_LINT_VERSION := v2.14.0' backend/Makefile || {
  echo "The local installation instructions must use the CI golangci-lint version." >&2
  exit 1
}
grep -Fq 'verify: true' .github/workflows/pipeline.yml || {
  echo "Backend CI must verify the golangci-lint configuration." >&2
  exit 1
}
grep -Fq 'golangci-lint run --config .golangci.yml ./...' backend/Makefile || {
  echo "The backend Makefile must provide the documented local lint command." >&2
  exit 1
}
grep -Fq 'golangci-lint config verify --config .golangci.yml' backend/Makefile || {
  echo "The backend Makefile must provide config validation locally." >&2
  exit 1
}

caddy_watchdog_contract=$(cat .github/workflows/caddy-watchdog.yml)
for required in 'runs-on: [self-hosted, Windows]' 'name: Prefer Git for Windows Bash over the WSL shim' 'shell: powershell' 'Get-Command git.exe' 'bin\bash.exe' 'Add-Content -Path $env:GITHUB_PATH'; do
  if ! grep -Fq "$required" <<< "$caddy_watchdog_contract"; then
    echo "The Caddy watchdog must select Git for Windows Bash before running its SSH action ($required)." >&2
    exit 1
  fi
done
if ! awk '/name: Prefer Git for Windows Bash over the WSL shim/ { setup = NR } /uses: appleboy\/ssh-action@/ { ssh = NR } END { exit !(setup > 0 && ssh > setup) }' <<< "$caddy_watchdog_contract"; then
  echo "The Caddy watchdog must prepare Git Bash before the SSH action." >&2
  exit 1
fi

backend_workflow_contract=$(sed -n '/^  backend_test_shards:/,/^  [[:alnum:]_-][[:alnum:]_-]*:/p' .github/workflows/pipeline.yml)
for workflow in .github/workflows/pipeline.yml .github/workflows/trusted-pr-tests.yml; do
  shard_contract=$(sed -n '/^  backend_test_shards:/,/^  [[:alnum:]_-][[:alnum:]_-]*:/p' "$workflow")
  if ! grep -Fq 'backend-test-services.ps1 -Action Start' <<< "$shard_contract" || ! grep -Fq 'Stop shared backend test containers' <<< "$shard_contract" || ! grep -Fq 'if: always()' <<< "$shard_contract" || ! grep -Fq 'Invoke-Docker rm -f -v $postgresContainer $redisContainer' .github/workflows/backend-test-services.ps1 || grep -Eq 'docker (container|buildx|system|builder) prune' <<< "$shard_contract"; then
    echo "Backend workflow $workflow must clean up run-scoped services in the same job that starts them." >&2; exit 1
  fi
  if grep -Fq 'machine_name' "$workflow" || grep -Fq 'Verify shared backend test service host' <<< "$shard_contract"; then
    echo "Backend workflow $workflow must not depend on runner matching across jobs." >&2; exit 1
  fi
done
for required in 'runs-on: [self-hosted, tests, Windows]' 'family_messenger_test_shard_${shard}' '127.0.0.1:${REDIS_PORT}/${shard}' 'BACKEND_TEST_WITH_COVERAGE'; do
  if ! grep -Fq -- "$required" <<< "$backend_workflow_contract" && ! grep -Fq -- "$required" .github/workflows/backend-test-shards.sh; then
    echo "Master backend shards must share local services and use isolated stores ($required)." >&2; exit 1
  fi
done

docs_workflow_contract=$(sed -n '/^  docs-and-deployment:/,/^  [[:alnum:]_-][[:alnum:]_-]*:/p' .github/workflows/docs-validation.yml)
docs_runner=$(grep 'runs-on:' <<< "$docs_workflow_contract")
if [[ "$docs_runner" != '    runs-on: ubuntu-24.04' ]]; then
  echo "Docs pull_request validation must use a static GitHub-hosted runner because forks can edit this workflow." >&2
  exit 1
fi

# Every platform bootstrap must be guarded so community PRs can run on hosted Linux.
for step in 'Detect available shell' 'Install Helm on Windows runner' 'Install kubeconform on Windows runner' 'Ensure Docker Compose CLI plugin is available'; do
  if ! awk -v step="$step" '$0 == "      - name: " step {getline; if ($0 == "        if: runner.os == \047Windows\047") found=1} END {exit !found}' <<< "$docs_workflow_contract"; then
    echo "Docs Windows setup must be guarded by runner.os ($step)." >&2
    exit 1
  fi
done
for required in 'Get-Command git.exe' 'bin\bash.exe' 'helm-$version-windows-amd64.zip' 'kubeconform-windows-amd64.zip' 'kubeconform-$version-linux-amd64.tar.gz' 'https://github.com/yannh/kubeconform/releases/download/$version/kubeconform-linux-amd64.tar.gz' 'sha256sum --check' 'docker-compose-windows-x86_64.exe' "if: runner.os == 'Linux'" 'docker-compose-linux-x86_64' 'run: node --test .github/docs-validation.test.mjs' '-strict -summary -kubernetes-version 1.30.0 -'; do
  if ! grep -Fq -- "$required" <<< "$docs_workflow_contract"; then
    echo "Docs validation must preserve both platform setup and real checks ($required)." >&2
    exit 1
  fi
done

if [[ -f .github/workflows/codeql.yml ]]; then
  codeql_workflow_contract=$(sed -n '/^  analyze:/,/^  [[:alnum:]_-][[:alnum:]_-]*:/p' .github/workflows/codeql.yml)
  for required in 'runs-on: ubuntu-24.04' 'max-parallel: 1'; do
    if ! grep -Fq "$required" <<< "$codeql_workflow_contract"; then
      echo "CodeQL must run serially on the Windows tests runner ($required)." >&2
      exit 1
    fi
  done
  if grep -Fq 'author_association' <<< "$codeql_workflow_contract"; then
    echo "CodeQL fork routing must use repository identity, not author association." >&2
    exit 1
  fi
fi

frontend_workflow_contract=$(sed -n '/^  frontend-ci:/,/^  backend_test_shards:/p' .github/workflows/pipeline.yml)
if grep -Fq 'check-solid-boundaries.sh' <<< "$frontend_workflow_contract"; then
  echo "Frontend CI must not invoke SOLID boundary checks." >&2
  exit 1
fi
for deployment in deploy-frontend-web deploy-backend-web; do
  deployment_contract=$(sed -n "/^  ${deployment}:/,/^  [[:alnum:]_-][[:alnum:]_-]*:/p" .github/workflows/pipeline.yml)
  if ! grep -Fq 'runs-on: [self-hosted, tests, Windows]' <<< "$deployment_contract"; then
    echo "$deployment must target the Windows tests runners." >&2
    exit 1
  fi
  if grep -Fq 'uses: appleboy/ssh-action@' <<< "$deployment_contract"; then
    echo "$deployment must not use the SSH action that requests a nonexistent extensionless Windows binary." >&2
    exit 1
  fi
  if ! grep -Fq 'ssh -i "$key_file"' <<< "$deployment_contract" ||
     ! grep -Fq "'bash -s'" <<< "$deployment_contract" ||
     ! grep -Fq 'StrictHostKeyChecking=accept-new' <<< "$deployment_contract" ||
     ! grep -Fq 'chmod 600 "$key_file"' <<< "$deployment_contract" ||
     ! grep -Fq "Join-Path \$gitRoot 'usr\\bin\\ssh.exe'" <<< "$deployment_contract" ||
     ! grep -Fq 'Add-Content -Path $env:GITHUB_PATH -Value (Split-Path $ssh -Parent)' <<< "$deployment_contract" ||
     ! grep -Fq 'shell: bash' <<< "$deployment_contract"; then
    echo "$deployment must use Git for Windows OpenSSH to stream its remote Bash script with a protected key file and host-key checking." >&2
    exit 1
  fi
  if ! awk '/^    env:$/ { getline; if ($0 == "      SSH_CLIENT_OS: windows") found = 1 } END { exit !found }' <<< "$deployment_contract"; then
    echo "$deployment must expose the Windows SSH platform override at job scope." >&2
    exit 1
  fi
done
for workflow in .github/workflows/pipeline.yml .github/workflows/trusted-pr-tests.yml; do
  shard_contract=$(sed -n '/^  backend_test_shards:/,/^  [[:alnum:]_-][[:alnum:]_-]*:/p' "$workflow")
  for required in 'POSTGRES_PORT=$($postgresPortMatch.Groups[1].Value)' 'REDIS_PORT=$($redisPortMatch.Groups[1].Value)' 'createdb -U family_user' '--publish 127.0.0.1::5432' '--publish 127.0.0.1::6379'; do
    if ! grep -Fq -- "$required" .github/workflows/backend-test-services.ps1 && ! grep -Fq -- "$required" <<< "$shard_contract"; then echo "Backend CI in $workflow must publish dynamic service ports and create shard databases ($required)." >&2; exit 1; fi
  done
  if grep -Fq -- '--publish 5432:5432' <<< "$shard_contract" || grep -Fq -- '--publish 6379:6379' <<< "$shard_contract"; then echo "Backend CI in $workflow must not bind fixed service ports." >&2; exit 1; fi
done

backend_ci_contract=$(sed -n '/^  backend_test_shards:/,/^  [[:alnum:]_-][[:alnum:]_-]*:/p' .github/workflows/pipeline.yml)
for required in 'POSTGRES_TEST_CONTAINER: stovo-test-postgres-${{ github.run_id }}-${{ github.run_attempt }}' '--network "container:$POSTGRES_TEST_CONTAINER"' 'ATLAS_DATABASE_URL: postgres://family_user:family_password@127.0.0.1:5432/'; do
  if ! grep -Fq -- "$required" <<< "$backend_ci_contract"; then
    echo "Master backend CI must run Atlas in the PostgreSQL container network namespace ($required)." >&2
    exit 1
  fi
done

# Shared Windows runners can execute multiple jobs under one account. Keep Git
# checkout configuration process-scoped, and make Docker CLI stderr harmless
# while still checking each command's exit code.
if grep -Fq 'git config --global core.longpaths true' .github/workflows/pipeline.yml .github/workflows/trusted-pr-tests.yml; then
  echo "Windows checkouts must not race while writing the shared global Git config." >&2
  exit 1
fi
for workflow in .github/workflows/pipeline.yml .github/workflows/trusted-pr-tests.yml; do
  if ! grep -Eq 'GIT_CONFIG_KEY_[012]: core\.longpaths' "$workflow" || ! grep -Eq "GIT_CONFIG_VALUE_[012]: 'true'" "$workflow"; then
    echo "Windows checkout configuration in $workflow must enable core.longpaths through the environment." >&2
    exit 1
  fi
  if ! grep -Fq 'args: --timeout=30m' "$workflow"; then
    echo "Backend lint in $workflow must allow slow Windows package loading to complete." >&2
    exit 1
  fi
done
if ! grep -Fq 'function Invoke-Docker' .github/workflows/backend-test-services.ps1 ||
   ! grep -Fq '$ErrorActionPreference = '\''Continue'\''' .github/workflows/backend-test-services.ps1 ||
   grep -Eq '^[[:space:]]*docker ' .github/workflows/backend-test-services.ps1; then
  echo "Backend test services must isolate Docker stderr and check native command exit codes." >&2
  exit 1
fi
docker_preflight_line=$(grep -nF 'Invoke-Docker info --format' .github/workflows/backend-test-services.ps1 | head -n1 | cut -d: -f1)
docker_start_line=$(grep -nF 'Invoke-Docker desktop start --detach' .github/workflows/backend-test-services.ps1 | head -n1 | cut -d: -f1)
if [[ -z "$docker_preflight_line" || -z "$docker_start_line" || "$docker_preflight_line" -ge "$docker_start_line" ]]; then
  echo "Backend test services must probe an already-running Docker engine before requiring Docker Desktop." >&2
  exit 1
fi
if ! grep -Fq 'kiri-win.exe' .github/workflows/backend-test-services.ps1 ||
   ! grep -Fq 'engine start' .github/workflows/backend-test-services.ps1; then
  echo "Backend test services must support starting Kiri and its Windows Docker API bridge." >&2
  exit 1
fi
for required in 'migration_dir="$(cygpath -w "$PWD/migrations")"' 'source=$migration_dir,target=/migrations,readonly' '--mount "$migration_mount"'; do
  if ! grep -Fq -- "$required" <<< "$backend_ci_contract"; then
    echo "Master backend CI must mount migrations using a Windows-native Docker source path ($required)." >&2
    exit 1
  fi
done
