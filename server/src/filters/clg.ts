// Leitura e escrita do formato de filtros .clg (COLOGA, modalidade Quina) e compilação para o gerador.
import { toMask, inter, stats, csnOf, Cnk, DEZENAS, POR_JOGO } from '../engine/bits.ts';
import { indexar, type Compiled, type HistIdx } from '../engine/generate.ts';

export type Kind = 'grp' | 'ult' | 'ac' | 'csn' | 'amp' | 'soma' | 'seq' | 'other';

/** Grupos que mudam a cada concurso, recalculados a partir do histórico. */
export type Dinamico = 'L0' | 'L1' | 'L2' | 'L3' | 'L4' | 'MEDIA0' | 'CICLO' | 'TOP60' | 'DOW60';

export interface Filter {
  name: string;
  kind: Kind;
  min: number;
  max: number;
  /** dezenas do grupo (grp) ou do último concurso (ult) */
  nums?: number[];
  /** k de ACERTO k */
  k?: number;
  /** grupo recalculado a cada concurso */
  din?: Dinamico;
  /** grupo pequeno demais para reprovar neste concurso (ex.: MÉDIA ZERO com 2 dezenas e faixa 0-2): não conta */
  semEfeito?: boolean;
  /** partes originais da linha, para regravar o .clg sem perder campos */
  parts: string[];
  iMin: number;
  iMax: number;
}

export function dinamicoDe(name: string): Dinamico | undefined {
  const n = name.toUpperCase().replace(/\s+/g, ' ').trim();
  if (/^L0?0$/.test(n)) return 'L0';
  const l = n.match(/^L0?([1-4])$/);
  if (l) return ('L' + l[1]) as Dinamico;
  if (/^M[ÉE]DIA ZERO/.test(n)) return 'MEDIA0';
  if (/^CICLO/.test(n)) return 'CICLO';
  if (/^TOP ?60/.test(n)) return 'TOP60';
  if (/^DOW ?60/.test(n)) return 'DOW60';
  return undefined;
}

export function parseClg(txt: string): Filter[] {
  const out: Filter[] = [];
  for (const raw of txt.split(/\r?\n/)) {
    if (!raw.trim()) continue;
    const parts = raw.split('|'), t = parts.map((x) => x.trim()), name = t[0];
    const f: Filter = { name, kind: 'other', min: 0, max: 0, parts, iMin: 1, iMax: 2 };
    if (t[3] === '01' && t[4] != null) {
      f.kind = /^[ÚU]LTIMO CONCURSO/i.test(name) ? 'ult' : 'grp';
      f.nums = t[4].split(/\s+/).filter(Boolean).map(Number).filter((n) => n >= 1 && n <= DEZENAS);
      if (f.kind === 'grp') f.din = dinamicoDe(name);
    } else if (t[3] === '20') { f.kind = 'ac'; f.k = +t[4]; }
    else if (t[3] === '19') f.kind = 'csn';
    else if (t[3] === '17') f.kind = 'amp';
    else if (/^SOMA/i.test(name)) { f.kind = 'soma'; f.iMin = 4; f.iMax = 6; }
    else if (/^SEQ/i.test(name)) { f.kind = 'seq'; f.iMin = 4; f.iMax = 6; }
    if (f.kind !== 'other') { f.min = +t[f.iMin]; f.max = +t[f.iMax]; }
    out.push(f);
  }
  return out;
}

const p2 = (n: number) => String(n).padStart(2, '0');

function setPart(f: Filter, i: number, v: number) {
  const o = f.parts[i]; const m = o.match(/\d+/); const w = m ? m[0].length : 2;
  const s = String(v).padStart(Math.min(w, 2), '0');
  f.parts[i] = m ? o.replace(/\d+/, s) : ' ' + s + ' ';
}

export function toClg(filters: Filter[]): string {
  return filters.map((f) => {
    if (f.kind === 'other') return f.parts.join('|');
    setPart(f, f.iMin, f.min); setPart(f, f.iMax, f.max);
    if ((f.kind === 'grp' || f.kind === 'ult') && f.nums) f.parts[4] = '  ' + f.nums.map(p2).join(' ');
    return f.parts.join('|');
  }).join('\r\n') + '\r\n';
}

/** Faixas de ACERTO medidas num concurso-base (planilha "Cálculo acerto"), escaladas para o alvo. rows = [k, mín, máx]. */
export interface AcertosBase { ref: number; rows: Array<[number, number, number]> }

const ALL = Array.from({ length: DEZENAS }, (_, i) => i + 1);
/** MÉDIA ZERO: quantas vezes cada dezena sai, em média, em 100 concursos (Quina: 100 × 5 ÷ 80 = 6,25 → 6). */
export const MEDIA_100 = Math.floor((100 * POR_JOGO) / DEZENAS);

function freq(hist: ReadonlyArray<readonly number[]>, janela: number): number[] {
  const f = new Array(DEZENAS + 1).fill(0);
  for (let j = Math.max(0, hist.length - janela); j < hist.length; j++) for (const d of hist[j]) f[d]++;
  return f;
}

export function atraso(hist: ReadonlyArray<readonly number[]>): number[] {
  const a = new Array(DEZENAS + 1).fill(hist.length);
  for (let j = hist.length - 1; j >= 0; j--) for (const d of hist[j]) if (a[d] === hist.length) a[d] = hist.length - 1 - j;
  return a;
}

/** Dezenas que ainda faltam sair no ciclo atual (ciclo = até as 80 dezenas saírem). */
export function faltamNoCiclo(hist: ReadonlyArray<readonly number[]>): number[] {
  let vistos = new Set<number>();
  for (const s of hist) { for (const d of s) vistos.add(d); if (vistos.size === DEZENAS) vistos = new Set(); }
  return ALL.filter((d) => !vistos.has(d));
}

/**
 * Dezenas de um grupo dinâmico, calculadas com o histórico até o concurso de referência.
 * Regras conferidas contra o quina 2026.clg do Antonio (RESULTADOS > 2026 > Novembro > Quina, feito para o concurso 7173):
 * L1..L4 = vezes nos últimos 10 (exatamente 3, 2, 1, 0), igual à Mega; L00 (linha zero, opcional) = 4 ou mais;
 * MÉDIA ZERO = exatamente 6 vezes nos últimos 100 (média 6,25); CICLO = faltam sair no ciclo das 80.
 * TOP/DOW 60 (10 mais e 10 menos sorteadas nos últimos 60) continua aceito, mas o clg da Quina não usa.
 */
export function dezenasDinamicas(din: Dinamico, hist: ReadonlyArray<readonly number[]>): number[] {
  switch (din) {
    case 'L0': { const f = freq(hist, 10); return ALL.filter((d) => f[d] >= 4); }
    case 'L1': { const f = freq(hist, 10); return ALL.filter((d) => f[d] === 3); }
    case 'L2': { const f = freq(hist, 10); return ALL.filter((d) => f[d] === 2); }
    case 'L3': { const f = freq(hist, 10); return ALL.filter((d) => f[d] === 1); }
    case 'L4': { const f = freq(hist, 10); return ALL.filter((d) => f[d] === 0); }
    case 'MEDIA0': { const f = freq(hist, 100); return ALL.filter((d) => f[d] === MEDIA_100); }
    case 'CICLO': return faltamNoCiclo(hist);
    case 'TOP60': case 'DOW60': {
      // ranking da mais forte para a mais fraca nos últimos 60; TOP = 10 primeiras, DOW = 10 últimas.
      // Desempate (decidido com o Antonio): 1º vezes nos últimos 100, 2º atraso (a que saiu mais recente é mais forte), 3º dezena menor.
      const f = freq(hist, 60), f100 = freq(hist, 100), a = atraso(hist);
      const ord = [...ALL].sort((x, y) => f[y] - f[x] || f100[y] - f100[x] || a[x] - a[y] || x - y);
      return (din === 'TOP60' ? ord.slice(0, 10) : ord.slice(-10)).sort((x, y) => x - y);
    }
  }
}

/**
 * Ajusta os filtros automáticos para o concurso alvo (hist = concursos 1..ref, alvo = ref + 1):
 * ÚLTIMO CONCURSO recebe as dezenas do concurso de referência, grupos dinâmicos são recalculados
 * e ACERTO é escalado pela base (mesma conta da planilha "Cálculo acerto").
 */
export interface AutoOpcoes {
  /** faixa automática das linhas L01–L04, do CICLO e da MÉDIA ZERO pela chance de cada quantidade (ex.: 0.95); sem: mantém a faixa do .clg */
  linhasAuto?: number;
}

/** Chance de k das 5 sorteadas caírem num grupo de n dezenas (hipergeométrica). */
export const chanceNoGrupo = (n: number, k: number): number => (Cnk(n, k) * Cnk(DEZENAS - n, POR_JOGO - k)) / Cnk(DEZENAS, POR_JOGO);

/** Máximo da faixa 0..m que cobre pelo menos `alvo` dos sorteios num grupo de n dezenas. */
export function maxPorTamanho(n: number, alvo: number): number {
  let s = 0;
  for (let m = 0; m <= POR_JOGO; m++) { s += chanceNoGrupo(n, m); if (s >= alvo - 1e-12) return m; }
  return POR_JOGO;
}

export function autoUpdate(filters: Filter[], hist: ReadonlyArray<readonly number[]>, base: AcertosBase, opt: AutoOpcoes = {}): void {
  const alvo = hist.length + 1;
  for (const f of filters) {
    if (f.kind === 'ult') f.nums = [...hist[hist.length - 1]];
    if (f.kind === 'grp' && f.din) f.nums = dezenasDinamicas(f.din, hist);
    if (opt.linhasAuto && f.kind === 'grp' && f.din && /^(L[1-4]|CICLO|MEDIA0)$/.test(f.din)) {
      f.min = 0; f.max = maxPorTamanho(f.nums!.length, opt.linhasAuto);
      // grupo pequeno demais para reprovar (a faixa já aceita todas as dezenas dele): não conta neste concurso, como na Mega
      f.semEfeito = f.max >= Math.min(f.nums!.length, POR_JOGO);
    }
    if (f.kind === 'ac') {
      const b = base.rows.find((x) => x[0] === f.k);
      if (b) { f.min = Math.round((b[1] / base.ref) * alvo); f.max = Math.round((b[2] / base.ref) * alvo); }
    }
  }
}

/** Valor do filtro para um jogo (nums crescentes). prev = sorteio anterior, para ÚLTIMO CONCURSO. */
export function valueOf(f: Filter, nums: readonly number[], prev: readonly number[] | null, seqPairs = true): number | null {
  switch (f.kind) {
    case 'grp': return inter(toMask(nums), toMask(f.nums ?? []));
    case 'ult': { if (!prev) return null; return inter(toMask(nums), toMask(prev)); }
    case 'soma': return stats(nums).s;
    case 'seq': return seqPairs ? stats(nums).pairs : stats(nums).best;
    case 'amp': return stats(nums).amp;
    case 'csn': return csnOf(nums);
    default: return null;
  }
}

export interface CompileOptions { off?: readonly string[]; seqPairs?: boolean; histIdx?: HistIdx }

/** hist = concursos até o de referência (inclusive). */
export function compile(filters: Filter[], hist: ReadonlyArray<readonly number[]>, opt: CompileOptions = {}): Compiled {
  const off = new Set(opt.off ?? []);
  const C: Compiled = { grp: [], ac: [], hist: null, seqP: opt.seqPairs ?? true };
  for (const f of filters) {
    if (f.kind === 'other' || off.has(f.name) || f.semEfeito) continue;
    if (f.kind === 'grp' || f.kind === 'ult') {
      const m = toMask(f.kind === 'ult' ? hist[hist.length - 1] ?? [] : f.nums ?? []);
      C.grp.push({ lo: m.lo, mi: m.mi, hi: m.hi, min: f.min, max: f.max });
    } else if (f.kind === 'ac') C.ac.push([f.k ?? 0, f.min, f.max]);
    else C[f.kind] = [f.min, f.max];
  }
  if (C.ac.length) C.hist = opt.histIdx ?? indexar(hist);
  // filtros mais restritivos primeiro: descartam mais cedo
  const largura = (g: { min: number; max: number }) => g.max - g.min;
  C.grp.sort((a, b) => largura(a) - largura(b));
  return C;
}
