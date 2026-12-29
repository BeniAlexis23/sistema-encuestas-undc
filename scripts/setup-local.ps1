param([string]$MySqlPath = 'C:\laragon\bin\mysql\mysql-8.4.3-winx64\bin\mysqld.exe')
$ErrorActionPreference = 'Stop'
$surveyRoot = Split-Path $PSScriptRoot -Parent
Set-Location -LiteralPath $surveyRoot
$surveyData = Join-Path $surveyRoot '.local\mysql'
if (!(Test-Path -LiteralPath $MySqlPath)) { throw 'No se encontro MySQL. Indica -MySqlPath con la ruta a mysqld.exe.' }
if (!(Test-Path -LiteralPath (Join-Path $surveyData 'auto.cnf'))) {
 New-Item -ItemType Directory -Path $surveyData -Force | Out-Null
 & $MySqlPath --no-defaults --initialize-insecure "--datadir=$surveyData" --console
 if ($LASTEXITCODE -ne 0) { throw 'No se pudo inicializar MySQL.' }
}
& (Join-Path $PSScriptRoot 'start-db.ps1') -MySqlPath $MySqlPath
pnpm --filter @undc/backend exec tsx src/scripts/setup-local.ts
if ($LASTEXITCODE -ne 0) { throw 'No se pudo completar la preparacion local. Revisa .local/mysql/encuestas-mysql.log.' }
