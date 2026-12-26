# Opens Storyloom in the browser once it answers. Started by Storyloom.cmd.
param([switch]$Test, [switch]$AfterSetup)   # -Test only says what it would open
$here = Split-Path -Parent $PSScriptRoot; $tries = 60
if ($AfterSetup) {
  # Setup can take a while (it downloads a model), and it saves config.json near the end.
  for ($i = 0; $i -lt 3600 -and -not (Test-Path (Join-Path $here 'config.json')); $i++) { Start-Sleep -Seconds 2 }
  $tries = 600
}
$port = 3000
try { $p = (Get-Content (Join-Path $here 'config.json') -Raw -Encoding UTF8 | ConvertFrom-Json).port; if ($p) { $port = [int]$p } } catch {}
for ($i = 0; $i -lt $tries; $i++) {
  # 127.0.0.1 answers at once; Windows can spend seconds trying "localhost" over IPv6 first.
  try { Invoke-WebRequest -Uri "http://127.0.0.1:$port" -UseBasicParsing -TimeoutSec 5 | Out-Null } catch { Start-Sleep -Seconds 1; continue }
  if ($Test) { "http://localhost:$port" } else { Start-Process "http://localhost:$port" }
  break
}
