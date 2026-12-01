$ErrorActionPreference = 'Stop'
$buildScript = Join-Path (Get-Location) '.stovo-toolchain/actions/kiri-build/build.ps1'
$temp = Join-Path ([IO.Path]::GetTempPath()) "kiri-action-test-$PID"
New-Item -ItemType Directory -Path $temp -Force | Out-Null
try {
  if (-not (Test-Path -LiteralPath $buildScript)) {
    $checkout = Join-Path $temp 'toolchain'
    git init -q $checkout
    if ($LASTEXITCODE -ne 0) { throw 'Could not initialize toolchain checkout.' }
    git -C $checkout fetch -q --depth=1 https://github.com/stovo-team/stovo-toolchain.git 242dab326ac074896d5947d8f5aad8f3a7b5b24b
    if ($LASTEXITCODE -ne 0) { throw 'Could not fetch pinned toolchain.' }
    git -C $checkout checkout -q --detach FETCH_HEAD
    if ($LASTEXITCODE -ne 0) { throw 'Could not check out pinned toolchain.' }
    $buildScript = Join-Path $checkout 'actions/kiri-build/build.ps1'
  }
  $fake = Join-Path $temp 'forge.cmd'
  $capture = Join-Path $temp 'arguments.txt'
  $env:KIRI_TEST_CAPTURE = $capture
  $env:KIRI_TEST_WSLENV = Join-Path $temp 'wslenv.txt'
  Set-Content -LiteralPath $fake -Encoding ascii -Value '@echo off', 'echo %* > "%KIRI_TEST_CAPTURE%"', 'echo %WSLENV% > "%KIRI_TEST_WSLENV%"', 'echo build progress 1>&2', 'exit /b %KIRI_TEST_EXIT%'
  $env:STOVO_KIRI_CLI = $fake
  $env:STOVO_KFG_CLI = $fake
  $env:DOCKER_CONFIG = $temp
  $env:RUNNER_TEMP = $temp
  $env:WSLENV = 'EXAMPLE/u:docker_config:OTHER/p'
  $env:BUILD_CONTEXT = './backend'
  $env:BUILD_DOCKERFILE = 'backend/Dockerfile'
  $env:BUILD_PLATFORMS = 'linux/amd64,linux/arm64'
  $env:BUILD_TAGS = 'ghcr.io/stovo-team/stovo-backend:latest'
  $env:BUILD_LABELS = 'org.opencontainers.image.revision=0123456789abcdef0123456789abcdef01234567'
  foreach ($mode in @('kfg', 'kiri')) {
    $env:STOVO_FORGE_MODE = $mode
    $env:KIRI_TEST_EXIT = '0'
    $ErrorActionPreference = 'Continue'
    & powershell.exe -NoProfile -NonInteractive -File $buildScript
    $code = $LASTEXITCODE
    $ErrorActionPreference = 'Stop'
    if ($code -ne 0) { throw "Forge failed for $mode." }
    $forwarded = (Get-Content -LiteralPath $env:KIRI_TEST_WSLENV -Raw).Trim()
    if ($forwarded -cne 'EXAMPLE/u:OTHER/p:DOCKER_CONFIG/p') { throw "Incorrect WSLENV: $forwarded" }
    $actual = (Get-Content -LiteralPath $capture -Raw).Trim()
    $prefix = if ($mode -eq 'kfg') { 'build' } else { 'forge build' }
    $expected = "$prefix --standalone --platform linux/amd64,linux/arm64 --file backend/Dockerfile --label $env:BUILD_LABELS --tag $env:BUILD_TAGS --push ./backend"
    if ($actual -cne $expected) { throw "Incorrect arguments for $mode`: $actual" }
  }
  $env:KIRI_TEST_EXIT = '7'
  $ErrorActionPreference = 'Continue'
  & powershell.exe -NoProfile -NonInteractive -File $buildScript
  $code = $LASTEXITCODE
  $ErrorActionPreference = 'Stop'
  if ($code -eq 0) { throw 'A failing Forge process must fail the build.' }
} finally { Remove-Item -LiteralPath $temp -Recurse -Force -ErrorAction SilentlyContinue }
