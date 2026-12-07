// Situação da busca de resultados, só para a administração (o Antonio).
// A rotina de resultados grava dados/situacao-resultados.json a cada rodada; o servidor junta isso
// com o calendário da CAIXA (premios.proximo) para dizer qual concurso está esperando, desde quando e por quê.
import type { Proximo } from './premio.ts';

/** O que a rotina de resultados grava a cada rodada. */
export interface RegistroBusca {
  /** quando a rotina rodou pela última vez (ISO) */
  ultimaConsulta: string;
  /** último concurso que a CAIXA já publicou */
  ultimoOficial: number | null;
  /** concurso que não pôde entrar e por quê; null quando está tudo em dia */
  pendente: { concurso: number; motivo: string; desde: string } | null;
}

/** Monta o registro novo mantendo o "desde" enquanto o mesmo concurso continuar pendente. */
export function novoRegistro(anterior: RegistroBusca | null, pendentes: Array<{ concurso: number; motivo: string }>, ultimoOficial: number | null, agora: Date): RegistroBusca {
  const p = pendentes[0];
  const desde = p && anterior?.pendente?.concurso === p.concurso ? anterior.pendente.desde : agora.toISOString();
  return { ultimaConsulta: agora.toISOString(), ultimoOficial, pendente: p ? { concurso: p.concurso, motivo: p.motivo, desde } : null };
}

export interface Situacao {
  /** em-dia: nada a esperar ainda; aguardando: sorteio já passou e a CAIXA não publicou; pendente: a rotina achou um problema */
  estado: 'em-dia' | 'aguardando' | 'pendente';
  ultimoNoApp: number;
  esperando?: { concurso: number; sorteio: string };
  /** ISO */
  desde?: string;
  motivo: string;
  ultimaConsulta?: string;
}

/** "dd/mm/aaaa" + hora de Brasília (UTC-3, sem horário de verão) -> Date */
export function dataBrasilia(ddmmaaaa: string, hora: number): Date | null {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(ddmmaaaa.trim());
  if (!m) return null;
  return new Date(Date.UTC(+m[3], +m[2] - 1, +m[1], hora + 3));
}

const motivoLegivel = (m: string) =>
  m.startsWith('divergência') ? `as fontes não bateram (bloqueado por segurança): ${m.slice(13).trim()}`
  : m.startsWith('conferência indisponível') ? `a CAIXA publicou, mas nenhuma fonte de conferência confirmou ainda (${m.slice(26).trim()})`
  : m.startsWith('fonte oficial') ? `o site da CAIXA não respondeu (${m.replace(/^fonte oficial( indisponível)?:\s*/, '')})`
  : m;

export function situacao(ultimoNoApp: number, proximo: Proximo | null, reg: RegistroBusca | null, agora = new Date()): Situacao {
  const ultimaConsulta = reg?.ultimaConsulta;
  if (reg?.pendente && reg.pendente.concurso > ultimoNoApp) {
    const sorteio = proximo?.concurso === reg.pendente.concurso ? proximo.data : '';
    return { estado: 'pendente', ultimoNoApp, esperando: { concurso: reg.pendente.concurso, sorteio }, desde: reg.pendente.desde, motivo: motivoLegivel(reg.pendente.motivo), ultimaConsulta };
  }
  if (proximo && proximo.concurso > ultimoNoApp) {
    // o vigia começa a buscar às 17h do dia do sorteio; o sorteio normal é às 20h
    const inicio = dataBrasilia(proximo.data, 17);
    if (inicio && agora >= inicio) {
      const sorteio = dataBrasilia(proximo.data, 20)!;
      const desde = (agora >= sorteio ? sorteio : inicio).toISOString();
      const motivo = reg && reg.ultimoOficial !== null && reg.ultimoOficial < proximo.concurso && Date.parse(reg.ultimaConsulta) >= inicio.getTime()
        ? `a CAIXA ainda não publicou o resultado (na última consulta o último publicado era o ${reg.ultimoOficial})`
        : 'o resultado ainda não foi buscado depois do horário do sorteio';
      return { estado: 'aguardando', ultimoNoApp, esperando: { concurso: proximo.concurso, sorteio: proximo.data }, desde, motivo, ultimaConsulta };
    }
    return { estado: 'em-dia', ultimoNoApp, esperando: { concurso: proximo.concurso, sorteio: proximo.data }, motivo: 'o próximo sorteio ainda não aconteceu', ultimaConsulta };
  }
  return { estado: 'em-dia', ultimoNoApp, motivo: 'resultados em dia', ultimaConsulta };
}
