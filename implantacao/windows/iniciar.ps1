# Inicia o servidor do Nova Tanabi Premium (Quina) e o link público grátis (Cloudflare Quick Tunnel).
# O link muda a cada reinício; o endereço atual fica em link.txt e no atalho "Quina - link da internet.url" (nesta pasta).
# -SoTunel: liga só o link (usado pelo vigiar.ps1 quando o túnel caiu e o servidor está bem).
# Só mexe nos processos da Quina (linha de comando com QuinaPremium); não toca na Lotofácil nem na Mega.
param([switch]$SoTunel)
$ErrorActionPreference = 'Stop'
$raiz = Split-Path -Parent $MyInvocation.MyCommand.Path
try { Start-Transcript -Path "$raiz\logs\iniciar.log" -Append | Out-Null } catch { }   # se algo parar este script, o motivo fica anotado aqui
function Anotar([string]$texto) { try { Add-Content "$raiz\logs\tunel-reinicios.log" "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss') $texto" } catch { } }
$cfg = Get-Content "$raiz\config.json" -Raw | ConvertFrom-Json
if ([int]$cfg.porta -in 8787, 8788) { throw 'A porta da Quina não pode ser 8787 (Lotofácil) nem 8788 (Mega). Ajuste config.json (padrão 8789).' }
Anotar "iniciar.ps1 começou ($(if ($SoTunel) { 'só o link' } else { 'servidor e link' }); usuário $([Security.Principal.WindowsIdentity]::GetCurrent().Name))"

if (-not $SoTunel) {
  $env:SEGREDO_TOKEN = $cfg.segredoToken
  $env:SEGREDO_WEBHOOK = $cfg.segredoWebhook
  $env:DADOS = "$raiz\dados"
  $env:PASTA_APP = "$raiz\app"
  $env:PORT = "$($cfg.porta)"
  Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -match 'QuinaPremium' -and ($_.Name -eq 'node.exe' -or $_.Name -eq 'cloudflared.exe') } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force }
  $node = (Get-Command node -ErrorAction SilentlyContinue).Source; if (-not $node) { $node = 'C:\Program Files\nodejs\node.exe' }
  Start-Process -WindowStyle Hidden -FilePath $node -ArgumentList "`"$raiz\servidor\src\api\main.ts`"" -WorkingDirectory "$raiz\servidor" -RedirectStandardOutput "$raiz\logs\servidor.log" -RedirectStandardError "$raiz\logs\servidor-erros.log"
  Start-Sleep -Seconds 3
} else {
  Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -match 'QuinaPremium' -and $_.Name -eq 'cloudflared.exe' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force }
}

$cf = (Get-Command cloudflared -ErrorAction SilentlyContinue).Source
if (-not $cf) { $cf = "${env:ProgramFiles(x86)}\cloudflared\cloudflared.exe" }
# Mantém o link no ar: se o cloudflared cair (ou o Cloudflare recusar com 429), tenta de novo.
$espera = 60
while ($true) {
 try {
  Remove-Item "$raiz\logs\tunel.log", "$raiz\link.txt" -ErrorAction SilentlyContinue
  $proc = Start-Process -PassThru -WindowStyle Hidden -FilePath $cf -ArgumentList "tunnel --no-autoupdate --url http://127.0.0.1:$($cfg.porta) --logfile `"$raiz\logs\tunel.log`" --metrics localhost:0 --label QuinaPremium"
  $ok = $false
  for ($i = 0; $i -lt 30 -and -not $proc.HasExited; $i++) {
    Start-Sleep -Seconds 2
    $m = Select-String -Path "$raiz\logs\tunel.log" -Pattern 'https://[a-z0-9-]+\.trycloudflare\.com' -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($m) {
      $link = $m.Matches[0].Value
      [IO.File]::WriteAllText("$raiz\link.txt", $link)
      # atalho para o link da internet (o atalho da Área de Trabalho usa localhost e não muda)
      [IO.File]::WriteAllText("$raiz\Quina - link da internet.url", "[InternetShortcut]`r`nURL=$link`r`n")
      Anotar "link novo no ar: $link"; Write-Output "Link: $link"; $ok = $true; break
    }
  }
  if ($ok) { $espera = 60; $proc.WaitForExit(); Anotar "o túnel parou (código $($proc.ExitCode))" }
  elseif (-not $proc.HasExited) { $proc.Kill(); Anotar 'o túnel não deu link em 60 s' }
  else { Anotar "o túnel fechou antes de dar link (código $($proc.ExitCode))" }
 } catch {
  # um erro aqui não pode derrubar o cuidado do link: anota e tenta de novo
  Anotar "erro no cuidado do link: $($_.Exception.Message)"
 }
  Anotar "nova tentativa em $espera s"
  Start-Sleep -Seconds $espera
  $espera = [Math]::Min($espera * 2, 900)
}
