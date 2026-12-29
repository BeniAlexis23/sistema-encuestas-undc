param([string]$MySqlPath = 'C:\laragon\bin\mysql\mysql-8.4.3-winx64\bin\mysqld.exe')
$ErrorActionPreference = 'Stop'
$surveyRoot = Split-Path $PSScriptRoot -Parent
$surveyData = Join-Path $surveyRoot '.local\mysql'
if (!(Test-Path -LiteralPath $MySqlPath)) { throw "No se encontro mysqld. Indica -MySqlPath con su ruta." }
if (!(Test-Path -LiteralPath (Join-Path $surveyData 'auto.cnf'))) { throw 'Primero ejecuta pnpm run local:setup.' }
$surveyListener = Get-NetTCPConnection -State Listen -LocalPort 3307 -ErrorAction SilentlyContinue
if ($surveyListener) { Write-Output 'El puerto MySQL local 3307 ya esta en uso. Se verificara la conexion desde la API.'; exit 0 }
Start-Process -FilePath $MySqlPath -ArgumentList @('--no-defaults', ('--datadir="' + $surveyData + '"'), '--port=3307', '--bind-address=127.0.0.1', '--mysqlx=OFF', '--log-error=encuestas-mysql.log') -WindowStyle Hidden
Write-Output 'Instancia MySQL del proyecto iniciada en 127.0.0.1:3307.'
