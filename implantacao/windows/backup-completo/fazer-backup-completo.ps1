# Backup COMPLETO e verificável da Quina Premium (C:\QuinaPremium), feito antes da integração LotoVision.
# Só lê a pasta da Quina: não para servidor, túnel nem tarefas. Não toca na Lotofácil nem na Mega.
# Gera em C:\QuinaPremium-backups\<nome>: QuinaPremium.zip, manifesto-sha256.csv, QuinaPremium.zip.sha256,
# codigo.bundle (histórico git inteiro), tarefas\*.xml, info.txt, e copia tudo para o OneDrive.
param([string]$Nome = "antes-lotovision-$(Get-Date -Format 'yyyy-MM-dd_HHmm')")
$ErrorActionPreference = 'Stop'
$R = 'C:\QuinaPremium'
$base = 'C:\QuinaPremium-backups'
$out = Join-Path $base $Nome
$stage = Join-Path $base "_copia-temporaria-$Nome"
New-Item -ItemType Directory -Force $out, "$out\tarefas" | Out-Null
Start-Transcript -Path "$out\backup.log" | Out-Null
"[$(Get-Date -Format s)] inicio"
if (Test-Path $stage) { Remove-Item $stage -Recurse -Force }
robocopy $R "$stage\QuinaPremium" /E /COPY:DAT /DCOPY:T /R:2 /W:1 /NP /NFL /NDL /LOG:"$out\robocopy.log" | Out-Null
if ($LASTEXITCODE -ge 8) { throw "robocopy falhou (codigo $LASTEXITCODE), veja robocopy.log" }
"robocopy codigo $LASTEXITCODE (0-7 = ok)"
$arqs = Get-ChildItem "$stage\QuinaPremium" -Recurse -File -Force
$pref = (Get-Item "$stage\QuinaPremium").FullName.TrimEnd('\').Length + 1   # FullName vem com o caminho longo (TEMP pode ser 8.3)
$arqs | ForEach-Object { [pscustomobject]@{ Caminho = $_.FullName.Substring($pref); Tamanho = $_.Length; SHA256 = (Get-FileHash -LiteralPath $_.FullName -Algorithm SHA256).Hash } } |
  Export-Csv "$out\manifesto-sha256.csv" -NoTypeInformation -Encoding UTF8
"manifesto: $($arqs.Count) arquivos, $([math]::Round(($arqs | Measure-Object Length -Sum).Sum/1MB,1)) MB"
Add-Type -AssemblyName System.IO.Compression.FileSystem
$zip = "$out\QuinaPremium.zip"
if (Test-Path $zip) { Remove-Item $zip }
[IO.Compression.ZipFile]::CreateFromDirectory("$stage\QuinaPremium", $zip, [IO.Compression.CompressionLevel]::Optimal, $false)
$zh = (Get-FileHash $zip -Algorithm SHA256).Hash
"$zh  QuinaPremium.zip" | Set-Content "$out\QuinaPremium.zip.sha256" -Encoding ASCII
"zip: $([math]::Round((Get-Item $zip).Length/1MB,1)) MB sha256 $zh"
Remove-Item $stage -Recurse -Force
$ErrorActionPreference = 'Continue'
git -C "$R\codigo" bundle create "$out\codigo.bundle" --all 2>&1 | Out-String
git -C "$R\codigo" tag -f antes-lotovision-2026-12 2>&1 | Out-String
$ErrorActionPreference = 'Stop'
Get-ScheduledTask | Where-Object { $_.TaskName -match 'Quina' } | ForEach-Object {
  Export-ScheduledTask -TaskName $_.TaskName -TaskPath $_.TaskPath | Set-Content "$out\tarefas\$($_.TaskName).xml" -Encoding Unicode
  "tarefa exportada: $($_.TaskPath)$($_.TaskName) ($($_.State))"
}
@(
  "Backup: $Nome  ($(Get-Date -Format 'dd/MM/yyyy HH:mm:ss'))"
  "Computador: $env:COMPUTERNAME"
  "Commit: $(git -C "$R\codigo" log -1 --format='%H %s')"
  "Node: $(node -v)"
  "Porta: $((Get-Content "$R\config.json" -Raw | ConvertFrom-Json).porta)"
  "Link no momento: $(Get-Content "$R\link.txt" -ErrorAction SilentlyContinue)"
  "Arquivos: $($arqs.Count)"
  "SHA256 do zip: $zh"
  "Obs.: inclui config.json (segredos do app). Guarde com cuidado."
) | Set-Content "$out\info.txt" -Encoding UTF8
$od = if ($env:OneDrive) { $env:OneDrive } else { Join-Path $env:USERPROFILE 'OneDrive' }
$destOD = Join-Path $od "Backup Nova Tanabi Premium Quina\Completo\$Nome"
New-Item -ItemType Directory -Force $destOD | Out-Null
Copy-Item "$out\*" $destOD -Recurse -Force
$h2 = (Get-FileHash "$destOD\QuinaPremium.zip" -Algorithm SHA256).Hash
"OneDrive: $destOD  zip confere: $($h2 -eq $zh)"
Set-Content "$out\CONCLUIDO.txt" "ok $(Get-Date -Format s)"
"[$(Get-Date -Format s)] fim OK"
Stop-Transcript | Out-Null
