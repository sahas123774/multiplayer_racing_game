@echo off
setlocal
cd /d "%~dp0"
title VelocityX 4.1
where node.exe >nul 2>&1 || goto failed
set "PORT=3000"
set "VX_DESKTOP=1"
if exist .env goto source
if defined MONGO_URI goto source
if not exist runtime\velocity.cjs goto source
if not exist client\dist\index.html goto source
node.exe runtime\velocity.cjs
if errorlevel 1 goto failed
exit /b 0
:source
if not exist node_modules\mongodb\package.json (
 call npm.cmd ci
 if errorlevel 1 goto failed
)
if not exist client\dist\index.html (
 call npm.cmd run build
 if errorlevel 1 goto failed
)
node.exe server\index.js
if errorlevel 1 goto failed
exit /b 0
:failed
echo Check the message above, Node 24, the database settings and port 3000.
pause
exit /b 1
