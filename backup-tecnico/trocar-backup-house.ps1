# Troca o conteudo da pasta "Quina- LotoVision" da Area de Trabalho pelo backup novo, ja montado e zipado em -Novo.
# Antes, copia o conteudo antigo para -Guardar e confere arquivo por arquivo; so depois o antigo sai da pasta (vai para a LIXEIRA).
# A extensao que o Chrome usa e a "EXTENSÃO QUINA" da Area de Trabalho, que este script nao toca.
param([Parameter(Mandatory)][string]$Novo, [Parameter(Mandatory)][string]$Guardar)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName Microsoft.VisualBasic
$FS = [Microsoft.VisualBasic.FileIO.FileSystem]
$D = Join-Path ([Environment]::GetFolderPath('Desktop')) 'Quina- LotoVision'
function Conferir([string]$raiz, [string]$pular = '') {
  $ruins = 0; $n = 0
  foreach ($l in [IO.File]::ReadAllLines((Join-Path $Novo 'SHA256.txt'))) {
    $h, $rel = $l -split '  ', 2
    if ($pular -and $rel.StartsWith($pular)) { continue }
    $n++; $p = Join-Path $raiz $rel
    if (-not (Test-Path -LiteralPath $p) -or (Get-FileHash -LiteralPath $p -Algorithm SHA256).Hash -ne $h) { $ruins++; Write-Output "  DIFERE: $rel" }
  }
  Write-Output "conferidos $n arquivos em ${raiz}: $ruins com problema"
  if ($ruins) { throw 'conferencia falhou' }
}
if (-not (Test-Path -LiteralPath (Join-Path $Novo 'Quina- LotoVision - TUDO.zip'))) { throw 'o backup novo ainda nao tem o TUDO.zip' }
Conferir $Novo
if (Test-Path -LiteralPath $Guardar) { throw "ja existe: $Guardar" }
& robocopy $D $Guardar /E /R:1 /W:1 /NFL /NDL /NJH /NJS /NP /XF desktop.ini | Out-Null
if ($LASTEXITCODE -ge 8) { throw "robocopy falhou ($LASTEXITCODE)" }
$n = 0
foreach ($f in Get-ChildItem -LiteralPath $D -Recurse -File -Force | Where-Object { $_.Name -ne 'desktop.ini' }) {
  $c = Join-Path $Guardar $f.FullName.Substring($D.Length + 1); $n++
  if (-not (Test-Path -LiteralPath $c) -or (Get-FileHash -LiteralPath $c).Hash -ne (Get-FileHash -LiteralPath $f.FullName).Hash) { throw "a copia guardada difere: $c" }
}
Write-Output "backup anterior guardado em ${Guardar}: $n arquivos conferidos"
foreach ($i in Get-ChildItem -LiteralPath $D -Force) {
  if ($i.Name -eq 'desktop.ini') { continue }
  if ($i.PSIsContainer) { $FS::DeleteDirectory($i.FullName, 'OnlyErrorDialogs', 'SendToRecycleBin') } else { $FS::DeleteFile($i.FullName, 'OnlyErrorDialogs', 'SendToRecycleBin') }
}
foreach ($i in Get-ChildItem -LiteralPath $Novo -Force) { Copy-Item -LiteralPath $i.FullName -Destination $D -Recurse }
Conferir $D
Write-Output 'TROCADO'
