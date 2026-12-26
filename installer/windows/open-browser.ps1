# Opens Storyloom in the browser once it answers. Started by Storyloom.cmd.
$port = 3000
try { $p = (Get-Content (Join-Path $PSScriptRoot '..\config.json') -Raw -Encoding UTF8 | ConvertFrom-Json).port; if ($p) { $port = [int]$p } } catch {}
for ($i = 0; $i -lt 60; $i++) {
  try { Invoke-WebRequest -Uri "http://localhost:$port" -UseBasicParsing -TimeoutSec 2 | Out-Null; Start-Process "http://localhost:$port"; break } catch { Start-Sleep -Seconds 1 }
}
