# Parte do PC ARTHUR no backup tecnico da Quina Premium: copia os estudos e planilhas para
# "Quina- LotoVision\09 PC Arthur - estudos e planilhas" na Area de Trabalho (OneDrive, sincroniza com o House).
# So CRIA copias: nao apaga, nao move e nao altera nada. Rode depois que a pasta "Quina- LotoVision" aparecer neste PC.
$ErrorActionPreference = 'Stop'
$dk = [Environment]::GetFolderPath('Desktop')
$D = Join-Path $dk 'Quina- LotoVision\09 PC Arthur - estudos e planilhas'
if (-not (Test-Path $D)) { throw "a pasta $D ainda nao sincronizou" }
$fontes = @(
  @{ de = Join-Path $env:USERPROFILE 'Documents\Quina Premium'; para = 'Documents - Quina Premium' },
  @{ de = Join-Path $env:USERPROFILE 'iCloudDrive\Lotérica\RESULTADOS\2026\Novembro\Quina'; para = 'iCloud - RESULTADOS 2026 Novembro Quina' }
)
foreach ($f in $fontes) { if (Test-Path $f.de) { Copy-Item $f.de (Join-Path $D $f.para) -Recurse; "copiado: $($f.de)" } else { "NAO ENCONTRADO: $($f.de)" } }
$j = Get-ChildItem $dk -Directory -Filter '02 - LOT*' | ForEach-Object { Join-Path $_.FullName 'Jogos\quina 2026.clg' } | Where-Object { Test-Path $_ }
if ($j) { New-Item -ItemType Directory -Path "$D\Jogos" | Out-Null; Copy-Item $j "$D\Jogos"; "copiado: $j" }
$f = Get-ChildItem $D -Recurse -File; "Total: $($f.Count) arquivos"
