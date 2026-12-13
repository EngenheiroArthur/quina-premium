// O que o assinante pode ver de cada filtro: só o codinome (pedra preciosa) e a margem de cobertura.
// Dezenas, faixas e regras nunca saem do servidor.
import { valueOf, autoUpdate, type Filter, type AcertosBase } from './clg.ts';
import { contarAcertos, indexar } from '../engine/generate.ts';

export interface PublicFilter { id: string; nome: string; cobertura: number | null; janela: number; ultimoPassou: boolean | null }
export type Codenames = Record<string, string>;

export const PEDRAS = [
  'Rubi', 'Safira', 'Esmeralda', 'Topázio', 'Ametista', 'Turmalina', 'Ágata', 'Jade', 'Ônix', 'Opala',
  'Granada', 'Citrino', 'Quartzo', 'Água-marinha', 'Diamante', 'Pérola', 'Coral', 'Âmbar', 'Jaspe', 'Lápis-lazúli',
  'Malaquita', 'Obsidiana', 'Peridoto', 'Rodolita', 'Espinélio', 'Alexandrita', 'Cornalina', 'Hematita', 'Kunzita', 'Morganita',
  'Tanzanita', 'Zircão', 'Turquesa', 'Calcedônia', 'Crisoprásio', 'Fluorita', 'Labradorita', 'Pirita', 'Sodalita', 'Amazonita',
  'Iolita', 'Larimar', 'Olho-de-tigre', 'Pedra-da-lua', 'Pedra-do-sol', 'Rodocrosita', 'Sugilita', 'Berilo', 'Cianita', 'Andaluzita',
  'Heliotrópio', 'Azurita', 'Celestita', 'Dioptásio', 'Euclásio', 'Granada Real', 'Jadeíta', 'Prehnita', 'Rubelita', 'Tsavorita',
  'Aventurina', 'Ametrino', 'Apatita', 'Benitoíta', 'Bronzita', 'Cassiterita', 'Charoíta', 'Crisocola', 'Danburita', 'Diopsídio',
  'Escapolita', 'Espodumênio', 'Fenacita', 'Goshenita', 'Grandidierita', 'Hiddenita', 'Howlita', 'Kornerupina', 'Lepidolita', 'Moldavita',
  'Painita', 'Petalita', 'Quartzo-rosa', 'Rodonita', 'Sardônica', 'Serafinita', 'Smithsonita', 'Taaffeíta', 'Unakita', 'Uvarovita',
  'Variscita', 'Verdelita', 'Vesuvianita', 'Wulfenita', 'Zoisita',
];

/** Garante um codinome para cada filtro, sem trocar os já atribuídos. */
export function assignCodenames(filters: Filter[], current: Codenames, pool: readonly string[] = PEDRAS): Codenames {
  const map: Codenames = { ...current };
  const used = new Set(Object.values(map));
  const free = pool.filter((p) => !used.has(p));
  let extra = 1;
  for (const f of filters) { if (f.kind === 'other' || map[f.name]) continue; map[f.name] = free.shift() ?? `Gema ${extra++}`; }
  return map;
}

export const slug = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-');

/**
 * Cobertura de cada filtro nos últimos `janela` concursos: o filtro é montado como estaria na véspera de cada
 * concurso (grupos dinâmicos, último concurso e ACERTO recalculados) e o resultado real é conferido nele.
 */
export function publicView(clg: string, parse: (t: string) => Filter[], hist: ReadonlyArray<readonly number[]>, base: AcertosBase, names: Codenames, janela = 50, linhasAuto?: number): PublicFilter[] {
  const n = hist.length, L = Math.min(janela, n - 1);
  const modelo = parse(clg).filter((f) => f.kind !== 'other');
  const ok = new Array(modelo.length).fill(0), conta = new Array(modelo.length).fill(0);
  let ultimo: (boolean | null)[] = [];
  for (let alvo = n - L; alvo < n; alvo++) {
    const antes = hist.slice(0, alvo), real = [...hist[alvo]].sort((a, b) => a - b);
    const f = parse(clg).filter((x) => x.kind !== 'other');
    autoUpdate(f, antes, base, linhasAuto ? { linhasAuto } : {});
    const ac = contarAcertos(real, indexar(antes));
    ultimo = f.map((x, i) => {
      if (x.semEfeito) return null; // grupo pequeno demais para reprovar: não conta neste concurso
      const v = x.kind === 'ac' ? ac[x.k ?? 0] : valueOf(x, real, antes[antes.length - 1] ?? null);
      if (v == null) return null;
      conta[i]++;
      const passou = v >= x.min && v <= x.max;
      if (passou) ok[i]++;
      return passou;
    });
  }
  return modelo.map((f, i) => {
    const nome = names[f.name];
    if (!nome) throw new Error('filtro sem codinome');
    return { id: slug(nome), nome, cobertura: conta[i] ? ok[i] / conta[i] : null, janela: L, ultimoPassou: ultimo[i] ?? null };
  });
}
