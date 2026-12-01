$ErrorActionPreference = 'Stop'
$workflow = Get-Content -LiteralPath '.github/workflows/pipeline.yml' -Raw
$wslForwarding = [regex]::Match($workflow, '(?m)^          \$wslEnvEntries = .*\r?\n          \$env:WSLENV = .*$', 'Multiline').Value
if (-not $wslForwarding) { throw 'WSL Docker config forwarding was not found in the workflow.' }
$env:WSLENV = 'EXAMPLE/u:docker_config:OTHER/p'
Invoke-Expression $wslForwarding
if ($env:WSLENV -cne 'EXAMPLE/u:OTHER/p:DOCKER_CONFIG/p') { throw 'WSL Docker config forwarding must preserve other entries and translate the path.' }
$prefixLine = [regex]::Match($workflow, '(?m)^\s*\$prefix = .*$', 'Multiline').Value.Trim()
$function = [regex]::Match($workflow, '(?ms)^          function New-KiriForgeArguments\(.*?^          }').Value
if (-not $prefixLine -or -not $function) { throw 'Forge argument builder was not found in the workflow.' }
$env:COMMIT_SHA = '0123456789abcdef0123456789abcdef01234567'
foreach ($mode in @('kfg', 'kiri')) {
  $env:STOVO_FORGE_MODE = $mode
  Invoke-Expression $prefixLine
  Invoke-Expression $function
  $actual = New-KiriForgeArguments 'backend/Dockerfile' './backend' @('ghcr.io/stovo-team/stovo-backend:latest') -labelRevision
  $expectedPrefix = if ($mode -eq 'kfg') { @('build') } else { @('forge', 'build') }
  $expected = @($expectedPrefix) + @('--standalone', '--platform', 'linux/amd64,linux/arm64', '--file', 'backend/Dockerfile', '--label', "org.opencontainers.image.revision=$env:COMMIT_SHA", '--tag', 'ghcr.io/stovo-team/stovo-backend:latest', '--push', './backend')
  if (($actual.Count -ne $expected.Count) -or (($actual -join "`n") -cne ($expected -join "`n"))) {
    throw "Incorrect argument vector for $mode. Got: $($actual -join ' | ')"
  }
}
Write-Host 'Kiri Forge argument vectors passed for kfg and kiri.'

# Exercise the actual workflow invocation using a native Windows process that
# writes progress to stderr, as Forge does, under the runner's Stop preference.
$invokeFunction = [regex]::Match($workflow, '(?ms)^          function Invoke-KiriForgeBuild\(.*?^          }').Value
if (-not $invokeFunction) { throw 'Forge invocation function was not found in the workflow.' }
function Write-KiriForgeDiagnostics([string[]]$buildArguments) { }
Invoke-Expression $invokeFunction
$forge = "$env:SystemRoot\System32\cmd.exe"
$env:RUNNER_TEMP = [IO.Path]::GetTempPath()
$env:GITHUB_RUN_ID = "forge-test-$PID"
$env:GITHUB_RUN_ATTEMPT = '1'
$testLog = Join-Path $env:RUNNER_TEMP "kiri-forge-build-$env:GITHUB_RUN_ID-$env:GITHUB_RUN_ATTEMPT.log"
try {
  Invoke-KiriForgeBuild @('/d', '/c', 'echo build progress 1>&2 & exit /b 0') | Out-Null
  if ((Get-Content -LiteralPath $testLog -Raw) -notmatch 'build progress') { throw 'Forge stderr was not logged.' }
  if ($ErrorActionPreference -ne 'Stop') { throw 'ErrorActionPreference was not restored.' }
  $failed = $false
  try { Invoke-KiriForgeBuild @('/d', '/c', 'echo build failed 1>&2 & exit /b 7') | Out-Null }
  catch { if ($_.Exception.Message -match 'exit code 7') { $failed = $true } else { throw } }
  if (-not $failed) { throw 'A nonzero Forge exit must fail the build.' }
} finally {
  Remove-Item -LiteralPath $testLog -Force -ErrorAction SilentlyContinue
}
Write-Host 'Kiri Forge stderr and exit-code handling passed.'
