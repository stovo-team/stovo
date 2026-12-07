param(
  [Parameter(Mandatory = $true)]
  [ValidateSet('Start', 'Stop')]
  [string]$Action
)

$ErrorActionPreference = 'Stop'
$dockerCli = Get-Command docker.exe -ErrorAction SilentlyContinue
if (-not $dockerCli) {
  $dockerCliDirectories = @(
    (Join-Path $env:ProgramFiles 'Docker\Docker\resources\bin'),
    (Join-Path $env:LOCALAPPDATA 'Programs\DockerDesktop\resources\bin')
  )
  $dockerCliDirectory = $dockerCliDirectories | Where-Object { Test-Path (Join-Path $_ 'docker.exe') } | Select-Object -First 1
  if (-not $dockerCliDirectory) {
    throw 'Docker CLI was not found. Install Docker Desktop for the Windows runner account.'
  }
  Add-Content -Path $env:GITHUB_PATH -Value $dockerCliDirectory
  $env:PATH = "$dockerCliDirectory;$env:PATH"
  $dockerCli = Get-Command docker.exe -ErrorAction Stop
}

function Invoke-Docker {
  param([Parameter(Mandatory = $true, ValueFromRemainingArguments = $true)][string[]]$DockerArguments)

  $savedErrorActionPreference = $ErrorActionPreference
  $ErrorActionPreference = 'Continue'
  try {
    & $dockerCli.Source @DockerArguments 2>$null
    $script:dockerExitCode = $LASTEXITCODE
  }
  finally {
    $ErrorActionPreference = $savedErrorActionPreference
  }
}

$suffix = "$env:GITHUB_RUN_ID-$env:GITHUB_RUN_ATTEMPT"
$postgresContainer = "stovo-test-postgres-$suffix"
$redisContainer = "stovo-test-redis-$suffix"
if ($Action -eq 'Stop') {
  Invoke-Docker rm -f -v $postgresContainer $redisContainer | Out-Null
  exit 0
}

$dockerOs = Invoke-Docker info --format '{{.OSType}}'
$dockerInfoExitCode = $script:dockerExitCode
if ($dockerInfoExitCode -ne 0) {
  $kiriSearchRoots = @($env:LOCALAPPDATA, [Environment]::GetFolderPath([Environment+SpecialFolder]::LocalApplicationData)) |
    Where-Object { $_ } | Select-Object -Unique
  $kiriPath = (Get-Command kiri.exe -ErrorAction SilentlyContinue).Source
  foreach ($root in $kiriSearchRoots) {
    $candidate = Join-Path $root 'Kiri\bin\kiri.exe'
    if (-not $kiriPath -and (Test-Path -LiteralPath $candidate)) { $kiriPath = $candidate }
  }
  $kiriUnavailableForSystem = $kiriPath -and [Security.Principal.WindowsIdentity]::GetCurrent().User.Value -eq 'S-1-5-18'
  if ($kiriUnavailableForSystem) {
    $kiriPath = $null
  }

  if ($kiriPath) {
    $kiriBinDir = Split-Path -Parent $kiriPath
    foreach ($bridgeDir in @($kiriBinDir, (Split-Path -Parent $kiriBinDir))) {
      $bridgeCandidate = Join-Path $bridgeDir 'kiri-win.exe'
      if ($bridgeDir -and (Test-Path -LiteralPath $bridgeCandidate)) {
        if (-not (Get-Process -Name 'kiri-win' -ErrorAction SilentlyContinue)) {
          Start-Process -FilePath $bridgeCandidate -WorkingDirectory (Split-Path -Parent $bridgeCandidate)
        }
        break
      }
    }
    & $kiriPath engine start
    if ($LASTEXITCODE -ne 0) { throw 'Could not start the Kiri engine.' }
  } else {
    Invoke-Docker desktop start --detach | Out-Null
    $desktopStartExitCode = $script:dockerExitCode
    if ($desktopStartExitCode -ne 0) {
      $desktopCandidates = @(
        (Join-Path $env:ProgramFiles 'Docker\Docker\Docker Desktop.exe'),
        (Join-Path $env:LOCALAPPDATA 'Programs\DockerDesktop\Docker Desktop.exe')
      )
      $dockerDesktop = $desktopCandidates | Where-Object { Test-Path $_ } | Select-Object -First 1
      if (-not $dockerDesktop) {
        throw 'Docker Desktop was not found and the Docker engine is unavailable. Install Docker Desktop or start the Linux container engine for the Windows runner account.'
      }
      if (-not (Get-Process -Name 'Docker Desktop' -ErrorAction SilentlyContinue)) {
        Start-Process -FilePath $dockerDesktop
      }
    }
  }

  $deadline = (Get-Date).AddMinutes(3)
  do {
    Start-Sleep -Seconds 3
    $dockerOs = Invoke-Docker info --format '{{.OSType}}'
    $dockerInfoExitCode = $script:dockerExitCode
    if ($dockerInfoExitCode -eq 0) { break }
  } while ((Get-Date) -lt $deadline)
  if ($dockerInfoExitCode -ne 0) {
    throw 'Docker Desktop did not start within 3 minutes. Ensure the Windows runner account can access the Docker engine.'
  }
}

if ($dockerOs -ne 'linux') {
  Invoke-Docker desktop engine use linux | Out-Null
  if ($script:dockerExitCode -ne 0) {
    throw 'Could not switch Docker Desktop to Linux containers. Update Docker Desktop to a version with the desktop CLI and allow the runner account to switch engines.'
  }
  $deadline = (Get-Date).AddMinutes(3)
  do {
    Start-Sleep -Seconds 3
    $dockerOs = Invoke-Docker info --format '{{.OSType}}'
    $dockerInfoExitCode = $script:dockerExitCode
    if ($dockerInfoExitCode -eq 0 -and $dockerOs -eq 'linux') { break }
  } while ((Get-Date) -lt $deadline)
  if ($dockerInfoExitCode -ne 0 -or $dockerOs -ne 'linux') {
    throw 'Docker Desktop did not become ready with its Linux container engine within 3 minutes.'
  }
}

Invoke-Docker rm -f -v $postgresContainer $redisContainer | Out-Null

Invoke-Docker run --detach --name $postgresContainer --publish 127.0.0.1::5432 `
  --env POSTGRES_USER=family_user `
  --env POSTGRES_PASSWORD=family_password `
  --env POSTGRES_DB=family_messenger_test `
  --health-cmd 'pg_isready -U family_user -d family_messenger_test' `
  --health-interval 5s --health-timeout 5s --health-retries 10 postgres:16
if ($script:dockerExitCode -ne 0) { throw 'Failed to start the PostgreSQL test container.' }

Invoke-Docker run --detach --name $redisContainer --publish 127.0.0.1::6379 `
  --health-cmd 'redis-cli ping' `
  --health-interval 5s --health-timeout 5s --health-retries 10 redis:7
if ($script:dockerExitCode -ne 0) { throw 'Failed to start the Redis test container.' }

foreach ($container in @($postgresContainer, $redisContainer)) {
  $deadline = (Get-Date).AddMinutes(2)
  do {
    $health = Invoke-Docker inspect --format '{{.State.Health.Status}}' $container
    if ($script:dockerExitCode -eq 0 -and $health -eq 'healthy') { break }
    if ((Get-Date) -ge $deadline) {
      Invoke-Docker logs $container
      throw "Test container '$container' did not become healthy within 2 minutes."
    }
    Start-Sleep -Seconds 2
  } while ($true)
}

foreach ($shard in 0, 1, 2) {
  $database = "family_messenger_test_shard_$shard"
  Invoke-Docker exec $postgresContainer createdb -U family_user $database | Out-Null
  if ($script:dockerExitCode -ne 0) { throw "Failed to create PostgreSQL database '$database'." }
}

$postgresPortBinding = Invoke-Docker port $postgresContainer 5432/tcp
if ($script:dockerExitCode -ne 0) { throw 'Failed to resolve the PostgreSQL host port.' }
$postgresPortMatch = [regex]::Match([string]$postgresPortBinding, ':(\d+)$')
if (-not $postgresPortMatch.Success) { throw "Unexpected PostgreSQL host port binding: $postgresPortBinding" }
$redisPortBinding = Invoke-Docker port $redisContainer 6379/tcp
if ($script:dockerExitCode -ne 0) { throw 'Failed to resolve the Redis host port.' }
$redisPortMatch = [regex]::Match([string]$redisPortBinding, ':(\d+)$')
if (-not $redisPortMatch.Success) { throw "Unexpected Redis host port binding: $redisPortBinding" }

Add-Content -Path $env:GITHUB_ENV -Value "POSTGRES_PORT=$($postgresPortMatch.Groups[1].Value)"
Add-Content -Path $env:GITHUB_ENV -Value "REDIS_PORT=$($redisPortMatch.Groups[1].Value)"
