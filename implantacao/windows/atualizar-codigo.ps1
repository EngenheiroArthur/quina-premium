# Baixa a versão nova do GitHub, monta o app e reinicia só o servidor da Quina (o link público continua o mesmo).
# Uso: powershell -ExecutionPolicy Bypass -File C:\QuinaPremium\atualizar-codigo.ps1
$ErrorActionPreference = 'Stop'
$R = 'C:\QuinaPremium'
$git = 'C:\Program Files\Git\cmd\git.exe'
$cfg = Get-Content "$R\config.json" -Raw | ConvertFrom-Json
if ([int]$cfg.porta -in 8787, 8788) { throw 'A porta da Quina não pode ser 8787 (Lotofácil) nem 8788 (Mega). Ajuste config.json (padrão 8789).' }
$ramo = if ($cfg.ramo) { $cfg.ramo } else { 'main' }
$env:GIT_TERMINAL_PROMPT = '0'
Set-Location "$R\codigo"
& $git fetch -q origin $ramo
& $git reset -q --hard "origin/$ramo"   # a pasta codigo é só cópia de implantação
Write-Output "Codigo: $(& $git log --oneline -1)"

Set-Location "$R\codigo\app"
# via cmd /c: o PowerShell 5 trata avisos do npm (stderr) como erro
cmd /c "npm install --no-audit --no-fund > `"$R\logs\npm-app.log`" 2>&1 && npm run build >> `"$R\logs\npm-app.log`" 2>&1"
if ($LASTEXITCODE -ne 0) { throw "falha ao montar o app; veja $R\logs\npm-app.log" }

Remove-Item "$R\app\*" -Recurse -Force -ErrorAction SilentlyContinue
Copy-Item "$R\codigo\app\dist\*" "$R\app" -Recurse
Copy-Item "$R\codigo\server\src\*" "$R\servidor\src" -Recurse -Force
Copy-Item "$R\codigo\server\package.json" "$R\servidor" -Force
Copy-Item "$R\codigo\implantacao\windows\*.ps1" $R -Exclude 'instalar.ps1' -Force
Copy-Item "$R\codigo\implantacao\windows\quina-vision.ico" $R -Force   # ícone dos atalhos
# filtros, regras e nomes das pedras (dicionário dos 3 apps, 13/12/2026) vêm com o código; histórico, prêmios e convites ficam
Copy-Item "$R\codigo\server\data\filtros.clg", "$R\codigo\server\data\acertos-base.json", "$R\codigo\server\data\plano-gratis.json", "$R\codigo\server\data\codinomes.json" "$R\dados" -Force

# reinicia só o node da Quina; o cloudflared segue com o mesmo link (não mexe na Lotofácil nem na Mega).
# O servidor roda no modo "sem login" (tarefa S4U) e, deste lado, nem sempre dá para pará-lo:
# então pede ao vigia (que roda no mesmo modo) para reiniciar e espera o servidor novo responder.
$porta = [int]$cfg.porta
$antigo = (Get-NetTCPConnection -LocalPort $porta -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1).OwningProcess
if (Get-ScheduledTask -TaskName 'QuinaPremium - Vigiar servidor' -ErrorAction SilentlyContinue) {
  New-Item -ItemType Directory -Force "$R\estado" | Out-Null
  New-Item -ItemType File -Force "$R\estado\reiniciar.pedido" | Out-Null
  Start-ScheduledTask -TaskName 'QuinaPremium - Vigiar servidor'
  $novo = $null
  for ($i = 0; $i -lt 45; $i++) {
    Start-Sleep -Seconds 2
    $novo = (Get-NetTCPConnection -LocalPort $porta -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1).OwningProcess
    if ($novo -and $novo -ne $antigo -and -not (Test-Path "$R\estado\reiniciar.pedido")) { break }
  }
  if (-not $novo -or $novo -eq $antigo) { throw 'o servidor da Quina não reiniciou com o código novo; veja logs\vigia.log' }
  Write-Output "Servidor reiniciado (processo $antigo -> $novo)"
  Start-Sleep -Seconds 3
} else {
  if ($antigo) { try { Stop-Process -Id $antigo -Force -ErrorAction Stop } catch { } }
  $env:SEGREDO_TOKEN = $cfg.segredoToken; $env:SEGREDO_WEBHOOK = $cfg.segredoWebhook
  $env:DADOS = "$R\dados"; $env:PASTA_APP = "$R\app"; $env:PORT = "$($cfg.porta)"
  Start-Process -WindowStyle Hidden -FilePath node -ArgumentList "`"$R\servidor\src\api\main.ts`"" -WorkingDirectory "$R\servidor" -RedirectStandardOutput "$R\logs\servidor.log" -RedirectStandardError "$R\logs\servidor-erros.log"
  Start-Sleep -Seconds 12
}
# matrizes de quina e quadra grandes: calcula em segundo plano (só as que faltam; guarda em dados\matrizes)
$pm = if (Test-Path "$R\estado\matrizes.txt") { (Get-Content "$R\estado\matrizes.txt" -Raw).Trim() } else { '' }
if (-not ($pm -match '^\d+$' -and (Get-Process -Id ([int]$pm) -ErrorAction SilentlyContinue))) {
  # prioridade baixa: as contas longas não podem deixar os servidores (Lotofácil, Mega e Quina) lentos
  $m = Start-Process -PassThru -WindowStyle Hidden -FilePath node -ArgumentList "`"$R\servidor\src\jobs\matrizes.ts`" `"$R\dados\matrizes`"" -WorkingDirectory "$R\servidor" -RedirectStandardOutput "$R\logs\matrizes.log" -RedirectStandardError "$R\logs\matrizes-erros.log"
  try { $m.PriorityClass = 'BelowNormal' } catch { }
  New-Item -ItemType Directory -Force "$R\estado" | Out-Null; [IO.File]::WriteAllText("$R\estado\matrizes.txt", "$($m.Id)")
}
Write-Output (Invoke-WebRequest -UseBasicParsing "http://127.0.0.1:$($cfg.porta)/v1/saude").Content
