import { pc, stats, csnOf, Cnk, bitLo, bitMi, bitHi, POR_JOGO, DEZENAS } from './bits.ts';

/** Grupo compilado: máscara do grupo e faixa de dezenas do jogo dentro dele. */
export interface Grupo { lo: number; mi: number; hi: number; min: number; max: number }

/** Histórico em formato de busca rápida para ACERTOS: um conjunto de bits por dezena (bit j = sorteio j). */
export interface HistIdx { n: number; words: number; porDezena: Uint32Array[]; ultimaPalavra: number }

export function indexar(hist: ReadonlyArray<readonly number[]>): HistIdx {
  const n = hist.length, words = Math.ceil(n / 32) || 1;
  const porDezena: Uint32Array[] = [];
  for (let d = 0; d <= DEZENAS; d++) porDezena.push(new Uint32Array(words));
  hist.forEach((s, j) => { for (const d of s) porDezena[d][j >>> 5] |= 1 << (j & 31); });
  const resto = n & 31;
  return { n, words, porDezena, ultimaPalavra: resto ? ((1 << resto) - 1) >>> 0 : 0xffffffff };
}

/** Quantos sorteios do histórico teriam k acertos com este jogo (k = 0 a 5). */
export function contarAcertos(nums: readonly number[], H: HistIdx, out = new Int32Array(POR_JOGO + 1)): Int32Array {
  out.fill(0);
  const P = nums.map((d) => H.porDezena[d]);
  for (let w = 0; w < H.words; w++) {
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < P.length; i++) {
      const x = P[i][w], c0 = b0 & x; b0 ^= x;
      const c1 = b1 & c0; b1 ^= c0; b2 |= c1;
    }
    const v = w === H.words - 1 ? H.ultimaPalavra : 0xffffffff;
    const n0 = ~b0, n1 = ~b1, n2 = ~b2;
    out[0] += pc(n0 & n1 & n2 & v); out[1] += pc(b0 & n1 & n2 & v); out[2] += pc(n0 & b1 & n2 & v);
    out[3] += pc(b0 & b1 & n2 & v); out[4] += pc(n0 & n1 & b2 & v); out[5] += pc(b0 & n1 & b2 & v);
  }
  return out;
}

/** Filtros já compilados para o gerador. */
export interface Compiled {
  grp: Grupo[];
  soma?: [number, number];
  seq?: [number, number];
  /** true: SEQUÊNCIA conta pares seguidos (COLOGA); false: maior sequência */
  seqP?: boolean;
  amp?: [number, number];
  csn?: [number, number];
  /** ACERTOS: [k, mín, máx] de sorteios do histórico com k acertos */
  ac: Array<[number, number, number]>;
  hist: HistIdx | null;
}

export const SEM_FILTROS: Compiled = { grp: [], ac: [], hist: null };

/** Quantos filtros o jogo reprova (para no primeiro acima de tol). nums em ordem crescente. */
export function falhas(F: Compiled, nums: readonly number[], lo: number, mi: number, hi: number, tol: number, cnt = new Int32Array(POR_JOGO + 1)): number {
  let fail = 0;
  const g = F.grp;
  for (let i = 0; i < g.length; i++) {
    const c = pc(lo & g[i].lo) + pc(mi & g[i].mi) + pc(hi & g[i].hi);
    if (c < g[i].min || c > g[i].max) { if (++fail > tol) return fail; }
  }
  if (F.csn) { const c = csnOf(nums); if (c < F.csn[0] || c > F.csn[1]) if (++fail > tol) return fail; }
  if (F.soma || F.seq || F.amp) {
    const st = stats(nums);
    if (F.soma && (st.s < F.soma[0] || st.s > F.soma[1])) if (++fail > tol) return fail;
    if (F.seq) { const q = F.seqP === false ? st.best : st.pairs; if (q < F.seq[0] || q > F.seq[1]) if (++fail > tol) return fail; }
    if (F.amp && (st.amp < F.amp[0] || st.amp > F.amp[1])) if (++fail > tol) return fail;
  }
  if (F.ac.length && F.hist) {
    contarAcertos(nums, F.hist, cnt);
    for (const [k, a, b] of F.ac) if (cnt[k] < a || cnt[k] > b) { fail++; break; }
  }
  return fail;
}

export type Progress = (fraction: number, found: number) => void;

/**
 * Percorre todas as combinações de (5 - fixas) variáveis e devolve os jogos aprovados (cada um com 5 dezenas crescentes).
 * tol = quantos filtros podem falhar. w/W dividem o trabalho entre W processos (este é o w).
 * limite: para de guardar depois de tantos jogos aprovados (mas continua contando).
 */
export function run(F: Compiled, tol: number, fixas: readonly number[], variaveis: readonly number[],
  opt: { w?: number; W?: number; limite?: number; onProg?: Progress } = {}): { jogos: number[][]; total: number; avaliados: number } {
  const w = opt.w ?? 0, W = opt.W ?? 1, limite = opt.limite ?? Infinity;
  const fx = [...fixas].sort((a, b) => a - b), vb = [...variaveis].sort((a, b) => a - b);
  const k = POR_JOGO - fx.length, nv = vb.length;
  const jogos: number[][] = [];
  if (k < 0 || k > nv) return { jogos, total: 0, avaliados: 0 };
  let fLo = 0, fMi = 0, fHi = 0; for (const d of fx) { fLo |= bitLo(d); fMi |= bitMi(d); fHi |= bitHi(d); }
  const vLo = vb.map(bitLo), vMi = vb.map(bitMi), vHi = vb.map(bitHi);
  const tot = Cnk(nv, k), cnt = new Int32Array(POR_JOGO + 1);
  const idx = Array.from({ length: k }, (_, i) => i);
  const nums = new Array<number>(POR_JOGO);
  const rest: Compiled = { ...F, grp: [] };
  let leaf = 0, total = 0;
  while (true) {
    if (leaf % W === w) {
      let lo = fLo, mi = fMi, hi = fHi;
      for (let i = 0; i < k; i++) { lo |= vLo[idx[i]]; mi |= vMi[idx[i]]; hi |= vHi[idx[i]]; }
      // grupos primeiro (barato), dezenas ordenadas só se passar
      let fail = 0;
      const g = F.grp;
      for (let i = 0; i < g.length; i++) {
        const c = pc(lo & g[i].lo) + pc(mi & g[i].mi) + pc(hi & g[i].hi);
        if (c < g[i].min || c > g[i].max) { if (++fail > tol) break; }
      }
      if (fail <= tol) {
        // junta fixas e variáveis em ordem crescente
        let a = 0, b = 0, o = 0;
        while (a < fx.length || b < k) nums[o++] = b >= k || (a < fx.length && fx[a] < vb[idx[b]]) ? fx[a++] : vb[idx[b++]];
        if (fail + falhas(rest, nums, lo >>> 0, mi >>> 0, hi >>> 0, tol - fail, cnt) <= tol) {
          total++;
          if (jogos.length < limite) jogos.push(nums.slice());
        }
      }
    }
    leaf++;
    if (opt.onProg && (leaf & 0xfffff) === 0) opt.onProg(leaf / tot, total);
    // próxima combinação
    let i = k - 1;
    while (i >= 0 && idx[i] === nv - k + i) i--;
    if (i < 0) break;
    idx[i]++;
    for (let j = i + 1; j < k; j++) idx[j] = idx[j - 1] + 1;
  }
  return { jogos, total, avaliados: tot };
}
