import { useMemo, useState } from 'react';
import type { Consulta, Painel, Resultado } from '../api';
import { Mini, p2, N, K } from '../comum';
import { ACASO, fechouNoUltimo, recordes, retorno, TAMANHOS_RECORDE, type Retorno, type TipoCiclo } from '../../../server/src/studies/ciclos.ts';
import { MOLDURA, PRIMOS } from '../../../server/src/studies/painel.ts';

// Quadros da Estatística (os mesmos dos apps da Lotofácil e da Mega, para 80 dezenas e 5 sorteadas):
// ciclos lado a lado com a dezena que fechou em destaque, resumo da seleção, a cascata da
// repetição/queda e as combinações em recorde. As contas usam o histórico completo, no aparelho.

const pct = (x: number, casas = 1) => `${x.toLocaleString('pt-BR', { maximumFractionDigits: casas })}%`;
/** o normal de cada dezena: sair em 5 de cada 80 = 6,25% dos sorteios */
const NORMAL = (100 * K) / N;
const plural = (n: number, um: string, varios: string) => `${n.toLocaleString('pt-BR')} ${n === 1 ? um : varios}`;
const nomes: Record<number, string> = { 2: 'Duplas', 3: 'Trios', 4: 'Quadras' };
const SEM_HIST = 'Não deu para baixar o histórico agora. Saia desta tela e volte para tentar de novo.';
const TODAS = Array.from({ length: N }, (_, i) => i + 1);

/** O que sai do histórico completo: quem fechou cada ciclo no último concurso e o retorno medido. */
export interface Extras { fechou: Record<TipoCiclo, number[]>; retorno: Record<TipoCiclo, Retorno>; hist: number[][]; sorteios: Resultado[] }
export function useExtras(todos: Resultado[] | null, concurso: number): Extras | null {
  return useMemo(() => {
    if (!todos || todos.length !== concurso) return null;
    const hist = todos.map((r) => r.dezenas);
    return {
      hist, sorteios: todos.slice(-20), fechou: fechouNoUltimo(hist),
      retorno: { dezenas: retorno(hist, 'dezenas'), inverso: retorno(hist, 'inverso'), ausentes: retorno(hist, 'ausentes') },
    };
  }, [todos, concurso]);
}

function Destaque({ dezenas, concurso, r, texto }: { dezenas: number[]; concurso: number; r?: Retorno; texto: string }) {
  const um = dezenas.length === 1;
  return (
    <div className="ciclo-destaque" role="note">
      <span className="ciclo-destaque-tag">FECHOU NO {concurso}</span>
      <div className="ciclo-destaque-bolas">{dezenas.map((d) => <i key={d}>{p2(d)}</i>)}</div>
      <small>{texto}</small>
      {r && r.casos > 0 && (
        <small className="ciclo-retorno">
          No histórico, {um ? 'a dezena que fecha' : 'as que fecham'} este ciclo {um ? 'voltou' : 'voltaram'} no concurso seguinte em <b>{pct(r.seguinte)}</b> das vezes e em até 2 concursos em <b>{pct(r.ate2)}</b>
          <em> (qualquer dezena: {pct(ACASO.seguinte, 2)} e {pct(ACASO.ate2)})</em>. É informação, não previsão.
        </small>
      )}
    </div>
  );
}

export function QuadroCiclos({ p, sel, x }: { p: Painel; sel: number[]; x: Extras | null }) {
  const c = p.ciclo, a = p.cicloAusentes, inv = p.cicloInverso;
  const fC = x?.fechou.dezenas ?? [], fI = x?.fechou.inverso ?? [], fA = x?.fechou.ausentes ?? [];
  const fechouC = c.fechouAgora && fC.length > 0, fechouI = fI.length > 0, fechouA = a.fechouAgora && fA.length > 0;
  return (
    <div className="ciclos-quadro">
      <div className={`card ciclo-q ${fechouC ? 'fechou' : ''}`}>
        <small className="aviso">Ciclo das dezenas nº {c.numero}</small>
        {c.fechouAgora ? (
          fechouC ? <Destaque dezenas={fC} concurso={p.concurso} r={x?.retorno.dezenas} texto={`Saíram as 80 dezenas em ${plural(c.concursos, 'concurso', 'concursos')}. O ciclo ${c.numero + 1} começa no próximo sorteio.`} />
            : <b className="ciclo-q-tit">Fechou neste concurso</b>
        ) : (
          <>
            <b className="ciclo-q-tit">{c.faltam.length === 1 ? 'Falta' : 'Faltam'} {c.faltam.length}</b>
            <Mini nums={c.faltam} on={c.faltam} fx={c.faltam.filter((d) => sel.includes(d))} />
            <small className="aviso">{plural(c.concursos, 'concurso', 'concursos')} no ciclo</small>
          </>
        )}
      </div>

      <div className={`card ciclo-q inverso ${fechouI ? 'fechou' : ''}`}>
        <small className="aviso">Ciclo inverso</small>
        {fechouI && <Destaque dezenas={fI} concurso={p.concurso} r={x?.retorno.inverso} texto="Contando do penúltimo concurso para trás, era o que faltava para completar as 80, e saiu no último." />}
        <b className="ciclo-q-tit">{inv.faltam.length === 1 ? 'Falta' : 'Faltam'} {inv.faltam.length}</b>
        <Mini nums={inv.faltam} on={inv.faltam} fx={inv.faltam.filter((d) => sel.includes(d))} />
        <small className="aviso">Se {inv.faltam.length === 1 ? 'esta dezena sair' : 'estas dezenas saírem'}, fecha um ciclo iniciado no concurso {inv.inicio}, hoje com {plural(inv.concursos, 'concurso', 'concursos')}.</small>
      </div>

      <div className={`card ciclo-q ausentes ${fechouA ? 'fechou' : ''}`}>
        <small className="aviso">Ciclo das ausentes nº {a.numero}</small>
        {a.fechouAgora ? (
          fechouA ? <Destaque dezenas={fA} concurso={p.concurso} r={x?.retorno.ausentes} texto={`${fA.length === 1 ? 'Ficou' : 'Ficaram'} de fora pela primeira vez no ciclo e agora todas as 80 já ficaram de fora ao menos uma vez (${plural(a.concursos, 'concurso', 'concursos')}).`} />
            : <b className="ciclo-q-tit">Fechou neste concurso</b>
        ) : (
          <>
            <b className="ciclo-q-tit">{a.faltam.length === 1 ? 'Falta' : 'Faltam'} {a.faltam.length}</b>
            <Mini nums={a.faltam} on={a.faltam} fx={a.faltam.filter((d) => sel.includes(d))} />
            <small className="aviso">{plural(a.concursos, 'concurso', 'concursos')} no ciclo · {a.faltam.length === 1 ? 'ainda não ficou' : 'ainda não ficaram'} de fora de nenhum sorteio</small>
          </>
        )}
      </div>

      <ResumoSelecao p={p} sel={sel} />
    </div>
  );
}

function ResumoSelecao({ p, sel }: { p: Painel; sel: number[] }) {
  const porDz = new Map(p.dezenas.map((d) => [d.dezena, d]));
  const conta = (f: (d: number) => boolean) => sel.filter(f).length;
  const linhas: [string, string][] = sel.length ? [
    ['Pares / ímpares', `${conta((d) => d % 2 === 0)} / ${conta((d) => d % 2 === 1)}`],
    ['Soma', String(sel.reduce((s, d) => s + d, 0))],
    ['Primos', String(conta((d) => PRIMOS.has(d)))],
    ['Moldura / centro', `${conta((d) => MOLDURA.has(d))} / ${conta((d) => !MOLDURA.has(d))}`],
    ['Saíram no último', String(conta((d) => !!porDz.get(d)?.saiuNoUltimo))],
    ['Faltam no ciclo', p.ciclo.fechouAgora ? '–' : String(conta((d) => p.ciclo.faltam.includes(d)))],
    ['Faltam no inverso', String(conta((d) => p.cicloInverso.faltam.includes(d)))],
    ['Faltam nas ausentes', p.cicloAusentes.fechouAgora ? '–' : String(conta((d) => p.cicloAusentes.faltam.includes(d)))],
    [`Quentes (acima de 6,25% nos últimos ${p.janela})`, String(conta((d) => { const x = porDz.get(d); return !!x && (100 * x.recentes) / p.janela > NORMAL * 1.0001; }))],
  ] : [];
  return (
    <div className="card ciclo-q resumo-sel">
      <small className="aviso">Resumo da sua seleção</small>
      <div className="resumo-rep"><span>Repetidas do anterior</span><b>{p.repetidas ?? '–'}</b></div>
      {sel.length ? (
        <>
          <b className="ciclo-q-tit">{plural(sel.length, 'dezena', 'dezenas')}</b>
          <dl className="resumo-linhas">{linhas.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        </>
      ) : <small className="aviso">Toque nas dezenas do quadro Quina (abaixo) e aqui aparece o resumo delas: pares, soma, primos, moldura, quantas saíram no último e quantas faltam nos ciclos.</small>}
    </div>
  );
}

const LINHAS_CASCATA = [10, 15, 20] as const;

/** Cascata (equalizador da repetição · queda): cada linha é um sorteio, cada coluna uma dezena.
 *  As 80 dezenas num quadro só: no computador o quadro usa a largura da tela; no celular rola para o lado. */
export function Cascata({ x, falhou, sel, tocar }: { x: Extras | null; falhou: boolean; sel: number[]; tocar: (d: number, el: HTMLElement) => void }) {
  const [linhas, setLinhas] = useState<number>(10);
  const todos = x?.sorteios ?? [];
  const rows = todos.slice(-linhas);
  const n = rows.length;
  // há quantos sorteios seguidos cada dezena vem saindo, até o último
  const seq = useMemo(() => {
    const s: Record<number, number> = {};
    for (const d of TODAS) { let k = 0; for (let i = todos.length - 1; i >= 0 && todos[i].dezenas.includes(d); i--) k++; s[d] = k; }
    return s;
  }, [todos]);
  // há quantos sorteios a dezena não sai (mostrado no eixo para as selecionadas que não saíram no último)
  const atraso = useMemo(() => {
    const a: Record<number, number> = {}, h = x?.hist ?? [];
    for (const d of TODAS) { let k = 0; for (let i = h.length - 1; i >= 0 && !h[i].includes(d); i--) k++; a[d] = k; }
    return a;
  }, [x]);
  const tipo = (d: number, r: number) => {
    if (!rows[r].dezenas.includes(d)) return '';
    if (r < n - seq[d]) return 'antiga';
    return seq[d] >= 2 ? 'queda' : 'atual';
  };
  return (
    <div className="card cascata">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <h3 style={{ margin: 0 }}>Equalizador da repetição · queda</h3>
        <div className="seg seg-peq" aria-label="Quantos sorteios mostrar">{LINHAS_CASCATA.map((l) => <button key={l} aria-pressed={linhas === l} onClick={() => setLinhas(l)}>{l}</button>)}</div>
      </div>
      <p className="aviso" style={{ margin: '4px 0 10px' }}>Cada linha é um sorteio (o mais novo embaixo) e cada coluna uma dezena. Toque nas dezenas do eixo para selecionar ou desmarcar: elas ficam marcadas aqui e no quadro Quina.</p>
      {!n ? <p className="aviso">{falhou ? SEM_HIST : 'Carregando os sorteios…'}</p> : (
        <div className="cascata-rolar">
          <div className="cascata-grade">
            {rows.map((s, r) => (
              <div key={s.concurso} className="cascata-linha">
                <span className="cascata-conc">{s.concurso}</span>
                {TODAS.map((d) => {
                  const t = tipo(d, r);
                  return <span key={d} className={`cc ${t}`}>{t ? p2(d) : ''}</span>;
                })}
              </div>
            ))}
            <div className="cascata-linha eixo">
              <span className="cascata-conc">dezena</span>
              {TODAS.map((d) => (
                <button key={d} className={`cc-eixo ${sel.includes(d) ? 'sel' : ''}`} aria-pressed={sel.includes(d)} onClick={(e) => tocar(d, e.currentTarget)} title={seq[d] ? `saindo há ${seq[d]} seguidas` : `${atraso[d]} sorteios sem sair`}>
                  {p2(d)}{seq[d] > 0 ? <small>{seq[d]}×</small> : sel.includes(d) && <small>a{atraso[d]}</small>}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
      <ul className="cascata-legenda">
        <li><span className="cc atual">00</span> saiu no último sorteio</li>
        <li><span className="cc queda">00</span> repetindo há 2 ou mais sorteios seguidos (na Quina, cada dezena repete em cerca de 1 a cada 16 sorteios)</li>
        <li><span className="cc antiga">00</span> saiu antes e parou</li>
        <li><span className="cc-eixo sel">00</span> suas dezenas selecionadas · embaixo do número: 2× = sai há 2 sorteios seguidos; a12 = está há 12 sorteios sem sair</li>
      </ul>
    </div>
  );
}

/** Combinações acima do próprio recorde de atraso, primeiro as que têm mais das dezenas selecionadas. */
export function CombinacoesRecorde({ x, falhou, sel, comp }: { x: Extras | null; falhou: boolean; sel: number[]; comp: Consulta | null }) {
  const [k, setK] = useState(2);
  const r = useMemo(() => (x ? recordes(x.hist, k, sel) : null), [x, k, sel]);
  return (
    <div className="card recordes">
      <h3 style={{ margin: 0 }}>Combinações em recorde</h3>
      <p className="aviso" style={{ margin: '4px 0 10px' }}>Combinações que hoje estão há mais concursos sem sair juntas do que o próprio recorde de atraso. Primeiro as que têm mais das suas dezenas selecionadas (em dourado). Só entram as que já saíram juntas pelo menos 3 vezes; por isso vão até quadras (na Quina, nenhum grupo de 5 saiu junto 3 vezes).</p>
      <div className="seg" aria-label="Tamanho da combinação">{TAMANHOS_RECORDE.map((t) => <button key={t} aria-pressed={k === t} onClick={() => setK(t)}>{nomes[t]}</button>)}</div>
      {!r && <p className="aviso">{falhou ? SEM_HIST : 'Calculando…'}</p>}
      {r && (
        <div className="recordes-lista">
          {r.itens.length === 0 && <p className="aviso">Nenhuma combinação de {k} dezenas está acima do próprio recorde agora.</p>}
          {r.itens.map((it) => (
            <div key={it.dezenas.join('-')} className="recorde-item">
              <div className="recorde-bolas">{it.dezenas.map((d) => <i key={d} className={sel.includes(d) ? 'fx' : ''}>{p2(d)}</i>)}</div>
              <div className="recorde-info">
                <span><b>{it.atraso.toLocaleString('pt-BR')}</b> sem sair juntas · recorde anterior {it.recorde.toLocaleString('pt-BR')} · saíram {it.vezes.toLocaleString('pt-BR')}×</span>
                <span className="tag rec">NOVO RECORDE</span>
              </div>
            </div>
          ))}
          {r.total > r.itens.length && <small className="aviso">Mostrando {r.itens.length} de {r.total.toLocaleString('pt-BR')} {nomes[k].toLowerCase()} em recorde hoje.</small>}
        </div>
      )}
      {comp && sel.length >= 2 && (
        <p className="recordes-sel"><b>Sua seleção ({sel.map(p2).join(' ')}):</b> {comp.vezes === 0 ? `nunca saíram juntas em ${comp.concursos.toLocaleString('pt-BR')} concursos.` : <>saíram juntas {comp.vezes.toLocaleString('pt-BR')}× · {comp.atraso === 0 ? 'a última foi no último concurso' : `há ${plural(comp.atraso, 'concurso', 'concursos')} sem sair juntas`} · maior atraso {comp.maiorAtraso.toLocaleString('pt-BR')}.</>}</p>
      )}
    </div>
  );
}
