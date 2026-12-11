@echo off
setlocal DisableDelayedExpansion
pushd "%~dp0"
"%~dp0tools\node\node.exe" "%~dp0tools\rebuild.mjs"
set "STATUS=%ERRORLEVEL%"
popd
if /i not "%~1"=="--no-pause" pause
exit /b %STATUS%
