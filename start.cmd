@echo off
cd /d "%~dp0"
start "" /min powershell.exe -NoProfile -Command "Start-Sleep -Seconds 2; Start-Process http://127.0.0.1:3100"
node server.js
pause

