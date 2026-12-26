# Opens Storyloom in the browser once it answers. Started by Storyloom.cmd.
param([switch]$Test)   # only says what it would open
$here = Split-Path -Parent $PSScriptRoot
$port = 3000
try { $p = (Get-Content (Join-Path $here 'config.json') -Raw -Encoding UTF8 | ConvertFrom-Json).port; if ($p) { $port = [int]$p } } catch {}
for ($i = 0; $i -lt 60; $i++) {
  # 127.0.0.1 answers at once; Windows can spend seconds trying "localhost" over IPv6 first.
  try { Invoke-WebRequest -Uri "http://127.0.0.1:$port" -UseBasicParsing -TimeoutSec 5 | Out-Null } catch { Start-Sleep -Seconds 1; continue }
  if ($Test) { "http://localhost:$port" } else { Start-Process "http://localhost:$port" }
  break
}
