# Quina Premium · Estudos para Quina

App de estudos e geração de jogos da Quina da Lotérica Nova Tanabi, na mesma metodologia do Nova Tanabi Premium (Lotofácil) e do MegaSena Premium. Projeto independente: não usa nem altera nada dos outros dois.

## Estrutura

| Pasta | O que tem |
| --- | --- |
| `server/` | Motor de filtros (80 dezenas, 5 por jogo; máscaras de 3 palavras: 1–30, 31–60, 61–80), leitura do .clg do COLOGA, filtros automáticos, backtest e dados. |

## Regras do produto

- Nunca prometer ganho. Filtros reduzem jogos, não mudam a chance de cada jogo (1 em 24.040.016).
- A lógica dos filtros fica no servidor; o assinante vê só o nome codificado e a margem de cobertura.
- Sem marca "Quina"/"CAIXA" no nome ou ícone; o app não é oficial.
| `extensao/` | Extensão do Chrome/Edge que coloca os jogos no carrinho da Quina no site Loterias Online da CAIXA (ver `extensao/README.md`). |
| `planilha/` | Gerador da planilha de estudo (Cálculo Acerto, filtros, backtest, resultados, dezenas). |

## Como rodar

```
cd server
npm install
npm test                         # 22 testes, incluindo os 1.200 e os 1.682 jogos do COLOGA de novembro/2026
node src/jobs/estudo.ts 500 0.95 # backtest dos últimos 500 concursos e faixas sugeridas (≈9 min)
cd .. && python3 planilha/gerar_planilha.py
```

## Fechamentos

| Tipo | Garantia (se as 5 sorteadas estiverem nas dezenas escolhidas) | Como é feito |
| --- | --- | --- |
| Quina | 5 acertos | todas as combinações (gerador filtra no caminho) |
| Quadra | 4 acertos | matriz reduzida (guloso até ~26 dezenas, versão rápida acima) |
| Terno | 3 acertos | matriz reduzida |

Com fixas, a matriz cobre só as variáveis (jogos de 5 − fixas, garantia − fixas; no máximo 4 fixas). As matrizes dependem só da quantidade de dezenas e ficam em cache (`npm run matrizes` pré-calcula de 20 a 50 dezenas). Depois do fechamento entram os filtros (`src/engine/bolao.ts`).

Exemplo (concurso 7177, base = saíram nos últimos 10 sem a linha zero, 40 dezenas): quina 658.008 jogos → 46.856 com os filtros; quadra 11.910 → 859; terno 582 → 34.

## Filtros automáticos (conferidos contra o quina 2026.clg de novembro do COLOGA)

| Filtro | Regra |
| --- | --- |
| ÚLTIMO CONCURSO | dezenas do concurso anterior |
| L01, L02, L03, L04 | saíram exatamente 3, 2, 1 e 0 vezes nos últimos 10 concursos (método da folha do Antonio) |
| Faixa automática das linhas e do CICLO (opcional) | `autoUpdate(..., { linhasAuto: 0.975 })`: 1–4 dezenas 0–1, 5–12 0–2, 13–23 0–3, 24–39 0–4, 40+ 0–5 (chance de cada quantidade, hipergeométrica) |
| L00 (opcional) | linha zero: saíram 4 ou mais vezes nos últimos 10, raramente voltam |
| MÉDIA ZERO | saíram exatamente 6 vezes nos últimos 100 (a média, 100 × 5 ÷ 80 = 6,25) |
| CICLO | ainda não saíram no ciclo atual (fecha quando as 80 saíram) |
| TOP 60 / DOW 60 | aceitos se aparecerem no .clg (10 mais e 10 menos sorteadas nos últimos 60); o clg da Quina não usa |
| ACERTO 0 a 4 | faixa da base (`data/acertos-base.json`, planilha "Cálculo Acerto Quina", base 6330) escalada para o concurso alvo |

## Versão de teste (web)

`web/` é uma página única com o mesmo motor rodando no navegador (`motor.js`, gerado de `web/motor-entry.ts` com esbuild) e os dados em `dados.json`. Serve para testar enquanto o servidor e o app definitivos não ficam prontos.

```
cd web && npx esbuild@0.24.0 motor-entry.ts --bundle --format=iife --global-name=Motor --target=es2020 --outfile=motor.js
```

## Implantação

`implantacao/windows/` instala o servidor em `C:\QuinaPremium` (porta 8789), ao lado da Lotofácil (`C:\NovaTanabiPremium`, 8787) e da Mega (`C:\MegaSenaPremium`, 8788), sem tocar neles. A Quina sorteia de segunda a sábado; a atualização de resultados roda nesses dias às 21h30, 22h30 e 23h30.
