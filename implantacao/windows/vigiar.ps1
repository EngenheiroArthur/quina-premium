# Vigia da Quina (a cada 10 minutos): cuida do link da internet e do servidor.
# Link: refaz o link.txt (e o atalho do link) se sumir; se o túnel da Quina estiver desligado sem ninguém cuidando, liga só o túnel (o link muda).
# Servidor: se não responder, liga de novo. Só mexe nos processos da Quina; não toca na Lotofácil nem na Mega.
$R = 'C:\QuinaPremium'
function Anotar([string]$texto) { try { Add-Content "$R\logs\vigia.log" "$(Get-Date -Format 'yyyy-MM-dd HH:mm') $texto" } catch { } }
$cfg = Get-Content "$R\config.json" -Raw | ConvertFrom-Json
if ([int]$cfg.porta -in 8787, 8788) { throw 'A porta da Quina não pode ser 8787 (Lotofácil) nem 8788 (Mega). Ajuste config.json (padrão 8789).' }
function Cuidar-Link {
  # pedido manual para trocar o link (crie logs\religar-link.pedido e rode a tarefa do vigia): derruba o túnel da Quina e abre outro
  if (Test-Path "$R\logs\religar-link.pedido") {
    Remove-Item "$R\logs\religar-link.pedido" -Force -ErrorAction SilentlyContinue
    Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -match 'QuinaPremium' -and ($_.Name -eq 'cloudflared.exe' -or ($_.Name -eq 'powershell.exe' -and $_.CommandLine -match 'QuinaPremium\\iniciar\.ps1')) } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force }
    Start-Sleep -Seconds 2
    Anotar 'link derrubado a pedido (religar-link.pedido)'
  }
  $procs = Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -match 'QuinaPremium' }
  $tunel = $procs | Where-Object { $_.Name -eq 'cloudflared.exe' }
  $cuidador = $procs | Where-Object { $_.Name -eq 'powershell.exe' -and $_.CommandLine -match 'QuinaPremium\\iniciar\.ps1' }
  if ($tunel) {
    $atual = if (Test-Path "$R\link.txt") { (Get-Content "$R\link.txt" -Raw).Trim() } else { '' }
    if (-not $atual -and (Test-Path "$R\logs\tunel.log")) {
      $m = Select-String -Path "$R\logs\tunel.log" -Pattern 'https://[a-z0-9-]+\.trycloudflare\.com' -ErrorAction SilentlyContinue | Select-Object -Last 1
      if ($m) {
        $link = $m.Matches[0].Value
        [IO.File]::WriteAllText("$R\link.txt", $link)
        [IO.File]::WriteAllText("$R\Quina - link da internet.url", "[InternetShortcut]`r`nURL=$link`r`n")
        Anotar "link.txt tinha sumido; refeito com $link"
      }
    }
    if (-not $cuidador) { Anotar 'aviso: túnel no ar, mas o iniciar.ps1 que cuida dele não está rodando (se o túnel cair, o vigia liga de novo)' }
  } elseif (-not $cuidador) {
    Start-Process -WindowStyle Hidden -FilePath powershell.exe -ArgumentList "-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$R\iniciar.ps1`" -SoTunel"
    Anotar 'túnel da internet estava desligado; liguei de novo (o link muda: veja link.txt)'
  }
}
# pedido do atualizar-codigo.ps1: reiniciar o servidor com o código novo (o vigia roda no mesmo modo "sem login" do servidor e consegue parar o node antigo)
if (Test-Path "$R\logs\reiniciar.pedido") {
  Remove-Item "$R\logs\reiniciar.pedido" -Force -ErrorAction SilentlyContinue
  Get-CimInstance Win32_Process | Where-Object { $_.Name -eq 'node.exe' -and $_.CommandLine -match 'QuinaPremium' -and $_.CommandLine -match 'api\\main.ts' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force }
  Start-Sleep -Seconds 1
  Anotar 'reiniciando o servidor a pedido da atualização de código'
}
try { Cuidar-Link } catch { Anotar "erro ao cuidar do link: $($_.Exception.Message)" }
try { Invoke-WebRequest -UseBasicParsing -TimeoutSec 15 "http://127.0.0.1:$($cfg.porta)/v1/saude" | Out-Null; exit 0 } catch { }
# o servidor leva alguns segundos para subir: não liga outro se já existe um node da Quina começando
if (Get-CimInstance Win32_Process | Where-Object { $_.Name -eq 'node.exe' -and $_.CommandLine -match 'QuinaPremium' -and $_.CommandLine -match 'api\\main.ts' -and $_.CreationDate -gt (Get-Date).AddMinutes(-2) }) { exit 0 }
Get-CimInstance Win32_Process | Where-Object { $_.Name -eq 'node.exe' -and $_.CommandLine -match 'QuinaPremium' -and $_.CommandLine -match 'api\\main.ts' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force }
$env:SEGREDO_TOKEN = $cfg.segredoToken; $env:SEGREDO_WEBHOOK = $cfg.segredoWebhook
$env:DADOS = "$R\dados"; $env:PASTA_APP = "$R\app"; $env:PORT = "$($cfg.porta)"
$node = (Get-Command node -ErrorAction SilentlyContinue).Source; if (-not $node) { $node = 'C:\Program Files\nodejs\node.exe' }
Start-Process -WindowStyle Hidden -FilePath $node -ArgumentList "`"$R\servidor\src\api\main.ts`"" -WorkingDirectory "$R\servidor" -RedirectStandardOutput "$R\logs\servidor.log" -RedirectStandardError "$R\logs\servidor-erros.log"
Anotar 'servidor não respondia; liguei de novo'
