@echo off
setlocal DisableDelayedExpansion
pushd "%~dp0"
set "NODE=%~dp0tools\node\node.exe"
if not exist "%NODE%" set "NODE=node.exe"
"%NODE%" --version >nul 2>nul
if errorlevel 1 (
  echo Install Node.js 22 or newer and reopen this file.
  pause
  exit /b 1
)
"%NODE%" "%~dp0tools\serve.mjs" %*
set "STATUS=%ERRORLEVEL%"
popd
if not "%STATUS%"=="0" pause
exit /b %STATUS%
