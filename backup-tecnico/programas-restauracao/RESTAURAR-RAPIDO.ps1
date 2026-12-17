# RESTAURAR RAPIDO a Quina Premium a partir desta pasta de backup (PC novo ou PC House zerado).
# Rodar:  powershell -ExecutionPolicy Bypass -File ".\RESTAURAR-RAPIDO.ps1"
# Seguranca: se C:\QuinaPremium ja existir, o script PARA e nao mexe em nada.
# Nao toca na Lotofacil (C:\NovaTanabiPremium, 8787) nem na Mega (C:\MegaSenaPremium, 8788).
$ErrorActionPreference = 'Stop'
$aqui = Split-Path -Parent $MyInvocation.MyCommand.Path
$bk   = Split-Path -Parent $aqui
$R    = 'C:\QuinaPremium'
$porta = 8789
if (Test-Path $R) { Write-Output "Ja existe $R. Nada foi alterado. Se quiser restaurar mesmo assim, renomeie a pasta atual antes (ex.: QuinaPremium.antes-AAAAMMDD)."; exit 1 }
# 1) programas: usa os instalados; se faltarem, usa as copias desta pasta
$prog = Join-Path $aqui 'programas'
if (-not (Get-Command node -ErrorAction SilentlyContinue) -and -not (Test-Path 'C:\Program Files\nodejs\node.exe')) { $env:Path = "$prog;$env:Path"; Write-Output 'Node nao instalado: usando node.exe do backup (instale o Node 24 LTS de nodejs.org depois).' }
if (-not (Get-Command cloudflared -ErrorAction SilentlyContinue) -and -not (Test-Path "${env:ProgramFiles(x86)}\cloudflared\cloudflared.exe")) { $env:Path = "$prog;$env:Path"; Write-Output 'cloudflared nao instalado: usando o do backup.' }
# 2) copiar app, servidor, scripts, config.json e dados (a copia do House ja traz tudo, sem node_modules)
$origem = Join-Path $bk '02 PC House - C_QuinaPremium'
if (-not (Test-Path "$origem\servidor\src\api\main.ts")) { throw "nao achei a copia do House em $origem" }
robocopy $origem $R /E /R:1 /W:1 /NP /NFL /NDL /NJH /NJS | Out-Null
if (Test-Path "$R\link.txt") { Rename-Item "$R\link.txt" 'link.txt.do-backup' }
Get-ChildItem "$R\estado" -File -ErrorAction SilentlyContinue | ForEach-Object { Rename-Item $_.FullName ($_.Name + '.do-backup') }
Write-Output "Arquivos copiados para $R"
# 3) ligar servidor + link (mesmo script que a tarefa agendada usa)
Start-Process powershell.exe -ArgumentList '-NoProfile','-WindowStyle','Hidden','-ExecutionPolicy','Bypass','-File',"$R\iniciar.ps1" -WindowStyle Hidden
Write-Output 'Ligando o servidor e o link (ate 2 minutos)...'
for ($i = 0; $i -lt 24; $i++) { Start-Sleep 5; if (Test-Path "$R\link.txt") { break } }
try { $s = Invoke-RestMethod "http://127.0.0.1:$porta/v1/saude" -TimeoutSec 10; Write-Output "Saude: ok=$($s.ok) ultimoConcurso=$($s.ultimoConcurso)" } catch { Write-Output "Servidor ainda nao respondeu em http://127.0.0.1:$porta/v1/saude - veja $R\logs (iniciar.log, servidor-erros.log)" }
if (Test-Path "$R\link.txt") { Write-Output ("LINK NOVO DOS CLIENTES: " + (Get-Content "$R\link.txt" -Raw).Trim()) } else { Write-Output "Link ainda nao saiu: veja $R\logs\tunel.log e tunel-reinicios.log" }
Write-Output "Proximos passos: (1) buscar concursos novos: powershell -ExecutionPolicy Bypass -File $R\atualizar.ps1"
Write-Output '                 (2) reinstalar as tarefas (admin): "03 Tarefas agendadas\reinstalar-tarefas.ps1" - elas precisam do Node e do cloudflared INSTALADOS no PC.'
Write-Output "                 (3) ligar sem login (admin): $R\ligar-com-windows.ps1"
Write-Output '                 (4) conferir: powershell -ExecutionPolicy Bypass -File C:\QuinaPremium\verificar-versao.ps1'
Write-Output '                 (5) avisar o Antonio e os clientes do link novo.'
