// Fontes de resultados. A API oficial da Caixa só responde a acessos do Brasil:
// o atualizador precisa rodar num servidor hospedado no Brasil.
import { validar, type Fonte, type Resultado } from './types.ts';

type Fetch = typeof fetch;

export async function getJson(f: Fetch, url: string, timeoutMs = 20000): Promise<any> {
  const res = await f(url, {
    headers: { accept: 'application/json', 'user-agent': 'Mozilla/5.0 (compatible; NovaTanabiPremiumQuina/1.0)' },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) throw new Error(`${url} respondeu ${res.status}`);
  return res.json();
}

/** A CAIXA marca o concurso especial com indicadorConcursoEspecial = 2 (o regular vem com 1). */
export const especialCaixa = (j: any) => j.indicadorConcursoEspecial != null && Number(j.indicadorConcursoEspecial) !== 1;

/** API oficial do portal de loterias da Caixa. */
export function caixa(f: Fetch = fetch): Fonte {
  const base = 'https://servicebus2.caixa.gov.br/portaldeloterias/api/quina';
  const conv = (j: any): Resultado => validar({
    concurso: Number(j.numero),
    data: String(j.dataApuracao ?? ''),
    dezenas: (j.listaDezenas ?? j.dezenasSorteadasOrdemSorteio ?? []).map(Number),
    especial: especialCaixa(j),
  });
  return { nome: 'caixa', latest: async () => conv(await getJson(f, base)), get: async (n) => conv(await getJson(f, `${base}/${n}`)) };
}

/**
 * Segunda fonte, independente da Caixa, usada só para conferir.
 * Endereço configurável por QUINA_FONTE2_URL (padrão: projeto público loteriascaixa-api).
 */
export function segundaFonte(f: Fetch = fetch, base = process.env.QUINA_FONTE2_URL ?? 'https://loteriascaixa-api.herokuapp.com/api/quina'): Fonte {
  const conv = (j: any): Resultado => validar({
    concurso: Number(j.concurso),
    data: String(j.data ?? ''),
    dezenas: (j.dezenas ?? []).map(Number),
    especial: j.concursoEspecial === true,
  });
  return { nome: 'fonte2', latest: async () => conv(await getJson(f, `${base}/latest`)), get: async (n) => conv(await getJson(f, `${base}/${n}`)) };
}

/**
 * Terceira fonte, usada só para conferir quando a segunda está fora do ar ou atrasada.
 * api.guidi.dev.br: serviço público, em outro servidor, que guarda cópia dos resultados oficiais da CAIXA
 * (mesmo formato da API da CAIXA). Endereço configurável por QUINA_FONTE3_URL.
 */
export function terceiraFonte(f: Fetch = fetch, base = process.env.QUINA_FONTE3_URL ?? 'https://api.guidi.dev.br/loteria/quina'): Fonte {
  const conv = (j: any): Resultado => validar({
    concurso: Number(j.numero),
    data: String(j.dataApuracao ?? ''),
    dezenas: (j.listaDezenas ?? j.dezenasSorteadasOrdemSorteio ?? []).map(Number),
    especial: especialCaixa(j),
  });
  return { nome: 'fonte3', latest: async () => conv(await getJson(f, `${base}/ultimo`)), get: async (n) => conv(await getJson(f, `${base}/${n}`)) };
}
