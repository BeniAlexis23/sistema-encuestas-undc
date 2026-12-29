param([string]$LanAddress = '')
$ErrorActionPreference = 'Stop'
$surveyRoot = Split-Path $PSScriptRoot -Parent
Set-Location -LiteralPath $surveyRoot
if (!$LanAddress) {
 $surveyRoute = Get-NetRoute -DestinationPrefix '0.0.0.0/0' -ErrorAction SilentlyContinue | Sort-Object RouteMetric | Select-Object -First 1
 if ($surveyRoute) { $LanAddress = Get-NetIPAddress -InterfaceIndex $surveyRoute.InterfaceIndex -AddressFamily IPv4 -ErrorAction SilentlyContinue | Where-Object { $_.IPAddress -notlike '169.254.*' } | Select-Object -First 1 -ExpandProperty IPAddress }
}
if (!$LanAddress) { throw 'No se encontro una direccion LAN. Ejecuta scripts/start-lan.ps1 -LanAddress TU_IP.' }
$surveyParsedIp = $null
if (![System.Net.IPAddress]::TryParse($LanAddress, [ref]$surveyParsedIp)) { throw 'La direccion LAN no es valida.' }
$env:APP_ORIGIN = "http://localhost:3000,http://${LanAddress}:3000"
& (Join-Path $PSScriptRoot 'start-db.ps1')
Write-Output "Panel para esta computadora: http://localhost:3000"
Write-Output "Enlace para equipos de la red: http://${LanAddress}:3000"
Write-Output 'Abre el panel por la direccion LAN antes de copiar enlaces para participantes.'
pnpm run start
