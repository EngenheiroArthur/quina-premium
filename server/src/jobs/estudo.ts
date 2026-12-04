// Estudo completo: calibração das faixas, backtest e tamanho do fechamento com as faixas atuais e as sugeridas.
// Uso: node src/jobs/estudo.ts [concursos=500] [cobertura=0.95]  -> grava saida/estudo.json e saida/filtros-sugeridos.clg
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { parseClg, toClg, autoUpdate, compile } from '../filters/clg.ts';
import { calibrar } from '../studies/calibrar.ts';
import { backtest } from '../studies/backtest.ts';
import { run } from '../engine/generate.ts';

const dir = new URL('../../', import.meta.url);
const R: number[][] = JSON.parse(readFileSync(new URL('data/resultados.json', dir), 'utf8')).map((r: any) => r.dezenas);
const base = JSON.parse(readFileSync(new URL('data/acertos-base.json', dir), 'utf8'));
const clg = readFileSync(new URL('data/filtros.clg', dir), 'latin1');
const N = +(process.argv[2] ?? 500), alvo = +(process.argv[3] ?? 0.95), de = R.length - N + 1;

const cal = calibrar(clg, R, base, de, alvo);
// .clg sugerido: faixas novas (ACERTO vira base nova proporcional)
const sug = parseClg(clg);
const novaBase = { ref: R.length + 1, rows: [] as Array<[number, number, number]> };
let i = 0;
for (const f of sug) {
  if (f.kind === 'other') continue;
  const c = cal.filtros[i++];
  if (f.kind === 'ac') novaBase.rows.push([f.k ?? 0, c.sugerida[0], c.sugerida[1]]);
  else { f.min = c.sugerida[0]; f.max = c.sugerida[1]; }
}
const sugTxt = toClg(sug);
const btAtual = backtest(clg, R, base, de), btSug = backtest(sugTxt, R, novaBase, de);

const todas = Array.from({ length: 80 }, (_, k) => k + 1);
const tamanho = (txt: string, b: typeof base, tol: number) => {
  const f = parseClg(txt); autoUpdate(f, R, b);
  return run(compile(f, R), tol, [], todas, { limite: 0 }).total;
};
const fechamento = {
  atual: [0, 1, 2].map((t) => tamanho(clg, base, t)),
  sugerido: [0, 1, 2].map((t) => tamanho(sugTxt, novaBase, t)),
};
mkdirSync(new URL('saida/', dir), { recursive: true });
writeFileSync(new URL('saida/filtros-sugeridos.clg', dir), sugTxt, 'latin1');
writeFileSync(new URL('saida/acertos-base-sugerida.json', dir), JSON.stringify(novaBase));
writeFileSync(new URL('saida/estudo.json', dir), JSON.stringify({ geradoEm: new Date().toISOString(), ultimo: R.length, de, alvo, cal, novaBase,
  backtest: { atual: btAtual, sugerido: btSug }, fechamento }));
console.log('backtest atual', btAtual.porFalhas, 'sugerido', btSug.porFalhas);
console.log('fechamento (tol 0,1,2) atual', fechamento.atual, 'sugerido', fechamento.sugerido);
