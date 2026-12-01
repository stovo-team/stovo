$ErrorActionPreference = 'Stop'
$workflow = Get-Content -LiteralPath '.github/workflows/pipeline.yml' -Raw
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
