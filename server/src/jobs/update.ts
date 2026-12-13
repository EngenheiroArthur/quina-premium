// Atualização diária: node src/jobs/update.ts [caminho-do-historico]
// A Quina sorteia de segunda a sábado às 21h e, quando há, domingo às 11h (Brasília). Agendado às 21h30 e repetido de hora em hora; o vigia busca meia hora depois de cada sorteio.
// A API da CAIXA só responde a acessos do Brasil: rodar no computador da lotérica ou num servidor no Brasil.
import { fileURLToPath } from 'node:url';
import { readFile, writeFile, rename } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { carregar, salvar } from '../results/store.ts';
import { caixa, segundaFonte, terceiraFonte, getJson } from '../results/fontes.ts';
import { premioDe, paraLinha, type Premios } from '../results/premio.ts';
import { atualizar } from '../results/atualizar.ts';
import { novoRegistro, type RegistroBusca } from '../results/situacao.ts';

const URL_CAIXA = 'https://servicebus2.caixa.gov.br/portaldeloterias/api/quina';
const path = process.argv[2] ?? fileURLToPath(new URL('../../data/resultados.json', import.meta.url));
const hist = await carregar(path);
const rel = await atualizar(hist, caixa(), [segundaFonte(), terceiraFonte()]);
if (rel.adicionados.length) await salvar(path, hist);

// prêmios (rateio, acumulou, ganhadores) de cada concurso novo e a estimativa do próximo.
// Só informativo: se falhar, não atrapalha a atualização dos resultados e é refeito na próxima rodada.
const arq = join(dirname(path), 'premios.json');
let premios: Premios = { porConcurso: {}, proximo: null };
try { premios = JSON.parse(await readFile(arq, 'utf8')); } catch { /* primeiro uso */ }
const faltando = hist.slice(-20).map((r) => r.concurso).filter((n) => !premios.porConcurso[n]);
const ultimo = hist.at(-1)!.concurso;
const premio: Record<string, string> = {};
for (const n of new Set([...faltando, ultimo])) {
  try {
    const p = premioDe(await getJson(fetch, `${URL_CAIXA}/${n}`));
    premios.porConcurso[n] = paraLinha(p);
    if (n === ultimo) premios.proximo = p.proximo;
    premio[n] = 'ok';
  } catch (e) { premio[n] = 'erro: ' + (e as Error).message; }
}
await writeFile(arq + '.tmp', JSON.stringify(premios)); await rename(arq + '.tmp', arq);

// situação da busca (aviso que só a administração vê no app): qual concurso está pendente, desde quando e por quê
const arqSit = join(dirname(path), 'situacao-resultados.json');
let anterior: RegistroBusca | null = null;
try { anterior = JSON.parse(await readFile(arqSit, 'utf8')); } catch { /* primeiro uso */ }
try {
  const reg = novoRegistro(anterior, rel.pendentes, rel.ultimoOficial, new Date());
  await writeFile(arqSit + '.tmp', JSON.stringify(reg)); await rename(arqSit + '.tmp', arqSit);
} catch { /* só informativo */ }
console.log(JSON.stringify({ historico: hist.length, ...rel, premio }));
if (rel.pendentes.length) process.exitCode = 2;
