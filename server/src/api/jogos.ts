// Pedido de geração de jogos vindo do app (mesmo formato do app da Lotofácil e da Mega, com os fechamentos da Quina).
// 1º monta o fechamento puro (só matemática); 2º, se pedido, corta com os filtros da programação.
import { Cnk, toMask, POR_JOGO, DEZENAS } from '../engine/bits.ts';
import { run, falhas, SEM_FILTROS, type Compiled } from '../engine/generate.ts';
import { fechar, GARANTIA, type TipoFechamento } from '../engine/fechamento.ts';
import { compile, type Filter } from '../filters/clg.ts';

export interface PedidoJogos {
  fixas: number[];
  fora?: number[];
  /** quantos filtros podem falhar (0 a 3) */
  tolerancia?: number;
  /** quina: todas as combinações; quadra e terno: fechamento reduzido com garantia */
  matriz?: TipoFechamento;
  /** ids públicos dos filtros que o assinante desligou */
  desligados?: string[];
  /** sorteia só esta quantidade entre todos os aprovados */
  quantidade?: number;
  usarFiltros?: boolean;
}
export interface Plano { premium: boolean }
export const LIMITE_GRATIS = 15;
export const LIMITE_RESPOSTA = 20000;
/** maior fechamento completo (quina) aceito: as 24.040.016 combinações cabem */
export const MAX_QUINA = 60e6;
export const MAX_VARIAVEIS: Record<TipoFechamento, number> = { quina: 80, quadra: 46, terno: 42 };
export class ErroPedido extends Error {}

function lista(v: unknown, nome: string): number[] {
  if (v == null) return [];
  if (!Array.isArray(v) || v.some((n) => !Number.isInteger(n) || n < 1 || n > DEZENAS)) throw new ErroPedido(`${nome}: use dezenas de 1 a 80`);
  return [...new Set(v as number[])].sort((a, b) => a - b);
}

export interface Preparado { fixas: number[]; variaveis: number[]; tol: number; matriz: TipoFechamento; off: string[]; quantidade?: number; usarFiltros: boolean }

export function preparar(p: PedidoJogos, plano: Plano, filtros: Filter[], gratis: Set<string>, porId: Map<string, string>): Preparado {
  const fixas = lista(p.fixas, 'fixas'), fora = lista(p.fora, 'fora');
  if (fixas.some((n) => fora.includes(n))) throw new ErroPedido('uma dezena não pode ser fixa e fora ao mesmo tempo');
  if (fixas.length > 4) throw new ErroPedido('no máximo 4 fixas');
  const variaveis = Array.from({ length: DEZENAS }, (_, i) => i + 1).filter((n) => !fixas.includes(n) && !fora.includes(n));
  const k = POR_JOGO - fixas.length;
  if (variaveis.length < k) throw new ErroPedido('dezenas insuficientes: escolha pelo menos 5 no total');
  const tol = p.tolerancia ?? 0;
  if (!Number.isInteger(tol) || tol < 0 || tol > 3) throw new ErroPedido('tolerância de 0 a 3');
  const matriz = p.matriz ?? 'quina';
  if (!['quina', 'quadra', 'terno'].includes(matriz)) throw new ErroPedido('fechamento inválido');
  if (!plano.premium && matriz !== 'quina') throw new ErroPedido('os fechamentos de quadra e terno são do plano Premium');
  if (variaveis.length > MAX_VARIAVEIS[matriz]) throw new ErroPedido(`no fechamento ${matriz === 'quadra' ? 'para quadra' : 'para terno'}, use até ${MAX_VARIAVEIS[matriz]} dezenas variáveis`);
  const usarFiltros = p.usarFiltros !== false;
  if (matriz === 'quina' && Cnk(variaveis.length, k) > (usarFiltros ? MAX_QUINA : 2e6)) throw new ErroPedido(usarFiltros ? 'combinações demais: use menos dezenas' : 'sem os filtros, o fechamento completo passa de 2 milhões de jogos; ligue o corte ou use menos dezenas');
  const off = new Set<string>();
  for (const id of p.desligados ?? []) { const nome = porId.get(id); if (!nome) throw new ErroPedido(`filtro desconhecido: ${id}`); off.add(nome); }
  if (!plano.premium) for (const f of filtros) if (!gratis.has(f.name)) off.add(f.name);
  const q = p.quantidade;
  if (q != null && (!Number.isInteger(q) || q < 1 || q > LIMITE_RESPOSTA)) throw new ErroPedido(`quantidade de 1 a ${LIMITE_RESPOSTA}`);
  if (q != null && !plano.premium) throw new ErroPedido('escolher a quantidade é do plano Premium');
  return { fixas, variaveis, tol, matriz, off: [...off], quantidade: q ?? undefined, usarFiltros };
}

export interface CorteFiltro { nome: string; kind: string; reprovados: number; base: number }
export interface RespostaJogos { matrizPura: number; filtrado: boolean; cortes?: CorteFiltro[]; cortesAmostra?: boolean; total: number; jogos: number[][]; truncado: boolean; matriz: string; premium: boolean; sorteados: boolean; garantia: number }

function amostra<T>(a: T[], n: number, aleatorio: () => number): T[] {
  const c = a.slice();
  for (let i = c.length - 1; i > 0; i--) { const j = Math.floor(aleatorio() * (i + 1)); [c[i], c[j]] = [c[j], c[i]]; }
  return c.slice(0, n);
}
export const AMOSTRA_CORTES = 5000;

/** Fechamento inteiro (até AMOSTRA_CORTES jogos) ou uma amostra dele, para o relatório por filtro. */
function baseCortes(pr: Preparado, pura: number[][] | null, aleatorio: () => number): { base: number[][]; amostra: boolean } {
  const k = POR_JOGO - pr.fixas.length, total = pura ? pura.length : Cnk(pr.variaveis.length, k);
  if (pura) return total <= AMOSTRA_CORTES ? { base: pura, amostra: false } : { base: Array.from({ length: AMOSTRA_CORTES }, () => pura[Math.floor(aleatorio() * pura.length)]), amostra: true };
  if (total <= AMOSTRA_CORTES) return { base: run(SEM_FILTROS, 0, pr.fixas, pr.variaveis).jogos, amostra: false };
  const idx = pr.variaveis.map((_, i) => i);
  const base = Array.from({ length: AMOSTRA_CORTES }, () => {
    for (let i = 0; i < k; i++) { const r = i + Math.floor(aleatorio() * (idx.length - i)); [idx[i], idx[r]] = [idx[r], idx[i]]; }
    return [...pr.fixas, ...idx.slice(0, k).map((i) => pr.variaveis[i])].sort((a, b) => a - b);
  });
  return { base, amostra: true };
}

const reprova = (C: Compiled, j: number[], cnt: Int32Array<ArrayBuffer>) => { const m = toMask(j); return falhas(C, j, m.lo, m.mi, m.hi, 0, cnt) > 0; };

export type ObterMatriz = (v: number, k: number, t: number) => Int32Array;

export function gerar(pr: Preparado, filtros: Filter[], hist: ReadonlyArray<readonly number[]>, plano: Plano, obterMatriz: ObterMatriz, aleatorio = Math.random): RespostaJogos {
  const C = pr.usarFiltros ? compile(filtros, hist, { off: pr.off }) : SEM_FILTROS;
  const k = POR_JOGO - pr.fixas.length, cnt = new Int32Array(new ArrayBuffer(4 * (POR_JOGO + 1)));
  let jogos: number[][], matrizPura: number, pura: number[][] | null = null, total: number;
  if (pr.matriz === 'quina') {
    matrizPura = Cnk(pr.variaveis.length, k);
    // guarda até 300 mil jogos aprovados (o sorteio da quantidade escolhe entre eles); o total conta todos
    const r = run(C, pr.tol, pr.fixas, pr.variaveis, { limite: 300_000 });
    jogos = r.jogos; total = r.total;
  } else {
    pura = fechar(pr.matriz, pr.fixas, pr.variaveis, obterMatriz);
    matrizPura = pura.length;
    jogos = pr.usarFiltros ? pura.filter((j) => { const m = toMask(j); return falhas(C, j, m.lo, m.mi, m.hi, pr.tol, cnt) <= pr.tol; }) : pura;
    total = jogos.length;
  }
  const limite = plano.premium ? Math.min(pr.quantidade ?? LIMITE_RESPOSTA, LIMITE_RESPOSTA) : LIMITE_GRATIS;
  const sortear = jogos.length > limite && (!plano.premium || pr.quantidade != null);
  let escolhidos = jogos.length > limite ? (sortear ? amostra(jogos, limite, aleatorio) : jogos.slice(0, limite)) : jogos;
  if (sortear) { const pos = new Map(jogos.map((j, i) => [j, i])); escolhidos = escolhidos.sort((a, b) => pos.get(a)! - pos.get(b)!); }
  let cortes: CorteFiltro[] | undefined, cortesAmostra: boolean | undefined;
  if (pr.usarFiltros) {
    const b = baseCortes(pr, pura, aleatorio), off = new Set(pr.off);
    cortes = filtros.filter((f) => f.kind !== 'other' && !off.has(f.name)).map((f) => {
      const C1 = compile([f], hist);
      let r = 0; for (const j of b.base) if (reprova(C1, j, cnt)) r++;
      return { nome: f.name, kind: f.kind, reprovados: r, base: b.base.length };
    });
    cortesAmostra = b.amostra;
  }
  return { matrizPura, filtrado: pr.usarFiltros, cortes, cortesAmostra, total, jogos: escolhidos, truncado: total > limite, matriz: pr.matriz, premium: plano.premium, sorteados: sortear, garantia: GARANTIA[pr.matriz] };
}

export const DESCRICAO: Record<string, string> = {
  grp: 'Quantas dezenas de um grupo exclusivo o jogo tem',
  ult: 'Quantas dezenas repetem do último concurso',
  soma: 'Soma das dezenas do jogo',
  seq: 'Dezenas em sequência (vizinhas)',
  amp: 'Distância entre a menor e a maior dezena',
  csn: 'Posição do jogo na lista de todas as combinações',
  ac: 'Parecença com os resultados já sorteados',
};
