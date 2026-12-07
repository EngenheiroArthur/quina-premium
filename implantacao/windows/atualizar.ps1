# Busca concursos novos (Caixa, conferidos pela segunda ou terceira fonte). Agendado todas as noites.
$raiz = Split-Path -Parent $MyInvocation.MyCommand.Path
# uma busca por vez (a tarefa agendada e o vigia podem coincidir)
$trava = "$raiz\estado\atualizando.lock"
New-Item -ItemType Directory -Force "$raiz\estado" | Out-Null
if ((Test-Path $trava) -and ((Get-Date) - (Get-Item $trava).LastWriteTime).TotalMinutes -lt 5) { exit 0 }
[IO.File]::WriteAllText($trava, "$PID")
$data = Get-Date -Format 'yyyy-MM-dd HH:mm'
$saida = & node "$raiz\servidor\src\jobs\update.ts" "$raiz\dados\resultados.json" 2>&1
Add-Content "$raiz\logs\atualizacao.log" "$data $saida"
Remove-Item $trava -Force -ErrorAction SilentlyContinue
