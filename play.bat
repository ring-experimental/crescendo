@echo off
chcp 65001 >nul
title CRESCENDO
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js 20+ is needed to run this game: https://nodejs.org
  pause
  exit /b 1
)
if not exist "dist\index.html" (
  if not exist "node_modules" call npm install
  call npm run build
)
node tools\serve.mjs --open %*
pause
