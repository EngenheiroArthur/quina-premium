// Conferir: as apostas contra o resultado oficial (do banco do app) ou, para quem tem pressa,
// contra 5 dezenas digitadas. A conferência digitada fica só na tela: não grava nada e não usa valores de prêmio.
import { useEffect, useState } from 'react';
import { api, type Sorteio } from '../api';
import { conferirApostas, custo, reais, type Conferencia } from '../aposta';
import { faixaPremio, Mini, p2 } from '../comum';

const FAIXAS = [5, 4, 3, 2] as const;
const diaDe = (data: string) => { const [d, m, a] = data.split('/').map(Number); return new Date(a, m - 1, d).getTime(); };

/** Primeiro concurso sorteado no dia em que a aposta foi guardada ou depois; senão, o último. */
function concursoInicial(h: Sorteio[], quando?: string) {
  if (!h.length) return 0;
  if (quando) {
    const q = new Date(quando); const dia = new Date(q.getFullYear(), q.getMonth(), q.getDate()).getTime();
    const s = h.find((x) => diaDe(x.data) >= dia);
    if (s) return s.concurso;
  }
  return h[h.length - 1].concurso;
}

function Resumo({ c, dezenas, valores }: { c: Conferencia; dezenas: number[]; valores?: Record<number, number> }) {
  const premios = valores ? FAIXAS.reduce((s, a) => s + c.faixas[a] * (valores[a] ?? 0), 0) : 0;
  const gasto = custo(c.jogos), saldo = premios - gasto;
  return <>
    <div className="sim-faixas">{FAIXAS.map((a) => <div key={a} className={c.faixas[a] ? 'destaque' : ''}><b>{c.faixas[a].toLocaleString('pt-BR')}</b><small>{faixaPremio(a)} ({a} acertos)</small>{valores && <small>{!c.faixas[a] ? '—' : valores[a] ? reais(c.faixas[a] * valores[a]) : 'a confirmar'}</small>}</div>)}</div>
    {valores && (
      <div className="conf-contas">
        <div><small>Prêmios</small><b>{reais(premios)}</b></div>
        <div><small>Total gasto ({c.jogos.toLocaleString('pt-BR')} {c.jogos === 1 ? 'aposta' : 'apostas'})</small><b>{reais(gasto)}</b></div>
        <div className={saldo >= 0 ? 'positivo' : 'negativo'}><small>Saldo</small><b>{reais(saldo)}</b></div>
      </div>
    )}
    <p className="conf-melhor"><b>Melhor jogo: {c.melhor} {c.melhor === 1 ? 'acerto' : 'acertos'}{c.melhor >= 2 ? ` (${faixaPremio(c.melhor).toLowerCase()})` : ''}</b>
      {c.melhores.length > 1 && <small> · {c.melhores.length >= 5 ? 'alguns dos jogos' : `${c.melhores.length} jogos`} com esse acerto</small>}</p>
    <div className="jogos">{c.melhores.map((j, i) => <Mini key={i} nums={j} on={dezenas} />)}</div>
  </>;
}

export function Conferir({ jogos, quando }: { jogos: number[][]; quando?: string }) {
  const [hist, setHist] = useState<Sorteio[] | null>(null);
  const [concurso, setConcurso] = useState(0);
  const [erro, setErro] = useState('');
  const [digitadas, setDigitadas] = useState<string[]>(['', '', '', '', '']);
  useEffect(() => {
    let vivo = true;
    api.historico(30).then((h) => { if (!vivo) return; setHist(h); setConcurso(concursoInicial(h, quando)); }).catch((e) => vivo && setErro((e as Error).message));
    return () => { vivo = false; };
  }, [quando]);
  const s = hist?.find((x) => x.concurso === concurso);
  const r = s ? conferirApostas(jogos, s.dezenas) : null;
  // rateio = [ganhadores 5, valor 5, ganhadores 4, valor 4, ganhadores 3, valor 3, ganhadores 2, valor 2]
  const valores = s?.rateio ? { 5: s.rateio[1] ?? 0, 4: s.rateio[3] ?? 0, 3: s.rateio[5] ?? 0, 2: s.rateio[7] ?? 0 } : undefined;
  const semRateio = !!s && (!valores || FAIXAS.every((a) => !valores[a]));
  const ultimo = hist?.at(-1)?.concurso ?? 0;
  const guardadaDepois = !!quando && !!hist?.length && diaDe(hist.at(-1)!.data) < new Date(new Date(quando).toDateString()).getTime();

  const nums = digitadas.map((t) => Number(t));
  const validas = nums.every((n, i) => digitadas[i] !== '' && Number.isInteger(n) && n >= 1 && n <= 80);
  const repetida = validas && new Set(nums).size < 5;
  const rNaoOficial = validas && !repetida ? conferirApostas(jogos, nums) : null;
  const mudar = (i: number, v: string) => setDigitadas((d) => d.map((x, j) => (j === i ? v.replace(/\D/g, '').slice(0, 2) : x)));

  return (
    <div className="conferir">
      <h3>✅ Conferir suas apostas</h3>
      {erro && <p className="erro">{erro}</p>}
      {!hist && !erro && <p className="aviso">Buscando os resultados…</p>}
      {hist && hist.length > 0 && <>
        <div className="row">
          <label>Resultado oficial do concurso <select value={concurso} onChange={(e) => setConcurso(Number(e.target.value))}>
            {[...hist].reverse().map((h) => <option key={h.concurso} value={h.concurso}>{h.concurso} · {h.data}{h.concurso === ultimo ? ' (último)' : ''}</option>)}
          </select></label>
        </div>
        {guardadaDepois && <p className="aviso">O sorteio seguinte a esta aposta ainda não entrou no app. Abaixo, a conferência com o último resultado ({ultimo}). Se tiver pressa, use a conferência não oficial mais abaixo.</p>}
        {s && r && <>
          <p className="aviso">Dezenas sorteadas: <b>{s.dezenas.map(p2).join(' ')}</b></p>
          <Resumo c={r} dezenas={s.dezenas} valores={semRateio ? undefined : valores} />
          {semRateio ? <p className="aviso">Os valores dos prêmios deste concurso ainda não foram divulgados pela CAIXA. Os acertos acima já valem.</p>
            : <small className="aviso">Valores pelo rateio oficial da CAIXA para este concurso (por aposta premiada). Confira sempre o seu bilhete numa lotérica ou no app da CAIXA.</small>}
        </>}
      </>}
      <details className="conf-rapida">
        <summary>⚡ Com pressa? Digite as 5 dezenas sorteadas</summary>
        <p className="aviso">Para conferir antes de o resultado entrar no app. É só uma conta aqui na tela: nada é gravado e não entra nas estatísticas.</p>
        <div className="conf-digitar" role="group" aria-label="Dezenas sorteadas">
          {digitadas.map((v, i) => <input key={i} inputMode="numeric" maxLength={2} placeholder="00" value={v} aria-label={`Dezena ${i + 1}`} onChange={(e) => mudar(i, e.target.value)} />)}
          <button className="link" onClick={() => setDigitadas(['', '', '', '', ''])}>Limpar</button>
        </div>
        {digitadas.some((t) => t !== '') && !validas && <small className="aviso">Digite as 5 dezenas, de 01 a 80.</small>}
        {repetida && <small className="erro">Há dezena repetida.</small>}
        {rNaoOficial && <div className="nao-oficial">
          <b className="selo-nao-oficial">Conferência não oficial</b>
          <Resumo c={rNaoOficial} dezenas={nums} />
          <small className="aviso">Sem valores de prêmio: eles só existem depois do resultado oficial. Quando o resultado entrar no app, confira acima.</small>
        </div>}
      </details>
    </div>
  );
}
