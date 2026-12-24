@echo off
title DIARIZ CLOTHING
cd /d "%~dp0"
if not exist server.js if exist diariz-web\server.js cd diariz-web
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js belum terpasang di laptop ini.
  echo Install dulu dari https://nodejs.org lalu klik file ini lagi.
  pause
  exit /b
)
set PORT=3000
netstat -ano | findstr /r /c:":3000 .*LISTENING" >nul
if not errorlevel 1 set PORT=3001
echo.
echo   DIARIZ CLOTHING sedang dijalankan...
echo   Browser akan terbuka sendiri di http://localhost:%PORT%
echo   Biarkan jendela ini terbuka selama website dipakai.
echo   Untuk berhenti, tutup jendela ini atau tekan Ctrl+C.
echo.
start "" /min cmd /c "timeout /t 2 /nobreak >nul & start http://localhost:%PORT%"
node server.js
pause
