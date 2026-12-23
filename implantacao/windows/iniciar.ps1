# Inicia o servidor do Quina-Vision e o link público grátis (Cloudflare Quick Tunnel) e fica cuidando do link.
# O link muda a cada reinício; fica em link.txt, em "Quina - link da internet.url" (nesta pasta) e no atalho da Área de Trabalho.
# -SoTunel: liga só o link (usado pelo vigiar.ps1 quando o link caiu e ninguém está cuidando dele).
# Conversa com o vigia por arquivos na pasta estado (no modo sem login um processo não enxerga os outros):
#   estado\cuidador.txt  batida a cada 20 s enquanto este script cuida do link
#   estado\tunel.txt     processo do cloudflared atual
#   estado\religar-link.pedido  o vigia pede para trocar o link
# Só mexe na Quina; não toca na Lotofácil nem na Mega.
param([switch]$SoTunel)
$ErrorActionPreference = 'Stop'
$raiz = Split-Path -Parent $MyInvocation.MyCommand.Path
try { Start-Transcript -Path "$raiz\logs\iniciar.log" -Append | Out-Null } catch { }   # se algo parar este script, o motivo fica anotado aqui
$cfg = Get-Content "$raiz\config.json" -Raw | ConvertFrom-Json
if ([int]$cfg.porta -in 8787, 8788) { throw 'A porta da Quina não pode ser 8787 (Lotofácil) nem 8788 (Mega). Ajuste config.json (padrão 8789).' }
# ---- estado da Quina em arquivos (no modo sem login um processo não enxerga os outros; tudo conversa por aqui) ----
$EST = "$raiz\estado"; New-Item -ItemType Directory -Force $EST, "$raiz\logs" | Out-Null
function Anotar([string]$arquivo, [string]$texto) { try { Add-Content "$raiz\logs\$arquivo" "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss') $texto" } catch { } }
function Gravar([string]$nome, [string]$valor) { try { [IO.File]::WriteAllText("$EST\$nome", $valor) } catch { } }
function Ler([string]$nome) { try { if (Test-Path "$EST\$nome") { return ([IO.File]::ReadAllText("$EST\$nome")).Trim() } } catch { }; return '' }
function Idade([string]$nome) { if (Test-Path "$EST\$nome") { return ((Get-Date) - (Get-Item "$EST\$nome").LastWriteTime).TotalMinutes } return 99999 }
# para um processo da Quina pelo número guardado, só se ainda for o mesmo programa (o número pode ter sido reaproveitado)
function Parar-Pid([string]$id, [string]$programa) {
  if ($id -notmatch '^\d+$') { return }
  try { $p = Get-Process -Id ([int]$id) -ErrorAction Stop; if ($p.ProcessName -eq $programa) { Stop-Process -Id $p.Id -Force -ErrorAction Stop } } catch { }
}
$BOOT = (Get-Date).AddYears(-1); try { $BOOT = (Get-CimInstance Win32_OperatingSystem).LastBootUpTime } catch { }
function Ler-Desde-Boot([string]$nome) { if ((Test-Path "$EST\$nome") -and (Get-Item "$EST\$nome").LastWriteTime -gt $BOOT) { return (Ler $nome) } return '' }
function Pid-Da-Porta { try { return [string](Get-NetTCPConnection -LocalPort ([int]$cfg.porta) -State Listen -ErrorAction Stop | Select-Object -First 1).OwningProcess } catch { return '' } }
function Area-De-Trabalho {
  $d = ''
  try { $d = [Environment]::GetFolderPath('Desktop') } catch { }
  if ($d -and (Test-Path $d)) { return $d }
  $achados = @(Get-ChildItem "$env:USERPROFILE\OneDrive*" -Directory -ErrorAction SilentlyContinue | ForEach-Object { Get-ChildItem $_.FullName -Directory -ErrorAction SilentlyContinue } | Where-Object { $_.Name -match '^(.rea de Trabalho|Desktop)$' })
  if ($achados.Count) { return $achados[0].FullName }
  if (Test-Path "$env:USERPROFILE\Desktop") { return "$env:USERPROFILE\Desktop" }
  return ''
}
# grava o registro do link (link.txt) e os atalhos; cada parte tem seu próprio try: uma falha aqui nunca derruba a rotina
function Registrar-Link([string]$link, [string]$log) {
  try { [IO.File]::WriteAllText("$raiz\link.txt", $link) } catch { Anotar $log "ERRO ao gravar link.txt: $($_.Exception.Message)" }
  $url = "[InternetShortcut]`r`nURL=$link`r`nIconFile=$raiz\quina-vision.ico`r`nIconIndex=0`r`n"
  try { [IO.File]::WriteAllText("$raiz\Quina - link da internet.url", $url) } catch { Anotar $log "ERRO ao gravar o atalho na pasta: $($_.Exception.Message)" }
  try { $d = Area-De-Trabalho; if ($d) { [IO.File]::WriteAllText("$d\Quina-Vision - link da internet.url", $url) } else { Anotar $log 'não achei a Área de Trabalho para o atalho do link' } } catch { Anotar $log "ERRO ao gravar o atalho na Área de Trabalho: $($_.Exception.Message)" }
}
function Ligar-Servidor([string]$log) {
  $env:SEGREDO_TOKEN = $cfg.segredoToken; $env:SEGREDO_WEBHOOK = $cfg.segredoWebhook
  $env:DADOS = "$raiz\dados"; $env:PASTA_APP = "$raiz\app"; $env:PORT = "$($cfg.porta)"
  $node = (Get-Command node -ErrorAction SilentlyContinue).Source; if (-not $node) { $node = 'C:\Program Files\nodejs\node.exe' }
  $p = Start-Process -PassThru -WindowStyle Hidden -FilePath $node -ArgumentList "`"$raiz\servidor\src\api\main.ts`"" -WorkingDirectory "$raiz\servidor" -RedirectStandardOutput "$raiz\logs\servidor.log" -RedirectStandardError "$raiz\logs\servidor-erros.log"
  Gravar 'servidor.txt' "$($p.Id)"
  Anotar $log "servidor ligado (processo $($p.Id))"
}

$L = 'tunel-reinicios.log'
# um só cuidador do link: quem ligou por último assume; o anterior percebe na próxima batida e sai
$script:proc = $null
function Bater {
  $c = Ler 'cuidador.txt'
  if ($c -and $c -notmatch "^processo $PID," -and (Idade 'cuidador.txt') -lt 1) {
    Anotar $L "outro iniciar.ps1 ($c) assumiu o link; este (processo $PID) sai"
    if ($script:proc) { try { $script:proc.Kill() } catch { } }
    exit 0
  }
  Gravar 'cuidador.txt' "processo $PID, $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')"
}
if ($SoTunel -and (Idade 'cuidador.txt') -lt 1) { Anotar $L "iniciar.ps1 -SoTunel não precisou: já há quem cuide do link ($(Ler 'cuidador.txt'))"; exit 0 }
Gravar 'cuidador.txt' "processo $PID, $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')"   # assume o link
Anotar $L "iniciar.ps1 começou ($(if ($SoTunel) { 'só o link' } else { 'servidor e link' }); usuário $([Security.Principal.WindowsIdentity]::GetCurrent().Name))"

# desliga o túnel anterior da Quina (pelo número guardado em estado\tunel.txt)
Parar-Pid (Ler-Desde-Boot 'tunel.txt') 'cloudflared'
if (-not $SoTunel) {
  $velho = Pid-Da-Porta; if ($velho) { Parar-Pid $velho 'node'; Start-Sleep -Seconds 1 }
  try { Ligar-Servidor $L } catch { Anotar $L "ERRO ao ligar o servidor: $($_.Exception.Message) (o vigia tenta de novo)" }
  Start-Sleep -Seconds 3
}

$cf = (Get-Command cloudflared -ErrorAction SilentlyContinue).Source
if (-not $cf) { $cf = "${env:ProgramFiles(x86)}\cloudflared\cloudflared.exe" }
$espera = 60
while ($true) {
 $pedido = $false
 try {
  Remove-Item "$raiz\logs\tunel.log" -ErrorAction SilentlyContinue
  Remove-Item "$EST\religar-link.pedido" -ErrorAction SilentlyContinue
  $proc = Start-Process -PassThru -WindowStyle Hidden -FilePath $cf -ArgumentList "tunnel --no-autoupdate --url http://127.0.0.1:$($cfg.porta) --logfile `"$raiz\logs\tunel.log`" --metrics localhost:0 --label QuinaPremium"
  $script:proc = $proc
  Gravar 'tunel.txt' "$($proc.Id)"
  $link = ''
  for ($i = 0; $i -lt 30 -and -not $proc.HasExited; $i++) {
    Start-Sleep -Seconds 2; Bater
    $m = Select-String -Path "$raiz\logs\tunel.log" -Pattern 'https://[a-z0-9-]+\.trycloudflare\.com' -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($m) { $link = $m.Matches[0].Value; break }
  }
  if ($link) {
    Registrar-Link $link $L
    Anotar $L "link novo no ar: $link"; Write-Output "Link: $link"; $espera = 60
    while (-not $proc.HasExited) {
      Bater
      if (Test-Path "$EST\religar-link.pedido") {
        Remove-Item "$EST\religar-link.pedido" -ErrorAction SilentlyContinue
        Anotar $L 'o vigia pediu para trocar o link; derrubando o túnel atual'
        try { $proc.Kill() } catch { }
        $pedido = $true
        break
      }
      [void]$proc.WaitForExit(20000)
    }
    Anotar $L "o túnel parou (código $(try { $proc.ExitCode } catch { '?' }))"
  } elseif (-not $proc.HasExited) { try { $proc.Kill() } catch { }; Anotar $L 'o túnel não deu link em 60 s' }
  else { Anotar $L "o túnel fechou antes de dar link (código $($proc.ExitCode))" }
 } catch {
  Anotar $L "erro no cuidado do link: $($_.Exception.Message)"
 }
  if ($pedido) { Anotar $L 'abrindo o link novo agora'; continue }   # troca pedida pelo vigia: sem esperar
  Anotar $L "nova tentativa em $espera s"
  for ($s = 0; $s -lt $espera; $s += 20) { Bater; Start-Sleep -Seconds 20; if (Test-Path "$EST\religar-link.pedido") { break } }
  $espera = [Math]::Min($espera * 2, 900)
}
