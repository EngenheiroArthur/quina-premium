// "E se eu tivesse jogado isso?": confere os jogos escolhidos contra os últimos concursos.
import { useState } from 'react';
import { api } from '../api';
import { reais, simular, type Simulacao } from '../aposta';
import { faixaPremio } from '../comum';
import { Conferir } from './Conferir';

const JANELAS = [10, 25, 50, 100, 300, 1000];

export function Simular({ jogos, quando }: { jogos: number[][]; quando?: string }) {
  const [conferindo, setConferindo] = useState(false);
  const [janela, setJanela] = useState(50);
  const [r, setR] = useState<Simulacao | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState('');
  const rodar = async () => {
    setCarregando(true); setErro('');
    try { const h = await api.historico(janela); setR(simular(jogos, h)); } catch (e) { setErro((e as Error).message); }
    setCarregando(false);
  };
  const de = r ? r.porConcurso[0]?.concurso : 0, ate = r ? r.porConcurso.at(-1)?.concurso : 0;
  return (
    <div className="simular">
      <h3>📈 E se você tivesse jogado estes jogos?</h3>
      <div className="row">
        <span>Nos últimos</span>
        <div className="seg" role="group" aria-label="Quantos concursos">{JANELAS.map((j) => <button key={j} aria-pressed={janela === j} onClick={() => { setJanela(j); setR(null); }}>{j}</button>)}</div>
        <span>concursos</span>
        <button className="btn" onClick={rodar} disabled={carregando}>{carregando ? 'Simulando…' : 'Simular'}</button>
        <button className="btn conferir-btn" aria-pressed={conferindo} onClick={() => setConferindo((c) => !c)}>Conferir</button>
      </div>
      {conferindo && <Conferir jogos={jogos} quando={quando} />}
      {erro && <p className="erro">{erro}</p>}
      {r && <>
        <p className="aviso">Os {r.jogos.toLocaleString('pt-BR')} jogos conferidos em cada um dos concursos {de} a {ate}:</p>
        <div className="sim-faixas">{[5, 4, 3, 2].map((a) => <div key={a} className={a >= 4 && r.faixas[a] ? 'destaque' : ''}><b>{r.faixas[a].toLocaleString('pt-BR')}×</b><small>{faixaPremio(a)} ({a} acertos)</small></div>)}</div>
        <p>Em <b>{r.com4}</b> de {r.concursos} concursos pelo menos um jogo fez a quadra ou a quina{r.com5 ? <>, e em <b>{r.com5}</b> fez a quina</> : ''}.</p>
        <div className="sim-barras" aria-label="Melhor acerto em cada concurso">{r.porConcurso.map((c) => <span key={c.concurso} title={`Concurso ${c.concurso}: ${c.melhor} acertos`} className={c.melhor >= 4 ? 'a14' : c.melhor === 3 ? 'a13' : 'a10'} style={{ height: `${Math.max(8, (c.melhor / 5) * 100)}%` }} />)}</div>
        <small className="aviso">Cada barra é um concurso: a altura mostra o melhor acerto entre os seus jogos (dourado = quadra ou quina).</small>
        <p className="aviso">Pelos valores reais pagos em cada concurso, os duques, ternos, quadras e quinas teriam rendido <b>{reais(r.premios)}</b>, contra um gasto de <b>{reais(r.gasto)}</b> jogando todos os concursos. Se o seu jogo tivesse acertado, o prêmio seria dividido com mais um ganhador, então o valor real seria um pouco menor. Resultado passado não garante resultado futuro.</p>
      </>}
    </div>
  );
}
