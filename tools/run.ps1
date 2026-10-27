# Start or stop the whole Guru system (backend API + web) without touching other projects.
#   start.cmd [webPort] [apiPort]     defaults 3000 / 4000, or env GURU_WEB_PORT / GURU_API_PORT
#   stop.cmd                          stops only the processes this script started (pids in .run\)
# If a port is held by something else the script stops and says who holds it: it never kills foreign processes.
param(
  [int]$WebPort = $(if ($env:GURU_WEB_PORT) { [int]$env:GURU_WEB_PORT } else { 3000 }),
  [int]$ApiPort = $(if ($env:GURU_API_PORT) { [int]$env:GURU_API_PORT } else { 4000 }),
  [switch]$Stop, [switch]$NoBrowser
)
$ErrorActionPreference = 'Continue'   # native tools (next, npm) write warnings to stderr: judge them by exit code, not by output
$root = Split-Path -Parent $PSScriptRoot
$run = Join-Path $root '.run'
New-Item -ItemType Directory -Force $run | Out-Null

function Stop-Mine {
  foreach ($n in 'api', 'web') {
    $f = Join-Path $run "$n.pid"
    if (Test-Path $f) {
      $id = [int](Get-Content $f -Raw)
      # /T kills the whole tree (cmd -> npx -> node); a missing pid is fine
      & taskkill.exe /PID $id /T /F 2>$null | Out-Null
      Remove-Item $f -Force
    }
  }
}
function Owner($port) {
  $c = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1
  if (-not $c) { return $null }
  $p = Get-CimInstance Win32_Process -Filter "ProcessId=$($c.OwningProcess)"
  "PID $($c.OwningProcess) $($p.Name) $($p.CommandLine)"
}
function Fail($m) { Write-Host $m -ForegroundColor Red; exit 1 }

Stop-Mine
if ($Stop) { Write-Host 'Stopped.'; exit 0 }

foreach ($x in @(@('web', $WebPort), @('api', $ApiPort))) {
  $o = Owner $x[1]
  if ($o) { Fail "Port $($x[1]) ($($x[0])) is already used by another program:`n  $o`nPick free ports: start.cmd 3100 4100   (or set GURU_WEB_PORT / GURU_API_PORT)" }
}
if (-not (Test-Path (Join-Path $root 'backend\.env'))) { Fail 'backend\.env not found - copy backend\.env.example and fill it in first.' }

Push-Location $root
try {
  if (-not (Test-Path 'backend\node_modules')) { Write-Host 'Installing backend packages...'; & npm --prefix backend install | Out-Null }
  if (-not (Test-Path 'frontend\node_modules')) { Write-Host 'Installing web packages...'; & npm --prefix frontend install | Out-Null }
  Write-Host 'Compiling web scripts...'
  Push-Location frontend; & npx.cmd tsc -p tsconfig.web.json; $tsc = $LASTEXITCODE; Pop-Location; $LASTEXITCODE = $tsc
  if ($LASTEXITCODE) { Fail 'TypeScript compile failed.' }
  & node tools\stamp-version.mjs | Out-Null

  # next build bakes the API address (BACKEND_URL) and the headers into the build: rebuild when the port or next.config.ts changed
  $mark = "$ApiPort|" + (Get-FileHash 'frontend\next.config.ts' -Algorithm SHA1).Hash
  $markFile = 'frontend\.next\guru-build-mark'
  if (-not (Test-Path 'frontend\.next\BUILD_ID') -or -not (Test-Path $markFile) -or ((Get-Content $markFile -Raw).Trim() -ne $mark)) {
    Write-Host "Building web (API http://localhost:$ApiPort)..."
    $env:BACKEND_URL = "http://localhost:$ApiPort"
    Push-Location frontend; & npx.cmd next build; $nb = $LASTEXITCODE; Pop-Location; $LASTEXITCODE = $nb
    if ($LASTEXITCODE) { Fail 'next build failed.' }
    Set-Content -Path $markFile -Value $mark
  }

  # PORT / WEB_PORT reach the backend through the environment (.env does not override them)
  $env:PORT = "$ApiPort"; $env:WEB_PORT = "$WebPort"; $env:BACKEND_URL = "http://localhost:$ApiPort"
  $api = Start-Process -FilePath 'node' -ArgumentList '--env-file=.env', 'src/server.ts' -WorkingDirectory (Join-Path $root 'backend') -WindowStyle Hidden -PassThru -ErrorAction Stop `
    -RedirectStandardOutput (Join-Path $run 'api.out.log') -RedirectStandardError (Join-Path $run 'api.err.log')
  $web = Start-Process -FilePath 'npx.cmd' -ArgumentList 'next', 'start', '-p', $WebPort -WorkingDirectory (Join-Path $root 'frontend') -WindowStyle Hidden -PassThru -ErrorAction Stop `
    -RedirectStandardOutput (Join-Path $run 'web.out.log') -RedirectStandardError (Join-Path $run 'web.err.log')
  Set-Content (Join-Path $run 'api.pid') $api.Id; Set-Content (Join-Path $run 'web.pid') $web.Id

  Write-Host 'Waiting for the system...'
  $ok = $false
  foreach ($i in 1..60) {
    try {
      $h = (Invoke-WebRequest "http://localhost:$ApiPort/api/health" -UseBasicParsing -TimeoutSec 2).Content
      Invoke-WebRequest "http://localhost:$WebPort/" -UseBasicParsing -TimeoutSec 2 | Out-Null
      if ($h -match '"ok":true') { $ok = $true; break }
    } catch { Start-Sleep 1 }
  }
  if (-not $ok) { Fail "Did not start in time. Check logs in $run (api.err.log, web.err.log). Is PostgreSQL running?" }
  Write-Host "Ready: http://localhost:$WebPort   (API http://localhost:$ApiPort, logs: $run)" -ForegroundColor Green
  if (-not $NoBrowser) { Start-Process "http://localhost:$WebPort" }
} finally { Pop-Location }
