@echo off
title MOVA - starting
cd /d "%~dp0"
echo.
echo === MOVA: first-time setup can take 1-2 minutes ===
if not exist node_modules (
  call npm install
)
echo.
echo === Starting MOVA. Open the link shown below (usually http://localhost:5173) ===
call npm run dev
pause
