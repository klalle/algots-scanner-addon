# Hämtar Mojangs officiella Bedrock Dedicated Server för Windows till server\ (finns inte i git, ~80 MB).
# Genom att köra med -AcceptEula godkänner du Minecraft EULA och Privacy Policy:
#   https://minecraft.net/eula   https://go.microsoft.com/fwlink/?LinkId=521839
#   .\tools\get-server.ps1 -AcceptEula
param([switch]$AcceptEula)

if (-not $AcceptEula) {
  Write-Host 'Kör om med -AcceptEula för att godkänna Minecraft EULA och Privacy Policy och ladda ner servern.'
  exit 1
}
$root = Resolve-Path (Join-Path $PSScriptRoot '..')
$srv = Join-Path $root 'server'
if (Test-Path "$srv\bedrock_server.exe") { Write-Host "Servern finns redan i $srv"; exit 0 }

$links = Invoke-RestMethod 'https://net-secondary.web.minecraft-services.net/api/v1.0/download/links'
$url = ($links.result.links | Where-Object downloadType -eq 'serverBedrockWindows').downloadUrl
Write-Host "Hämtar $url"
$zip = Join-Path $env:TEMP 'bedrock-server.zip'
Invoke-WebRequest $url -OutFile $zip -UserAgent 'Mozilla/5.0'
New-Item -ItemType Directory -Force $srv | Out-Null
Expand-Archive $zip $srv -Force
Remove-Item $zip
& (Join-Path $PSScriptRoot 'server.ps1') setup
Write-Host 'Klart. Nästa steg: .\tools\server.ps1 restart   (anslut på 127.0.0.1:19132)'
