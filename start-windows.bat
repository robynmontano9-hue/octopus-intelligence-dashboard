@echo off
title Octopus Intelligence Dashboard
echo ========================================================
echo   Octopus Intelligence: Comms ^& GEO Dashboard
echo ========================================================
echo.

where node >nul 2>nul
if %errorlevel% neq 0 (
  echo [ERROR] Node.js is not installed yet!
  echo Please install Node.js 22 LTS from https://nodejs.org and re-run this file.
  pause
  exit /b 1
)

if not exist node_modules (
  echo [1/3] Installing packages (first time only, ~30 seconds)...
  call npm install
  if %errorlevel% neq 0 (
    echo [ERROR] npm install failed.
    pause
    exit /b 1
  )
)

if not exist dist (
  echo [2/3] Building dashboard frontend...
  call npm run build
  if %errorlevel% neq 0 (
    echo [ERROR] Build failed.
    pause
    exit /b 1
  )
)

echo [3/3] Starting Octopus Intelligence server on http://localhost:3001 ...
echo Opening your browser in 3 seconds...
start "" cmd /c "timeout /t 3 /nobreak >nul && start http://localhost:3001"
call npm start
pause
