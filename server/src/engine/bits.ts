// Representação de um jogo da Quina: 80 dezenas em três máscaras (os operadores de bits do JS são de 32 bits).
// lo: dezenas 1 a 30 (dezena n no bit n - 1); mi: 31 a 60 (bit n - 31); hi: 61 a 80 (bit n - 61).

export const DEZENAS = 80;
export const POR_JOGO = 5;
/** C(80,5) */
export const TOTAL = 24040016;

export interface Mask3 { lo: number; mi: number; hi: number }

/** Quantidade de bits ligados. */
export function pc(x: number): number {
  x -= (x >>> 1) & 0x55555555;
  x = (x & 0x33333333) + ((x >>> 2) & 0x33333333);
  return (((x + (x >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24;
}

export const bitLo = (n: number): number => (n <= 30 ? (1 << (n - 1)) >>> 0 : 0);
export const bitMi = (n: number): number => (n > 30 && n <= 60 ? (1 << (n - 31)) >>> 0 : 0);
export const bitHi = (n: number): number => (n > 60 ? (1 << (n - 61)) >>> 0 : 0);

export function toMask(nums: readonly number[]): Mask3 {
  let lo = 0, mi = 0, hi = 0;
  for (const n of nums) { lo |= bitLo(n); mi |= bitMi(n); hi |= bitHi(n); }
  return { lo: lo >>> 0, mi: mi >>> 0, hi: hi >>> 0 };
}

export function toNums(lo: number, mi: number, hi: number): number[] {
  const r: number[] = [];
  for (let n = 1; n <= 30; n++) if (lo & (1 << (n - 1))) r.push(n);
  for (let n = 31; n <= 60; n++) if (mi & (1 << (n - 31))) r.push(n);
  for (let n = 61; n <= 80; n++) if (hi & (1 << (n - 61))) r.push(n);
  return r;
}

/** Dezenas do jogo que estão no grupo. */
export const inter = (a: Mask3, b: Mask3): number => pc(a.lo & b.lo) + pc(a.mi & b.mi) + pc(a.hi & b.hi);

const CT: number[][] = [];
for (let n = 0; n <= DEZENAS; n++) {
  CT[n] = [];
  for (let k = 0; k <= DEZENAS; k++) CT[n][k] = k === 0 ? 1 : n === 0 ? 0 : CT[n - 1][k - 1] + CT[n - 1][k];
}
export const Cnk = (n: number, k: number): number => (k < 0 || k > n ? 0 : CT[n][k]);

/** CSN: posição lexicográfica do jogo (1 = 01..05, 24.040.016 = 76..80). nums em ordem crescente. */
export function csnOf(nums: readonly number[]): number {
  let r = 0, prev = 0;
  const k = nums.length;
  for (let i = 0; i < k; i++) {
    const n = nums[i];
    for (let v = prev + 1; v < n; v++) r += Cnk(DEZENAS - v, k - 1 - i);
    prev = n;
  }
  return r + 1;
}

export interface Stats {
  /** soma das dezenas */
  s: number;
  /** maior sequência seguida */
  best: number;
  /** pares de dezenas seguidas (como o COLOGA conta SEQUÊNCIA) */
  pairs: number;
  /** maior dezena menos menor dezena */
  amp: number;
}

/** nums em ordem crescente */
export function stats(nums: readonly number[]): Stats {
  let s = 0, run = 1, best = nums.length ? 1 : 0, pairs = 0;
  for (let i = 0; i < nums.length; i++) {
    s += nums[i];
    if (i && nums[i] === nums[i - 1] + 1) { run++; pairs++; if (run > best) best = run; } else run = 1;
  }
  return { s, best, pairs, amp: nums.length ? nums[nums.length - 1] - nums[0] : 0 };
}
