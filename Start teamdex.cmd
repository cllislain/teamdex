@echo off
title teamdex
cd /d "%~dp0"
where node >nul 2>nul || (echo Node.js was not found on this PC. Install it from nodejs.org, then try again. & pause & exit /b 1)
if not exist "apps\web\dist\server\main.js" (
  echo Building teamdex. This happens once and takes a minute.
  call npm ci || (pause & exit /b 1)
  call npm run build || (pause & exit /b 1)
)
node apps\web\dist\server\main.js --open
pause
