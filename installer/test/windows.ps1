# Tests the Windows installer on a throwaway PC (GitHub Actions):  windows.ps1 dist\Storyloom-<version>-Windows.exe
# It replaces %USERPROFILE%\Storyloom, so it refuses to run anywhere else.
param([string]$Exe)
if ($env:GITHUB_ACTIONS -ne 'true') { throw 'Only for GitHub Actions: this replaces your Storyloom folder.' }
$Exe = (Resolve-Path $Exe).Path; $Repo = (Get-Location).Path
$S = Join-Path $env:USERPROFILE 'Storyloom'; $script:fails = 0
$Version = [regex]::Match((git show origin/main:package.json | Out-String), '"version": "([\d.]+)"').Groups[1].Value
function Check($name, $ok) { if ($ok) { "ok    $name" } else { "FAIL  $name"; $script:fails++ } }
function Install($log, $dir) {
  $a = @('/VERYSILENT', '/SUPPRESSMSGBOXES', '/NORESTART', "/LOG=$log"); if ($dir) { $a += "/DIR=`"$dir`"" }
  (Start-Process $Exe -ArgumentList $a -Wait -PassThru).ExitCode
}
function Up($port) {
  $why = ''
  for ($i = 0; $i -lt 20; $i++) {
    try { if ((Invoke-WebRequest "http://127.0.0.1:$port" -UseBasicParsing -TimeoutSec 5).Content -match 'Storyloom') { return $true } } catch { $why = $_.Exception.Message }
    Start-Sleep 1
  }
  Write-Host "      last answer: $why"; netstat -ano | Select-String ":$port " | Out-Host
  return $false
}
function Mine { (Get-FileHash "$S\config.json", "$S\vault\Storyloom\story.md", "$S\notes.txt").Hash -join ' ' }
function Stop-Storyloom { Get-Process node -ErrorAction SilentlyContinue | Where-Object { $_.Path -like '*\runtime\node.exe' } | Stop-Process -Force; Start-Sleep 2 }
function User-Path { [string][Environment]::GetEnvironmentVariable('Path', 'User') }

'--- update an old Storyloom'
New-Item -ItemType Directory -Force "$S\vault\Storyloom" | Out-Null
git archive -o "$env:TEMP\old.zip" 048dee8; Expand-Archive "$env:TEMP\old.zip" $S -Force
Set-Content "$S\vault\Storyloom\story.md" 'my story'; Set-Content "$S\notes.txt" 'mine'; Add-Content "$S\server.js" '// my edit'
[IO.File]::WriteAllText("$S\config.json", (@{ vaultPath = "$S\vault"; port = 3977; accessKey = 'abc123'; ai = @{ backend = 'demo' } } | ConvertTo-Json))
$before = Mine; $pathBefore = User-Path
Check 'installs over v22' ((Install "$env:TEMP\1.log") -eq 0)
Check 'settings and stories are unchanged' ($before -eq (Mine))
Check "program is $Version" ((Get-Content "$S\package.json" -Raw) -match "`"version`": `"$Version`"")
Check 'the old program files are kept' ([bool](Select-String 'my edit' "$S\.storyloom-update-backup\installer-*\server.js"))
Check 'the desktop and Start menu have Storyloom' ((Test-Path (Join-Path ([Environment]::GetFolderPath('Desktop')) 'Storyloom.lnk')) -and (Test-Path (Join-Path ([Environment]::GetFolderPath('Programs')) 'Storyloom.lnk')))
Check 'Node.js is on your PATH' ((User-Path) -like "*$S\runtime*")

'--- open Storyloom'
# As on a PC that has no Node.js of its own.
$env:Path = ($env:Path -split ';' | Where-Object { $_ -and -not (Test-Path (Join-Path $_ 'node.exe')) }) -join ';'
Check 'no other Node.js is in the way of the test' (-not (Get-Command node -ErrorAction SilentlyContinue))
Start-Process "$S\Storyloom.cmd" -WorkingDirectory $S
Check 'opening it starts Storyloom' (Up 3977)
Check 'the browser opener reaches it (Windows PowerShell)' ((powershell -NoProfile -ExecutionPolicy Bypass -File "$S\runtime\open-browser.ps1" -Test) -eq "http://localhost:3977")
$t = Measure-Command { $local = powershell -NoProfile -Command "try { (Invoke-WebRequest http://localhost:3977 -UseBasicParsing -TimeoutSec 2).StatusCode } catch { `$_.Exception.Message }" }
"      setup's own check of http://localhost answers: $local ($([int]$t.TotalMilliseconds) ms with startup)"
Check 'it uses the installed Node.js' ([bool](Get-Process node | Where-Object { $_.Path -eq "$S\runtime\node.exe" }))
Stop-Storyloom

'--- a newer copy'
$pkg = Get-Content "$S\package.json" -Raw; Set-Content "$S\package.json" ($pkg -replace '"version": "[\d.]+"', '"version": "999.0.0"')
Check 'will not replace a newer version' (((Install "$env:TEMP\2.log") -ne 0) -and ((Get-Content "$S\package.json" -Raw) -match '999\.0\.0'))
Set-Content "$S\package.json" $pkg

'--- a new PC, in a folder with a space'
$N = Join-Path $env:USERPROFILE 'My Games\Storyloom'
Check 'installs in a new folder' (((Install "$env:TEMP\3.log" $N) -eq 0) -and (Test-Path "$N\server.js"))
$bin = Join-Path $env:TEMP 'bin'; New-Item -ItemType Directory -Force $bin | Out-Null
Set-Content "$bin\ollama.cmd" "@echo off`r`nif `"%1`"==`"list`" echo hermes3:latest  abc  5 GB  now`r`nif `"%1`"==`"list`" echo hermes3:3b  abc  2 GB  now"
$env:Path = "$bin;$env:Path"
$ollama = Start-Process "$N\runtime\node.exe" -ArgumentList "`"$Repo\installer\test\stand-in-ollama.mjs`"" -PassThru -WindowStyle Hidden
Start-Sleep 1
Set-Location $N
$env:Path = "$N\runtime;$env:Path"
$opener = Start-Process powershell -ArgumentList '-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', "`"$N\runtime\open-browser.ps1`"", '-AfterSetup', '-Test' -RedirectStandardOutput "$env:TEMP\opened.txt" -PassThru -WindowStyle Hidden
# The answers: suggested model, no extra models, a vault inside Storyloom (create it), don't start yet, close.
[IO.File]::WriteAllText("$env:TEMP\answers.txt", "`r`nn`r`nn`r`n`r`ny`r`nn`r`n`r`n")
Set-Content "$env:TEMP\first.cmd" "@call `"$N\Storyloom.cmd`" < `"$env:TEMP\answers.txt`" > `"$env:TEMP\setup.txt`" 2>&1"
$first = Start-Process "$env:TEMP\first.cmd" -PassThru -WindowStyle Hidden   # -Wait would also wait for the browser opener
Check 'the first start runs setup to its end' ($first.WaitForExit(60000))
$out = Get-Content "$env:TEMP\setup.txt" -Raw   # the opener still holds this file, and Get-Content can share it
$out
Check 'setup finishes' ($out -match 'All set')
Check 'setup saved the settings' ((Test-Path "$N\config.json") -and ((Get-Content "$N\config.json" -Raw) -match 'hermes3'))
Start-Process "$N\Storyloom.cmd" -WorkingDirectory $N
Check 'Storyloom starts after setup' (Up 3000)
Check 'the browser opens after setup' ($opener.WaitForExit(15000) -and ((Get-Content "$env:TEMP\opened.txt" -Raw) -match 'http://localhost:3000'))
Set-Location $Repo; Stop-Storyloom

'--- uninstall'
$un = Get-ChildItem $N -Filter 'unins*.exe' | Select-Object -First 1
Start-Process $un.FullName -ArgumentList '/VERYSILENT', '/SUPPRESSMSGBOXES' -Wait; Start-Sleep 5
Check 'uninstall removes the program' (-not (Test-Path "$N\server.js") -and -not (Test-Path "$N\runtime\node.exe"))
Check 'uninstall keeps your settings and stories' ((Test-Path "$N\config.json") -and (Test-Path "$N\vault\Storyloom\Worlds"))
Check 'uninstall leaves the rest of your PATH alone' ((User-Path) -notlike "*$N\runtime*")
if ($fails) { "`n$fails checks failed."; Get-Content "$env:TEMP\1.log", "$env:TEMP\3.log" -Tail 25; exit 1 }
"`nAll checks passed."; exit 0
