<#
  Storyloom setup for Windows.

  Easiest: double-click setup.bat in this folder.
  Or, in PowerShell from this folder:
      powershell -ExecutionPolicy Bypass -File .\setup.ps1

  What it does, step by step (it explains each step as it goes):
    1. Checks for Node.js 22 or newer, and offers to install it with winget.
    2. Checks for Ollama, offers to install it, and makes sure it's running.
    3. Looks at your graphics card and suggests a storyteller model, then downloads it.
    4. Asks where your stories go: a plain folder, or an Obsidian vault if you use one.
    5. Optional: sets up scene pictures with Locally Uncensored, a free AI app (asks first).
    6. Saves your choices in config.json (keeping any other settings you changed).
    7. Offers a desktop shortcut.
    8. Starts Storyloom and opens it in your browser.

  It's safe to run again: each step checks what's already done and skips it.
  Nothing is installed without asking you first.

  Optional: .\setup.ps1 -Model qwen2.5:14b -VaultPath "D:\Notes\MyVault" -NoStart
#>
param(
  [string]$Model,
  [string]$VaultPath,
  [switch]$NoStart
)

$ErrorActionPreference = 'Stop'
$Here = $PSScriptRoot
if (-not $Here) { $Here = Split-Path -Parent $MyInvocation.MyCommand.Path }
$OllamaUrl = 'http://127.0.0.1:11434'

function Say($text) { Write-Host $text }
function Step($n, $text) { Write-Host ''; Write-Host "[$n/8] $text" -ForegroundColor Cyan }
function Ok($text) { Write-Host "  OK  $text" -ForegroundColor Green }
function Warn($text) { Write-Host "  !   $text" -ForegroundColor Yellow }
function Ask($question, $default) {
  $suffix = ''; if ($default) { $suffix = " [$default]" }
  $a = Read-Host "  $question$suffix"
  if ([string]::IsNullOrWhiteSpace($a)) { return $default }
  return $a.Trim().Trim('"')
}
function YesNo($question, $defaultYes = $true) {
  $d = 'y/N'; if ($defaultYes) { $d = 'Y/n' }
  $a = Read-Host "  $question ($d)"
  if ([string]::IsNullOrWhiteSpace($a)) { return $defaultYes }
  return $a.Trim().ToLower().StartsWith('y')
}
function Refresh-Path {
  $env:Path = [Environment]::GetEnvironmentVariable('Path', 'Machine') + ';' + [Environment]::GetEnvironmentVariable('Path', 'User')
}
function Has-Command($name) { return [bool](Get-Command $name -ErrorAction SilentlyContinue) }

function Install-WithWinget($id, $name, $url) {
  if (-not (Has-Command 'winget')) {
    Warn "winget isn't available on this PC. Opening the $name download page: install it, then run this setup again."
    Start-Process $url
    return $false
  }
  if (-not (YesNo "Install $name now with winget?")) {
    Warn "Skipped. You can install $name from $url and run this setup again."
    return $false
  }
  Say "  Installing $name. Windows may ask for permission; this can take a few minutes."
  & winget install --id $id -e
  Refresh-Path
  return $true
}

function Get-NodeMajor {
  if (-not (Has-Command 'node')) { return 0 }
  $v = (& node --version) 2>$null
  if ($v -match '^v(\d+)') { return [int]$Matches[1] }
  return 0
}

function Test-Ollama {
  try { Invoke-RestMethod -Uri "$OllamaUrl/api/tags" -UseBasicParsing -TimeoutSec 3 | Out-Null; return $true } catch { return $false }
}

# Graphics card name and memory in GB. nvidia-smi is exact; otherwise the
# driver's registry entry, since Windows' own video report stops counting at 4 GB.
# Ollama can use NVIDIA cards and many AMD Radeon RX / PRO cards. Laptop graphics built
# into the processor (Intel Iris or UHD, "AMD Radeon(TM) Graphics") can't be used, so
# the model runs on the processor and needs to be small to be quick.
function Test-UsableGpu($name) { return ($name -match 'NVIDIA|GeForce|RTX|Quadro|Radeon RX|Radeon PRO|Radeon Pro') }

function Get-Gpu {
  if (Has-Command 'nvidia-smi') {
    try {
      $line = (& nvidia-smi --query-gpu=name,memory.total --format=csv,noheader,nounits | Select-Object -First 1)
      $p = $line -split ','
      return @{ Name = $p[0].Trim(); GB = [math]::Round([double]$p[1].Trim() / 1024); Usable = $true }
    } catch {}
  }
  try {
    $card = Get-CimInstance Win32_VideoController | Sort-Object AdapterRAM -Descending | Select-Object -First 1
    $gb = 0
    $reg = Get-ItemProperty 'HKLM:\SYSTEM\ControlSet001\Control\Class\{4d36e968-e325-11ce-bfc1-08002be10318}\0*' -Name 'HardwareInformation.qwMemorySize' -ErrorAction SilentlyContinue |
      Sort-Object 'HardwareInformation.qwMemorySize' -Descending | Select-Object -First 1
    if ($reg) { $gb = [math]::Round([double]$reg.'HardwareInformation.qwMemorySize' / 1GB) }
    elseif ($card.AdapterRAM) { $gb = [math]::Round([double]$card.AdapterRAM / 1GB) }
    $all = @(Get-CimInstance Win32_VideoController | ForEach-Object { $_.Name })
    $usable = @($all | Where-Object { Test-UsableGpu $_ })
    if ($usable.Count -gt 0) { return @{ Name = $usable[0]; GB = $gb; Usable = $true } }
    return @{ Name = $card.Name; GB = 0; Usable = $false }
  } catch { return $null }
}

function Get-PhysicalCores {
  try { $n = (Get-CimInstance Win32_Processor | Measure-Object -Property NumberOfCores -Sum).Sum; if ($n -gt 0) { return [int]$n } } catch {}
  return 0
}

# Where Ollama put the model: load it with a tiny request, then ask Ollama.
function Get-ModelPlacement($model) {
  try {
    $body = @{ model = $model; prompt = 'Say OK.'; stream = $false; options = @{ num_predict = 2 } } | ConvertTo-Json -Depth 4
    Invoke-RestMethod -Uri "$OllamaUrl/api/generate" -Method Post -Body $body -ContentType 'application/json' -UseBasicParsing -TimeoutSec 300 | Out-Null
    $ps = Invoke-RestMethod -Uri "$OllamaUrl/api/ps" -UseBasicParsing -TimeoutSec 5
    $m = @($ps.models | Where-Object { $_.name -eq $model -or $_.name -eq "$model`:latest" -or $_.model -eq $model }) | Select-Object -First 1
    if ($m -and $m.size -gt 0) { return [double]$m.size_vram / [double]$m.size }
  } catch {}
  return -1
}

function Suggest-Model($gb, $usable = $true) {
  if (-not $usable) { return 'hermes3:3b' }
  if ($gb -ge 48) { return 'hermes3:70b' }
  return 'hermes3'
}

# Scene pictures: look for an image app already running on this PC.
# Automatic1111 and Forge listen on 7860. Locally Uncensored is paired in Storyloom's menu instead.
function Find-ImageServer {
  foreach ($p in 7860, 7861) {
    try { Invoke-RestMethod -Uri "http://127.0.0.1:$p/sdapi/v1/options" -UseBasicParsing -TimeoutSec 2 | Out-Null; return @{ Backend = 'a1111'; Url = "http://127.0.0.1:$p" } } catch {}
  }
  return $null
}

function Suggest-ImageSize($gb) {
  if ($gb -ge 8) { return @{ W = 1024; H = 576 } }
  return @{ W = 768; H = 432 }
}

function Set-Prop($obj, $name, $value) { $obj | Add-Member -NotePropertyName $name -NotePropertyValue $value -Force }

function Use-Images($cfg, $backend, $url, $gb) {
  if (-not $cfg.images) { Set-Prop $cfg 'images' ([pscustomobject]@{}) }
  $m = Suggest-ImageSize $gb
  Set-Prop $cfg.images 'backend' $backend
  Set-Prop $cfg.images 'url' $url
  if (-not $cfg.images.mode -or $cfg.images.mode -eq 'off') { Set-Prop $cfg.images 'mode' 'key' }
  Set-Prop $cfg.images 'width' $m.W
  Set-Prop $cfg.images 'height' $m.H
  # Ollama and the image model share the card. Under 16 GB, free Ollama's memory before each picture.
  Set-Prop $cfg.images 'unloadOllama' ($gb -lt 16)
}

# Vaults Obsidian knows about, from its own settings file.
function Get-ObsidianVaults {
  if (-not $env:APPDATA) { return @() }
  $f = Join-Path $env:APPDATA 'obsidian\obsidian.json'
  if (-not (Test-Path $f)) { return @() }
  try {
    $j = Get-Content $f -Raw -Encoding UTF8 | ConvertFrom-Json
    return @($j.vaults.PSObject.Properties | ForEach-Object { $_.Value.path } | Where-Object { $_ -and (Test-Path $_) })
  } catch { return @() }
}

function Read-Config($dir) {
  $cfgPath = Join-Path $dir 'config.json'
  if (Test-Path $cfgPath) {
    try { return (Get-Content $cfgPath -Raw -Encoding UTF8 | ConvertFrom-Json) }
    catch {
      $bak = "$cfgPath.bak"
      Copy-Item $cfgPath $bak -Force
      Warn "config.json couldn't be read, so it was copied to config.json.bak and a fresh one will be made."
    }
  }
  return (Get-Content (Join-Path $dir 'config.example.json') -Raw -Encoding UTF8 | ConvertFrom-Json)
}

function Save-Config($dir, $cfg) {
  $json = $cfg | ConvertTo-Json -Depth 10
  # No byte-order mark, so Node reads it cleanly.
  [IO.File]::WriteAllText((Join-Path $dir 'config.json'), $json, (New-Object System.Text.UTF8Encoding($false)))
}

function Valid-Vault($p) { return ($p -and ($p -notmatch 'YOUR-NAME') -and (Test-Path $p)) }

# This PC's name. The app folder may sync between computers (OneDrive, for example),
# so each PC keeps its own models and tuning under "profiles" in config.json.
function Get-PcName { if ($env:COMPUTERNAME) { return $env:COMPUTERNAME.ToUpper() }; return ([Environment]::MachineName).ToUpper() }
function Get-Profile($raw, $pc) {
  if (-not $raw.profiles) { return $null }
  foreach ($p in $raw.profiles.PSObject.Properties) { if ($p.Name.ToUpper() -eq $pc) { return $p.Value } }
  return $null
}
# The settings this PC uses: the shared ones, with this PC's profile on top.
function Merge-Profile($raw, $pc) {
  $cfg = $raw | ConvertTo-Json -Depth 10 | ConvertFrom-Json
  $p = Get-Profile $raw $pc
  if ($p) {
    if ($p.vaultPath) { Set-Prop $cfg 'vaultPath' $p.vaultPath }
    foreach ($sec in @('ai', 'memory', 'images')) {
      if ($p.$sec) {
        if (-not $cfg.$sec) { Set-Prop $cfg $sec ([pscustomobject]@{}) }
        foreach ($q in $p.$sec.PSObject.Properties) { Set-Prop $cfg.$sec $q.Name $q.Value }
      }
    }
  }
  return $cfg
}
# Save this PC's choices as its own profile. The shared settings and other PCs stay as they were.
function Save-Profile($raw, $pc, $cfg) {
  if (-not $raw.profiles) { Set-Prop $raw 'profiles' ([pscustomobject]@{}) }
  $name = $pc
  foreach ($p in $raw.profiles.PSObject.Properties) { if ($p.Name.ToUpper() -eq $pc) { $name = $p.Name } }
  $mine = [pscustomobject]@{ vaultPath = $cfg.vaultPath; ai = [pscustomobject]@{}; memory = [pscustomobject]@{} }
  foreach ($k in @('model', 'numCtx', 'numThread', 'numGpu', 'scanModel', 'helperModel', 'scanParallel', 'scanNumCtx')) { if ($cfg.ai.PSObject.Properties.Name -contains $k) { Set-Prop $mine.ai $k $cfg.ai.$k } }
  foreach ($k in @('notesInFocus', 'recentTurnsWordForWord')) { if ($cfg.memory -and $null -ne $cfg.memory.$k) { Set-Prop $mine.memory $k $cfg.memory.$k } }
  if ($cfg.images) { Set-Prop $mine 'images' $cfg.images }
  Set-Prop $raw.profiles $name $mine
  if (-not (Valid-Vault $raw.vaultPath)) { Set-Prop $raw 'vaultPath' $cfg.vaultPath }
  if (-not $raw.ai) { Set-Prop $raw 'ai' ([pscustomobject]@{}) }
  Set-Prop $raw.ai 'backend' $cfg.ai.backend
  if (-not $raw.ai.model) { Set-Prop $raw.ai 'model' $cfg.ai.model }
  return $raw
}

if ($env:STORYLOOM_SETUP_TEST) { return }   # lets the functions be tested on their own

try {
  Set-Location $Here
  if (-not (Test-Path (Join-Path $Here 'config.example.json')) -or -not (Test-Path (Join-Path $Here 'server.js'))) {
    throw "setup.ps1 isn't next to the rest of Storyloom's files. Unzip the whole storyloom-local.zip, then run setup from the folder that has server.js in it."
  }
  Say ''
  Say 'Storyloom setup'
  Say 'This sets up Storyloom on this PC. It asks before installing anything, and you can run it again any time.'
  $raw = Read-Config $Here
  $PcName = Get-PcName
  $FirstOnPc = -not (Get-Profile $raw $PcName)
  $cfg = Merge-Profile $raw $PcName
  if (-not $FirstOnPc) { Say "  Using this PC's own settings ($PcName). Other PCs that share this folder keep theirs." }

  # 1. Node.js
  Step 1 'Checking Node.js (Storyloom needs version 22 or newer)'
  $major = Get-NodeMajor
  if ($major -ge 22) { Ok "Node.js $(& node --version) is installed." }
  else {
    if ($major -gt 0) { Warn "Node.js $(& node --version) is too old." } else { Warn "Node.js isn't installed yet." }
    [void](Install-WithWinget 'OpenJS.NodeJS.LTS' 'Node.js LTS' 'https://nodejs.org')
    if ((Get-NodeMajor) -lt 22) { throw 'Node.js 22 or newer is still missing. If you just installed it, close this window and run setup again so Windows picks it up.' }
    Ok "Node.js $(& node --version) is installed."
  }

  # 2. Ollama
  Step 2 'Checking Ollama, which runs the storyteller on your graphics card'
  if ($cfg.ai.ollamaUrl) { $OllamaUrl = $cfg.ai.ollamaUrl.TrimEnd('/') }
  if (-not (Has-Command 'ollama')) {
    Warn "Ollama isn't installed yet."
    [void](Install-WithWinget 'Ollama.Ollama' 'Ollama' 'https://ollama.com/download')
    if (-not (Has-Command 'ollama')) { throw 'Ollama is still missing. If you just installed it, close this window and run setup again.' }
  }
  Ok 'Ollama is installed.'
  if (-not (Test-Ollama)) {
    Say '  Starting Ollama in the background...'
    Start-Process 'ollama' -ArgumentList 'serve' -WindowStyle Hidden
    for ($i = 0; $i -lt 20 -and -not (Test-Ollama); $i++) { Start-Sleep -Seconds 1 }
    if (-not (Test-Ollama)) { throw "Ollama didn't start. Open the Ollama app from the Start menu, then run setup again." }
  }
  Ok 'Ollama is running.'

  # 3. Model
  Step 3 'Choosing a storyteller model for your graphics card'
  $gpu = Get-Gpu
  $suggest = 'hermes3'
  $cpuOnly = ($gpu -and -not $gpu.Usable)
  if ($cpuOnly) {
    $suggest = Suggest-Model 0 $false
    Say "  Found: $($gpu.Name). That's graphics built into the processor, which Ollama can't use, so the storyteller will run on the processor."
    Say '  On the processor, a small model is several times faster. hermes3:3b keeps turns to a reasonable wait; bigger models can take minutes per turn.'
  }
  elseif ($gpu -and $gpu.GB -gt 0) { $suggest = Suggest-Model $gpu.GB; Say "  Found: $($gpu.Name) with about $($gpu.GB) GB of memory." }
  else { Say "  Couldn't read your graphics card's memory, so the safe choice is suggested." }
  if (-not $cpuOnly) { Say '  Bigger models write better stories but take longer per turn. Whatever doesn''t fit on the card runs from system RAM.' }
  Say '  Storyloom uses Hermes 3: hermes3:3b without a graphics card, hermes3 (8B, about 5 GB) with one, hermes3:70b (about 40 GB) with 48 GB or more. Any model from ollama.com/library works.'
  if (-not $Model) {
    $current = $cfg.ai.model
    if ($current -and $current -ne $suggest -and (Test-Path (Join-Path $Here 'config.json'))) {
      if ($cpuOnly) { Say "  Your current model is $current, which isn't the one setup picks for this PC. Press Enter to switch to $suggest, or type $current to keep it." }
      elseif ($current -in @('hermes3:3b', 'llama3.2:3b', 'llama3.2:1b', 'qwen2.5:1.5b', 'qwen2.5:3b') -and $gpu -and $gpu.Usable) { Say "  Your current model is $current, a small one picked for a PC without a graphics card. This PC can run $suggest. Press Enter to use it, or type $current to keep it." }
      elseif ($current -in @('llama3.1:8b', 'mistral-nemo', 'qwen2.5:14b', 'gemma2:27b')) { Say "  Your current model is $current, which setup used to pick. Storyloom now uses Hermes 3. Press Enter to switch to $suggest, or type $current to keep it." }
      else { Say "  Your current model is $current." ; $suggest = $current }
    }
    $Model = Ask 'Which model?' $suggest
  }
  $have = (& ollama list) -join "`n"
  if ($have -match ('(?m)^' + [regex]::Escape($Model) + '(:latest)?\s')) { Ok "$Model is already downloaded." }
  else {
    Say "  Downloading $Model. This is a few gigabytes, so it can take a while."
    & ollama pull $Model
    if ($LASTEXITCODE -ne 0) { throw "Ollama couldn't download $Model. Check the name at ollama.com/library and run setup again." }
    Ok "$Model is ready."
  }
  # On the processor, small models work best: one for play, a smaller one for reading
  # stories, and a tiny one for the quick rules check.
  $ScanModel = $null; $HelperModel = $null; $Cores = 0
  if ($cpuOnly) {
    $Cores = Get-PhysicalCores
    if ($Cores -gt 0) { Say "  Your processor has $Cores cores; the model will use all of them." }
    $have = (& ollama list) -join "`n"
    foreach ($pick in @(
        @{ Name = 'qwen2.5:1.5b'; Size = 'about 1 GB'; Why = 'It reads a story for its characters and themes quickly, so Scan story uses it'; Kind = 'scan' },
        @{ Name = 'llama3.2:1b'; Size = 'about 1.3 GB'; Why = 'It does the quick rules check for each action, which makes turns start sooner'; Kind = 'helper' })) {
      $ok = $false
      if ($have -match ('(?m)^' + [regex]::Escape($pick.Name) + '(:latest)?\s')) { Ok "$($pick.Name) is already downloaded."; $ok = $true }
      elseif (YesNo "Also download $($pick.Name) ($($pick.Size))? $($pick.Why).") {
        & ollama pull $pick.Name
        if ($LASTEXITCODE -eq 0) { Ok "$($pick.Name) is ready."; $ok = $true } else { Warn "That download did not finish. $Model will do that job." }
      }
      if ($ok -and $pick.Kind -eq 'scan') { $ScanModel = $pick.Name }
      if ($ok -and $pick.Kind -eq 'helper') { $HelperModel = $pick.Name }
    }
    # Newer Ollama versions can sometimes run on built-in Radeon graphics through Vulkan.
    # It isn't reliable on every laptop, so Storyloom only reports what Ollama does.
    Say '  Checking where Ollama runs the storyteller (this loads it once, so it can take a minute)...'
    $share = Get-ModelPlacement $Model
    if ($share -ge 0.5) { Ok "Ollama is running $Model on your built-in graphics ($([math]::Round($share * 100))% of it)." }
    elseif ($share -ge 0) { Ok "Ollama is running $Model on the processor, which is what these small models are picked for." }
    else { Say "  Couldn't check where the model runs. That's fine; Storyloom checks again while you play." }
  }

  # 4. Vault
  Step 4 'Choosing where your stories are kept'
  if (-not $VaultPath) {
    $current = $cfg.vaultPath
    $vaults = Get-ObsidianVaults
    # The folder in use, a plain one, then Obsidian vaults.
    $plain = Join-Path $Here 'vault'; $options = @(); $inUse = Valid-Vault $current
    if ($inUse) { $options += $current }
    if ($options -notcontains $plain) { $options += $plain }
    foreach ($v in $vaults) { if ($options -notcontains $v) { $options += $v } }
    if ($inUse -or $vaults) {
      Say '  Your stories are saved as notes in a folder. A plain folder is all you need.'
      Say '  If you use Obsidian, pick your vault to read and edit them there.'
      for ($i = 0; $i -lt $options.Count; $i++) {
        $tag = ''; if ($vaults -contains $options[$i]) { $tag = '  (Obsidian vault)' }; if ($options[$i] -eq $current) { $tag += '  (current)' }
        $name = $options[$i]; if ($name -eq $plain) { $name = 'A plain folder inside Storyloom' }
        Say "    $($i + 1). $name$tag"
      }
      Say "    $($options.Count + 1). Type a different folder"
      $pick = Ask 'Pick a number' '1'
      $n = 0; [void][int]::TryParse($pick, [ref]$n)
      if ($n -ge 1 -and $n -le $options.Count) { $VaultPath = $options[$n - 1] }
      else { $VaultPath = Ask 'Full path to the folder' '' }
    } else {
      Say '  Your stories are saved as notes in a folder inside Storyloom.'
      Say '  You can also read and edit them in Obsidian, a free notes app, but you do not need it.'
      $VaultPath = Ask 'Press Enter to use that folder, or type the full path of another one' $plain
    }
  }
  if (-not (Test-Path $VaultPath)) {
    if (YesNo "The folder $VaultPath doesn't exist yet. Create it?") { New-Item -ItemType Directory -Path $VaultPath -Force | Out-Null }
    else { throw 'No folder was chosen. Run setup again when you know which one to use.' }
  }
  $VaultPath = (Resolve-Path $VaultPath).Path
  $folder = "Storyloom"; if ($cfg.folder) { $folder = $cfg.folder }
  Ok "Stories will go in $VaultPath\$folder"
  if ($VaultPath -eq (Join-Path $Here 'vault')) { Say '  To use Obsidian later, choose "Open folder as vault" and pick that folder to see your notes.' }

  # 5. Pictures
  Step 5 'Scene pictures (optional)'
  $gb = 0; if ($gpu -and $gpu.GB) { $gb = [int]$gpu.GB }
  $found = Find-ImageServer
  # An image app Storyloom no longer uses.
  if ($cfg.images -and $cfg.images.backend -and $cfg.images.backend -notin 'lu', 'a1111', 'none') { Set-Prop $cfg.images 'backend' 'lu'; Set-Prop $cfg.images 'url' '' }
  $setUp = ($cfg.images -and $cfg.images.backend -and $cfg.images.backend -ne 'none')
  if ($cpuOnly -and -not $found -and -not $setUp) {
    Say '  Scene pictures need a graphics card, and this PC does not have one the image app can use, so pictures stay off.'
    Say '  (On the processor a single picture can take many minutes.) Run this setup again on a PC with an NVIDIA card to add them.'
  } elseif ($found) {
    Ok "Found an image app running at $($found.Url)."
    if (YesNo 'Use it for Storyloom scene pictures?') { Use-Images $cfg $found.Backend $found.Url $gb; Ok 'Pictures are on for big moments. You can change that in the app menu.' }
  } elseif ($setUp) {
    if ($cfg.images.backend -eq 'lu') { Ok "Pictures are set up to use Locally Uncensored. Pair it in Storyloom's menu, under Scene pictures, when you play." }
    else { Ok "Pictures are set up to use $($cfg.images.url). Start that app whenever you want pictures." }
    if (-not $cpuOnly -and $cfg.images.mode -eq 'off') { Set-Prop $cfg.images 'mode' 'key'; Ok 'Pictures were turned off (they were set up on a PC without a graphics card). They are on again for big moments on this PC.' }
  } else {
    Say '  Storyloom can draw a picture of the scene at big moments, using Locally Uncensored, a free AI app that runs on your graphics card.'
    Say '  It shares the card with Ollama, so turns can slow down on smaller cards. You can turn pictures off in the app any time.'
    if (YesNo 'Set up scene pictures?' $false) {
      Start-Process 'https://locallyuncensored.com'
      Say '  1. Download the Windows version from the page that just opened, and install it.'
      Say '  2. Let it set up its image engine (its own copy of ComfyUI), then install an image model that it marks as fitting your card.'
      Say "  3. When you play, open Storyloom's menu. Scene pictures shows how to pair the two with a six-digit code."
      Use-Images $cfg 'lu' '' $gb; Ok 'Pictures are on for big moments, once the two are paired.'
    } else { Say '  Skipped. Run this setup again any time to add pictures.' }
  }

  # 6. Config
  Step 6 'Saving your choices in config.json'
  $cfg.vaultPath = $VaultPath
  $cfg.ai.model = $Model
  if ($cpuOnly) {
    # Smaller prompts and context keep turns quicker on the processor.
    Set-Prop $cfg.ai 'numCtx' 6144
    if ($Cores -gt 0) { Set-Prop $cfg.ai 'numThread' $Cores }
    if ($ScanModel) { Set-Prop $cfg.ai 'scanModel' $ScanModel }
    if ($HelperModel) { Set-Prop $cfg.ai 'helperModel' $HelperModel }
    Set-Prop $cfg.memory 'notesInFocus' 8
    Set-Prop $cfg.memory 'recentTurnsWordForWord' 4
  }
  elseif ($gpu -and $gpu.Usable) {
    # A graphics card: a roomier context, the storyteller model reads stories too (it fits on
    # the card), and whole-story scans read two parts at a time.
    Set-Prop $cfg.ai 'numCtx' 8192
    Set-Prop $cfg.ai 'numThread' $null
    Set-Prop $cfg.ai 'scanParallel' 2
    if ($FirstOnPc -or $cfg.ai.scanModel -in @('qwen2.5:1.5b', 'llama3.2:1b')) { Set-Prop $cfg.ai 'scanModel' '' }
    if ($FirstOnPc -or $cfg.ai.helperModel -in @('qwen2.5:1.5b', 'llama3.2:1b')) { Set-Prop $cfg.ai 'helperModel' '' }
    Set-Prop $cfg.memory 'notesInFocus' 12
    Set-Prop $cfg.memory 'recentTurnsWordForWord' 6
    Ok 'Set up for your graphics card: the storyteller also reads stories you scan, and long scans read two parts at a time.'
  }
  if ($cfg.ai.backend -ne 'claude') { $cfg.ai.backend = 'ollama' }
  Save-Config $Here (Save-Profile $raw $PcName $cfg)
  Ok "These settings are saved for this PC ($PcName) only. Other PCs that share this folder keep their own."
  Ok 'Saved. Your other settings were kept.'

  # 7. Shortcut
  Step 7 'Desktop shortcut'
  $desktop = [Environment]::GetFolderPath('Desktop')
  $lnk = $null; if ($desktop) { $lnk = Join-Path $desktop 'Storyloom.lnk' }
  if (-not $lnk) { Say "  Couldn't find your desktop folder, so no shortcut was made. Use start.bat in this folder." }
  elseif (Test-Path $lnk) { Ok 'You already have a Storyloom shortcut on your desktop.' }
  elseif (YesNo 'Add a Storyloom shortcut to your desktop?') {
    $s = (New-Object -ComObject WScript.Shell).CreateShortcut($lnk)
    $s.TargetPath = Join-Path $Here 'start.bat'
    $s.WorkingDirectory = $Here
    $s.Description = 'Start Storyloom'
    $s.Save()
    Ok 'Shortcut added.'
  } else { Say '  Skipped. You can always start Storyloom with start.bat in this folder.' }

  # Update Storyloom uses Git to download new versions and sign in to GitHub. Optional.
  if (-not (Has-Command 'git')) {
    Say '  Update Storyloom (in the app menu) works best with Git, which signs in to GitHub for you.'
    [void](Install-WithWinget 'Git.Git' 'Git' 'https://git-scm.com/download/win')
  }
  # 8. Start
  Step 8 'Starting Storyloom'
  $port = 3000; if ($cfg.port) { $port = [int]$cfg.port }
  $url = "http://localhost:$port"
  # Windows tries IPv6 first for localhost, but Storyloom listens on IPv4, so a short check there times out.
  $check = "http://127.0.0.1:$port"
  $running = $false
  try { Invoke-WebRequest -Uri $check -UseBasicParsing -TimeoutSec 2 | Out-Null; $running = $true } catch {}
  if ($running) { Ok 'Storyloom is already running. Restart it (close its window, then start it again) to use the new settings.'; Start-Process $url }
  elseif (-not $NoStart -and (YesNo 'Start Storyloom now?')) {
    Start-Process (Join-Path $Here 'start.bat') -WorkingDirectory $Here
    for ($i = 0; $i -lt 30 -and -not $running; $i++) { Start-Sleep -Seconds 1; try { Invoke-WebRequest -Uri $check -UseBasicParsing -TimeoutSec 2 | Out-Null; $running = $true } catch {} }
    if ($running) { Ok "Storyloom is running at $url"; Start-Process $url }
    else { Warn 'Storyloom is taking a while to start. Check its window for a message.' }
  }
  Say ''
  Say 'All set.'
  Say '  - Keep the Storyloom window open while you play; close it to stop.'
  Say '  - To play on your phone, open the phone link shown in that window while your phone is on the same Wi-Fi.'
  Say '  - The first time, Windows may ask whether Node.js can use the network. Choose Allow on private networks.'
  Say '  - Run this setup again any time to change the model or where stories are kept.'
  Say '  - To get a new version, press Update Storyloom in the menu (or run update.bat). You do not need to run setup again.'
}
catch {
  Write-Host ''
  Write-Host "Setup stopped: $($_.Exception.Message)" -ForegroundColor Red
  Write-Host 'Fix that and run setup again. Steps that are already done will be skipped.'
}
