@echo off
setlocal DisableDelayedExpansion
pushd "%~dp0"
set "NODE=%~dp0tools\node\node.exe"
if not exist "%NODE%" set "NODE=node.exe"
"%NODE%" "%~dp0tools\rebuild.mjs"
set "STATUS=%ERRORLEVEL%"
popd
if /i not "%~1"=="--no-pause" pause
exit /b %STATUS%
