# Servidor da Quina no Windows (sem custo)

Mesmo esquema dos apps da Lotofácil e da Mega: o servidor roda num computador no Brasil (a API da CAIXA só responde daqui) e o Cloudflare Quick Tunnel cria um link público grátis, sem conta. Fica em `C:\QuinaPremium`, porta 8789, separado do app da Lotofácil (`C:\NovaTanabiPremium`, porta 8787) e do app da Mega (`C:\QuinaPremium`, porta 8788).

1. Monte o pacote (pasta com `servidor\` = server sem node_modules, `app\` = app/dist feito com `npm run build`, e estes .ps1) e rode `powershell -ExecutionPolicy Bypass -File instalar.ps1`.
2. Crie `C:\QuinaPremium\dados\convites.json`: `[{"codigo":"QUINA-XXXX","nome":"Fulano","premium":true}]`.
3. Rode `C:\QuinaPremium\iniciar.ps1`. O link aparece na tela e em `link.txt`.

- Reinicia sozinho quando o usuário entra no Windows; o link muda a cada reinício.
- Resultados e prêmios: de segunda a sábado às 21h30, 22h30 e 23h30, e todo dia às 9h (só aceita o concurso quando a CAIXA e a segunda fonte batem).
- Registros em `C:\QuinaPremium\logs`.

## Convivência com os apps da Lotofácil e da Mega

Os três rodam no mesmo computador sem se tocar: pastas, portas, tarefas agendadas e links separados. Cada script só para os processos cuja linha de comando tem a própria pasta (`QuinaPremium`, `MegaSenaPremium` ou `NovaTanabiPremium`). A tarefa "QuinaPremium - Vigiar servidor" confere a cada 10 minutos se o servidor da Quina responde e, se não, liga de novo. As contas longas de matrizes rodam com prioridade baixa.
