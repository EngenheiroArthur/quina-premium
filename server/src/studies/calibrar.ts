// Calibração das faixas: valor real de cada filtro em cada concurso (como estaria na véspera),
// cobertura da faixa atual e faixa sugerida para uma cobertura desejada.
import { indexar, contarAcertos } from '../engine/generate.ts';
import { parseClg, autoUpdate, valueOf, type AcertosBase } from '../filters/clg.ts';

export interface Calibragem {
  nome: string; kind: string; min: number; max: number;
  /** valores reais, do concurso `de` ao último */
  valores: number[];
  cobertura: number;
  sugerida: [number, number];
  coberturaSugerida: number;
}

/** Menor faixa [a, b] que cobre pelo menos `alvo` dos valores. */
export function menorFaixa(v: readonly number[], alvo: number): [number, number] {
  const s = [...v].sort((a, b) => a - b), n = s.length, need = Math.ceil(alvo * n);
  let best: [number, number] = [s[0], s[n - 1]];
  for (let i = 0; i + need - 1 < n; i++) {
    const a = s[i], b = s[i + need - 1];
    if (b - a < best[1] - best[0]) best = [a, b];
  }
  return best;
}

export function calibrar(clgTxt: string, hist: ReadonlyArray<readonly number[]>, base: AcertosBase, de: number, alvo = 0.95): { concursos: number[]; filtros: Calibragem[] } {
  const modelo = parseClg(clgTxt).filter((f) => f.kind !== 'other');
  const valores: number[][] = modelo.map(() => []);
  const concursos: number[] = [];
  for (let n = de; n <= hist.length; n++) {
    const antes = hist.slice(0, n - 1), real = [...hist[n - 1]].sort((a, b) => a - b);
    const f = parseClg(clgTxt).filter((x) => x.kind !== 'other');
    autoUpdate(f, antes, base);
    const ac = contarAcertos(real, indexar(antes));
    f.forEach((x, i) => valores[i].push(x.kind === 'ac' ? ac[x.k ?? 0] : valueOf(x, real, antes[antes.length - 1]) ?? 0));
    concursos.push(n);
  }
  // ACERTO cresce com o histórico: a sugestão é feita sobre a proporção e escalada para o próximo concurso
  const prox = hist.length + 1;
  const filtros = modelo.map((f, i) => {
    const v = valores[i];
    const cob = (a: number, b: number, vv = v) => vv.filter((x) => x >= a && x <= b).length / vv.length;
    if (f.kind === 'ac') {
      const prop = v.map((x, j) => x / (concursos[j] - 1));
      const [pa, pb] = menorFaixa(prop, alvo);
      const sug: [number, number] = [Math.floor(pa * prox), Math.ceil(pb * prox)];
      const fx = parseClg(clgTxt).filter((x) => x.kind !== 'other')[i]; autoUpdate([fx], hist, base);
      return { nome: f.name, kind: f.kind, min: fx.min, max: fx.max, valores: v,
        cobertura: prop.filter((p) => p * prox >= fx.min - 0.5 && p * prox <= fx.max + 0.5).length / v.length,
        sugerida: sug, coberturaSugerida: prop.filter((p) => p >= pa && p <= pb).length / v.length };
    }
    const sug = menorFaixa(v, alvo);
    return { nome: f.name, kind: f.kind, min: f.min, max: f.max, valores: v, cobertura: cob(f.min, f.max), sugerida: sug, coberturaSugerida: cob(sug[0], sug[1]) };
  });
  return { concursos, filtros };
}
