@echo off
cd /d "%~dp0"
if not exist node_modules (
  echo Installing dependencies...
  call npm install --legacy-peer-deps
)
echo Starting LEYORA Web App on http://localhost:3000 ...
start "" http://localhost:3000
call npm run dev
pause
