import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { api, type Consulta, type Painel } from '../api';
import { Mini, p2, N, K } from '../comum';
import { lerJogoAtual, salvarJogoAtual, type EstadoDz } from '../jogoAtual';

const NOMES: Record<number, string> = { 1: 'Dezena', 2: 'Dupla (duque)', 3: 'Trio (terno)', 4: 'Quadra', 5: 'Quina' };
/** Chance de um grupo de k dezenas sair junto num sorteio (1 dezena: 6,25%). */
const esperado = (k: number) => { let p = 1; for (let i = 0; i < k; i++) p *= (K - i) / (N - i); return 100 * p; };
/** Mesmas faixas do app da Lotofácil, medidas pelo esperado: lá o normal é 60% (0–40 / 41–49 / 50–60 / 61+);
 *  na Quina o normal de uma dezena é 6,25%: abaixo de 4,2% vermelho · 4,2 a 5,1 amarelo · 5,2 a 6,25 verde escuro · acima de 6,25 verde destaque. */
const faixa = (pct: number, k = 1) => { const r = pct / esperado(k); return r > 1.0001 ? 'alta' : r >= 0.83 ? 'verde' : r >= 0.67 ? 'media' : 'baixa'; };
const LEGENDA = 'abaixo de 4,2% vermelho · 4,2% a 5,1% amarelo · 5,2% a 6,25% verde escuro · acima de 6,25% verde destaque (o normal de cada dezena é sair em 6,25% dos sorteios)';
const pct1 = (v: number) => v.toLocaleString('pt-BR', { maximumFractionDigits: v < 10 ? 1 : 0 });
const JANELAS = [10, 20, 30, 50, 100, 200, 'todos'] as const;
const GRATIS = 10;

export function Estudos({ premium, irConta, irJogos }: { premium: boolean; irConta: () => void; irJogos: () => void }) {
  const [p, setP] = useState<Painel | null>(null);
  const [janela, setJanelaBase] = useState<number | 'todos'>(GRATIS);
  const [avisoPremium, setAvisoPremium] = useState(false);
  // presença: 10 é grátis; as outras janelas são do Premium
  const setJanela = (j: number | 'todos') => { if (!premium && j !== GRATIS) { setAvisoPremium(true); return; } setAvisoPremium(false); setJanelaBase(j); };
  useEffect(() => { if (premium) setJanelaBase((j) => (j === GRATIS ? 50 : j)); }, [premium]);
  const [erro, setErro] = useState('');
  // as dezenas tocadas aqui são as mesmas do "Faça seu jogo": entram lá como variáveis. Aqui a escolha é livre (sem limite);
  // se passar do tamanho de jogo travado lá, o "Dezenas no jogo" acompanha. Fixar continua só no Faça seu jogo.
  const [jogo] = useState(lerJogoAtual);
  const [cartao, setCartao] = useState<EstadoDz[]>(() => (jogo?.cartao?.length === N ? jogo.cartao : Array(N).fill(0)));
  const sel = cartao.flatMap((e, i) => (e ? [i + 1] : []));
  const mudarCartao = (c: EstadoDz[]) => {
    setCartao(c);
    const marcadas = c.filter(Boolean).length, meta = lerJogoAtual()?.meta;
    salvarJogoAtual(meta && marcadas > meta.total ? { cartao: c, meta: { ...meta, total: Math.min(N, marcadas) } } : { cartao: c });
  };
  const setSel = (ds: number[]) => mudarCartao(cartao.map((e, i) => (ds.includes(i + 1) ? (e || 2) : 0)));
  const selChave = sel.join();
  const [comp, setComp] = useState<Consulta | null>(null);
  // No celular o quadro "Saíram juntas?" fica acima do volante e muda de altura a cada toque (e de novo quando a consulta chega).
  // O iPhone (Safari) não segura a rolagem sozinho, então a tela pulava. Aqui a dezena tocada fica parada no mesmo lugar da tela.
  const ancora = useRef<{ el: HTMLElement; topo: number } | null>(null);
  const comparar = useRef<HTMLDivElement>(null);
  const segurar = () => { const a = ancora.current; if (!a || !a.el.isConnected) return; const d = a.el.getBoundingClientRect().top - a.topo; if (Math.abs(d) >= 1) window.scrollBy(0, d); };
  useLayoutEffect(segurar);
  useEffect(() => {
    const el = comparar.current; if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(segurar); ro.observe(el);
    const soltar = () => { ancora.current = null; };
    addEventListener('touchmove', soltar, { passive: true }); addEventListener('wheel', soltar, { passive: true });
    return () => { ro.disconnect(); removeEventListener('touchmove', soltar); removeEventListener('wheel', soltar); };
  }, [!!p]);
  useEffect(() => { api.estudos(janela).then(setP).catch((e) => setErro(e.message)); }, [janela]);
  useEffect(() => {
    if (!sel.length || sel.length > K) { setComp(null); return; }
    let vivo = true;
    api.consulta(sel).then((c) => { if (vivo) setComp(c); }).catch((e) => setErro(e.message));
    return () => { vivo = false; };
  }, [selChave]);
  const alternar = (d: number, el?: HTMLElement) => { if (el) ancora.current = { el, topo: el.getBoundingClientRect().top }; setSel(sel.includes(d) ? sel.filter((x) => x !== d) : [...sel, d]); };
  if (erro) return <p className="erro">{erro}</p>;
  if (!p) return <p className="sub">Carregando…</p>;
  return (
    <>
      <h1>Estatística e dados</h1>
      <p className="sub">Até o concurso {p.concurso}.{premium ? '' : ' Os últimos 10 concursos são grátis; as outras opções são do Premium.'}</p>
      <div className="grid" style={{ marginBottom: 14 }}>
        <div className="card" style={{ margin: 0 }}><small className="aviso">Ciclo das dezenas nº {p.ciclo.numero}</small><div>{p.ciclo.fechouAgora ? <b>Fechou neste concurso</b> : <>{p.ciclo.faltam.length === 1 ? 'Falta' : 'Faltam'} <Mini nums={p.ciclo.faltam} on={p.ciclo.faltam} /></>}</div><small className="aviso">{p.ciclo.concursos} {p.ciclo.concursos === 1 ? 'concurso' : 'concursos'} no ciclo</small></div>
        <div className="card" style={{ margin: 0 }}><small className="aviso">Ciclo das ausentes nº {p.cicloAusentes.numero}</small><div>{p.cicloAusentes.fechouAgora ? <b>Fechou neste concurso</b> : <>{p.cicloAusentes.faltam.length === 1 ? 'Falta' : 'Faltam'} <Mini nums={p.cicloAusentes.faltam} on={p.cicloAusentes.faltam} /></>}</div><small className="aviso">{p.cicloAusentes.concursos} {p.cicloAusentes.concursos === 1 ? 'concurso' : 'concursos'} no ciclo</small></div>
        <div className="card" style={{ margin: 0 }}><small className="aviso">Repetidas do anterior</small><div className="big">{p.repetidas ?? '—'}</div></div>
        <div className="card inverso" style={{ margin: 0 }}>
          <small className="aviso">Ciclo inverso</small>
          <div>{p.cicloInverso.faltam.length === 1 ? 'Falta' : 'Faltam'} <Mini nums={p.cicloInverso.faltam} on={p.cicloInverso.faltam} /></div>
          <small className="aviso">Se {p.cicloInverso.faltam.length === 1 ? 'esta dezena sair' : 'estas dezenas saírem'}, fecha um ciclo iniciado no concurso {p.cicloInverso.inicio}, hoje com {p.cicloInverso.concursos} {p.cicloInverso.concursos === 1 ? 'concurso' : 'concursos'}.</small>
        </div>
      </div>
      <div className="row" style={{ marginBottom: 10 }}>
        <span className="aviso">Quantas vezes cada dezena saiu nos últimos</span>
        <div className="seg">{JANELAS.map((j) => <button key={j} className={!premium && j !== GRATIS ? 'bloq' : undefined} aria-pressed={janela === j} onClick={() => setJanela(j)} title={!premium && j !== GRATIS ? 'Só no Premium' : undefined}>{!premium && j !== GRATIS ? '🔒 ' : ''}{j === 'todos' ? 'Todos' : j}</button>)}</div>
        <span className="aviso">concursos</span>
      </div>
      {avisoPremium && <p className="aviso premium-aviso">🔒 Ver os últimos 20, 30, 50, 100, 200 ou todos os concursos é do Premium. <button className="btn peq" onClick={irConta}>Ver o Premium</button></p>}
      <div className="comparar card" ref={comparar}>
        {!sel.length ? (
          <p className="aviso" style={{ margin: 0 }}><b>Saíram juntas?</b> Toque em duas ou mais dezenas do quadro (por exemplo 10 e 53) e veja quantas vezes elas saíram no mesmo sorteio nos últimos 10, 20, 50 concursos e em toda a história. As dezenas que você tocar também ficam marcadas no Faça seu jogo.
            Cores: {LEGENDA}.</p>
        ) : (
          <>
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <span className="row" style={{ gap: 6 }}><b>{NOMES[sel.length] ?? `${sel.length} dezenas`}</b><Mini nums={sel} on={sel} /></span>
              <button className="btn alt peq" onClick={() => { ancora.current = null; setSel([]); }}>Limpar</button>
            </div>
            <div className="row leva-jogo">
              <small className="aviso">{sel.length} {sel.length === 1 ? 'dezena escolhida' : 'dezenas escolhidas'}. Elas já ficam marcadas no Faça seu jogo, onde você escolhe quais fixar.</small>
              <button className="btn peq" onClick={irJogos}>Montar o jogo com estas dezenas</button>
            </div>
            {sel.length > K && <small className="aviso">Com mais de {K} dezenas não dá para saírem todas juntas (a Quina sorteia {K}). Para ver quantas vezes saíram juntas, marque até {K}.</small>}
            {comp && comp.dezenas.join() === sel.join() && (
              <>
                <div className="comparar-janelas">
                  {[...comp.ultimos.filter((u) => u.janela < comp.concursos).map((u) => ({ j: u.janela as number | 'todos', n: Math.min(u.janela, comp.concursos), v: u.vezes })), { j: 'todos' as const, n: comp.concursos, v: comp.vezes }].map((u) => {
                    const pct = (100 * u.v) / u.n;
                    return (
                      <button key={u.j} className={`janela ${faixa(pct, sel.length)} ${janela === u.j ? 'atual' : ''}`} onClick={() => setJanela(u.j)}>
                        <small>{u.j === 'todos' ? 'Todos' : `Últimos ${u.j}`}</small>
                        <b>{pct.toLocaleString('pt-BR', { maximumFractionDigits: pct < 1 ? 2 : 1 })}%</b>
                        <small>saiu {u.v.toLocaleString('pt-BR')} de {u.n.toLocaleString('pt-BR')}</small>
                      </button>
                    );
                  })}
                </div>
                <small className="aviso">{comp.vezes === 0 ? `${sel.length === 1 ? 'Nunca saiu' : 'Nunca saíram juntas'} em ${comp.concursos.toLocaleString('pt-BR')} concursos (toda a história).` : comp.atraso === 0 ? `Saíram juntas no último concurso (${comp.ultimoConcurso}).` : `Estão há ${comp.atraso} ${comp.atraso === 1 ? 'concurso' : 'concursos'} sem sair juntas · maior atraso da história: ${comp.maiorAtraso}.`}</small>
              </>
            )}
          </>
        )}
      </div>
      <div className="estudos-lado">
        <div>
        <div className="volante-cab"><b>Quina</b><small>presença nos últimos {p.janela === p.concurso ? 'todos os' : p.janela} jogos</small></div>
        <div className="volante-grid">
        {[...p.dezenas].sort((a, b) => a.dezena - b.dezena).map((d) => (
          <button key={d.dezena} className={`dz ${faixa((100 * d.recentes) / p.janela)} ${sel.includes(d.dezena) ? 'sel' : ''}`} aria-pressed={sel.includes(d.dezena)} onClick={(e) => alternar(d.dezena, e.currentTarget)}>
            <strong>{p2(d.dezena)}</strong>
            {d.faltaNoCiclo && !p.ciclo.fechouAgora && <span className="tag c">C</span>}
            {d.faltaNoCicloAusentes && !p.cicloAusentes.fechouAgora && <span className="tag a">A</span>}
            {d.saiuNoUltimo && <span className="tag r">R</span>}
            <b className="pct">{pct1((100 * d.recentes) / p.janela)}%</b>
            <small className="vezes">{d.recentes} de {p.janela}</small>
            <small className="longo">{d.atraso ? `atraso ${d.atraso}` : d.seguidas > 1 ? `saindo há ${d.seguidas}` : 'saiu no último'}</small>
            <small className="curto">{d.atraso ? `atr ${d.atraso}` : d.seguidas > 1 ? `${d.seguidas}x seg` : 'saiu'}</small>
          </button>
        ))}
        </div>
        <div className="volante-legenda"><span className="baixa">até 4,1%</span><span className="media">4,2–5,1%</span><span className="verde">5,2–6,25%</span><span className="alta">acima de 6,25%</span></div>
        <div className="volante-legenda selos" aria-label="O que significam as letras">
          <span><i className="tag c">C</i> falta sair no ciclo</span>
          <span><i className="tag a">A</i> falta no ciclo das ausentes</span>
          <span><i className="tag r">R</i> saiu no último concurso</span>
          <span className="so-celular"><b>atr</b> = atraso (concursos sem sair)</span>
          <span className="contador-sel" aria-live="polite"><i className="amostra-sel" aria-hidden="true" /> {sel.length} {sel.length === 1 ? 'selecionada' : 'selecionadas'}</span>
        </div>
      </div>
        {p.juntas && (
          <aside className="juntas" aria-label="Dezenas amigas">
            <h2 className="passo">Dezenas amigas</h2>
            <p className="aviso" style={{ marginTop: 0 }}>Duplas, trios e quadras que mais saíram juntos.</p>
            <p className="aviso">Nos últimos {p.juntas.janela === p.concurso ? `${p.concurso} concursos (todos)` : `${p.juntas.janela} concursos`}. Empate: vence a que mais saiu no histórico todo.</p>
            {p.juntas.tamanhos.map((t) => (
              <div key={t.k} className="junta-grupo">
                <b>{t.nome}</b>
                {t.top.map((j) => (
                  <div key={j.dezenas.join('-')} className="junta">
                    <Mini nums={j.dezenas} on={j.dezenas} />
                    <small>saiu {j.vezes} de {p.juntas!.janela} · <b className="pct">{pct1((100 * j.vezes) / p.juntas!.janela)}%</b></small>
                  </div>
                ))}
                {t.empatadas > 0 && <small className="aviso">+ {t.empatadas} {t.empatadas === 1 ? 'outra empatada' : 'outras empatadas'} com a 3ª</small>}
              </div>
            ))}
          </aside>
        )}
      </div>
      <p className="aviso">Cores pela presença nos jogos escolhidos: {LEGENDA}. Toque nas dezenas para comparar. C falta no ciclo · A falta no ciclo das ausentes · R saiu no último concurso. Ciclo inverso: contando do último concurso para trás, as dezenas que ainda faltam para completar as 80.</p>
    </>
  );
}
