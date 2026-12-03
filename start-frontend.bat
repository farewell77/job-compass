@echo off
title JobHunter Compass - Frontend
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0start-frontend.ps1"
echo.
echo Server stopped. Press any key to close this window.
pause >nul
