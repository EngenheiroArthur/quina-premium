export const p2 = (n: number) => String(n).padStart(2, '0');
export function Mini({ nums, on = [], fx = [] }: { nums: number[]; on?: number[]; fx?: number[] }) {
  return <span className="mini">{nums.map((n) => <i key={n} className={fx.includes(n) ? 'fx' : on.includes(n) ? 'on' : ''}>{p2(n)}</i>)}</span>;
}
export const Aviso = () => <p className="aviso">Os estudos e filtros reduzem a quantidade de jogos; não mudam a chance de cada jogo, que é de 1 em 24.040.016 para a quina (5 acertos). App independente, não oficial da CAIXA. Jogue com responsabilidade, só maiores de 18 anos.</p>;
/** Quina: 80 dezenas no volante (8 linhas de 10), 5 por jogo */
export const N = 80, K = 5;
export const TODAS = Array.from({ length: N }, (_, i) => i + 1);
export const faixaPremio = (a: number) => (a === 5 ? 'Quina' : a === 4 ? 'Quadra' : a === 3 ? 'Terno' : a === 2 ? 'Duque' : `${a} ${a === 1 ? 'acerto' : 'acertos'}`);
