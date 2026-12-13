// Backtest: para cada concurso passado, monta os filtros como estariam na véspera
// (ÚLTIMO CONCURSO, grupos dinâmicos e ACERTO recalculados) e confere se o resultado real passaria.
import { toMask } from '../engine/bits.ts';
import { falhas, indexar } from '../engine/generate.ts';
import { parseClg, autoUpdate, compile, valueOf, type Filter, type AcertosBase } from '../filters/clg.ts';
import { contarAcertos } from '../engine/generate.ts';

export interface PorFiltro { nome: string; passou: number; total: number }
export interface LinhaBacktest { concurso: number; falhas: number; reprovadoEm: string[] }
export interface Backtest {
  de: number; ate: number; concursos: number;
  /** quantos concursos o resultado real passou com 0, 1, 2, 3+ filtros reprovados */
  porFalhas: number[];
  porFiltro: PorFiltro[];
  linhas: LinhaBacktest[];
}

/** Se o filtro aprova o jogo (nums crescentes). */
export function aprova(f: Filter, nums: readonly number[], prev: readonly number[] | null, acertos?: Int32Array): boolean {
  if (f.kind === 'other' || f.semEfeito) return true;
  if (f.kind === 'ac') { const c = acertos ? acertos[f.k ?? 0] : 0; return c >= f.min && c <= f.max; }
  const v = valueOf(f, nums, prev);
  return v == null || (v >= f.min && v <= f.max);
}

/**
 * hist = todos os resultados (concurso 1 em hist[0]). Testa os concursos de `de` até `ate`.
 * clgTxt = texto do .clg (as faixas do usuário ficam fixas; só os automáticos mudam).
 */
export function backtest(clgTxt: string, hist: ReadonlyArray<readonly number[]>, base: AcertosBase, de: number, ate = hist.length): Backtest {
  const modelo = parseClg(clgTxt);
  const ativos = modelo.filter((f) => f.kind !== 'other');
  const porFiltro: PorFiltro[] = ativos.map((f) => ({ nome: f.name, passou: 0, total: 0 }));
  const porFalhas = [0, 0, 0, 0];
  const linhas: LinhaBacktest[] = [];
  for (let n = Math.max(2, de); n <= ate; n++) {
    const antes = hist.slice(0, n - 1), real = [...hist[n - 1]].sort((a, b) => a - b);
    const f = parseClg(clgTxt);
    autoUpdate(f, antes, base);
    const idx = indexar(antes);
    const ac = contarAcertos(real, idx);
    const reprovadoEm: string[] = [];
    let i = 0;
    for (const x of f) {
      if (x.kind === 'other') continue;
      const ok = aprova(x, real, antes[antes.length - 1], ac);
      porFiltro[i].total++; if (ok) porFiltro[i].passou++; else reprovadoEm.push(x.name);
      i++;
    }
    // conferência cruzada com o gerador
    const m = toMask(real);
    const fg = falhas(compile(f, antes, { histIdx: idx }), real, m.lo, m.mi, m.hi, 99);
    const acReprov = f.filter((x) => x.kind === 'ac' && reprovadoEm.includes(x.name)).length;
    const esperado = reprovadoEm.length - acReprov + (acReprov ? 1 : 0);
    if (fg !== esperado) throw new Error(`backtest e gerador discordam no concurso ${n}: ${fg} x ${esperado}`);
    porFalhas[Math.min(3, reprovadoEm.length)]++;
    linhas.push({ concurso: n, falhas: reprovadoEm.length, reprovadoEm });
  }
  return { de, ate, concursos: linhas.length, porFalhas, porFiltro, linhas };
}
