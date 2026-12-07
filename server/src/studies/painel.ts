// Estudos das dezenas da Quina (mesmas telas do app da Lotofácil e da Mega): painel das 80 dezenas, ciclos,
// painel geral (último concurso, atrasos, recordes), consulta de combinações e dezenas amigas.
// Tudo calculado só com o histórico oficial (hist[0] = concurso 1, dezenas em ordem).
import { toMask, inter, type Mask3 } from '../engine/bits.ts';

export const N = 80, K = 5;
const TODAS = Array.from({ length: N }, (_, i) => i + 1);
export const PRIMOS = new Set([2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47, 53, 59, 61, 67, 71, 73, 79]);
/** borda do volante de 8 linhas x 10 colunas */
export const MOLDURA = new Set(TODAS.filter((d) => d <= 10 || d >= 71 || d % 10 === 1 || d % 10 === 0));

export type Hist = ReadonlyArray<readonly number[]>;
/** número do concurso na posição `pos` (1 = primeiro do histórico). Sem a lista, a posição é o próprio número. */
export type Numeros = readonly number[] | undefined;
export const nro = (numeros: Numeros, pos: number) => (pos >= 1 && numeros?.[pos - 1]) || pos;
interface Idx { lo: Uint32Array; mi: Uint32Array; hi: Uint32Array; n: number }
let idxCache: { h: Hist; n: number; idx: Idx } | null = null;
function indice(hist: Hist): Idx {
  if (idxCache && idxCache.h === hist && idxCache.n === hist.length) return idxCache.idx;
  const lo = new Uint32Array(hist.length), mi = new Uint32Array(hist.length), hi = new Uint32Array(hist.length);
  hist.forEach((s, i) => { const m = toMask(s); lo[i] = m.lo; mi[i] = m.mi; hi[i] = m.hi; });
  const idx = { lo, mi, hi, n: hist.length };
  idxCache = { h: hist, n: hist.length, idx };
  return idx;
}
/** o concurso i tem todas as dezenas da máscara? */
const tem = (I: Idx, i: number, m: Mask3) => (I.lo[i] & m.lo) === m.lo && (I.mi[i] & m.mi) === m.mi && (I.hi[i] & m.hi) === m.hi;
const comb = (n: number, k: number) => { if (k < 0 || k > n) return 0; let r = 1; for (let i = 0; i < k; i++) r = (r * (n - i)) / (i + 1); return r; };

export interface Dezena { dezena: number; total: number; recentes: number; atraso: number; seguidas: number; saiuNoUltimo: boolean; faltaNoCiclo: boolean; faltaNoCicloAusentes: boolean }
export interface Ciclo { numero: number; concursos: number; fechouAgora: boolean; faltam: number[] }
export interface Painel { concurso: number; janela: number; dezenas: Dezena[]; ciclo: Ciclo; cicloAusentes: Ciclo; cicloInverso: { inicio: number; concursos: number; faltam: number[] }; repetidas: number | null }

/** Ciclo: começa vazio; quando as 80 dezenas aparecem, fecha e o próximo começa no concurso seguinte.
 *  Ciclo das ausentes: o mesmo, contando as dezenas que NÃO saíram em cada concurso. */
export function ciclo(hist: Hist, ausentes = false): Ciclo & { duracoes: number[] } {
  let visto = new Set<number>(), numero = 1, inicio = 0, fechouAgora = false;
  const duracoes: number[] = [];
  hist.forEach((s, i) => {
    if (fechouAgora) { visto = new Set(); numero++; inicio = i; }
    if (ausentes) { for (const d of TODAS) if (!s.includes(d)) visto.add(d); } else for (const d of s) visto.add(d);
    fechouAgora = visto.size === N;
    if (fechouAgora) duracoes.push(i - inicio + 1);
  });
  return { numero, concursos: hist.length - inicio, fechouAgora, faltam: fechouAgora ? [] : TODAS.filter((d) => !visto.has(d)), duracoes };
}

/** Ciclo inverso: do último concurso para trás, até faltar o mínimo antes de completar as 80. */
export function cicloInverso(hist: Hist, numeros?: Numeros) {
  let u = new Set<number>(), antes = new Set<number>(), k = 0;
  for (let i = hist.length - 1; i >= 0; i--) { antes = new Set(u); for (const d of hist[i]) u.add(d); k++; if (u.size === N) break; }
  const completo = u.size === N, concursos = completo ? k - 1 : k, vistas = completo ? antes : u;
  return { inicio: nro(numeros, hist.length - concursos + 1), concursos, faltam: TODAS.filter((d) => !vistas.has(d)) };
}

export function painel(hist: Hist, janela = 15, numeros?: Numeros): Painel {
  const n = hist.length;
  if (!n) throw new Error('histórico vazio');
  const c = ciclo(hist), a = ciclo(hist, true);
  const dezenas = TODAS.map((d) => {
    let total = 0, recentes = 0, atraso = 0, seguidas = 0;
    for (let i = 0; i < n; i++) if (hist[i].includes(d)) { total++; if (i >= n - janela) recentes++; }
    for (let i = n - 1; i >= 0 && !hist[i].includes(d); i--) atraso++;
    for (let i = n - 1; i >= 0 && hist[i].includes(d); i--) seguidas++;
    return { dezena: d, total, recentes, atraso, seguidas, saiuNoUltimo: hist[n - 1].includes(d), faltaNoCiclo: c.fechouAgora || c.faltam.includes(d), faltaNoCicloAusentes: a.fechouAgora || a.faltam.includes(d) };
  });
  const { duracoes: _1, ...ci } = c, { duracoes: _2, ...ca } = a;
  return { concurso: nro(numeros, n), janela, dezenas, ciclo: ci, cicloAusentes: ca, cicloInverso: cicloInverso(hist, numeros), repetidas: n > 1 ? hist[n - 1].filter((d) => hist[n - 2].includes(d)).length : null };
}

// ---------- consulta de uma combinação ----------
export interface Consulta { dezenas: number[]; concursos: number; vezes: number; esperado: number; ultimos: { janela: number; vezes: number }[]; atraso: number; maiorAtraso: number; intervaloMedio: number | null; ultimoConcurso: number | null }

/** Estatística de uma combinação de 1 a 5 dezenas. */
export function consultar(hist: Hist, dezenas: number[], numeros?: Numeros): Consulta {
  const I = indice(hist), n = I.n, ds = [...new Set(dezenas)].sort((a, b) => a - b), m = toMask(ds);
  let vezes = 0, ultimo = -1, maior = 0;
  for (let i = 0; i < n; i++) if (tem(I, i, m)) { maior = Math.max(maior, i - ultimo - 1); ultimo = i; vezes++; }
  const atraso = n - 1 - ultimo;
  maior = Math.max(maior, atraso);
  const ultimos = [10, 20, 30, 50, 100, 200].map((j) => { let v = 0; for (let i = Math.max(0, n - j); i < n; i++) if (tem(I, i, m)) v++; return { janela: j, vezes: v }; });
  const k = ds.length;
  return { dezenas: ds, concursos: n, vezes, esperado: (n * comb(N - k, K - k)) / comb(N, K), ultimos, atraso, maiorAtraso: maior, intervaloMedio: vezes ? n / vezes : null, ultimoConcurso: ultimo >= 0 ? nro(numeros, ultimo + 1) : null };
}

// ---------- subconjuntos dos sorteios (duplas, trios...) ----------
/** código numérico de um subconjunto ordenado (dezenas 1..80, base 81) */
const codigo = (ds: readonly number[]) => ds.reduce((c, d) => c * 81 + d, 0);
export const decodificar = (c: number, k: number) => { const o: number[] = []; for (let i = 0; i < k; i++) { o.unshift(c % 81); c = Math.floor(c / 81); } return o; };
/** chama cb com o código de cada subconjunto de tamanho k do sorteio */
function subconjuntos(s: readonly number[], k: number, cb: (c: number) => void) {
  const idx = Array.from({ length: k }, (_, i) => i), m = s.length;
  if (k > m) return;
  while (true) {
    let c = 0; for (const i of idx) c = c * 81 + s[i];
    cb(c);
    let i = k - 1;
    while (i >= 0 && idx[i] === m - k + i) i--;
    if (i < 0) break;
    idx[i]++;
    for (let j = i + 1; j < k; j++) idx[j] = idx[j - 1] + 1;
  }
}

export interface Atrasada { dezenas: number[]; atraso: number; recorde: number; vezes: number }
/** Atraso atual e recorde de atraso das combinações de tamanho k (1 a 3), as `top` mais atrasadas. */
/** minVezes: só entram as combinações que já saíram pelo menos tantas vezes (trios: 4, acima da média de 1,8) */
export function atrasos(hist: Hist, k: number, top: number, minVezes = k > 1 ? 1 : 0): Atrasada[] {
  const n = hist.length, ultimo = new Map<number, number>(), maior = new Map<number, number>(), vezes = new Map<number, number>();
  hist.forEach((s, i) => subconjuntos(s, k, (c) => {
    const u = ultimo.get(c) ?? -1;
    maior.set(c, Math.max(maior.get(c) ?? 0, i - u - 1)); ultimo.set(c, i); vezes.set(c, (vezes.get(c) ?? 0) + 1);
  }));
  const r: Atrasada[] = [];
  // todas as combinações possíveis (as que nunca saíram também contam)
  // dezenas: todas; duplas e trios: só os que já saíram alguma vez (na Quina, muitos trios nunca saíram)
  subconjuntos(TODAS, k, (c) => {
    if ((vezes.get(c) ?? 0) < minVezes) return;
    const u = ultimo.get(c) ?? -1, atraso = n - 1 - u;
    r.push({ dezenas: decodificar(c, k), atraso, recorde: Math.max(maior.get(c) ?? 0, atraso), vezes: vezes.get(c) ?? 0 });
  });
  return r.sort((a, b) => b.atraso - a.atraso || b.recorde - a.recorde).slice(0, top);
}

// ---------- dezenas amigas ----------
export interface Junta { dezenas: number[]; vezes: number; total: number }
export interface Juntas { janela: number; tamanhos: { k: number; nome: string; top: Junta[]; empatadas: number }[] }
const NOMES: Record<number, string> = { 2: 'Duplas', 3: 'Trios', 4: 'Quadras', 5: 'Quinas' };
function contar(hist: Hist, de: number, k: number) { const m = new Map<number, number>(); for (let i = de; i < hist.length; i++) subconjuntos(hist[i], k, (c) => m.set(c, (m.get(c) ?? 0) + 1)); return m; }
const cacheTot = new Map<string, Map<number, number>>();
function totalDe(hist: Hist, k: number) { const ch = `${hist.length}-${k}`; let m = cacheTot.get(ch); if (!m) { m = contar(hist, 0, k); cacheTot.set(ch, m); } return m; }

/** Combinações que mais saíram juntas na janela: duplas até quadras. Empate: mais vezes no histórico todo, depois menor dezena. */
export function juntas(hist: Hist, janela: number): Juntas {
  const de = Math.max(0, hist.length - janela);
  return {
    janela: hist.length - de,
    tamanhos: [2, 3, 4].map((k) => {
      const tot = totalDe(hist, k), cont = de === 0 ? tot : contar(hist, de, k);
      const ord = [...cont.keys()].sort((a, b) => cont.get(b)! - cont.get(a)! || tot.get(b)! - tot.get(a)! || a - b);
      const melhores = ord.slice(0, 3), corte = melhores.length ? cont.get(melhores[melhores.length - 1])! : 0;
      let empatadas = 0; for (const v of cont.values()) if (v === corte) empatadas++;
      const naLista = melhores.filter((c) => cont.get(c) === corte).length;
      return { k, nome: NOMES[k], top: melhores.map((c) => ({ dezenas: decodificar(c, k), vezes: cont.get(c)!, total: tot.get(c)! })), empatadas: Math.max(0, empatadas - naLista) };
    }),
  };
}

// ---------- painel geral (tela inicial) ----------
export interface Perfil { pares: number; impares: number; soma: number; primos: number; moldura: number; centro: number }
export const perfil = (ds: readonly number[]): Perfil => {
  const pares = ds.filter((d) => d % 2 === 0).length, moldura = ds.filter((d) => MOLDURA.has(d)).length;
  return { pares, impares: ds.length - pares, soma: ds.reduce((a, b) => a + b, 0), primos: ds.filter((d) => PRIMOS.has(d)).length, moldura, centro: ds.length - moldura };
};
export interface Geral {
  concurso: number; data: string;
  ultimo: { dezenas: number[]; perfil: Perfil; repetidas: number | null; voltaram: number[] };
  comum: { pares: number; soma: [number, number]; primos: number; moldura: number; repetidas: number };
  ciclo: { numero: number; concursos: number; fechouAgora: boolean; faltam: { dezena: number; atraso: number }[]; media: number; ultimos: number[] };
  inverso: { inicio: number; concursos: number; faltam: number[] };
  dezenasAtrasadas: Atrasada[]; duplasAtrasadas: Atrasada[]; triosAtrasados: Atrasada[];
  quentes: { dezena: number; vezes: number }[]; frias: { dezena: number; vezes: number }[]; seguidas: { dezena: number; seguidas: number }[];
}

let cacheGeral: { n: number; g: Geral } | null = null;
export function geral(hist: Hist, concurso: number, data: string, numeros?: Numeros): Geral {
  const n = hist.length;
  if (cacheGeral && cacheGeral.n === n) return cacheGeral.g;
  const c = ciclo(hist), ult = [...hist[n - 1]];
  const atrasoDe = (d: number, ate = n - 1) => { let a = 0; for (let i = ate; i >= 0 && !hist[i].includes(d); i--) a++; return a; };
  const perfis = hist.map(perfil);
  const moda = (f: (i: number) => number) => { const m = new Map<number, number>(); for (let i = 0; i < n; i++) { const v = f(i); m.set(v, (m.get(v) ?? 0) + 1); } return [...m].sort((a, b) => b[1] - a[1])[0][0]; };
  const somas = perfis.map((p) => p.soma).sort((a, b) => a - b);
  const rep = (i: number) => (i ? hist[i].filter((d) => hist[i - 1].includes(d)).length : -1);
  // quentes e frias nos últimos 10; seguidas: 2 ou mais concursos seguidos (na Quina, 3 seguidos é raro)
  const rec = TODAS.map((d) => { let v = 0; for (let j = Math.max(0, n - 10); j < n; j++) if (hist[j].includes(d)) v++; return { dezena: d, vezes: v }; });
  const g: Geral = {
    concurso, data,
    ultimo: { dezenas: ult, perfil: perfis[n - 1], repetidas: n > 1 ? rep(n - 1) : null, voltaram: ult.filter((d) => atrasoDe(d, n - 2) >= 20) },
    comum: { pares: moda((i) => perfis[i].pares), primos: moda((i) => perfis[i].primos), moldura: moda((i) => perfis[i].moldura), soma: [somas[Math.floor(n * 0.25)], somas[Math.floor(n * 0.75)]], repetidas: moda(rep) },
    ciclo: { numero: c.numero, concursos: c.concursos, fechouAgora: c.fechouAgora, faltam: c.faltam.map((d) => ({ dezena: d, atraso: atrasoDe(d) })), media: c.duracoes.length ? c.duracoes.reduce((a, b) => a + b, 0) / c.duracoes.length : 0, ultimos: c.duracoes.slice(-8) },
    inverso: cicloInverso(hist, numeros),
    dezenasAtrasadas: atrasos(hist, 1, 5), duplasAtrasadas: atrasos(hist, 2, 5), triosAtrasados: atrasos(hist, 3, 5, 4),
    quentes: rec.slice().sort((a, b) => b.vezes - a.vezes || a.dezena - b.dezena).slice(0, 5),
    frias: rec.slice().sort((a, b) => a.vezes - b.vezes || a.dezena - b.dezena).slice(0, 5),
    seguidas: TODAS.map((d) => { let s = 0; for (let j = n - 1; j >= 0 && hist[j].includes(d); j--) s++; return { dezena: d, seguidas: s }; }).filter((x) => x.seguidas >= 2).sort((a, b) => b.seguidas - a.seguidas || a.dezena - b.dezena).slice(0, 8),
  };
  cacheGeral = { n, g };
  return g;
}

/** Acertos de cada jogo (5 a 15 dezenas) contra um resultado. */
export const conferir = (jogos: number[][], resultado: readonly number[]) => { const r = toMask(resultado); return jogos.map((j) => inter(toMask(j), r)); };
