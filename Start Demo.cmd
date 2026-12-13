@echo off
cd /d "%~dp0"
where node >nul 2>&1
if errorlevel 1 (
    echo Install Node.js and run this file again.
    pause
    exit /b 1
)
node pilot-server.mjs --open
pause
