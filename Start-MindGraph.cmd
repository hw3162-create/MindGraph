@echo off
setlocal
cd /d "%~dp0"
title MindGraph
if exist "%~dp0runtime\node.exe" (
  "%~dp0runtime\node.exe" start-desktop.mjs
  if errorlevel 1 pause
  exit /b
)
where.exe node.exe >nul 2>&1
if errorlevel 1 (
  echo Node.js 22 or newer is required. Visit https://nodejs.org/
  pause
  exit /b 1
)
node.exe start-desktop.mjs
if errorlevel 1 pause
