# Servidor da Quina no Windows (sem custo)

Mesmo esquema dos apps da Lotofácil e da Mega: o servidor roda num computador no Brasil (a API da CAIXA só responde daqui) e o Cloudflare Quick Tunnel cria um link público grátis, sem conta. Fica em `C:\QuinaPremium`, porta 8789, separado do app da Lotofácil (`C:\NovaTanabiPremium`, porta 8787) e do app da Mega (`C:\QuinaPremium`, porta 8788).

1. Monte o pacote (pasta com `servidor\` = server sem node_modules, `app\` = app/dist feito com `npm run build`, e estes .ps1) e rode `powershell -ExecutionPolicy Bypass -File instalar.ps1`.
2. Crie `C:\QuinaPremium\dados\convites.json`: `[{"codigo":"QUINA-XXXX","nome":"Fulano","premium":true}]`.
3. Rode `C:\QuinaPremium\iniciar.ps1`. O link aparece na tela e em `link.txt`.

- Reinicia sozinho quando o usuário entra no Windows; o link muda a cada reinício.
- Resultados e prêmios: pelo calendário da CAIXA (o vigia, a cada 10 min, busca meia hora depois do sorteio do próximo concurso até ele entrar: seg-sáb a partir das 21h30, domingo das 11h30, 24/12 das 17h30; em dia sem sorteio não busca) e também, como reserva, todas as noites às 21h30, 22h30 e 23h30, e todo dia às 9h (só aceita o concurso quando a CAIXA e uma fonte de conferência batem: a segunda fonte, loteriascaixa-api; se ela estiver fora do ar ou atrasada, a terceira, api.guidi.dev.br. Se alguma conferência divergir, o concurso não entra).
- Registros em `C:\QuinaPremium\logs`.

## Convivência com os apps da Lotofácil e da Mega

Os três rodam no mesmo computador sem se tocar: pastas, portas, tarefas agendadas e links separados. As contas longas de matrizes rodam com prioridade baixa.

## Ligar sozinho com o Windows (sem login)

`ligar-com-windows.ps1` (chamado pelo `instalar.ps1`) põe as tarefas Servidor, Vigiar e Atualizar resultados da Quina no modo S4U do Agendador: ligam 1 minuto depois do Windows, sem ninguém entrar e sem guardar senha.

Nesse modo um processo não enxerga os outros, então servidor, túnel e vigia conversam por arquivos em `C:\QuinaPremium\estado`:

- `cuidador.txt`: batida do `iniciar.ps1` a cada 20 s enquanto ele cuida do link (só um cuidador por vez).
- `tunel.txt` / `servidor.txt`: número do processo do túnel e do servidor.
- `religar-link.pedido`: pede ao cuidador para trocar o link.
- `reiniciar.pedido`: o `atualizar-codigo.ps1` pede ao vigia para reiniciar o servidor.

A tarefa "QuinaPremium - Vigiar servidor" roda a cada 10 minutos:

- confere o link pela internet;
- refaz `link.txt` e os atalhos do link (na pasta e na Área de Trabalho) se sumirem;
- se o link não responde, pede outro ao cuidador ou, sem cuidador, liga `iniciar.ps1 -SoTunel`;
- religa o servidor se ele não responder.

Os logs ficam em `logs\`: `tunel-reinicios.log` (link), `vigia.log`, `iniciar.log` e `ligar-com-windows.log`.

## Aviso da busca de resultados (só a administração vê)
A cada rodada, a rotina de resultados grava `dados\situacao-resultados.json` (última busca, último concurso publicado pela CAIXA e, se houver, o concurso pendente com o motivo e desde quando).
Quem entra com o código de administração vê no topo do app um aviso quando um resultado está atrasado ou pendente, e na tela Conta a situação sempre. Os clientes não veem nada (o servidor responde 403 para eles em `/v1/admin/situacao`).
