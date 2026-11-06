# Sätter version i alla manifest för ett addon och lägger versionen i paketnamnet
# ("Example BP 1.2.0"), så att olika versioner går att skilja åt i Minecraft.
# Minecraft cachar paket per version, så höj ALLTID versionen innan du delar en ny fil.
#   .\tools\bump-version.ps1 1.2.0                 (om det bara finns ett addon i addons\)
#   .\tools\bump-version.ps1 1.2.0 -Addon example
param(
  [Parameter(Mandatory)][ValidatePattern('^\d+\.\d+\.\d+$')][string]$Version,
  [string]$Addon
)

$root = Resolve-Path (Join-Path $PSScriptRoot '..')
if (-not $Addon) {
  $all = @(Get-ChildItem (Join-Path $root 'addons') -Directory)
  if ($all.Count -ne 1) { throw "Flera addons finns, ange -Addon ($($all.Name -join ', '))" }
  $Addon = $all[0].Name
}
$parts = $Version.Split('.') -join ', '

foreach ($p in 'BP', 'RP') {
  $file = Join-Path $root "addons\$Addon\$p\manifest.json"
  $t = Get-Content $file -Raw -Encoding UTF8
  # "version": [x, y, z]  (rör inte "min_engine_version" eller modulberoenden som "2.4.0")
  $t = [regex]::Replace($t, '(?<![_\w])"version":\s*\[\d+,\s*\d+,\s*\d+\]', "`"version`": [$parts]")
  # Paketnamn: "<namn> BP" / "<namn> BP 1.2.3" -> "<namn> BP <version>"
  $t = [regex]::Replace($t, '"name":\s*"([^"]*?\s(?:BP|RP))(?:\s+\d+\.\d+\.\d+)?"', "`"name`": `"`$1 $Version`"")
  Set-Content $file $t -Encoding UTF8
  $null = $t | ConvertFrom-Json   # validerar JSON
  Write-Host "$p -> $Version"
}
