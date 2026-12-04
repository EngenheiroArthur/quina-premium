// Verificar garantia: o que os jogos asseguram se o sorteio cair dentro das dezenas escolhidas.
// Com fixas, a condição pressupõe que todas as fixas saíram (é a aposta que o jogador fez).
import { useEffect, useState } from 'react';
import { comb, custo, reais, verificarGarantia, type Garantia } from '../aposta';
import { faixaPremio } from '../comum';

type Props = { jogos: number[][]; escolhidas: number[]; fixas: number[]; usarCompleto?: () => void };

export function VerificarGarantia({ jogos, escolhidas, fixas, usarCompleto }: Props) {
  const [r, setR] = useState<{ k: number; g: Garantia | null }[] | null>(null);
  const n = escolhidas.length, f = fixas.length, v = n - f;
  const completo = f <= 4 && n >= 5 ? comb(v, 5 - f) : 0;
  const reduzido = completo > 0 && jogos.length < completo;
  const ks = [5, 4, 3].filter((k) => k <= n && (f === 0 || k > f) && k - f <= v);
  useEffect(() => {
    setR(null);
    const t = setTimeout(() => setR(ks.map((k) => ({ k, g: verificarGarantia(jogos, escolhidas, k, 60e6, fixas) }))), 30);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jogos, escolhidas.join(','), fixas.join(',')]);
  const comFixas = f > 0 ? ` (com as ${f} fixas sorteadas)` : '';
  return (
    <section className="garantia">
      <h3>🔍 O que estes jogos garantem</h3>
      <div className="garantia-topo">
        <p><b>Para garantir a quina</b> (prêmio principal), é preciso o <b>fechamento completo</b> das suas {n} dezenas: <b className="ouro">{completo.toLocaleString('pt-BR')} {completo === 1 ? 'jogo' : 'jogos'}</b> ({reais(custo(completo))}). Ele faz a quina sempre que as 5 sorteadas estiverem entre as suas {n} dezenas{comFixas}.</p>
        {reduzido ? <>
          <p>Você está jogando <b>{jogos.length.toLocaleString('pt-BR')} de {completo.toLocaleString('pt-BR')}</b> jogos (fechamento reduzido ou sorteado). Com menos jogos a garantia cai: veja abaixo.</p>
          {usarCompleto && <button className="btn peq" onClick={usarCompleto}>Usar o fechamento completo ({completo.toLocaleString('pt-BR')} jogos · {reais(custo(completo))})</button>}
        </> : completo > 0 && <p className="ok">✅ Você está jogando o fechamento completo.</p>}
      </div>
      {!r && <p className="aviso">Conferindo todas as combinações possíveis…</p>}
      {r && r.map(({ k, g }) => {
        if (!g) return <p key={k} className="aviso">Se acertar {k} das suas {n}: conta grande demais para o aparelho com {jogos.length.toLocaleString('pt-BR')} jogos.</p>;
        const pct = (a: number) => Math.round(((g.dist[a] ?? 0) / g.casos) * 1000) / 10;
        return (
          <div key={k} className="garantia-linha">
            <b>{k === 5 ? `Se as 5 sorteadas estiverem entre as suas ${n} dezenas${comFixas}:` : `Se ${k} das sorteadas estiverem entre as suas ${n} dezenas${comFixas}:`}</b>
            <span>{g.garante === 5 ? <>um dos jogos faz a <b className="ouro">quina</b> (prêmio principal).</> : g.garante >= 3 ? <>garante pelo menos a <b className="ouro">{faixaPremio(g.garante).toLowerCase()}</b> ({g.garante} acertos){k === 5 ? ' (a quina só no fechamento completo)' : ''}.</> : <>garante pelo menos <b className="ouro">{g.garante} {g.garante === 1 ? 'acerto' : 'acertos'}</b> num jogo (sem prêmio garantido).</>}</span>
            <small>{Object.keys(g.dist).map(Number).sort((a, b) => b - a).map((a) => `${a} acertos em ${pct(a).toLocaleString('pt-BR')}% dos casos`).join(' · ')} ({g.casos.toLocaleString('pt-BR')} {g.casos === 1 ? 'caso conferido' : 'casos conferidos'})</small>
          </div>
        );
      })}
      <small className="aviso">Garantia matemática: só vale na condição descrita. Não é promessa de prêmio.</small>
    </section>
  );
}
