// Estatística da Quina (mesmos quadros dos apps da Lotofácil e da Mega, para 80 dezenas e 5 sorteadas):
// a dezena que fechou cada ciclo no último concurso, quantas vezes isso "voltou" no histórico
// e as combinações acima do próprio recorde de atraso.
// Só contas sobre o histórico oficial (hist[0] = concurso 1). Roda no servidor e também no aparelho
// (o app baixa o histórico e calcula aqui mesmo, sem precisar reiniciar o servidor).
import { type Hist } from './painel.ts';

const N = 80;
const TODAS = Array.from({ length: N }, (_, i) => i + 1);

export type TipoCiclo = 'dezenas' | 'inverso' | 'ausentes';
/** % das dezenas que fecharam um ciclo e saíram de novo no concurso seguinte e em até 2 concursos */
export interface Retorno { casos: number; seguinte: number; ate2: number }
/** o acaso para qualquer dezena da Quina: 5 de 80 = 6,25% no seguinte; 1 − 0,9375² = 12,1% em até 2 */
export const ACASO = { seguinte: 6.25, ate2: 12.1 };

/** Todas as vezes em que um ciclo fechou: [índice do concurso, dezenas que o fecharam]. */
export function fechamentos(hist: Hist, tipo: TipoCiclo): [number, number[]][] {
  const r: [number, number[]][] = [];
  if (tipo === 'inverso') {
    for (let i = 1; i < hist.length; i++) {
      const f = faltaInverso(hist, i - 1);
      if (f.length && f.every((d) => hist[i].includes(d))) r.push([i, f]);
    }
    return r;
  }
  let visto = new Set<number>();
  hist.forEach((s, i) => {
    const antes = new Set(visto);
    if (tipo === 'ausentes') { for (const d of TODAS) if (!s.includes(d)) visto.add(d); } else for (const d of s) visto.add(d);
    if (visto.size === N) { r.push([i, TODAS.filter((d) => !antes.has(d))]); visto = new Set(); }
  });
  return r;
}

/** Dezenas que faltam no ciclo inverso contado a partir do concurso `fim` (índice) para trás. */
export function faltaInverso(hist: Hist, fim: number): number[] {
  const u = new Set<number>();
  for (let i = fim; i >= 0; i--) {
    const antes = new Set(u);
    for (const d of hist[i]) u.add(d);
    if (u.size === N) return TODAS.filter((d) => !antes.has(d));
  }
  return TODAS.filter((d) => !u.has(d));
}

const cacheRet = new Map<string, Retorno>();
/** Medido no histórico: depois que o ciclo fechou, quantas das dezenas que fecharam saíram de novo. */
export function retorno(hist: Hist, tipo: TipoCiclo): Retorno {
  const ch = `${hist.length}-${hist[hist.length - 1]?.join('.')}-${tipo}`;
  const pronto = cacheRet.get(ch);
  if (pronto) return pronto;
  let casos = 0, seg = 0, ate2 = 0;
  for (const [i, f] of fechamentos(hist, tipo)) {
    if (i + 2 >= hist.length) continue;
    casos += f.length;
    seg += f.filter((d) => hist[i + 1].includes(d)).length;
    ate2 += f.filter((d) => hist[i + 1].includes(d) || hist[i + 2].includes(d)).length;
  }
  const r = { casos, seguinte: casos ? (100 * seg) / casos : 0, ate2: casos ? (100 * ate2) / casos : 0 };
  cacheRet.set(ch, r);
  return r;
}

/** As dezenas que fecharam cada ciclo exatamente no último concurso (vazio se não fechou). */
export function fechouNoUltimo(hist: Hist): Record<TipoCiclo, number[]> {
  const n = hist.length, ult = n - 1;
  const doTipo = (t: 'dezenas' | 'ausentes') => { const f = fechamentos(hist, t).at(-1); return f && f[0] === ult ? f[1] : []; };
  const prev = n > 1 ? faltaInverso(hist, n - 2) : [];
  return { dezenas: doTipo('dezenas'), ausentes: doTipo('ausentes'), inverso: prev.length && prev.every((d) => hist[ult].includes(d)) ? prev : [] };
}

// ---------- combinações em recorde ----------
export interface Recorde { dezenas: number[]; atraso: number; recorde: number; vezes: number; daEscolha: number }
export interface Recordes { k: number; concurso: number; total: number; minVezes: number; itens: Recorde[] }
/** Na Quina, nenhum grupo de 5 saiu junto 3 vezes: os tamanhos que fazem sentido vão de 2 a 4. */
export const TAMANHOS_RECORDE = [2, 3, 4];
export const MIN_VEZES = 3;

/** chama cb com cada subconjunto de tamanho k do sorteio (dezenas em ordem) */
function subconjuntos(s: readonly number[], k: number, cb: (c: number[]) => void) {
  const m = s.length, idx = Array.from({ length: k }, (_, i) => i);
  if (k > m) return;
  while (true) {
    cb(idx.map((i) => s[i]));
    let i = k - 1;
    while (i >= 0 && idx[i] === m - k + i) i--;
    if (i < 0) return;
    idx[i]++;
    for (let j = i + 1; j < k; j++) idx[j] = idx[j - 1] + 1;
  }
}

const cacheRec = new Map<string, Omit<Recorde, 'daEscolha'>[]>();
/** Combinações de k dezenas que já saíram juntas pelo menos MIN_VEZES vezes e que hoje estão há mais
 *  concursos sem sair do que o maior atraso que já tiveram antes (o próprio recorde). */
function emRecorde(hist: Hist, k: number) {
  const ch = `${hist.length}-${hist[hist.length - 1]?.join('.')}-${k}`;
  const pronta = cacheRec.get(ch);
  if (pronta) return pronta;
  const n = hist.length, ultimo = new Map<string, number>(), maior = new Map<string, number>(), vezes = new Map<string, number>();
  hist.forEach((s, i) => subconjuntos([...s].sort((a, b) => a - b), k, (c) => {
    const ch = c.join('-'), gap = i - (ultimo.get(ch) ?? -1) - 1;
    if (gap > (maior.get(ch) ?? 0)) maior.set(ch, gap);
    ultimo.set(ch, i); vezes.set(ch, (vezes.get(ch) ?? 0) + 1);
  }));
  const r: Omit<Recorde, 'daEscolha'>[] = [];
  for (const [c, v] of vezes) {
    const atraso = n - 1 - ultimo.get(c)!, rec = maior.get(c) ?? 0;
    if (v >= MIN_VEZES && atraso > rec) r.push({ dezenas: c.split('-').map(Number), atraso, recorde: rec, vezes: v });
  }
  cacheRec.set(ch, r);
  return r;
}

const ordemDezenas = (a: number[], b: number[]) => { for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] - b[i]; return 0; };

/** As `quantas` combinações em recorde de tamanho k: primeiro as com mais dezenas da escolha,
 *  depois as mais acima do recorde (atraso ÷ recorde), depois as de maior atraso. */
export function recordes(hist: Hist, k: number, escolha: number[], quantas = 5): Recordes {
  const base = emRecorde(hist, k), sel = new Set(escolha);
  const itens = base.map((b) => ({ ...b, daEscolha: b.dezenas.filter((d) => sel.has(d)).length }));
  const folga = (x: Recorde) => x.atraso / Math.max(1, x.recorde);
  itens.sort((x, y) => y.daEscolha - x.daEscolha || folga(y) - folga(x) || y.atraso - x.atraso || ordemDezenas(x.dezenas, y.dezenas));
  return { k, concurso: hist.length, total: base.length, minVezes: MIN_VEZES, itens: itens.slice(0, quantas) };
}
