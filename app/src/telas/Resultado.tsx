import { useEffect, useState } from 'react';
import { api, type ResultadoCompleto } from '../api';
import { Aviso, Mini, p2, TODAS, faixaPremio } from '../comum';
import { CartaoPremio } from './Painel';

export function Resultado({ premium }: { premium: boolean }) {
  const [r, setR] = useState<ResultadoCompleto | null>(null);
  const [pedido, setPedido] = useState<number | undefined>(undefined);
  const [erro, setErro] = useState('');
  const [texto, setTexto] = useState('');
  const [conf, setConf] = useState<{ concurso: number; resultado: number[]; jogos: number[][]; acertos: number[] } | null>(null);
  useEffect(() => { setConf(null); api.resultado(pedido).then(setR).catch((e) => setErro(e.message)); }, [pedido]);
  const conferir = async () => {
    const jogos = texto.split('\n').map((l) => [...new Set((l.match(/\d+/g) ?? []).map(Number).filter((n) => n >= 1 && n <= 80))]).filter((j) => j.length >= 5 && j.length <= 15);
    if (!jogos.length) { setErro('Escreva um jogo por linha, com 5 a 15 dezenas de 01 a 80.'); return; }
    try { const c = await api.conferir(jogos, r?.concurso); setConf({ ...c, jogos }); setErro(''); } catch (e) { setErro((e as Error).message); }
  };
  const ir = (c: number) => { if (r && c >= r.primeiro && c <= r.ultimo) setPedido(c); };
  return (
    <>
      <h1>{r && r.concurso !== r.ultimo ? 'Resultado' : 'Último resultado'}</h1>
      <p className="sub">O resultado é atualizado automaticamente logo após cada sorteio e conferido no site oficial da CAIXA antes de aparecer aqui.</p>
      {erro && <p className="erro">{erro}</p>}
      {r && (
        <div className="card">
          <div className="row" style={{ marginBottom: 12 }}>
            <button className="btn alt peq" aria-label="Concurso anterior" disabled={r.concurso <= r.primeiro} onClick={() => ir(r.anterior ?? r.concurso - 1)}>‹</button>
            <span className="big">{r.concurso}</span><span className="aviso">{r.data || ''}</span>
            <button className="btn alt peq" aria-label="Próximo concurso" disabled={r.concurso >= r.ultimo} onClick={() => ir(r.seguinte ?? r.concurso + 1)}>›</button>
            {r.concurso !== r.ultimo && <button className="link" onClick={() => setPedido(undefined)}>Ir para o último</button>}
            <label className="aviso" style={{ marginLeft: 'auto' }}>Concurso <input className="num" type="number" inputMode="numeric" min={r.primeiro} max={r.ultimo} placeholder={String(r.ultimo)}
              onKeyDown={(e) => { if (e.key === 'Enter') ir(Number((e.target as HTMLInputElement).value)); }} onBlur={(e) => e.target.value && ir(Number(e.target.value))} /></label>
          </div>
          <div className="balls b60">{TODAS.map((n) => <div key={n} className={`ball ${r.dezenas.includes(n) ? 'sorteada' : ''}`} style={{ display: 'grid', placeItems: 'center' }}>{p2(n)}</div>)}</div>
        </div>
      )}
      {r && <CartaoPremio p={r.premio} concurso={r.concurso} />}
      <div className="card">
        <h3 style={{ marginTop: 0 }}>Conferir meus jogos{r && r.concurso !== r.ultimo ? ` no concurso ${r.concurso}` : ''}</h3>
        <p className="aviso">Um jogo por linha, com 5 a 15 dezenas. {premium ? 'Sem limite de jogos.' : 'Até 10 jogos no plano grátis.'}</p>
        <textarea value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="05 12 23 34 45 56" />
        <div className="row" style={{ marginTop: 8 }}><button className="btn" onClick={conferir} disabled={!texto.trim()}>Conferir</button></div>
        {conf && <div className="jogos">{conf.jogos.map((j, i) => <div key={i} className="row"><Mini nums={j} on={conf.resultado} /><b style={{ color: conf.acertos[i] >= 4 ? 'var(--g)' : undefined }}>{conf.acertos[i] >= 4 ? `${faixaPremio(conf.acertos[i])}! ` : ''}{conf.acertos[i]} {conf.acertos[i] === 1 ? 'acerto' : 'acertos'}</b></div>)}</div>}
        {conf && <p className="aviso">Conferido com o concurso {conf.concurso}. Jogos com mais de 5 dezenas contam como aposta múltipla: o número mostrado é quantas sorteadas o jogo tem.</p>}
      </div>
      <Aviso />
    </>
  );
}
