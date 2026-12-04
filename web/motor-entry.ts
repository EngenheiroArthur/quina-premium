// Motor para o navegador (versão de teste): mesmo código do servidor, sem acesso a disco.
import { Cnk, toMask, POR_JOGO } from '../server/src/engine/bits.ts';
import { run, falhas, indexar, contarAcertos } from '../server/src/engine/generate.ts';
import { matrizCobertura, matrizRapida, fechar, GARANTIA, type TipoFechamento } from '../server/src/engine/fechamento.ts';
import { parseClg, autoUpdate, compile, dezenasDinamicas, maxPorTamanho, valueOf, type Filter } from '../server/src/filters/clg.ts';
import { custo, LIMITE_GULOSO } from '../server/src/engine/matrizes-custo.ts';

const memo = new Map<string, Int32Array>();
function matriz(v: number, k: number, t: number): Int32Array {
  const ch = `${v}-${k}-${t}`; let m = memo.get(ch);
  if (!m) { m = k - t <= 0 || t <= 0 || custo(v, k, t) <= LIMITE_GULOSO ? matrizCobertura(v, k, t) : matrizRapida(v, k, t, { candidatos: 16 }); memo.set(ch, m); }
  return m;
}

export interface Pedido { fixas: number[]; variaveis: number[]; tipo: TipoFechamento; tolerancia: number; usarFiltros: boolean; linhasAuto: boolean; desligados: string[]; limite: number }

export function preparar(clg: string, hist: number[][], base: any, linhasAuto: boolean): Filter[] {
  const f = parseClg(clg); autoUpdate(f, hist, base, linhasAuto ? { linhasAuto: 0.975 } : {}); return f;
}

export function gerar(clg: string, hist: number[][], base: any, p: Pedido) {
  const f = preparar(clg, hist, base, p.linhasAuto);
  const F = p.usarFiltros ? compile(f, hist, { off: p.desligados }) : { grp: [], ac: [], hist: null };
  const k = POR_JOGO - p.fixas.length;
  if (p.tipo === 'quina') {
    const r = run(F, p.tolerancia, p.fixas, p.variaveis, { limite: p.limite });
    return { fechamento: Cnk(p.variaveis.length, k), total: r.total, jogos: r.jogos, garantia: POR_JOGO };
  }
  const jogos = fechar(p.tipo, p.fixas, p.variaveis, matriz);
  const cnt = new Int32Array(POR_JOGO + 1), ok: number[][] = []; let total = 0;
  for (const j of jogos) { const m = toMask(j); if (falhas(F, j, m.lo, m.mi, m.hi, p.tolerancia, cnt) <= p.tolerancia) { total++; if (ok.length < p.limite) ok.push(j); } }
  return { fechamento: jogos.length, total, jogos: ok, garantia: GARANTIA[p.tipo] };
}

export { Cnk, parseClg, dezenasDinamicas, maxPorTamanho, valueOf, indexar, contarAcertos };
