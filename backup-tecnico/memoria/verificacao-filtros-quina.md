---
name: verificacao-filtros-quina
description: Como conferir se os filtros do corte estavam em dia antes de apostar (pedido "PODE APOSTAR?")
---
- Os filtros dinâmicos NÃO ficam gravados no dados\filtros.clg (o arquivo tem dezenas velhas de propósito): o servidor recalcula tudo em memória (autoUpdate) ao recarregar resultados.json (até 30 s). Conferir pelo código do próprio servidor (C:\QuinaPremium\servidor\src, node roda .ts direto) e por um script independente, em %TEMP%, apagando depois.
- Desktop Commander com shell "powershell.exe" aceita $ direto (não precisa -EncodedCommand).
- CAIXA oficial: Invoke-RestMethod https://servicebus2.caixa.gov.br/portaldeloterias/api/quina (só do House; o container é bloqueado).
- Quando o jogo foi gerado: dados\uso.json conta por dia (horário de Brasília) as telas abertas; "jogos" = tela Gerar jogos. Hora em que o concurso entrou: logs\vigia.log / horário do resultados.json.
- 12/12/2026: app em dia (7184 = CAIXA, filtros iguais à conta independente), mas a tela de jogos não era aberta desde 08/12 → resposta GERE DE NOVO. Jogos feitos com filtros de 1 a 4 concursos atrás: ~15% reprovam nos filtros do dia.
- O clg da Quina só tem ACERTO 0 a 4 (sem ACERTO 5): 2120 quinas já sorteadas passariam no corte. Antonio avisado 12/12; nada alterado.
- PR 13 (12/12) FECHADO SEM JUNTAR pelo Antonio em 13/12 (branch claude/project-thread-pjgdk7 guarda a mudança): Acerto 5, LINHAS 7, margem das linhas 95%, 87→47 filtros. PDF em quina/filtros-quina-premium-2026-12-12.pdf. Backup antes-acerto5-2026-12-12 feito.
- PR 15 (13/12, PUBLICADO; substitui o PR 13): regra oficial dos 3 apps = cada filtro passa ≥95% dos reais em 300 e 1.000 (montado na véspera); "% corta" = conta exata nas 24.040.016. 54 filtros, Reis 52,0/81,8/93,6/97,8% (meta 55/82/92/96 ±5). Antes: 85 filtros, Reis 29,2/66,5/87,1/95,5%; Antonio quer comparação sempre com o que está no ar. Ímpares 1–5 e Lado Esq. 0–4 ficam (pedido dele: manter, cortando um extremo). Arthur 02/09 voltam; 01/10/18/23 saem (correlação). Codinomes com o dicionário dos 3 apps em server/data/codinomes.json. Grátis = 16 do PR 13 (com Rubi e Fluorita). PDFs em quina/*-2026-12-13.pdf.
- ARMADILHA: os números de "corta" e dos Reis de 12/12 vieram de um gerador LCG (mod 2^31) que dá jogos tortos; usar Math.random/numpy. Os Reis antigos também contaram cada Acerto separado; o motor conta a família no máximo 1 vez (generate.ts).
- "Reis e Rainhas" = tolerância do corte (Jogos.tsx NIVEIS): Arthur 0, Antônio 1, Laura 2, Luana 3 pedras reprovadas. Todos usam os MESMOS filtros e faixas.
- L1 = exatamente 3 no código (L00 = 4+ não existe no clg); se um dia alguma dezena sair 4+ vezes em 10, ela fica fora das 4 linhas.
