// Análise da escolha de dezenas (fixas + variáveis) para o fechamento: até 50 informações,
// todas com dados públicos (histórico de resultados). Nada dos filtros Pedras Preciosas entra aqui.
import { Cnk, TOTAL } from '../engine/bits.ts';
import { painel, PRIMOS, MOLDURA, nro, type Hist, type Numeros } from './painel.ts';

export interface Info { rotulo: string; valor: string; nota?: string; tom?: 'bom' | 'atencao' }
export interface GrupoInfo { titulo: string; itens: Info[] }
export interface Analise { concurso: number; dezenas: number; grupos: GrupoInfo[]; total: number }

export const MAX_INFOS = 50;
const FIBONACCI = [1, 2, 3, 5, 8, 13, 21, 34, 55];
const MULT3 = Array.from({ length: 26 }, (_, i) => (i + 1) * 3);
const p2 = (n: number) => String(n).padStart(2, '0');
const lista = (ns: number[]) => (ns.length ? ns.map(p2).join(' ') : 'nenhuma');
const pct = (x: number) => `${(100 * x).toLocaleString('pt-BR', { maximumFractionDigits: x < 0.01 ? 4 : 1 })}%`;
const umEm = (p: number) => (p > 0 ? `1 em ${Math.round(1 / p).toLocaleString('pt-BR')}` : 'impossível');
const num = (x: number, d = 1) => x.toLocaleString('pt-BR', { maximumFractionDigits: d });
const TODAS = Array.from({ length: 80 }, (_, i) => i + 1);

export function analisar(hist: Hist, fixas: number[], variaveis: number[], numeros?: Numeros): Analise {
  const n = fixas.length + variaveis.length, H = hist.length;
  const esc = [...fixas, ...variaveis].sort((a, b) => a - b), fora = TODAS.filter((d) => !esc.includes(d));
  const k = 5 - fixas.length, E = new Set(esc);
  const dentro = (i: number) => hist[i].filter((d) => E.has(d)).length;
  const fixasSairam = (i: number) => fixas.length > 0 && fixas.every((d) => hist[i].includes(d));
  const g: GrupoInfo[] = [];
  const esperado = (5 * n) / 80;

  // 1. a escolha em números
  const p5 = Cnk(n, 5) / TOTAL, p4 = p5 + (Cnk(n, 4) * (80 - n)) / TOTAL, p3 = p4 + (Cnk(n, 3) * Cnk(80 - n, 2)) / TOTAL;
  const pFix = fixas.length ? Cnk(80 - fixas.length, 5 - fixas.length) / TOTAL : 0;
  g.push({ titulo: 'Sua escolha', itens: [
    { rotulo: 'Dezenas', valor: `${fixas.length} fixas + ${variaveis.length} variáveis = ${n}` },
    { rotulo: 'Jogos no fechamento completo (quina)', valor: Cnk(variaveis.length, k).toLocaleString('pt-BR') },
    { rotulo: 'Chance de as 5 sorteadas estarem todas na escolha', valor: `${pct(p5)} (${umEm(p5)})`, nota: 'É quando o fechamento completo faz a quina.' },
    { rotulo: 'Chance de pelo menos 4 sorteadas na escolha', valor: `${pct(p4)} (${umEm(p4)})`, nota: 'É a condição do fechamento para quadra.' },
    { rotulo: 'Chance de pelo menos 3 sorteadas na escolha', valor: `${pct(p3)} (${umEm(p3)})`, nota: 'É a condição do fechamento para terno.' },
    { rotulo: 'Sorteadas esperadas dentro da escolha', valor: `${num(esperado)} de 5 em média` },
    ...(fixas.length ? [{ rotulo: 'Chance de todas as fixas saírem juntas', valor: `${pct(pFix)} (${umEm(pFix)})` }] : []),
  ] });

  // 2. como a escolha teria ido no histórico
  const faixa = (de: number, ate: number) => {
    const c = new Int32Array(6); let soma = 0, melhor = 0, fixasJuntas = 0;
    for (let i = de; i < ate; i++) { const x = dentro(i); c[x]++; soma += x; if (x > melhor) melhor = x; if (fixasSairam(i)) fixasJuntas++; }
    const peloMenos = (t: number) => { let s = 0; for (let x = t; x <= 5; x++) s += c[x]; return s; };
    return { media: soma / (ate - de), melhor, fixasJuntas, peloMenos, qtd: ate - de };
  };
  const todo = faixa(0, H), ult100 = faixa(Math.max(0, H - 100), H);
  const ultimaVez = (t: number) => { for (let i = H - 1; i >= 0; i--) if (dentro(i) >= t) return nro(numeros, i + 1); return 0; };
  const vezes = (f: ReturnType<typeof faixa>, t: number) => `${f.peloMenos(t).toLocaleString('pt-BR')} (${pct(f.peloMenos(t) / f.qtd)})`;
  const u5 = ultimaVez(5), u4 = ultimaVez(4);
  g.push({ titulo: `Se você tivesse jogado esta escolha em todos os ${H.toLocaleString('pt-BR')} concursos`, itens: [
    { rotulo: 'Vezes com as 5 sorteadas dentro', valor: vezes(todo, 5), tom: todo.peloMenos(5) ? 'bom' : undefined },
    { rotulo: 'Vezes com 4 ou mais dentro', valor: vezes(todo, 4) },
    { rotulo: 'Vezes com 3 ou mais dentro', valor: vezes(todo, 3) },
    { rotulo: 'Vezes com 2 ou mais dentro', valor: vezes(todo, 2) },
    { rotulo: 'Sorteadas dentro da escolha, em média', valor: `${num(todo.media, 2)} de 5`, nota: `O esperado pelo acaso é ${num(esperado, 2)}.`, tom: todo.media - esperado > 0.03 ? 'bom' : todo.media - esperado < -0.03 ? 'atencao' : undefined },
    { rotulo: 'Última vez com as 5 dentro', valor: u5 ? `concurso ${u5}` : 'nunca aconteceu' },
    { rotulo: 'Última vez com 4 ou mais dentro', valor: u4 ? `concurso ${u4}` : 'nunca aconteceu' },
    ...(fixas.length ? [{ rotulo: 'Vezes que todas as fixas saíram juntas', valor: `${todo.fixasJuntas.toLocaleString('pt-BR')} (${pct(todo.fixasJuntas / H)})`, nota: `Pelo acaso seria ${pct(pFix)}.`, tom: (todo.fixasJuntas / H >= pFix ? 'bom' : 'atencao') as Info['tom'] }] : []),
  ] });

  // 3. fase recente
  const ult10: number[] = [];
  for (let i = Math.max(0, H - 10); i < H; i++) ult10.push(dentro(i));
  g.push({ titulo: 'Fase recente', itens: [
    { rotulo: 'Últimos 100: vezes com 4 ou mais dentro', valor: vezes(ult100, 4) },
    { rotulo: 'Últimos 100: vezes com 3 ou mais dentro', valor: vezes(ult100, 3) },
    { rotulo: 'Últimos 100: média dentro da escolha', valor: `${num(ult100.media, 2)} de 5`, tom: ult100.media - todo.media > 0.05 ? 'bom' : ult100.media - todo.media < -0.05 ? 'atencao' : undefined },
    { rotulo: 'Últimos 100: melhor concurso', valor: `${ult100.melhor} de 5 dentro` },
    ...(fixas.length ? [{ rotulo: 'Últimos 100: fixas saíram juntas', valor: `${ult100.fixasJuntas} vezes` }] : []),
    { rotulo: 'Últimos 10: sorteadas dentro, concurso a concurso', valor: ult10.join(' · ') },
    { rotulo: `Último concurso (${nro(numeros, H)}): sorteadas dentro da escolha`, valor: `${dentro(H - 1)} de 5` },
  ] });

  // 4. perfil
  const conta = (grupo: number[]) => esc.filter((d) => grupo.includes(d)).length;
  const prop = (grupo: number[]) => `${conta(grupo)} de ${n} (no volante: ${grupo.length} de 80)`;
  const linhas = [0, 1, 2, 3, 4, 5, 6, 7].map((l) => esc.filter((d) => Math.floor((d - 1) / 10) === l).length);
  const colunas = Array.from({ length: 10 }, (_, c) => esc.filter((d) => (d - 1) % 10 === c).length);
  g.push({ titulo: 'Perfil das dezenas escolhidas', itens: [
    { rotulo: 'Pares', valor: prop(TODAS.filter((d) => d % 2 === 0)) },
    { rotulo: 'Ímpares', valor: prop(TODAS.filter((d) => d % 2 === 1)) },
    { rotulo: 'Primos', valor: prop([...PRIMOS]) },
    { rotulo: 'Moldura (borda do volante)', valor: prop([...MOLDURA]) },
    { rotulo: 'Miolo (centro do volante)', valor: prop(TODAS.filter((d) => !MOLDURA.has(d))) },
    { rotulo: 'Fibonacci', valor: prop(FIBONACCI) },
    { rotulo: 'Múltiplos de 3', valor: prop(MULT3) },
    { rotulo: 'Por linha do volante (01–10 a 71–80)', valor: linhas.join(' · '), tom: linhas.some((x) => x === 0) ? 'atencao' : undefined, nota: linhas.some((x) => x === 0) ? 'Há linha sem nenhuma dezena.' : undefined },
    { rotulo: 'Por coluna do volante (final 1 a final 0)', valor: colunas.join(' · '), tom: colunas.some((x) => x === 0) ? 'atencao' : undefined, nota: colunas.some((x) => x === 0) ? 'Há coluna sem nenhuma dezena.' : undefined },
    { rotulo: 'Soma de todas as escolhidas', valor: String(esc.reduce((s, d) => s + d, 0)) },
  ] });

  // 5. quentes e frias
  const J = 30, P = painel(hist, J);
  const dz = (d: number) => P.dezenas[d - 1];
  const quentes = [...P.dezenas].sort((a, b) => b.recentes - a.recentes || a.atraso - b.atraso || a.dezena - b.dezena).slice(0, 10).map((x) => x.dezena);
  const atrasadas = [...P.dezenas].sort((a, b) => b.atraso - a.atraso || a.dezena - b.dezena).slice(0, 5).map((x) => x.dezena);
  const ultimo = [...hist[H - 1]];
  const media = (ds: number[], f: (d: number) => number) => (ds.length ? ds.reduce((s, d) => s + f(d), 0) / ds.length : 0);
  const foraQuentes = fora.filter((d) => quentes.includes(d));
  const escFrias = [...esc].sort((a, b) => dz(a).recentes - dz(b).recentes || a - b).slice(0, 3);
  const cicloFaltam = P.ciclo.fechouAgora ? [] : P.ciclo.faltam;
  g.push({ titulo: `Quentes e frias (últimos ${J} concursos)`, itens: [
    { rotulo: 'Das 10 que mais saíram, estão na escolha', valor: `${quentes.filter((d) => E.has(d)).length} de 10`, nota: lista(quentes.filter((d) => E.has(d))) },
    { rotulo: 'Quentes que ficaram de fora', valor: lista(foraQuentes), tom: foraQuentes.length ? 'atencao' : 'bom', nota: foraQuentes.length ? foraQuentes.map((d) => `${p2(d)} saiu ${dz(d).recentes} de ${J}`).join(' · ') : undefined },
    { rotulo: 'Das 5 mais atrasadas, estão na escolha', valor: `${atrasadas.filter((d) => E.has(d)).length} de 5`, nota: atrasadas.map((d) => `${p2(d)} (${dz(d).atraso})`).join(' · ') },
    { rotulo: 'Das 5 do último concurso, estão na escolha', valor: `${ultimo.filter((d) => E.has(d)).length} de 5`, nota: 'Na Quina, o mais comum é não repetir nenhuma do concurso anterior.' },
    { rotulo: 'Presença média nas suas dezenas', valor: `${num(media(esc, (d) => dz(d).recentes))} de ${J}`, nota: fora.length ? `Nas que ficaram fora: ${num(media(fora, (d) => dz(d).recentes))} de ${J}.` : undefined },
    { rotulo: 'Atraso médio nas suas dezenas', valor: `${num(media(esc, (d) => dz(d).atraso))} concursos`, nota: fora.length ? `Nas que ficaram fora: ${num(media(fora, (d) => dz(d).atraso))}.` : undefined },
    { rotulo: 'Suas dezenas mais frias', valor: escFrias.map((d) => `${p2(d)} (${dz(d).recentes})`).join(' · ') },
    { rotulo: `Faltam no ciclo ${P.ciclo.numero}`, valor: P.ciclo.fechouAgora ? 'o ciclo acabou de fechar' : `${cicloFaltam.filter((d) => E.has(d)).length} de ${cicloFaltam.length} estão na escolha`, nota: cicloFaltam.length ? lista(cicloFaltam) : undefined },
  ] });

  let resto = MAX_INFOS;
  for (const gr of g) { gr.itens = gr.itens.slice(0, Math.max(0, resto)); resto -= gr.itens.length; }
  const grupos = g.filter((gr) => gr.itens.length);
  return { concurso: nro(numeros, H), dezenas: n, grupos, total: grupos.reduce((s, gr) => s + gr.itens.length, 0) };
}
