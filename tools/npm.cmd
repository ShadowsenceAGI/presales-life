@echo off
setlocal DisableDelayedExpansion
set "PATH=%~dp0node;%~dp0ffmpeg;%PATH%"
set "npm_config_offline=true"
"%~dp0node\node.exe" "%~dp0node\node_modules\npm\bin\npm-cli.js" %*
exit /b %ERRORLEVEL%
