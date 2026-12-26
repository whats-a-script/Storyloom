@echo off
rem Starts Storyloom with the Node.js that came with the installer. The first time, setup runs instead:
rem it picks a storyteller for this PC and then starts the game.
title Storyloom
cd /d "%~dp0"
set "PATH=%~dp0runtime;%PATH%"
if not exist config.json (
  rem setup.ps1 looks for Storyloom at localhost with a 2 second limit, which Windows misses, so this opens the browser.
  start "" /min powershell -NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File "%~dp0runtime\open-browser.ps1" -AfterSetup
  call setup.bat
  exit /b
)
rem Open the browser once Storyloom answers.
start "" /min powershell -NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File "%~dp0runtime\open-browser.ps1"
call start.bat
