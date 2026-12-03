@echo off
setlocal enabledelayedexpansion
title O2 Innovation Lab - WhatsApp Accounting System
color 0A

:: Ensure working directory is this script's directory
cd /d "%~dp0"

echo =====================================================================
echo           O2 INNOVATION LAB - WHATSAPP FINANCIAL SYSTEM
echo =====================================================================
echo.

:: --------------------------------------------------------------------
:: 1. OpenWA WhatsApp Gateway (Port 2785)
:: --------------------------------------------------------------------
echo [1/3] Checking OpenWA Gateway (Port 2785)...
netstat -ano | findstr :2785 | findstr LISTENING >nul
if %errorlevel% equ 0 (
    echo       [OK] OpenWA Gateway is ALREADY running on http://localhost:2785
) else (
    echo       [*] Launching OpenWA Gateway in a new window...
    start "1. OpenWA Gateway (Port 2785)" /D "%~dp0OpenWA" cmd /k "title OpenWA Gateway (Port 2785) && echo Starting OpenWA WhatsApp Engine... && node --enable-source-maps dist/main"
    ping -n 4 127.0.0.1 >nul
)
echo.

:: --------------------------------------------------------------------
:: 2. O2 Accounting Bot & SQLite Engine (Port 3000)
:: --------------------------------------------------------------------
echo [2/3] Checking O2 Accounting Bot (Port 3000)...
netstat -ano | findstr :3000 | findstr LISTENING >nul
if %errorlevel% equ 0 (
    echo       [OK] Accounting Bot is ALREADY running on http://localhost:3000
) else (
    echo       [*] Launching Accounting Bot in a new window...
    start "2. O2 Accounting Bot (Port 3000)" /D "%~dp0bot" cmd /k "title O2 Accounting Bot (Port 3000) && echo Starting Accounting Bot Engine... && node dist/index.js"
    ping -n 3 127.0.0.1 >nul
)
echo.

:: --------------------------------------------------------------------
:: 3. Cloudflare Public Tunnel (Connects Vercel to Port 3000)
:: --------------------------------------------------------------------
echo [3/3] Checking Cloudflare Public Tunnel...
tasklist /fi "imagename eq cloudflared.exe" 2>nul | findstr /i "cloudflared.exe" >nul
if %errorlevel% equ 0 (
    echo       [OK] Cloudflare Tunnel is ALREADY active!
) else (
    echo       [*] Launching Cloudflare Tunnel in a new window...
    start "3. Cloudflare Public Tunnel" /D "%~dp0" cmd /k "title Cloudflare Public Tunnel && echo Starting Cloudflare Tunnel... && cloudflared.exe tunnel --url http://localhost:3000 --logfile \"%~dp0cloudflared.log\""
    ping -n 4 127.0.0.1 >nul
)
echo.

:: --------------------------------------------------------------------
:: System Status Summary
:: --------------------------------------------------------------------
echo =====================================================================
echo   ALL SERVICES ARE ACTIVE AND ONLINE!
echo.
echo   * OpenWA Gateway:   http://localhost:2785
echo   * Bot Backend API:  http://localhost:3000
echo   * SQLite Database:  bot\data\ledger.sqlite
echo.
if exist "%~dp0CURRENT_TUNNEL_URL.txt" (
    set /p TUNNEL_URL=<"%~dp0CURRENT_TUNNEL_URL.txt"
    echo   * Cloudflare Tunnel: !TUNNEL_URL!
    echo     ^(Make sure Vercel BOT_API_URL matches this URL^)
    echo.
)
echo   * Vercel Frontend:  https://admin-dashboard-smoky-gamma-54.vercel.app
echo =====================================================================
echo.
echo Tip: Keep this window or the service windows open while using WhatsApp.
echo.
pause
