// Estado carregado do disco: histórico, prêmios, filtros, codinomes, plano grátis e convites.
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { carregar, dezenas } from '../results/store.ts';
import type { Resultado } from '../results/types.ts';
import type { Premios } from '../results/premio.ts';
import type { RegistroBusca } from '../results/situacao.ts';
import { parseClg, autoUpdate, type Filter, type AcertosBase } from '../filters/clg.ts';
import { assignCodenames, publicView, slug, type Codenames, type PublicFilter } from '../filters/public.ts';

/** faixa automática nas linhas (L01–L04) e no ciclo, pela chance de cada tamanho de grupo (95%, decidido com o Antonio em 12/12/2026) */
export const LINHAS_AUTO = 0.95;

export interface Contexto {
  resultados: Resultado[];
  hist: number[][];
  filtros: Filter[];
  codinomes: Codenames;
  /** nomes reais dos filtros liberados no plano grátis */
  gratis: Set<string>;
  /** id público -> nome real (nunca enviado ao app) */
  porId: Map<string, string>;
  publicos: PublicFilter[];
  /** códigos de convite da versão de teste: código -> dados */
  convites: Map<string, Convite>;
  premios: Premios;
  /** última rodada da rotina de resultados (para o aviso da administração) */
  busca: RegistroBusca | null;
}

export interface Convite {
  codigo: string; nome: string; premium: boolean;
  /** pode ver o contador de uso do app */
  admin?: boolean;
  /** teste com prazo: data/hora ISO; depois dela o código não entra mais e o Premium vira Grátis */
  validoAte?: string;
}

/** Convite com prazo vencido? */
export const venceu = (c: Convite, agora = Date.now()) => !!c.validoAte && Date.parse(c.validoAte) <= agora;

// a cobertura dos filtros (refaz os filtros na véspera de cada um dos últimos 50 concursos) leva alguns segundos:
// só recalcula quando chega concurso novo ou o arquivo de filtros muda
let cacheCobertura: { chave: string; publicos: PublicFilter[] } | null = null;

export async function carregarContexto(dir: URL): Promise<Contexto> {
  const ler = async (f: string) => readFile(new URL(f, dir), 'utf8');
  const resultados = await carregar(fileURLToPath(new URL('resultados.json', dir)));
  const hist = dezenas(resultados);
  const clg = await ler('filtros.clg');
  const base = JSON.parse(await ler('acertos-base.json')) as AcertosBase;
  const filtros = parseClg(clg);
  autoUpdate(filtros, hist, base, { linhasAuto: LINHAS_AUTO });
  let atuais: Codenames = {};
  try { atuais = JSON.parse(await ler('codinomes.json')); } catch { /* primeiro uso */ }
  const codinomes = assignCodenames(filtros, atuais);
  if (JSON.stringify(codinomes) !== JSON.stringify(atuais)) await writeFile(new URL('codinomes.json', dir), JSON.stringify(codinomes, null, 2) + '\n');
  const gratis = new Set<string>(JSON.parse(await ler('plano-gratis.json')));
  const chave = `${hist.length}|${clg.length}|${JSON.stringify(base)}|${JSON.stringify(codinomes)}`;
  if (cacheCobertura?.chave !== chave) cacheCobertura = { chave, publicos: publicView(clg, parseClg, hist, base, codinomes, 50, LINHAS_AUTO) };
  const publicos = cacheCobertura.publicos;
  const porId = new Map<string, string>(filtros.filter((f) => f.kind !== 'other').map((f) => [slug(codinomes[f.name]), f.name]));
  let lista: Convite[] = [];
  try { lista = JSON.parse(await ler('convites.json')); } catch { /* sem convites */ }
  // ignora entradas mal formadas: um arquivo editado errado não pode derrubar o servidor
  if (!Array.isArray(lista)) lista = [];
  const convites = new Map(lista.filter((c) => c && typeof c.codigo === 'string').map((c) => [c.codigo.trim().toUpperCase(), c]));
  let premios: Premios = { porConcurso: {}, proximo: null };
  try { premios = JSON.parse(await ler('premios.json')); } catch { /* ainda não baixado */ }
  let busca: RegistroBusca | null = null;
  try { busca = JSON.parse(await ler('situacao-resultados.json')); } catch { /* rotina ainda não rodou */ }
  return { resultados, hist, filtros, codinomes, gratis, porId, publicos, convites, premios, busca };
}
