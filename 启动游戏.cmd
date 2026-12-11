@echo off
setlocal DisableDelayedExpansion
pushd "%~dp0"
"%~dp0tools\node\node.exe" "%~dp0tools\serve.mjs" %*
set "STATUS=%ERRORLEVEL%"
popd
if not "%STATUS%"=="0" pause
exit /b %STATUS%
