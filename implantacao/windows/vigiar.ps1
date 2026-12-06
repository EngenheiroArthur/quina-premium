# Vigia o servidor da Quina: se ele não responder, liga de novo (só o node da Quina; não mexe no app da Lotofácil nem no da Mega).
# Também confere o link público: se o túnel da Quina não estiver rodando, chama a tarefa "QuinaPremium - Servidor" para abrir um link novo.
# Agendado a cada 10 minutos pelo instalar.ps1.
$R = 'C:\QuinaPremium'
$cfg = Get-Content "$R\config.json" -Raw | ConvertFrom-Json
if ([int]$cfg.porta -in 8787, 8788) { throw 'A porta da Quina não pode ser 8787 (Lotofácil) nem 8788 (Mega). Ajuste config.json (padrão 8789).' }
$procs = Get-CimInstance Win32_Process
# 1) link público: o túnel da Quina (cloudflared) ou o script que cuida dele (iniciar.ps1) precisa estar rodando
$tunel = $procs | Where-Object { $_.Name -eq 'cloudflared.exe' -and $_.CommandLine -match 'QuinaPremium' }
$guardiao = $procs | Where-Object { $_.Name -eq 'powershell.exe' -and $_.CommandLine -match 'QuinaPremium\\iniciar\.ps1' }
if (-not $tunel -and -not $guardiao) {
  Add-Content "$R\logs\vigia.log" "$(Get-Date -Format 'yyyy-MM-dd HH:mm') link da internet estava fora; liguei a tarefa QuinaPremium - Servidor (o link muda)"
  Start-ScheduledTask -TaskName 'QuinaPremium - Servidor'
  exit 0   # a tarefa liga o servidor e o link juntos
}
if ($tunel -and -not (Test-Path "$R\link.txt") -and (Test-Path "$R\logs\tunel.log")) {   # túnel no ar mas sem link.txt: anota o endereço
  $m = Select-String -Path "$R\logs\tunel.log" -Pattern 'https://[a-z0-9-]+\.trycloudflare\.com' -ErrorAction SilentlyContinue | Select-Object -Last 1
  if ($m) { $m.Matches[0].Value | Set-Content "$R\link.txt" }
}
# 2) servidor
try { Invoke-WebRequest -UseBasicParsing -TimeoutSec 15 "http://127.0.0.1:$($cfg.porta)/v1/saude" | Out-Null; exit 0 } catch { }
# o servidor leva alguns segundos para subir: não liga outro se já existe um node da Quina começando
if ($procs | Where-Object { $_.Name -eq 'node.exe' -and $_.CommandLine -match 'QuinaPremium' -and $_.CommandLine -match 'api\\main.ts' -and $_.CreationDate -gt (Get-Date).AddMinutes(-2) }) { exit 0 }
Get-CimInstance Win32_Process | Where-Object { $_.Name -eq 'node.exe' -and $_.CommandLine -match 'QuinaPremium' -and $_.CommandLine -match 'api\\main.ts' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force }
$env:SEGREDO_TOKEN = $cfg.segredoToken; $env:SEGREDO_WEBHOOK = $cfg.segredoWebhook
$env:DADOS = "$R\dados"; $env:PASTA_APP = "$R\app"; $env:PORT = "$($cfg.porta)"
Start-Process -WindowStyle Hidden -FilePath node -ArgumentList "`"$R\servidor\src\api\main.ts`"" -WorkingDirectory "$R\servidor" -RedirectStandardOutput "$R\logs\servidor.log" -RedirectStandardError "$R\logs\servidor-erros.log"
Add-Content "$R\logs\vigia.log" "$(Get-Date -Format 'yyyy-MM-dd HH:mm') servidor não respondia; liguei de novo"
