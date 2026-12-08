// Minhas apostas: guarda a montagem (dezenas, painel, fechamento, força) e os jogos, neste aparelho.
import { useState } from 'react';
import { apagarAposta, lerApostas, limiteSalvos, salvarAposta, LIMITE_JOGOS_SALVOS, type ApostaSalva } from '../aposta';

type Atual = Omit<ApostaSalva, 'nome' | 'quando'>;

export function MinhasApostas({ atual, carregar, premium, irConta }: { atual: Atual; carregar: (a: ApostaSalva) => void; premium: boolean; irConta: () => void }) {
  const [lista, setLista] = useState(lerApostas);
  const [nome, setNome] = useState('');
  const [aviso, setAviso] = useState('');
  const marcadas = atual.cartao.filter((e) => e !== 0).length;
  const limite = limiteSalvos(premium);
  const [erro, setErro] = useState(false);
  const salvar = () => {
    const n = nome.trim() || `Aposta de ${new Date().toLocaleDateString('pt-BR')}`;
    const r = salvarAposta({ ...atual, nome: n, quando: new Date().toISOString() }, limite);
    setErro(!!r);
    setAviso(r ?? `"${n}" guardada neste aparelho${atual.jogos ? ` com ${atual.jogos.length.toLocaleString('pt-BR')} ${atual.jogos.length === 1 ? 'aposta' : 'apostas'}` : ''}.`);
    if (!r) setNome('');
    setLista(lerApostas());
  };
  const cheio = lista.length >= limite && !lista.some((a) => a.nome === (nome.trim() || `Aposta de ${new Date().toLocaleDateString('pt-BR')}`));
  return (
    <div className="card minhas">
      <h2 className="passo">💾 Minhas apostas</h2>
      <div className="row">
        <input value={nome} onChange={(e) => setNome(e.target.value)} maxLength={40} placeholder="Nome, ex.: Bolão de sexta" aria-label="Nome da aposta" />
        <button className="btn" onClick={salvar} disabled={marcadas < 5}>Guardar</button>
      </div>
      <small className="aviso">Jogos guardados: <b>{lista.length} de {limite}</b> no {premium ? 'Premium' : 'plano grátis'}. Cada jogo guarda todas as apostas dele, sem limite.</small>
      {marcadas < 5 && <small className="aviso">Escolha pelo menos 5 dezenas para guardar.</small>}
      {cheio && marcadas >= 5 && !aviso && <p className="aviso">Limite atingido. Apague um jogo abaixo ou guarde com o mesmo nome de um deles para substituir.{!premium && <> No Premium você guarda até {LIMITE_JOGOS_SALVOS.premium}. <button className="link" onClick={irConta}>Ver o Premium</button></>}</p>}
      {aviso && <p className={erro ? 'erro' : 'aviso'}>{aviso}</p>}
      {lista.length > 0 && <ul className="lista-apostas">{lista.map((a) => {
        const fx = a.cartao.filter((e) => e === 1).length, tot = a.cartao.filter((e) => e !== 0).length;
        return (
          <li key={a.nome}>
            <div><b>{a.nome}</b><small>{tot} dezenas · {fx} fixas · {a.matriz === 'quina' ? 'completo' : `reduzido (${a.matriz})`}{a.jogos ? ` · ${a.jogos.length.toLocaleString('pt-BR')} jogos` : ''} · {new Date(a.quando).toLocaleDateString('pt-BR')}</small></div>
            <button className="btn alt" onClick={() => carregar(a)}>Abrir</button>
            <button className="link" onClick={() => { apagarAposta(a.nome); setLista(lerApostas()); }}>Apagar</button>
          </li>
        );
      })}</ul>}
      <small className="aviso">Suas apostas ficam salvas neste celular ou computador. Se você limpar o navegador, elas serão excluídas também, e em outro aparelho elas não aparecerão.</small>
    </div>
  );
}
