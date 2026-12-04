// Monta o dados.json da versão de teste do app (sem servidor) a partir de server/data.
// node src/jobs/dados-teste.ts <saida.json>   — atenção: leva os filtros junto; só para o link de teste.
import { readFile, writeFile } from 'node:fs/promises';
const dir = new URL('../../data/', import.meta.url);
const ler = async (f: string) => readFile(new URL(f, dir), 'utf8');
const res = JSON.parse(await ler('resultados.json')) as { concurso: number; data: string; dezenas: number[] }[];
const premios = JSON.parse(await ler('premios.json'));
const resultados = res.map((r) => { const l = premios.porConcurso[r.concurso] ?? []; return [r.concurso, r.data, r.dezenas, l.length ? [...l.slice(0, 6), l[10] ?? 0, l[11] ?? 0] : [], l[6] ?? 0, l[7] ?? [], l[8] ?? [], l[9] ?? 0]; });
const p = premios.proximo ?? {};
const dados = { resultados, clg: await ler('filtros.clg'), base: JSON.parse(await ler('acertos-base.json')), proximo: { concurso: p.concurso, data: p.data, estimado: p.estimativa, acumulado: p.acumulado, especial: p.especial, local: p.local } };
await writeFile(process.argv[2] ?? 'dados.json', JSON.stringify(dados));
console.log(`dados de teste até o concurso ${res.at(-1)!.concurso}`);
