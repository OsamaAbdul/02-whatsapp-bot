@echo off
title O2 Innovation Lab - Local Dev Environment
color 0B

cd /d "%~dp0"

echo =====================================================================
echo    O2 INNOVATION LAB - FULL LOCAL DEV (OpenWA + Bot + Local UI)
echo =====================================================================
echo.

:: 1. OpenWA Gateway
echo [1/3] Checking OpenWA Gateway (Port 2785)...
netstat -ano | findstr :2785 | findstr LISTENING >nul
if %errorlevel% equ 0 (
    echo       [OK] OpenWA Gateway is ALREADY running on http://localhost:2785
) else (
    echo       [*] Launching OpenWA Gateway in a new window...
    start "1. OpenWA Gateway (Port 2785)" /D "%~dp0OpenWA" cmd /k "title OpenWA Gateway (Port 2785) && echo Starting OpenWA... && node --enable-source-maps dist/main"
    ping -n 4 127.0.0.1 >nul
)
echo.

:: 2. Bot Backend
echo [2/3] Checking O2 Accounting Bot (Port 3000)...
netstat -ano | findstr :3000 | findstr LISTENING >nul
if %errorlevel% equ 0 (
    echo       [OK] Accounting Bot is ALREADY running on http://localhost:3000
) else (
    echo       [*] Launching Accounting Bot in a new window...
    start "2. O2 Accounting Bot (Port 3000)" /D "%~dp0bot" cmd /k "title O2 Accounting Bot (Port 3000) && echo Starting Accounting Bot... && node dist/index.js"
    ping -n 3 127.0.0.1 >nul
)
echo.

:: 3. Local Next.js Frontend
echo [3/3] Checking Local Next.js Dashboard (Port 3001)...
netstat -ano | findstr :3001 | findstr LISTENING >nul
if %errorlevel% equ 0 (
    echo       [OK] Local Dashboard is ALREADY running on http://localhost:3001
) else (
    echo       [*] Launching Local Dashboard in a new window...
    start "3. Next.js Dashboard (Port 3001)" /D "%~dp0admin-dashboard" cmd /k "title Next.js Dashboard (Port 3001) && echo Starting Local Next.js UI... && npm run dev -- -p 3001"
    ping -n 3 127.0.0.1 >nul
)
echo.

echo =====================================================================
echo   LOCAL DEV ENVIRONMENT IS ACTIVE!
echo.
echo   * Local Dashboard:  http://localhost:3001
echo   * Bot Backend:      http://localhost:3000
echo   * OpenWA Gateway:   http://localhost:2785
echo =====================================================================
echo.
pause
