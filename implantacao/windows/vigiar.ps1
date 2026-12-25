# Vigia da Quina (a cada 10 minutos): cuida do link da internet e do servidor.
# Não procura processos (no modo sem login um processo não enxerga os outros): usa os arquivos da pasta estado
# e confere o link e o servidor de verdade, pela rede.
#   Link: refaz o registro (link.txt e atalhos) se sumir; se o link não responder, pede ao iniciar.ps1 para trocar
#   ou, se ninguém estiver cuidando do link, liga o iniciar.ps1 -SoTunel.
#   Servidor: se não responder, liga de novo. Atende o pedido de reinício do atualizar-codigo.ps1.
#   Resultados: segue o calendário da CAIXA (data do próximo concurso guardada em dados\premios.json). A partir das
#   21h30 do dia marcado (domingo 11h30; 24/12 17h30), busca o resultado a cada rodada até ele entrar. Em dia sem sorteio não busca nada.
# Só mexe na Quina; não toca na Lotofácil nem na Mega.
$raiz = 'C:\QuinaPremium'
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

$L = 'vigia.log'
function Responde([string]$url, [int]$tentativas) {
  for ($i = 0; $i -lt $tentativas; $i++) {
    try { Invoke-WebRequest -UseBasicParsing -TimeoutSec 20 $url | Out-Null; return $true } catch { if ($i -lt $tentativas - 1) { Start-Sleep -Seconds 10 } }
  }
  return $false
}
function Cuidar-Link {
  $cuidando = (Idade 'cuidador.txt') -lt 2      # o iniciar.ps1 bate a cada 20 s
  $link = ''
  try { if (Test-Path "$raiz\link.txt") { $link = ([IO.File]::ReadAllText("$raiz\link.txt")).Trim() } } catch { }
  if (-not $link -and $cuidando -and (Test-Path "$raiz\logs\tunel.log")) {
    $m = Select-String -Path "$raiz\logs\tunel.log" -Pattern 'https://[a-z0-9-]+\.trycloudflare\.com' -ErrorAction SilentlyContinue | Select-Object -Last 1
    if ($m) { $link = $m.Matches[0].Value; Registrar-Link $link $L; Anotar $L "o registro do link tinha sumido; refeito com $link" }
  }
  if ((Idade 'tunel.txt') -lt 3) { return }    # túnel acabou de ligar: ainda pode estar subindo
  if (Test-Path "$EST\religar-link.pedido") {
    if ($cuidando) { return }                   # já pedido; o iniciar.ps1 atende em até 20 s
    Remove-Item "$EST\religar-link.pedido" -ErrorAction SilentlyContinue
  }
  $ok = $link -and (Responde "$($link.TrimEnd('/'))/v1/saude" 2)
  if ($ok -and $cuidando) { return }
  if ($ok) {
    if ((Idade 'aviso-cuidador.txt') -gt 60) { Gravar 'aviso-cuidador.txt' 'x'; Anotar $L 'aviso: o link responde, mas o iniciar.ps1 não está cuidando dele (se cair, este vigia abre outro)' }
    return
  }
  if ($cuidando) {
    Gravar 'religar-link.pedido' "$(Get-Date -Format s)"
    Anotar $L "o link $link não respondeu; pedi ao iniciar.ps1 para abrir outro"
  } else {
    Parar-Pid (Ler-Desde-Boot 'tunel.txt') 'cloudflared'
    Start-Process -WindowStyle Hidden -FilePath powershell.exe -ArgumentList "-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$raiz\iniciar.ps1`" -SoTunel"
    Anotar $L "o link $(if ($link) { $link } else { '(sem registro)' }) não respondeu e ninguém cuidava dele; liguei o iniciar.ps1 -SoTunel (o link muda)"
  }
}
# atalho do link com o nome antigo (gravado por um iniciar.ps1 que já estava ligado antes da troca de nome): refaz com o nome novo
function Trocar-Atalho-Antigo {
  $d = Area-De-Trabalho; if (-not $d) { return }
  $velho = "$d\Nova Tanabi Premium Quina - link da internet.url"
  if (-not (Test-Path -LiteralPath $velho) -or -not (Test-Path "$raiz\link.txt")) { return }
  Registrar-Link ([IO.File]::ReadAllText("$raiz\link.txt")).Trim() $L
  if (Test-Path -LiteralPath "$d\Quina-Vision - link da internet.url") { Remove-Item -LiteralPath $velho -Force; Anotar $L 'atalho do link refeito com o nome Quina-Vision' }
}
try { Trocar-Atalho-Antigo } catch { Anotar $L "erro ao trocar o atalho antigo: $($_.Exception.Message)" }
try { Cuidar-Link } catch { Anotar $L "erro ao cuidar do link: $($_.Exception.Message)" }

# ---- resultados pelo calendário da CAIXA ----
# A CAIXA informa a data do próximo concurso (guardada em dados\premios.json a cada atualização).
# Do dia marcado em diante, meia hora depois do sorteio, roda o atualizar.ps1 a cada rodada até o concurso entrar:
#   segunda a sábado o sorteio é às 21h -> busca a partir das 21h30;
#   domingo o sorteio é às 11h (ex.: 7185 em 13/12/2026) -> a partir das 11h30;
#   24/12 a CAIXA antecipa para as 17h -> a partir das 17h30.
# Se o concurso atrasar para o dia seguinte, segue buscando a cada rodada (a data marcada já passou).
function Buscar-Pelo-Calendario {
  $arq = "$raiz\dados\premios.json"
  if (-not (Test-Path $arq)) { return }
  $prox = (Get-Content $arq -Raw | ConvertFrom-Json).proximo
  if (-not $prox -or -not $prox.concurso -or "$($prox.data)" -notmatch '^\d{2}/\d{2}/\d{4}$') { return }
  $ultimo = 0
  foreach ($linha in (Get-Content "$raiz\dados\resultados.json" -Tail 4)) { if ($linha -match '"concurso":(\d+)') { $ultimo = [int]$Matches[1] } }
  if ($ultimo -ge [int]$prox.concurso) { return }                       # já está no app
  $dia = [datetime]::ParseExact("$($prox.data)", 'dd/MM/yyyy', $null)
  $hora = if ($dia.Month -eq 12 -and $dia.Day -eq 24) { 17.5 } elseif ($dia.DayOfWeek -eq [DayOfWeek]::Sunday) { 11.5 } else { 21.5 }
  if ((Get-Date) -lt $dia.AddHours($hora)) { return }     # ainda não é hora (meia hora depois do sorteio)
  if ((Idade 'atualizando.lock') -lt 5) { return }                       # outra busca em andamento
  Anotar $L "calendário: concurso $($prox.concurso) marcado para $($prox.data) e ainda não está no app (último $ultimo); buscando"
  & powershell.exe -NoProfile -ExecutionPolicy Bypass -File "$raiz\atualizar.ps1"
}
try { Buscar-Pelo-Calendario } catch { Anotar $L "erro ao buscar resultado pelo calendário: $($_.Exception.Message)" }

# pedido do atualizar-codigo.ps1: reiniciar o servidor com o código novo
if (Test-Path "$EST\reiniciar.pedido") {
  Remove-Item "$EST\reiniciar.pedido" -Force -ErrorAction SilentlyContinue
  $velho = Pid-Da-Porta; Parar-Pid $velho 'node'; Start-Sleep -Seconds 1
  Anotar $L "reiniciando o servidor a pedido da atualização de código (processo antigo $velho)"
  try { Ligar-Servidor $L } catch { Anotar $L "ERRO ao ligar o servidor: $($_.Exception.Message)" }
  exit 0
}
if (Responde "http://127.0.0.1:$($cfg.porta)/v1/saude" 1) { exit 0 }
if ((Idade 'servidor.txt') -lt 2) { exit 0 }     # o servidor leva alguns segundos para subir
$velho = Pid-Da-Porta; if ($velho) { Parar-Pid $velho 'node'; Start-Sleep -Seconds 1 }
Anotar $L 'servidor não respondia; ligando de novo'
try { Ligar-Servidor $L } catch { Anotar $L "ERRO ao ligar o servidor: $($_.Exception.Message)" }
