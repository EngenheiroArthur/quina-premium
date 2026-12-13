import { iguais, type Fonte, type Resultado } from './types.ts';

export interface Relatorio {
  adicionados: number[];
  /** concursos que não puderam ser confirmados (fonte fora do ar ou divergência) */
  pendentes: Array<{ concurso: number; motivo: string }>;
  ultimoOficial: number | null;
  /** qual fonte de conferência confirmou cada concurso adicionado */
  confirmadoPor?: Record<number, string>;
}

/**
 * Busca na fonte oficial os concursos que faltam e só aceita cada um se uma fonte de conferência
 * confirmar. As conferências são tentadas em ordem: uma fora do ar ou atrasada passa a vez para a
 * seguinte; uma que DIVERGE bloqueia o concurso (segurança acima de pressa).
 * Para no primeiro concurso não confirmado, para nunca deixar buracos no histórico.
 */
export async function atualizar(hist: Resultado[], oficial: Fonte, conferencia: Fonte | Fonte[]): Promise<Relatorio> {
  const conferencias = Array.isArray(conferencia) ? conferencia : [conferencia];
  const rel: Relatorio = { adicionados: [], pendentes: [], ultimoOficial: null };
  let ultimo: Resultado;
  try { ultimo = await oficial.latest(); } catch (e) {
    rel.pendentes.push({ concurso: hist.length + 1, motivo: `fonte oficial indisponível: ${(e as Error).message}` });
    return rel;
  }
  // a página "último resultado" da CAIXA às vezes fica horas atrasada (cache), enquanto o concurso novo
  // já responde pelo número (aconteceu no 7180). Por isso pergunta também pelos números seguintes.
  for (let i = 0; i < 10; i++) {
    let prox: Resultado;
    try { prox = await oficial.get(ultimo.concurso + 1); } catch { break; }
    if (!prox || prox.concurso !== ultimo.concurso + 1) break;
    ultimo = prox;
  }
  rel.ultimoOficial = ultimo.concurso;
  for (let n = hist.length + 1; n <= ultimo.concurso; n++) {
    let a: Resultado;
    try { a = n === ultimo.concurso ? ultimo : await oficial.get(n); } catch (e) {
      rel.pendentes.push({ concurso: n, motivo: `fonte oficial: ${(e as Error).message}` }); break;
    }
    let confirmou: string | null = null;
    let divergencia: string | null = null;
    const falhas: string[] = [];
    for (const c of conferencias) {
      let b: Resultado;
      try { b = await c.get(n); } catch (e) { falhas.push(`${c.nome}: ${(e as Error).message}`); continue; }
      if (iguais(a, b)) { confirmou = c.nome; break; }
      divergencia = `divergência: ${oficial.nome} ${a.dezenas.join(' ')} x ${c.nome} ${b.dezenas.join(' ')}`; break;
    }
    if (divergencia) { rel.pendentes.push({ concurso: n, motivo: divergencia }); break; }
    if (!confirmou) { rel.pendentes.push({ concurso: n, motivo: `conferência indisponível: ${falhas.join(' | ')}` }); break; }
    hist.push(a); rel.adicionados.push(n);
    (rel.confirmadoPor ??= {})[n] = confirmou;
  }
  return rel;
}
