import { useEffect, useState } from 'react';

// Envia os jogos escolhidos para a extensão "Quina-Vision - Enviar ao carrinho" (pasta extensao/).
// A extensão guarda os jogos e, no site Loterias Online da CAIXA, marca um por um no volante da Quina
// e clica em "Colocar no Carrinho". O app nunca vê login, senha nem pagamento do jogador.
// Os nomes das mensagens são próprios da Quina, para não se misturar com a extensão da Lotofácil.
const URL_QUINA = 'https://www.loteriasonline.caixa.gov.br/silce-web/#/quina';
const ESPERA_MS = 1500;

type Resposta = { origem: 'nt-quina-extensao'; tipo: string; ok?: boolean; qtd?: number; recusados?: number; versao?: string };

function falarComExtensao(dados: { tipo: 'ping' } | { tipo: 'enviar'; jogos: number[][] }): Promise<Resposta | null> {
  const esperado = dados.tipo === 'ping' ? 'pong' : 'recebido';
  return new Promise((ok) => {
    const fim = setTimeout(() => { removeEventListener('message', ouvir); ok(null); }, ESPERA_MS);
    function ouvir(ev: MessageEvent) {
      const d = ev.data as Resposta;
      if (ev.source !== window || !d || d.origem !== 'nt-quina-extensao' || d.tipo !== esperado) return;
      clearTimeout(fim); removeEventListener('message', ouvir); ok(d);
    }
    addEventListener('message', ouvir);
    postMessage({ origem: 'nt-quina-app', ...dados }, location.origin);
  });
}

const extensaoInstalada = () => document.documentElement.hasAttribute('data-nt-quina-extensao');

/** Celular, tablet ou app instalado (Capacitor): lá o navegador não aceita a extensão e o app da CAIXA é fechado. */
export const ehComputador = () => {
  const ua = navigator.userAgent;
  const celular = /Android|iPhone|iPad|iPod|Mobile/i.test(ua) || (navigator.maxTouchPoints > 1 && /Macintosh/.test(ua));
  const capacitor = !!(window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.();
  return !celular && !capacitor;
};

export function EnviarCaixa({ jogos }: { jogos: number[][] }) {
  const [temExt, setTemExt] = useState(extensaoInstalada);
  const [msg, setMsg] = useState('');
  const [ajuda, setAjuda] = useState(false);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    if (temExt) return;
    falarComExtensao({ tipo: 'ping' }).then((r) => r && setTemExt(true));
  }, [temExt]);

  const enviar = async () => {
    setMsg(''); setEnviando(true);
    const r = await falarComExtensao({ tipo: 'enviar', jogos });
    setEnviando(false);
    if (!r) { setTemExt(false); setAjuda(true); return; }
    if (!r.ok) { setMsg('Nenhum jogo válido para enviar (cada jogo da Quina precisa ter de 5 a 15 dezenas, de 01 a 80).'); return; }
    window.open(URL_QUINA, '_blank', 'noopener');
    setMsg(`${r.qtd!.toLocaleString('pt-BR')} ${r.qtd === 1 ? 'jogo entregue' : 'jogos entregues'} à extensão${r.recusados ? ` (${r.recusados} ${r.recusados === 1 ? 'ignorado' : 'ignorados'})` : ''}. Na aba da CAIXA que abriu: entre na sua conta (depois do login a extensão volta sozinha para a Quina) e clique em "Colocar no carrinho" no quadro da Quina-Vision. Depois confira o carrinho e pague no próprio site da CAIXA.`);
  };

  return (
    <div className="card">
      <b>Apostar pela internet</b>
      <p className="aviso" style={{ marginTop: 4 }}>
        Leva os {jogos.length.toLocaleString('pt-BR')} jogos para o carrinho do site Loterias Online da CAIXA. Você entra com a sua conta, confere e paga direto à CAIXA. O app não vende nem registra apostas.
      </p>
      {jogos.length > 100 && <p className="aviso">A CAIXA limita quantos jogos cabem no carrinho e quanto cada pessoa pode apostar por dia. Se passar do limite, o site avisa e a extensão para.</p>}
      <div className="row" style={{ marginTop: 8 }}>
        <button className="btn" onClick={enviar} disabled={enviando || !jogos.length}>{enviando ? 'Enviando…' : 'Enviar ao carrinho da CAIXA'}</button>
        <button className="btn alt" onClick={() => setAjuda((a) => !a)} aria-expanded={ajuda}>Como funciona?</button>
      </div>
      {temExt && <p className="aviso">Extensão Quina-Vision - Enviar ao carrinho encontrada neste navegador.</p>}
      {msg && <p className="aviso" role="status">{msg}</p>}
      {ajuda && (
        <div className="aviso" style={{ marginTop: 8 }}>
          {!temExt && <p className="erro">A extensão Quina-Vision - Enviar ao carrinho não foi encontrada neste navegador.</p>}
          <ol style={{ paddingLeft: 18, margin: '6px 0' }}>
            <li>Instale a extensão <b>Quina-Vision - Enviar ao carrinho</b> no Chrome ou no Edge do computador (peça o arquivo à Lotérica Nova Tanabi enquanto a extensão não estiver nas lojas).</li>
            <li>Volte aqui e clique em <b>Enviar ao carrinho da CAIXA</b>.</li>
            <li>Na aba da CAIXA, entre na sua conta. A extensão leva você direto para a Quina.</li>
            <li>Clique em <b>Colocar no carrinho</b> no quadro da Quina-Vision, no canto de baixo da tela.</li>
            <li>Confira o carrinho e pague no site da CAIXA.</li>
          </ol>
          <p>Sem a extensão, você também pode usar <b>Copiar</b> ou <b>Baixar jogos (.txt)</b> e colar na janelinha da extensão.</p>
        </div>
      )}
    </div>
  );
}
