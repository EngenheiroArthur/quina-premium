# Vigia o servidor da Quina: se ele não responder, liga de novo (só o node da Quina; não mexe no link nem no app da Lotofácil).
# Agendado a cada 10 minutos pelo instalar.ps1.
$R = 'C:\QuinaPremium'
$cfg = Get-Content "$R\config.json" -Raw | ConvertFrom-Json
if ([int]$cfg.porta -in 8787, 8788) { throw 'A porta da Quina não pode ser 8787 (Lotofácil) nem 8788 (Mega). Ajuste config.json (padrão 8789).' }
try { Invoke-WebRequest -UseBasicParsing -TimeoutSec 15 "http://127.0.0.1:$($cfg.porta)/v1/saude" | Out-Null; exit 0 } catch { }
# o servidor leva alguns segundos para subir: não liga outro se já existe um node da Quina começando
if (Get-CimInstance Win32_Process | Where-Object { $_.Name -eq 'node.exe' -and $_.CommandLine -match 'QuinaPremium' -and $_.CommandLine -match 'api\\main.ts' -and $_.CreationDate -gt (Get-Date).AddMinutes(-2) }) { exit 0 }
Get-CimInstance Win32_Process | Where-Object { $_.Name -eq 'node.exe' -and $_.CommandLine -match 'QuinaPremium' -and $_.CommandLine -match 'api\\main.ts' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force }
$env:SEGREDO_TOKEN = $cfg.segredoToken; $env:SEGREDO_WEBHOOK = $cfg.segredoWebhook
$env:DADOS = "$R\dados"; $env:PASTA_APP = "$R\app"; $env:PORT = "$($cfg.porta)"
Start-Process -WindowStyle Hidden -FilePath node -ArgumentList "`"$R\servidor\src\api\main.ts`"" -WorkingDirectory "$R\servidor" -RedirectStandardOutput "$R\logs\servidor.log" -RedirectStandardError "$R\logs\servidor-erros.log"
Add-Content "$R\logs\vigia.log" "$(Get-Date -Format 'yyyy-MM-dd HH:mm') servidor não respondia; liguei de novo"
