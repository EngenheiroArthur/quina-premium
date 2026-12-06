# Prova de que um backup completo da Quina restaura: descompacta numa pasta separada, confere cada SHA-256
# com o manifesto e sobe a cópia na porta 8790, só em localhost, sem túnel e sem tarefas.
# Não toca em C:\QuinaPremium (dados, estado, link) nem na Lotofácil/Mega. No fim apaga a pasta de teste.
param([Parameter(Mandatory)][string]$Pasta, [int]$Porta = 8790, [switch]$Manter)
$ErrorActionPreference = 'Stop'
if ($Porta -in 8787, 8788, 8789) { throw 'porta de teste não pode ser 8787/8788/8789' }
$T = 'C:\QuinaPremium-teste-restauro'
Start-Transcript -Path "$Pasta\teste-restauro.log" | Out-Null
"[$(Get-Date -Format s)] inicio"
$esperado = ((Get-Content "$Pasta\QuinaPremium.zip.sha256") -split '\s+')[0]
$real = (Get-FileHash "$Pasta\QuinaPremium.zip" -Algorithm SHA256).Hash
"zip sha256 confere: $($esperado -eq $real)"; if ($esperado -ne $real) { throw 'zip corrompido' }
if (Test-Path $T) { Remove-Item $T -Recurse -Force }
Add-Type -AssemblyName System.IO.Compression.FileSystem
[IO.Compression.ZipFile]::ExtractToDirectory("$Pasta\QuinaPremium.zip", $T)
$man = Import-Csv "$Pasta\manifesto-sha256.csv"
$ruins = @($man | Where-Object { $p = Join-Path $T $_.Caminho; -not (Test-Path -LiteralPath $p) -or (Get-FileHash -LiteralPath $p -Algorithm SHA256).Hash -ne $_.SHA256 })
"arquivos no manifesto: $($man.Count); diferentes ou faltando: $($ruins.Count)"
$ruins | Select-Object -First 10 | ForEach-Object { "  difere: $($_.Caminho)" }
$cfg = Get-Content "$T\config.json" -Raw | ConvertFrom-Json
$env:SEGREDO_TOKEN = $cfg.segredoToken; $env:SEGREDO_WEBHOOK = $cfg.segredoWebhook
$env:DADOS = "$T\dados"; $env:PASTA_APP = "$T\app"; $env:PORT = "$Porta"
$node = (Get-Command node -ErrorAction SilentlyContinue).Source; if (-not $node) { $node = 'C:\Program Files\nodejs\node.exe' }
$p = Start-Process -PassThru -WindowStyle Hidden -FilePath $node -ArgumentList "`"$T\servidor\src\api\main.ts`"" -WorkingDirectory "$T\servidor" -RedirectStandardOutput "$Pasta\teste-servidor.log" -RedirectStandardError "$Pasta\teste-servidor-erros.log"
$ok = $false
for ($i = 0; $i -lt 40 -and -not $ok; $i++) { Start-Sleep 2; try { $r = Invoke-WebRequest "http://127.0.0.1:$Porta/" -UseBasicParsing -TimeoutSec 5; $ok = $r.StatusCode -eq 200 } catch { } }
"pagina inicial na porta ${Porta}: $(if ($ok) { 'OK 200' } else { 'NAO respondeu' })"
$saudeT = try { (Invoke-WebRequest "http://127.0.0.1:$Porta/v1/saude" -UseBasicParsing -TimeoutSec 10).Content } catch { "erro: $($_.Exception.Message)" }
$saudeP = try { (Invoke-WebRequest "http://127.0.0.1:8789/v1/saude" -UseBasicParsing -TimeoutSec 10).Content } catch { "erro: $($_.Exception.Message)" }
"saude da copia restaurada: $saudeT"
"saude da producao (8789):  $saudeP"
try { Stop-Process -Id $p.Id -Force } catch { }
Start-Sleep 2
if (-not $Manter) { Remove-Item $T -Recurse -Force -ErrorAction SilentlyContinue; "pasta de teste apagada" }
$res = if ($ok -and $ruins.Count -eq 0 -and $saudeT -match '"ok":true') { 'APROVADO' } else { 'REPROVADO' }
Set-Content "$Pasta\TESTE-RESTAURO-$res.txt" "$res $(Get-Date -Format s)"
"[$(Get-Date -Format s)] resultado: $res"
Stop-Transcript | Out-Null
