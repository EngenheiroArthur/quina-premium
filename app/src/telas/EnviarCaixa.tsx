// Apostar pela internet: no app da Lotofácil existe a extensão "Enviar ao carrinho".
// A versão para a Quina ainda não está pronta; por enquanto o cartão explica como levar os jogos.
export function EnviarCaixa({ jogos }: { jogos: number[][] }) {
  return (
    <div className="card">
      <b>Apostar pela internet</b>
      <p className="aviso" style={{ marginTop: 4 }}>
        O envio automático dos {jogos.length.toLocaleString('pt-BR')} jogos para o carrinho do site Loterias Online da CAIXA chega em breve para a Quina (a extensão Nova Tanabi hoje funciona com a Lotofácil).
      </p>
      <p className="aviso">Enquanto isso, use <b>Copiar os jogos</b> ou <b>Baixar jogos (.txt)</b>, ou leve os volantes impressos à lotérica. Você confere e paga sempre direto à CAIXA: o app não vende nem registra apostas.</p>
      <div className="row" style={{ marginTop: 8 }}>
        <button className="btn" disabled>Enviar ao carrinho da CAIXA (em breve)</button>
      </div>
    </div>
  );
}
