// Prêmios de cada concurso (acumulou? quantos ganhadores? rateio) e estimativa do próximo, da API da CAIXA.
// Ficam em premios.json, à parte do histórico: é informação para o jogador, não entra nas contas dos filtros.
export interface Faixa { acertos: number; ganhadores: number; premio: number }
export interface Proximo { concurso: number; data: string; estimativa: number; acumulado?: number; especial?: number; local?: string }
export interface Premio {
  concurso: number; data: string; acumulou: boolean;
  /** quina, quadra, terno e duque */
  faixas: Faixa[];
  /** cidades/canais dos ganhadores da quina */
  locais: string[];
  /** dezenas na ordem em que saíram do globo */
  ordem: number[];
  arrecadado: number;
  proximo: Proximo | null;
}
/** Linha compacta guardada por concurso: [g5, v5, g4, v4, g3, v3, acumulou(0/1), locais, ordem, arrecadado, g2, v2] */
export type LinhaPremio = [number, number, number, number, number, number, number, string[], number[], number, number?, number?];
export interface Premios { porConcurso: Record<string, LinhaPremio>; proximo: Proximo | null }

const num = (x: unknown) => (typeof x === 'number' ? x : Number(String(x ?? '').replace(/\./g, '').replace(',', '.'))) || 0;

export function premioDe(j: any): Premio {
  const concurso = Number(j.numero);
  if (!Number.isInteger(concurso) || concurso < 1) throw new Error('resposta da CAIXA sem número do concurso');
  const faixas: Faixa[] = (j.listaRateioPremio ?? []).map((f: any) => ({
    acertos: parseInt(String(f.descricaoFaixa ?? ''), 10) || 6 - Number(f.faixa), ganhadores: num(f.numeroDeGanhadores), premio: num(f.valorPremio),
  })).filter((f: Faixa) => f.acertos >= 2 && f.acertos <= 5).sort((a: Faixa, b: Faixa) => b.acertos - a.acertos);
  const g5 = faixas.find((f) => f.acertos === 5)?.ganhadores ?? 0;
  const locais = (j.listaMunicipioUFGanhadores ?? []).map((l: any) => {
    const m = String(l.municipio ?? '').trim(), uf = String(l.uf ?? '').trim();
    const nome = /CANAL ELETR/i.test(m) ? 'Internet (canal eletrônico)' : uf && uf !== '--' ? `${m}/${uf}` : m;
    return Number(l.ganhadores) > 1 ? `${nome} (${l.ganhadores})` : nome;
  }).filter(Boolean);
  const local = [j.localSorteio, j.nomeMunicipioUFSorteio].filter((x) => x && String(x).trim()).join(', ');
  return {
    concurso, data: String(j.dataApuracao ?? ''), acumulou: j.acumulado === true || (faixas.length > 0 && g5 === 0),
    faixas, locais, ordem: (j.dezenasSorteadasOrdemSorteio ?? []).map(Number), arrecadado: num(j.valorArrecadado),
    proximo: {
      concurso: Number(j.numeroConcursoProximo) || concurso + 1, data: String(j.dataProximoConcurso ?? ''), estimativa: num(j.valorEstimadoProximoConcurso),
      acumulado: num(j.valorAcumuladoProximoConcurso) || undefined, especial: num(j.valorAcumuladoConcursoEspecial) || undefined, local: local || undefined,
    },
  };
}

export function paraLinha(p: Premio): LinhaPremio {
  const f = (a: number) => p.faixas.find((x) => x.acertos === a);
  return [f(5)?.ganhadores ?? 0, f(5)?.premio ?? 0, f(4)?.ganhadores ?? 0, f(4)?.premio ?? 0, f(3)?.ganhadores ?? 0, f(3)?.premio ?? 0, p.acumulou ? 1 : 0, p.locais, p.ordem, p.arrecadado, f(2)?.ganhadores ?? 0, f(2)?.premio ?? 0];
}

/** Prêmio de um concurso a partir da linha guardada; `proximo` só para o último. */
export function deLinha(concurso: number, data: string, l: LinhaPremio | undefined, proximo: Proximo | null): Premio {
  const faixas = l ? [{ acertos: 5, ganhadores: l[0], premio: l[1] }, { acertos: 4, ganhadores: l[2], premio: l[3] }, { acertos: 3, ganhadores: l[4], premio: l[5] },
    ...(l[10] != null ? [{ acertos: 2, ganhadores: l[10], premio: l[11] ?? 0 }] : [])] : [];
  return { concurso, data, acumulou: !!l?.[6], faixas, locais: l?.[7] ?? [], ordem: l?.[8] ?? [], arrecadado: l?.[9] ?? 0, proximo };
}
