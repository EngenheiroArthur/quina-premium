// Versão de teste sem servidor: as mesmas contas do servidor da Quina (server/src), rodando no aparelho.
// Roda dentro de um Worker para a tela não travar; se o navegador não deixar, roda direto na página.
import { geral, painel, consultar, juntas, conferir, type Hist } from '../../server/src/studies/painel.ts';
import { perguntar, EXEMPLOS } from '../../server/src/studies/pergunta.ts';
import { analisar } from '../../server/src/studies/analise.ts';
import { parseClg, autoUpdate, type Filter, type AcertosBase } from '../../server/src/filters/clg.ts';
import { assignCodenames, publicView, slug, type Codenames } from '../../server/src/filters/public.ts';
import { preparar, gerar, DESCRICAO, ErroPedido, type PedidoJogos } from '../../server/src/api/jogos.ts';
import { matrizCobertura, matrizRapida } from '../../server/src/engine/fechamento.ts';
import { custo, LIMITE_GULOSO } from '../../server/src/engine/matrizes-custo.ts';

/** [concurso, data, dezenas, [g5,v5,g4,v4,g3,v3,g2,v2], acumulou, locais, ordem do sorteio, arrecadação] */
type Linha = [number, string, number[], number[], number, string[], number[], number];
export interface Dados { resultados: Linha[]; clg: string; base: AcertosBase; proximo: { concurso: number; data: string; estimado: number; acumulado?: number; especial?: number; local?: string } }

let D: Dados, H: Hist = [], porConcurso = new Map<number, Linha>();
let filtros: Filter[] = [], nomes: Codenames = {}, porId = new Map<string, string>();
const LINHAS_AUTO = 0.975;

export function iniciar(d: Dados) {
  D = d;
  H = d.resultados.map((r) => r[2]);
  porConcurso = new Map(d.resultados.map((r) => [r[0], r]));
  filtros = parseClg(d.clg);
  autoUpdate(filtros, H, d.base, { linhasAuto: LINHAS_AUTO });
  nomes = assignCodenames(filtros, {});
  porId = new Map(Object.entries(nomes).map(([nome, cod]) => [slug(cod), nome]));
}

function premio(r: Linha, ultimo: boolean) {
  const [g5, v5, g4, v4, g3, v3, g2, v2] = r[3] ?? [];
  const faixas = r[3]?.length ? [{ acertos: 5, ganhadores: g5, premio: v5 }, { acertos: 4, ganhadores: g4, premio: v4 }, { acertos: 3, ganhadores: g3, premio: v3 }, ...(g2 || v2 ? [{ acertos: 2, ganhadores: g2, premio: v2 }] : [])] : [];
  const p = D.proximo;
  return {
    concurso: r[0], data: r[1], acumulou: !!r[4], faixas, locais: r[5] ?? [], ordem: r[6] ?? [], arrecadado: r[7] ?? 0,
    proximo: ultimo ? { concurso: p.concurso, data: p.data, estimativa: p.estimado, acumulado: p.acumulado, especial: p.especial, local: p.local } : null,
  };
}

const memo = new Map<string, Int32Array>();
function matriz(v: number, k: number, t: number): Int32Array {
  const ch = `${v}-${k}-${t}`;
  let m = memo.get(ch);
  if (!m) { m = k - t <= 0 || t <= 0 || custo(v, k, t) <= LIMITE_GULOSO ? matrizCobertura(v, k, t) : matrizRapida(v, k, t, { candidatos: 16 }); memo.set(ch, m); }
  return m;
}

let cacheFiltros: unknown = null;
const plano = { premium: true };

export const funcoes = {
  ultimo: () => { const r = D.resultados.at(-1)!; return { concurso: r[0], data: r[1], dezenas: r[2] }; },
  resultado: (concurso?: number) => {
    const ult = D.resultados.at(-1)!;
    const r = porConcurso.get(concurso ?? ult[0]) ?? ult;
    return { concurso: r[0], data: r[1], dezenas: r[2], primeiro: D.resultados[0][0], ultimo: ult[0], premio: premio(r, r === ult) };
  },
  painel: () => { const r = D.resultados.at(-1)!; return { ...geral(H, r[0], r[1]), premio: premio(r, true) }; },
  pergunta: (texto: string) => ({ ...perguntar(H, String(texto).slice(0, 300)), exemplos: EXEMPLOS }),
  historico: (ultimos: number) => D.resultados.slice(-Math.max(1, Math.min(ultimos, D.resultados.length))).map((r) => ({ concurso: r[0], data: r[1], dezenas: r[2], rateio: r[3] })),
  consulta: (dezenas: number[]) => consultar(H, dezenas),
  estudos: (janela: number | 'todos') => {
    const j = janela === 'todos' ? H.length : Math.min(H.length, janela);
    return { ...painel(H, j), juntas: juntas(H, j) };
  },
  filtros: () => {
    if (!cacheFiltros) cacheFiltros = publicView(D.clg, parseClg, H, D.base, nomes, 50, LINHAS_AUTO).map((f) => ({ ...f, liberado: true }));
    return cacheFiltros;
  },
  jogos: (p: PedidoJogos & { matriz?: 'quina' | 'quadra' | 'terno' }) => {
    try {
      const pr = preparar(p, plano, filtros, new Set(filtros.map((f) => f.name)), porId);
      const r = gerar(pr, filtros, H, plano, matriz);
      return { ...r, cortes: r.cortes?.map((c) => ({ id: slug(nomes[c.nome]), nome: nomes[c.nome], descricao: DESCRICAO[c.kind] ?? '', reprovados: c.reprovados, base: c.base })) };
    } catch (e) {
      if (e instanceof ErroPedido) throw new Error(e.message.charAt(0).toUpperCase() + e.message.slice(1) + '.');
      throw e;
    }
  },
  conferir: (jogos: number[][], concurso?: number) => {
    const r = porConcurso.get(concurso ?? 0) ?? D.resultados.at(-1)!;
    return { concurso: r[0], resultado: r[2], acertos: conferir(jogos, r[2]) };
  },
  analise: (fixas: number[], variaveis: number[]) => analisar(H, fixas, variaveis),
};
export type Funcoes = typeof funcoes;
