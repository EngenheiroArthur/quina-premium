# Completa a pasta "Quina- LotoVision" ja montada: programas (node.exe, cloudflared.exe) e restauracao rapida,
# igual ao modelo da Mega. So mexe dentro da pasta do backup; nao altera nada fora dela.
# Uso: powershell -ExecutionPolicy Bypass -File completar-backup-house.ps1 -Fonte <pasta com os arquivos de backup-tecnico>
param([Parameter(Mandatory)][string]$Fonte)
$ErrorActionPreference = 'Stop'
$R = 'C:\QuinaPremium'
$D = Join-Path ([Environment]::GetFolderPath('Desktop')) 'Quina- LotoVision'
$sem = New-Object System.Text.UTF8Encoding($false)
if (-not (Test-Path $D)) { throw "nao achei $D" }
if (Test-Path (Join-Path $D 'Quina- LotoVision - TUDO.zip')) { throw 'o TUDO.zip ja foi fechado; refaca o zip depois de completar' }
$prog = Join-Path $D '10 - Programas e restauracao rapida'
if (Test-Path $prog) { throw "ja existe: $prog" }
if (Test-Path (Join-Path $D '10 Scripts deste backup')) { Rename-Item (Join-Path $D '10 Scripts deste backup') '11 Scripts deste backup' }
$pp = Join-Path $prog 'programas'; New-Item -ItemType Directory -Path $pp | Out-Null
$node = (Get-Command node -ErrorAction SilentlyContinue).Source; if (-not $node) { $node = 'C:\Program Files\nodejs\node.exe' }
$cf = (Get-Command cloudflared -ErrorAction SilentlyContinue).Source; if (-not $cf) { $cf = "${env:ProgramFiles(x86)}\cloudflared\cloudflared.exe" }
Copy-Item $node, $cf $pp
Copy-Item "$Fonte\programas-restauracao\RESTAURAR-RAPIDO.ps1", "$Fonte\programas-restauracao\LEIA - PROGRAMAS NECESSARIOS.txt" $prog
Copy-Item "$Fonte\programas-restauracao\reinstalar-tarefas.ps1" (Join-Path $D '03 Tarefas agendadas')
Copy-Item "$Fonte\montar-backup-house.ps1", "$Fonte\completar-backup-house.ps1" (Join-Path $D '11 Scripts deste backup') -Force
# guia atualizado, com os dados de acesso preenchidos
$cfg = Get-Content "$R\config.json" -Raw | ConvertFrom-Json
$conv = [IO.File]::ReadAllText("$R\dados\convites.json").TrimStart([char]0xFEFF) | ConvertFrom-Json
$adm = @($conv | Where-Object { $_.admin })[0]
$vip = @($conv | Where-Object { $_.codigo -like 'VIP-*' })[0]
$ult = '?'; try { $ult = (Invoke-RestMethod 'http://localhost:8789/v1/saude').ultimoConcurso } catch { }
$g = [IO.File]::ReadAllText("$Fonte\LEIA PRIMEIRO - COMO RESTAURAR.md")
$troca = @{
  '{{DATA_BACKUP}}' = (Get-Date -Format 'dd/MM/yyyy HH:mm'); '{{ULTIMO_CONCURSO}}' = "$ult"; '{{LINK_ATUAL}}' = ([IO.File]::ReadAllText("$R\link.txt")).Trim()
  '{{SHA_INDEX}}' = (Get-FileHash "$R\app\index.html" -Algorithm SHA256).Hash
  '{{CODIGO_ADMIN}}' = "$($adm.codigo)"; '{{CODIGO_VIP}}' = "$($vip.codigo)"; '{{VIP_VALIDO_ATE}}' = "$($vip.validoAte)"
  '{{SEGREDO_TOKEN}}' = "$($cfg.segredoToken)"; '{{SEGREDO_WEBHOOK}}' = "$($cfg.segredoWebhook)"
}
foreach ($k in $troca.Keys) { $g = $g.Replace($k, $troca[$k]) }
[IO.File]::WriteAllText((Join-Path $D 'LEIA PRIMEIRO - COMO RESTAURAR.md'), $g, $sem)
Get-ChildItem $prog -Recurse -File | ForEach-Object { "$($_.Name)  $([math]::Round($_.Length/1MB,1)) MB  $($_.VersionInfo.ProductVersion)" }
Get-ChildItem $D -Directory | Select-Object -ExpandProperty Name
