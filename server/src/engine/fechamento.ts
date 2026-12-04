// Fechamentos (matrizes de cobertura) só com matemática, sobre índices 0..v-1.
// Garantia t: se as dezenas sorteadas que caem nas variáveis estiverem todas entre as v escolhidas,
// pelo menos um jogo acerta t delas. A matriz depende só de (v, k, t) e é trocada depois pelas dezenas reais.
import { Cnk, POR_JOGO } from './bits.ts';

/** Posição colex de um subconjunto crescente de índices. */
export function rankColex(a: ArrayLike<number>, k: number): number {
  let r = 0;
  for (let j = 0; j < k; j++) r += Cnk(a[j], j + 1);
  return r;
}

/** Subconjunto (crescente) na posição colex r. */
export function unrankColex(r: number, k: number, v: number, out = new Int32Array(k)): Int32Array {
  let x = v - 1;
  for (let j = k; j >= 1; j--) {
    while (Cnk(x, j) > r) x--;
    out[j - 1] = x; r -= Cnk(x, j); x--;
  }
  return out;
}

/**
 * Percorre os vizinhos de `a` (k índices de 0..v-1): subconjuntos que trocam até d elementos (d = 0, 1 ou 2),
 * chamando cb(rank). Inclui o próprio conjunto.
 */
export function vizinhos(a: Int32Array, k: number, v: number, d: number, cb: (r: number) => void, tmp = new Int32Array(k), fora = new Int32Array(v)) {
  cb(rankColex(a, k));
  if (d < 1) return;
  // dezenas fora do conjunto
  let nf = 0;
  for (let x = 0, j = 0; x < v; x++) { if (j < k && a[j] === x) j++; else fora[nf++] = x; }
  const montar = (sem1: number, sem2: number, com1: number, com2: number) => {
    // a sem as posições sem1/sem2, com os índices com1/com2, em ordem
    let o = 0, i = 0;
    const add = [com1, com2].filter((x) => x >= 0).sort((p, q) => p - q);
    let ia = 0;
    for (; i < k; i++) {
      if (i === sem1 || i === sem2) continue;
      while (ia < add.length && add[ia] < a[i]) tmp[o++] = add[ia++];
      tmp[o++] = a[i];
    }
    while (ia < add.length) tmp[o++] = add[ia++];
    cb(rankColex(tmp, k));
  };
  for (let i = 0; i < k; i++) for (let f = 0; f < nf; f++) montar(i, -1, fora[f], -1);
  if (d < 2) return;
  for (let i = 0; i < k; i++) for (let i2 = i + 1; i2 < k; i2++)
    for (let f = 0; f < nf; f++) for (let f2 = f + 1; f2 < nf; f2++) montar(i, i2, fora[f], fora[f2]);
}

export type Progresso = (fracao: number) => void;

/**
 * Matriz de fechamento: jogos de k índices (de 0..v-1) tais que todo k-subconjunto tem um jogo com
 * pelo menos t em comum. Guloso preguiçoso com baldes (escolhe sempre o jogo que cobre mais conjuntos ainda descobertos).
 * Devolve as posições colex dos jogos escolhidos.
 */
export function matrizCobertura(v: number, k: number, t: number, onProg?: Progresso): Int32Array {
  const N = Cnk(v, k);
  if (k <= 0 || N === 0) return new Int32Array(0);
  const d = Math.max(0, k - Math.max(t, 0));
  if (d === 0) return Int32Array.from({ length: N }, (_, i) => i);
  if (t <= 0) return new Int32Array([0]);
  if (d > 2) throw new Error('garantia muito baixa para este fechamento');
  const cov = new Uint8Array(N), a = new Int32Array(k), tmp = new Int32Array(k), fora = new Int32Array(v);
  let sc = 0;
  const conta = (r: number) => { if (!cov[r]) sc++; };
  const pontos = (i: number) => { sc = 0; unrankColex(i, k, v, a); vizinhos(a, k, v, d, conta, tmp, fora); return sc; };
  const top = pontos(0);
  // baldes: no início todos valem o máximo
  const bk: number[][] = Array.from({ length: top + 1 }, () => []);
  for (let i = N - 1; i >= 0; i--) bk[top].push(i);
  const out: number[] = [];
  let cobertos = 0;
  const marca = (r: number) => { if (!cov[r]) { cov[r] = 1; cobertos++; } };
  for (let b = top; b > 0 && cobertos < N; b--) {
    const q = bk[b];
    while (q.length && cobertos < N) {
      const i = q.pop()!;
      const s = pontos(i);
      if (!s) continue;
      if (s >= b) { out.push(i); unrankColex(i, k, v, a); vizinhos(a, k, v, d, marca, tmp, fora); if (onProg && (out.length & 1023) === 0) onProg(cobertos / N); }
      else bk[s].push(i);
    }
  }
  return Int32Array.from(out);
}

/**
 * Versão rápida para fechamentos grandes: percorre os conjuntos em ordem; cada um ainda descoberto vira jogo
 * (escolhendo, entre ele e alguns vizinhos sorteados, o que cobre mais descobertos). Depois tira os jogos redundantes.
 */
export function matrizRapida(v: number, k: number, t: number, opt: { candidatos?: number; semente?: number; onProg?: Progresso } = {}): Int32Array {
  const N = Cnk(v, k);
  if (k <= 0 || N === 0) return new Int32Array(0);
  const d = Math.max(0, k - Math.max(t, 0));
  if (d === 0) return Int32Array.from({ length: N }, (_, i) => i);
  if (t <= 0) return new Int32Array([0]);
  if (d > 2) throw new Error('garantia muito baixa para este fechamento');
  const cand = opt.candidatos ?? 8;
  let seed = opt.semente ?? 1;
  const rnd = () => { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; return seed / 4294967296; };
  const cnt = new Uint16Array(N), a = new Int32Array(k), b = new Int32Array(k), tmp = new Int32Array(k), fora = new Int32Array(v);
  const out: number[] = [];
  let sc = 0;
  const conta = (r: number) => { if (!cnt[r]) sc++; };
  const pontos = (i: number) => { sc = 0; unrankColex(i, k, v, b); vizinhos(b, k, v, d, conta, tmp, fora); return sc; };
  const marca = (r: number) => { if (cnt[r] < 65535) cnt[r]++; };
  for (let i = 0; i < N; i++) {
    if (cnt[i]) continue;
    // candidatos: o próprio conjunto e vizinhos dele sorteados (todos cobrem o conjunto i)
    let melhor = i, mp = pontos(i);
    unrankColex(i, k, v, a);
    for (let c = 0; c < cand; c++) {
      let nf = 0; for (let x = 0, j = 0; x < v; x++) { if (j < k && a[j] === x) j++; else fora[nf++] = x; }
      const trocas = 1 + Math.floor(rnd() * d);
      const novo = Array.from(a);
      const pos = new Set<number>(); while (pos.size < trocas) pos.add(Math.floor(rnd() * k));
      const ent = new Set<number>(); while (ent.size < trocas) ent.add(fora[Math.floor(rnd() * nf)]);
      const ps = [...pos], es = [...ent];
      ps.forEach((p, q) => { novo[p] = es[q]; });
      novo.sort((x, y) => x - y);
      const r = rankColex(novo, k), s2 = pontos(r);
      if (s2 > mp) { mp = s2; melhor = r; }
    }
    out.push(melhor); unrankColex(melhor, k, v, a); vizinhos(a, k, v, d, marca, tmp, fora);
    if (opt.onProg && (out.length & 255) === 0) opt.onProg(i / N);
  }
  // tira redundantes: um jogo cujos conjuntos cobertos já estão todos cobertos por outros
  const fica: number[] = [];
  for (let j = out.length - 1; j >= 0; j--) {
    unrankColex(out[j], k, v, a);
    let redundante = true;
    vizinhos(a, k, v, d, (r) => { if (cnt[r] < 2) redundante = false; }, tmp, fora);
    if (redundante) vizinhos(a, k, v, d, (r) => { cnt[r]--; }, tmp, fora);
    else fica.push(out[j]);
  }
  return Int32Array.from(fica.reverse());
}

/** Confere a garantia de uma matriz (para testes). */
export function confereCobertura(jogos: Int32Array, v: number, k: number, t: number): boolean {
  const N = Cnk(v, k), d = k - t, cov = new Uint8Array(N), a = new Int32Array(k);
  for (const r of jogos) { unrankColex(r, k, v, a); vizinhos(a, k, v, d, (x) => { cov[x] = 1; }); }
  return cov.every((x) => x === 1);
}

export type TipoFechamento = 'quina' | 'quadra' | 'terno';
export const GARANTIA: Record<TipoFechamento, number> = { quina: 5, quadra: 4, terno: 3 };

/**
 * Fechamento com fixas: as fixas entram em todos os jogos; a matriz cobre as variáveis com jogos de 5 - fixas
 * e garantia (t - fixas). Devolve os jogos já com as dezenas reais, em ordem crescente.
 */
export function fechar(tipo: TipoFechamento, fixas: readonly number[], variaveis: readonly number[], obterMatriz = matrizCobertura): number[][] {
  const fx = [...fixas].sort((p, q) => p - q), vb = [...variaveis].sort((p, q) => p - q);
  const k = POR_JOGO - fx.length, t = GARANTIA[tipo] - fx.length, v = vb.length;
  if (k < 0) throw new Error('no máximo 5 fixas');
  if (k > v) throw new Error('dezenas insuficientes');
  if (k === 0) return [fx];
  const M = obterMatriz(v, k, t);
  const a = new Int32Array(k);
  return [...M].map((r) => { unrankColex(r, k, v, a); return [...fx, ...[...a].map((i) => vb[i])].sort((p, q) => p - q); });
}
