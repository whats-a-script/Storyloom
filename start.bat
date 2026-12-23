@echo off
title Storyloom
cd /d "%~dp0"
where node >nul 2>nul || (echo Node.js is not installed. Get the LTS version from https://nodejs.org and run this again. & pause & exit /b 1)
rem restarting
set STORYLOOM_LOOP=1
:run
node server.js
if %errorlevel%==75 goto run
pause
