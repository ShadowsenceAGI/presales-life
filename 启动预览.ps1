param([ValidateRange(0, 65535)][int]$Port = 18796, [switch]$NoBrowser)
$ErrorActionPreference = 'Stop'
$runtime = Join-Path $PSScriptRoot 'tools/node/node.exe'
if (-not (Test-Path -LiteralPath $runtime)) {
    $runtime = (Get-Command node -CommandType Application -ErrorAction Stop).Source
}
$server = Join-Path $PSScriptRoot 'tools/serve.mjs'
$flags = @('--port', [string]$Port)
if ($NoBrowser) { $flags += '--no-open' }
& $runtime $server @flags
exit $LASTEXITCODE
