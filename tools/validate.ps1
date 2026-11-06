# Kontrollerar att alla JSON-filer i addons\ och dev\ är giltiga, och att manifesten hänger ihop.
# Kör efter varje redigering: ett enda fel (t.ex. saknad klammer) gör att Minecraft tyst hoppar över hela filen.
#   .\tools\validate.ps1
$root = Resolve-Path (Join-Path $PSScriptRoot '..')
$bad = 0
Get-ChildItem (Join-Path $root 'addons'), (Join-Path $root 'dev') -Recurse -Filter *.json -ErrorAction SilentlyContinue | ForEach-Object {
  try { $null = Get-Content $_.FullName -Raw -Encoding UTF8 | ConvertFrom-Json }
  catch { $bad++; Write-Host "FEL JSON: $($_.FullName.Substring($root.Path.Length + 1))" -ForegroundColor Red }
}
foreach ($a in Get-ChildItem (Join-Path $root 'addons') -Directory) {
  $bp = Get-Content "$($a.FullName)\BP\manifest.json" -Raw | ConvertFrom-Json
  $rp = Get-Content "$($a.FullName)\RP\manifest.json" -Raw | ConvertFrom-Json
  $dep = $bp.dependencies | Where-Object { $_.uuid -eq $rp.header.uuid }
  if (-not $dep) { $bad++; Write-Host "$($a.Name): BP har inget beroende på RP:s uuid" -ForegroundColor Red }
  elseif (($dep.version -join '.') -ne ($rp.header.version -join '.')) { $bad++; Write-Host "$($a.Name): BP-beroendet ($($dep.version -join '.')) matchar inte RP-versionen ($($rp.header.version -join '.'))" -ForegroundColor Red }
  if (($bp.header.version -join '.') -ne ($rp.header.version -join '.')) { Write-Host "$($a.Name): BP och RP har olika version (ok men oväntat)" -ForegroundColor Yellow }
}
if ($bad -eq 0) { Write-Host 'Allt OK.' -ForegroundColor Green } else { exit 1 }
