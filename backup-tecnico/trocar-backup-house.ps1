# Troca o conteudo da pasta "Quina- LotoVision" da Area de Trabalho pelo backup novo, ja montado e zipado em -Novo.
# O conteudo antigo vai para a LIXEIRA. A pasta 06 (extensao que o Chrome usa) so e criada se faltar; nunca e trocada.
param([Parameter(Mandatory)][string]$Novo)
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
foreach ($i in Get-ChildItem -LiteralPath $D -Force) {
  if ($i.Name -like '06 EXTENS*' -or $i.Name -eq 'desktop.ini') { continue }
  if ($i.PSIsContainer) { $FS::DeleteDirectory($i.FullName, 'OnlyErrorDialogs', 'SendToRecycleBin') } else { $FS::DeleteFile($i.FullName, 'OnlyErrorDialogs', 'SendToRecycleBin') }
}
foreach ($i in Get-ChildItem -LiteralPath $Novo -Force) {
  if ($i.Name -like '06 EXTENS*' -and (Test-Path -LiteralPath (Join-Path $D $i.Name))) { continue }
  Copy-Item -LiteralPath $i.FullName -Destination $D -Recurse
}
Conferir $D '06 EXTENS'
Write-Output 'TROCADO'
