// Custo e limites das matrizes, sem dependência de disco (usado também pela versão web).
import { Cnk } from './bits.ts';

/** acima disso de conjuntos × vizinhos, usa a versão rápida */
export const LIMITE_GULOSO = 3e7;
/** acima disso a matriz demora: só é usada depois de pré-calculada (npm run matrizes) */
export const LIMITE_NA_HORA = 2e8;

/** Custo aproximado: conjuntos × vizinhos de cada um. */
export function custo(v: number, k: number, t: number): number {
  const d = k - t, N = Cnk(v, k);
  const viz = d <= 0 ? 1 : d === 1 ? 1 + k * (v - k) : 1 + k * (v - k) + Cnk(k, 2) * Cnk(v - k, 2);
  return N * viz;
}
