import { useEffect, useState } from 'react';
import { api, temLogin, type SituacaoBusca } from './api';

// Aviso da busca de resultados: só aparece para a administração (o servidor recusa para os clientes,
// e aqui nem é pedido se a conta não for admin). Diz qual concurso está esperando, desde quando e por quê.

const quando = (iso?: string) => iso ? new Date(iso).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '–';

/** `sempre`: mostra também quando está tudo em dia (na tela Conta). Sem ele, só quando há algo esperando. */
export function AvisoAdmin({ sempre = false }: { sempre?: boolean }) {
  const [s, setS] = useState<SituacaoBusca | null>(null);
  useEffect(() => {
    if (!temLogin()) return;
    let vivo = true, t: ReturnType<typeof setInterval> | undefined;
    api.conta().then((c) => {
      if (!c.admin || !vivo) return;
      const buscar = () => api.situacaoBusca().then((x) => vivo && setS(x)).catch(() => {});
      buscar(); t = setInterval(buscar, 2 * 60e3);
    }).catch(() => {});
    return () => { vivo = false; if (t) clearInterval(t); };
  }, []);
  if (!s || (!sempre && s.estado === 'em-dia')) return null;
  const e = s.esperando;
  return (
    <div className={`aviso-admin ${s.estado}`} role="status">
      <b>{s.estado === 'em-dia' ? 'Resultados em dia' : s.estado === 'pendente' ? 'Resultado pendente' : 'Aguardando resultado'}</b>
      <small> · só a administração vê</small>
      {s.estado === 'em-dia'
        ? <p>Último no app: {s.ultimoNoApp}.{e ? ` Próximo: concurso ${e.concurso}, sorteio em ${e.sorteio}.` : ''}</p>
        : <p>Esperando o concurso <b>{e?.concurso}</b>{e?.sorteio ? ` (sorteio de ${e.sorteio})` : ''} desde <b>{quando(s.desde)}</b>.<br />Motivo: {s.motivo}.</p>}
      <small>Última busca: {quando(s.ultimaConsulta)} · último no app: {s.ultimoNoApp}</small>
    </div>
  );
}
