# Volta a Quina Premium para a versão guardada num backup completo (feito por fazer-backup-completo.ps1).
# Padrão: devolve o app publicado, o servidor, os scripts e a pasta codigo; MANTÉM os dados atuais
# (convites, assinaturas, acessos, resultados), o config.json, o estado e os logs.
# -TambemDados: devolve também a pasta dados do dia do backup (perde o que entrou depois).
# Antes de mexer, guarda o estado atual em C:\QuinaPremium-backups\antes-de-voltar-<data>.
# Só mexe na Quina; não toca na Lotofácil nem na Mega.
# Uso: powershell -ExecutionPolicy Bypass -File C:\QuinaPremium-backups\voltar-versao.ps1 -Pasta C:\QuinaPremium-backups\antes-lotovision-2026-12-06
param([Parameter(Mandatory)][string]$Pasta, [switch]$TambemDados)
$ErrorActionPreference = 'Stop'
$R = 'C:\QuinaPremium'
$carimbo = Get-Date -Format 'yyyy-MM-dd_HHmm'
Start-Transcript -Path "$Pasta\voltar-versao-$carimbo.log" | Out-Null
$esperado = ((Get-Content "$Pasta\QuinaPremium.zip.sha256") -split '\s+')[0]
if ((Get-FileHash "$Pasta\QuinaPremium.zip" -Algorithm SHA256).Hash -ne $esperado) { throw 'o zip do backup não confere com o SHA-256; não vou usar' }
# 1) guarda o estado atual (para poder desfazer a volta)
$seg = "C:\QuinaPremium-backups\antes-de-voltar-$carimbo"
robocopy $R $seg /E /COPY:DAT /R:2 /W:1 /NP /NFL /NDL | Out-Null
if ($LASTEXITCODE -ge 8) { throw "não consegui guardar o estado atual (robocopy $LASTEXITCODE)" }
"estado atual guardado em $seg"
# 2) abre o backup numa pasta temporária
$tmp = Join-Path $env:TEMP "quina-voltar-$carimbo"
Add-Type -AssemblyName System.IO.Compression.FileSystem
[IO.Compression.ZipFile]::ExtractToDirectory("$Pasta\QuinaPremium.zip", $tmp)
# 3) devolve as pastas do programa (espelho exato) e os scripts
foreach ($d in 'app', 'servidor', 'codigo') {
  robocopy "$tmp\$d" "$R\$d" /MIR /COPY:DAT /R:2 /W:1 /NP /NFL /NDL | Out-Null
  if ($LASTEXITCODE -ge 8) { throw "falha ao devolver $d (robocopy $LASTEXITCODE)" }
  "devolvido: $d"
}
Copy-Item "$tmp\*.ps1" $R -Force; "devolvidos: scripts .ps1"
if ($TambemDados) {
  robocopy "$tmp\dados" "$R\dados" /MIR /COPY:DAT /R:2 /W:1 /NP /NFL /NDL | Out-Null
  if ($LASTEXITCODE -ge 8) { throw "falha ao devolver dados (robocopy $LASTEXITCODE)" }
  "devolvido: dados (do dia do backup)"
}
Remove-Item $tmp -Recurse -Force
# 4) reinicia só o servidor da Quina pelo vigia (mesmo caminho do atualizar-codigo.ps1); o link continua
$cfg = Get-Content "$R\config.json" -Raw | ConvertFrom-Json
$porta = [int]$cfg.porta
$antigo = (Get-NetTCPConnection -LocalPort $porta -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1).OwningProcess
New-Item -ItemType File -Force "$R\estado\reiniciar.pedido" | Out-Null
Start-ScheduledTask -TaskName 'QuinaPremium - Vigiar servidor'
for ($i = 0; $i -lt 45; $i++) {
  Start-Sleep 2
  $novo = (Get-NetTCPConnection -LocalPort $porta -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1).OwningProcess
  if ($novo -and $novo -ne $antigo -and -not (Test-Path "$R\estado\reiniciar.pedido")) { break }
}
"servidor: $antigo -> $novo"
Start-Sleep 3
"saude: $((Invoke-WebRequest -UseBasicParsing "http://127.0.0.1:$porta/v1/saude").Content)"
"versao do codigo: $(git -C "$R\codigo" log -1 --oneline)"
"Pronto. Para conferir tudo: powershell -ExecutionPolicy Bypass -File $R\verificar-versao.ps1"
Stop-Transcript | Out-Null
