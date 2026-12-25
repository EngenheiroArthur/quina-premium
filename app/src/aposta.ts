// Contas de custo e simulação de apostas, feitas no próprio aparelho.
/** Valor da aposta simples de 5 dezenas na Quina (CAIXA). Atualizar aqui se a CAIXA mudar. */
export const PRECO_APOSTA = 3;
/** Na Quina não há prêmio fixo: quina, quadra, terno e duque são rateados a cada concurso. */
const DEZ = 80, POR_JOGO = 5;

export const comb = (n: number, k: number) => { if (k < 0 || k > n) return 0; let r = 1; for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i; return Math.round(r); };
export const reais = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
export const custo = (jogos: number) => jogos * PRECO_APOSTA;

export interface Sugestao { total: number; fixas: number; jogos: number; custo: number }
/** O que cabe no bolso em fechamento completo: para cada quantidade de dezenas, o menor número de fixas que cabe. */
export function sugestoesOrcamento(valor: number): Sugestao[] {
  const max = Math.floor(valor / PRECO_APOSTA + 1e-9);
  if (max < 1) return [];
  const r: Sugestao[] = [];
  for (let total = POR_JOGO; total <= 30; total++) {
    for (let f = 0; f <= POR_JOGO - 1; f++) {
      const j = comb(total - f, POR_JOGO - f);
      if (j >= 1 && j <= max) { r.push({ total, fixas: f, jogos: j, custo: custo(j) }); break; }
    }
  }
  // do jeito mais livre (menos fixas) para o mais ousado (mais dezenas, mais fixas); 4 opções
  r.sort((a, b) => a.fixas - b.fixas || b.total - a.total);
  const out: Sugestao[] = [];
  for (const s of r) if (!out.length || s.total > out[out.length - 1].total) out.push(s);
  return out.slice(0, 4);
}

export interface Simulacao {
  concursos: number; jogos: number;
  /** total de jogos que fizeram 2, 3, 4 e 5 acertos somando todos os concursos */
  faixas: Record<number, number>;
  /** concursos em que pelo menos um jogo fez quadra ou quina */
  com4: number; com5: number;
  /** quanto os prêmios teriam pago (pelo rateio real de cada concurso) e quanto teria custado */
  premios: number; gasto: number;
  porConcurso: { concurso: number; melhor: number }[];
}

/** 80 dezenas em três palavras: 1-30, 31-60 e 61-80 */
export const mascara = (ds: readonly number[]) => { let lo = 0, mi = 0, hi = 0; for (const d of ds) { if (d <= 30) lo |= 1 << (d - 1); else if (d <= 60) mi |= 1 << (d - 31); else hi |= 1 << (d - 61); } return [lo, mi, hi] as const; };
export const pc = (x: number) => { x -= (x >>> 1) & 0x55555555; x = (x & 0x33333333) + ((x >>> 2) & 0x33333333); return (((x + (x >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24; };

export function simular(jogos: number[][], historico: { concurso: number; dezenas: number[]; rateio?: number[] }[]): Simulacao {
  const ms = jogos.map(mascara);
  const faixas: Record<number, number> = { 2: 0, 3: 0, 4: 0, 5: 0 };
  let com4 = 0, com5 = 0, premios = 0;
  const porConcurso = historico.map((h) => {
    const [rl, rm, rh] = mascara(h.dezenas);
    // rateio = [ganhadores 5, valor 5, ganhadores 4, valor 4, ganhadores 3, valor 3, ganhadores 2, valor 2]
    const valor: Record<number, number> = { 5: h.rateio?.[1] ?? 0, 4: h.rateio?.[3] ?? 0, 3: h.rateio?.[5] ?? 0, 2: h.rateio?.[7] ?? 0 };
    let melhor = 0;
    for (const [l, m, hh] of ms) { const a = pc(l & rl) + pc(m & rm) + pc(hh & rh); if (a >= 2) { faixas[a]++; premios += valor[a] ?? 0; } if (a > melhor) melhor = a; }
    if (melhor >= 4) com4++;
    if (melhor === 5) com5++;
    return { concurso: h.concurso, melhor };
  });
  return { concursos: historico.length, jogos: jogos.length, faixas, com4, com5, premios, gasto: custo(jogos.length) * historico.length, porConcurso };
}

/**
 * Escolha inteligente de n jogos de uma lista: a cada passo pega, entre alguns candidatos ao acaso,
 * o jogo que mais equilibra as dezenas (cada dezena aparecendo um número parecido de vezes)
 * e menos se repete com os já escolhidos. Serve também de "equalizador".
 */
export function escolherInteligente(jogos: number[][], n: number, aleatorio = Math.random): number[][] {
  if (n >= jogos.length) return jogos.slice();
  const usados = new Uint8Array(jogos.length), cont = new Float64Array(DEZ + 1), esc: number[][] = [];
  const pares = new Map<number, number>();
  const AMOSTRA = Math.min(jogos.length, 250);
  for (let passo = 0; passo < n; passo++) {
    let melhor = -1, nota = Infinity;
    for (let t = 0; t < AMOSTRA; t++) {
      const i = Math.floor(aleatorio() * jogos.length);
      if (usados[i]) continue;
      const j = jogos[i];
      let s = 0;
      for (const d of j) s += cont[d] * cont[d];
      // penaliza pares de dezenas que já apareceram juntos muitas vezes
      for (let a = 0; a < j.length; a += 3) for (let b = a + 1; b < j.length; b += 2) s += (pares.get(j[a] * 128 + j[b]) ?? 0) * 0.5;
      if (s < nota) { nota = s; melhor = i; }
    }
    if (melhor < 0) { melhor = usados.indexOf(0); if (melhor < 0) break; }
    usados[melhor] = 1;
    const j = jogos[melhor];
    esc.push(j);
    for (const d of j) cont[d]++;
    for (let a = 0; a < j.length; a += 3) for (let b = a + 1; b < j.length; b += 2) { const k = j[a] * 128 + j[b]; pares.set(k, (pares.get(k) ?? 0) + 1); }
  }
  return esc;
}

/** Quantas vezes cada dezena aparece numa lista de jogos (1..80). */
export const frequencia = (jogos: number[][]) => { const f = Array(DEZ + 1).fill(0); for (const j of jogos) for (const d of j) f[d]++; return f; };

// ---- Minhas apostas (guardadas só neste aparelho, nada vai para o servidor) ----
export interface ApostaSalva { nome: string; quando: string; cartao: number[]; meta: { total: number; fixas: number } | null; matriz: 'quina' | 'quadra' | 'terno'; tol: number; usarFiltros: boolean; jogos?: number[][] }
const CHAVE = 'ntq-apostas';
/** Quantos jogos (montagens) cada plano guarda. As apostas de cada jogo não têm limite (até o máximo de uma lista do app). */
export const LIMITE_JOGOS_SALVOS = { gratis: 1, premium: 5 } as const;
export const limiteSalvos = (premium: boolean) => (premium ? LIMITE_JOGOS_SALVOS.premium : LIMITE_JOGOS_SALVOS.gratis);
// Formato compacto: cada aposta de 5 dezenas vira 5 letras (uma por dezena). 20.000 apostas ocupam ~100 mil letras.
const ALFA = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz!#$%&()*+,-./:;<=>?@[]^_{|}~';
export const compactar = (jogos: number[][]): string | null => (jogos.every((j) => j.length === POR_JOGO && j.every((d) => Number.isInteger(d) && d >= 1 && d <= DEZ)) ? jogos.map((j) => j.map((d) => ALFA[d - 1]).join('')).join('') : null);
export const descompactar = (t: string): number[][] => { const r: number[][] = []; for (let i = 0; i + POR_JOGO <= t.length; i += POR_JOGO) r.push(Array.from(t.slice(i, i + POR_JOGO), (c) => ALFA.indexOf(c) + 1)); return r; };
type Gravada = Omit<ApostaSalva, 'jogos'> & { jogos?: number[][]; jc?: string };
const gravar = (a: ApostaSalva): Gravada => { if (!a.jogos) return a; const jc = compactar(a.jogos); return jc === null ? a : { ...a, jogos: undefined, jc }; };
export const lerApostas = (): ApostaSalva[] => {
  try { return (JSON.parse(localStorage.getItem(CHAVE) ?? '[]') as Gravada[]).map(({ jc, ...a }) => (jc ? { ...a, jogos: descompactar(jc) } : a)); } catch { return []; }
};
/** Guarda (ou substitui, se tiver o mesmo nome). Devolve null se deu certo, ou o motivo de não ter guardado. */
export function salvarAposta(a: ApostaSalva, limite = Infinity): string | null {
  const atuais = lerApostas();
  const outras = atuais.filter((x) => x.nome !== a.nome);
  if (outras.length >= limite) return `Você já tem ${outras.length} ${outras.length === 1 ? 'jogo guardado' : 'jogos guardados'} (limite do seu plano: ${limite}). Apague um para guardar outro, ou use o mesmo nome para substituir.`;
  try { localStorage.setItem(CHAVE, JSON.stringify([a, ...outras].map(gravar))); return null; }
  catch { return 'Não coube no armazenamento deste aparelho. Apague um jogo guardado e tente de novo.'; }
}
export const apagarAposta = (nome: string) => { try { localStorage.setItem(CHAVE, JSON.stringify(lerApostas().filter((x) => x.nome !== nome).map(gravar))); } catch { /* sem armazenamento */ } };

// ---- Conferir: quantos acertos cada aposta fez num resultado ----
export interface Conferencia { faixas: Record<number, number>; melhor: number; melhores: number[][]; jogos: number }
export function conferirApostas(jogos: number[][], dezenas: number[]): Conferencia {
  const [rl, rm, rh] = mascara(dezenas);
  const faixas: Record<number, number> = { 2: 0, 3: 0, 4: 0, 5: 0 };
  let melhor = -1, melhores: number[][] = [];
  for (const j of jogos) {
    const [l, m, h] = mascara(j);
    const a = pc(l & rl) + pc(m & rm) + pc(h & rh);
    if (a >= 2) faixas[Math.min(a, 5)]++;
    if (a > melhor) { melhor = a; melhores = [j]; } else if (a === melhor && melhores.length < 5) melhores.push(j);
  }
  return { faixas, melhor: Math.max(0, melhor), melhores, jogos: jogos.length };
}

// ---- Meus filtros: filtros simples escolhidos pelo próprio jogador (não têm nada a ver com as Pedras) ----
const PRIMOS = new Set([2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47, 53, 59, 61, 67, 71, 73, 79]);
/** borda do volante da Quina (8 linhas x 10 colunas): 32 dezenas */
const MOLDURA = new Set(Array.from({ length: DEZ }, (_, i) => i + 1).filter((d) => d <= 10 || d >= 71 || d % 10 === 1 || d % 10 === 0));
export type CampoFiltro = 'soma' | 'pares' | 'primos' | 'moldura' | 'repetidas' | 'sequencia';
export const CAMPOS: { id: CampoFiltro; nome: string; ajuda: string; min: number; max: number; padrao: [number, number] }[] = [
  { id: 'soma', nome: 'Soma das dezenas', ajuda: 'metade dos sorteios fica entre 166 e 235; 8 em 10 entre 138 e 264', min: 15, max: 390, padrao: [138, 264] },
  { id: 'pares', nome: 'Pares', ajuda: 'o mais comum é 1 a 4 (95% dos sorteios)', min: 0, max: 5, padrao: [1, 4] },
  { id: 'primos', nome: 'Primos', ajuda: '22 primos de 02 a 79; o mais comum é 0 a 2 (88%)', min: 0, max: 5, padrao: [0, 2] },
  { id: 'moldura', nome: 'Na moldura', ajuda: '32 dezenas da borda do volante; o mais comum é 1 a 3 (86%)', min: 0, max: 5, padrao: [1, 3] },
  { id: 'repetidas', nome: 'Repetidas do último concurso', ajuda: 'o mais comum é 0 ou 1 (97%)', min: 0, max: 5, padrao: [0, 1] },
  { id: 'sequencia', nome: 'Maior sequência seguida', ajuda: 'ex.: 14 15 16 = 3; o mais comum é 1 ou 2 (99%)', min: 1, max: 5, padrao: [1, 2] },
];
export function medida(j: number[], campo: CampoFiltro, ultimo: number[]): number {
  switch (campo) {
    case 'soma': return j.reduce((a, b) => a + b, 0);
    case 'pares': return j.filter((d) => d % 2 === 0).length;
    case 'primos': return j.filter((d) => PRIMOS.has(d)).length;
    case 'moldura': return j.filter((d) => MOLDURA.has(d)).length;
    case 'repetidas': return j.filter((d) => ultimo.includes(d)).length;
    case 'sequencia': { const s = [...j].sort((a, b) => a - b); let m = 1, c = 1; for (let i = 1; i < s.length; i++) { c = s[i] === s[i - 1] + 1 ? c + 1 : 1; m = Math.max(m, c); } return m; }
  }
}
export type MeusFiltrosCfg = Partial<Record<CampoFiltro, [number, number]>>;
export const passa = (j: number[], cfg: MeusFiltrosCfg, ultimo: number[]) => Object.entries(cfg).every(([c, [a, b]]) => { const v = medida(j, c as CampoFiltro, ultimo); return v >= a && v <= b; });

// ---- Verificar garantia ----
export interface Garantia { condicao: number; casos: number; garante: number; dist: Record<number, number> }
/**
 * Para cada condição (acertar 5, 4 ou 3 entre as dezenas escolhidas), olha todas as combinações
 * possíveis de sorteio dentro das escolhidas e diz o mínimo de acertos que pelo menos um jogo faz (a garantia)
 * e em quantos casos cada nível acontece. Devolve null quando a conta fica grande demais para o aparelho.
 */
export function verificarGarantia(jogos: number[][], escolhidas: number[], condicao: number, limiteOps = 60e6, fixas: number[] = []): Garantia | null {
  // com fixas, a condição pressupõe que todas as fixas saíram: só variam as demais dezenas sorteadas
  const fx = fixas.filter((d) => escolhidas.includes(d));
  const livres = escolhidas.filter((d) => !fx.includes(d));
  const n = livres.length, r = condicao - fx.length;
  if (condicao > escolhidas.length || condicao < 3 || r < 0 || r > n) return null;
  const casos = comb(n, r);
  if (casos * jogos.length > limiteOps) return null;
  const [bl, bm, bh] = mascara(fx);
  const mj = jogos.map(mascara);
  const ml = Int32Array.from(mj.map((m) => m[0])), mm = Int32Array.from(mj.map((m) => m[1])), mh = Int32Array.from(mj.map((m) => m[2]));
  const lm = livres.map((d) => mascara([d]));
  const dist: Record<number, number> = {};
  let garante = POR_JOGO;
  const c = Array.from({ length: r }, (_, i) => i);
  while (true) {
    let sl = bl, sm = bm, sh = bh;
    for (const i of c) { sl |= lm[i][0]; sm |= lm[i][1]; sh |= lm[i][2]; }
    let melhor = 0;
    for (let t = 0; t < ml.length && melhor < condicao; t++) { const a = pc(ml[t] & sl) + pc(mm[t] & sm) + pc(mh[t] & sh); if (a > melhor) melhor = a; }
    dist[melhor] = (dist[melhor] ?? 0) + 1;
    if (melhor < garante) garante = melhor;
    let i = r - 1;
    while (i >= 0 && c[i] === n - r + i) i--;
    if (i < 0) break;
    c[i]++;
    for (let j = i + 1; j < r; j++) c[j] = c[j - 1] + 1;
  }
  return { condicao, casos, garante, dist };
}

// ---- Garantia sob medida: gera poucos jogos que asseguram X acertos se acertar Y entre as escolhidas ----
export const SOB_MIN = 6, SOB_MAX = 24;
/**
 * Fechamento guloso: enquanto houver um caso (Y dezenas sorteadas entre as escolhidas) sem garantia,
 * testa vários jogos candidatos que garantem esse caso e fica com o que resolve mais casos de uma vez.
 * Roda em pedaços para não travar a tela. Limite: de 6 a 24 dezenas escolhidas.
 */
export async function gerarSobMedida(escolhidas: number[], fixas: number[], garantia: number, condicao: number, progresso: (p: number) => void, cancelado: () => boolean = () => false): Promise<number[][]> {
  const n = escolhidas.length;
  if (n < SOB_MIN || n > SOB_MAX || garantia > condicao || condicao > POR_JOGO || garantia < 3) throw new Error(`Use de ${SOB_MIN} a ${SOB_MAX} dezenas, garantia de terno, quadra ou quina e condição maior ou igual à garantia.`);
  const idx = (d: number) => escolhidas.indexOf(d);
  const fxIdx = fixas.map(idx).filter((i) => i >= 0);
  // casos: todas as combinações de "condicao" posições entre as escolhidas (em bits de 0..n-1)
  const casos: number[] = [];
  const c = Array.from({ length: condicao }, (_, i) => i);
  while (true) { let m = 0; for (const i of c) m |= 1 << i; casos.push(m); let i = condicao - 1; while (i >= 0 && c[i] === n - condicao + i) i--; if (i < 0) break; c[i]++; for (let j = i + 1; j < condicao; j++) c[j] = c[j - 1] + 1; }
  // com fixas, só contam os casos em que as fixas saíram
  const fxMask = fxIdx.reduce((m, i) => m | (1 << i), 0);
  const vivo = new Uint8Array(casos.length);
  let restantes = 0;
  for (let t = 0; t < casos.length; t++) if ((casos[t] & fxMask) === fxMask || pc(fxMask) > condicao) { vivo[t] = 1; restantes++; }
  const total = restantes;
  let cursor = 0;
  const jogos: number[] = [];
  const embaralha = (a: number[]) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const bitsDe = (m: number) => { const r: number[] = []; for (let i = 0; i < n; i++) if (m & (1 << i)) r.push(i); return r; };
  const cobre = (j: number) => { let k = 0; for (let t = 0; t < casos.length; t++) if (vivo[t] && pc(casos[t] & j) >= garantia) k++; return k; };
  const CAND = casos.length > 20000 ? 24 : 48;
  while (restantes > 0) {
    if (cancelado()) throw new Error('cancelado');
    while (!vivo[cursor]) cursor++;
    const alvo = casos[cursor];
    let melhor = 0, nota = -1;
    for (let t = 0; t < CAND; t++) {
      // o jogo leva as fixas, "garantia" dezenas do caso e completa com outras escolhidas
      let j = fxMask;
      for (const i of embaralha(bitsDe(alvo & ~j))) { if (pc(j & alvo) >= garantia) break; j |= 1 << i; }
      for (const i of embaralha(bitsDe(~j & ((1 << n) - 1)))) { if (pc(j) >= POR_JOGO) break; j |= 1 << i; }
      if (pc(j) !== POR_JOGO || pc(j & alvo) < garantia) continue;
      const k = cobre(j);
      if (k > nota) { nota = k; melhor = j; }
    }
    if (nota <= 0) break;
    jogos.push(melhor);
    for (let t = 0; t < casos.length; t++) if (vivo[t] && pc(casos[t] & melhor) >= garantia) { vivo[t] = 0; restantes--; }
    progresso(1 - restantes / total);
    if (jogos.length % 3 === 0) await new Promise((ok) => setTimeout(ok, 0));
  }
  return jogos.map((m) => bitsDe(m).map((i) => escolhidas[i]));
}
