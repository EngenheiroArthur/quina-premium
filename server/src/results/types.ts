export interface Resultado {
  concurso: number;
  /** dd/mm/aaaa; vazio quando não conhecida */
  data: string;
  /** 5 dezenas em ordem crescente */
  dezenas: number[];
  /**
   * Concurso especial da CAIXA (Quina de São João, Quina Friday e outros): fica guardado para manter a numeração,
   * mas o app não o considera (estatística, filtros, linhas, painel, conferência).
   */
  especial?: boolean;
}

/** Uma fonte de resultados. latest() devolve o concurso mais recente; get(n) um concurso específico. */
export interface Fonte {
  nome: string;
  latest(): Promise<Resultado>;
  get(concurso: number): Promise<Resultado>;
}

export function validar(r: Resultado): Resultado {
  const d = [...new Set(r.dezenas)].sort((a, b) => a - b);
  if (!Number.isInteger(r.concurso) || r.concurso < 1) throw new Error(`concurso inválido: ${r.concurso}`);
  if (d.length !== 5 || d.some((n) => !Number.isInteger(n) || n < 1 || n > 80)) throw new Error(`dezenas inválidas no concurso ${r.concurso}`);
  if (r.data && !/^\d{2}\/\d{2}\/\d{4}$/.test(r.data)) throw new Error(`data inválida no concurso ${r.concurso}`);
  return { concurso: r.concurso, data: r.data ?? '', dezenas: d, ...(r.especial ? { especial: true } : {}) };
}

/** Só os concursos regulares da Quina (os especiais ficam de fora de tudo no app). */
export const regulares = (lista: readonly Resultado[]) => lista.filter((r) => !r.especial);

export const iguais = (a: Resultado, b: Resultado) =>
  a.concurso === b.concurso && a.dezenas.length === b.dezenas.length && a.dezenas.every((n, i) => n === b.dezenas[i]);
