@echo off
title MOVA - publish to the internet
cd /d "%~dp0"
echo.
echo === Publishing MOVA to Vercel ===
echo The first time, a browser window opens: log in to Vercel there, then come back here.
echo If it asks questions, just press Enter to accept each default.
echo.
call npx --yes vercel@latest deploy --prod
echo.
echo === Done. Copy the link that starts with https:// and ends with .vercel.app ===
pause
