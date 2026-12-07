# Busca concursos novos (Caixa, conferidos pela segunda ou terceira fonte). Agendado todas as noites.
$raiz = Split-Path -Parent $MyInvocation.MyCommand.Path
$data = Get-Date -Format 'yyyy-MM-dd HH:mm'
$saida = & node "$raiz\servidor\src\jobs\update.ts" "$raiz\dados\resultados.json" 2>&1
Add-Content "$raiz\logs\atualizacao.log" "$data $saida"
