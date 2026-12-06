// Assinatura institucional LotoVision (manual de integração Rev.03, 06/12/2026).
// Só complementa: não muda cabeçalho, cores, fonte nem funções da Quina. O logotipo oficial
// (com "by Lotérica Nova Tanabi") vai sem recolorir nem esticar, sobre o fundo escuro do app.

export const CANAIS = [
  { nome: 'Portal', rotulo: 'lotovision.com.br', url: 'https://lotovision.com.br', icone: 'web' },
  { nome: 'Instagram', rotulo: '@lotovision.ia', url: 'https://www.instagram.com/lotovision.ia/', icone: 'ig' },
  { nome: 'Facebook', rotulo: 'LotoVision', url: 'https://www.facebook.com/share/1VL1keRCio/?mibextid=wwXIfr', icone: 'fb' },
  { nome: 'YouTube', rotulo: '@lotovisionIA', url: 'https://www.youtube.com/@lotovisionIA', icone: 'yt' },
] as const;

const SLOGAN = 'Inteligência para quem sonha.';
const LOGO_ALT = 'LotoVision by Lotérica Nova Tanabi';

function Icone({ tipo }: { tipo: (typeof CANAIS)[number]['icone'] }) {
  const p = { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true };
  if (tipo === 'web') return <svg {...p}><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z" /></svg>;
  if (tipo === 'ig') return <svg {...p}><rect x="3.5" y="3.5" width="17" height="17" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.2" cy="6.8" r="1" fill="currentColor" stroke="none" /></svg>;
  if (tipo === 'fb') return <svg {...p}><path d="M14.5 21v-8h2.7l.4-3.2h-3.1V7.9c0-.9.3-1.6 1.6-1.6h1.7V3.5a22 22 0 0 0-2.5-.1c-2.5 0-4.1 1.5-4.1 4.2v2.2H8.4V13h2.8v8" /></svg>;
  return <svg {...p}><rect x="2.5" y="5.5" width="19" height="13" rx="4" /><path d="M10 9.2v5.6l4.8-2.8z" fill="currentColor" /></svg>;
}

/** Rodapé discreto no fim de todas as telas (Proposta A). */
export function AssinaturaLotoVision() {
  return (
    <footer className="lv-rodape">
      <a href={CANAIS[0].url} target="_blank" rel="noopener noreferrer"><img src="lotovision-logo.webp" width={170} height={53} alt={LOGO_ALT} /></a>
      <p>{SLOGAN}</p>
      <div className="lv-redes">
        {CANAIS.map((c) => (
          <a key={c.nome} href={c.url} target="_blank" rel="noopener noreferrer" aria-label={`LotoVision no ${c.nome}`} title={c.nome}><Icone tipo={c.icone} /></a>
        ))}
      </div>
    </footer>
  );
}

/** Cartão "Sobre" na aba Conta (Proposta B). */
export function SobreLotoVision() {
  return (
    <div className="card lv-sobre">
      <img src="lotovision-logo.webp" width={220} height={69} alt={LOGO_ALT} />
      <p className="lv-slogan">{SLOGAN}</p>
      <div className="lv-canais">
        {CANAIS.map((c) => (
          <a key={c.nome} className="lv-canal" href={c.url} target="_blank" rel="noopener noreferrer"><Icone tipo={c.icone} /><span>{c.nome}<small>{c.rotulo}</small></span></a>
        ))}
      </div>
    </div>
  );
}
