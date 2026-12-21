// Ponto único entre as telas e as contas. Versão de teste: tudo roda no aparelho (motor.ts, em Workers),
// com os mesmos módulos do servidor da Quina. Quando o servidor estiver no ar, só este arquivo muda.

export interface Resultado { concurso: number; data: string; dezenas: number[] }
export interface Dezena { dezena: number; total: number; recentes: number; atraso: number; seguidas: number; saiuNoUltimo: boolean; faltaNoCiclo: boolean; faltaNoCicloAusentes: boolean }
export interface Ciclo { numero: number; concursos: number; fechouAgora: boolean; faltam: number[] }
export interface Junta { dezenas: number[]; vezes: number; total: number }
export interface Juntas { janela: number; tamanhos: { k: number; nome: string; top: Junta[]; empatadas: number }[] }
export interface Painel { concurso: number; janela: number; dezenas: Dezena[]; ciclo: Ciclo; cicloAusentes: Ciclo; cicloInverso: { inicio: number; concursos: number; faltam: number[] }; repetidas: number | null; juntas?: Juntas }
export interface Perfil { pares: number; impares: number; soma: number; primos: number; moldura: number; centro: number }
export interface Atrasada { dezenas: number[]; atraso: number; recorde: number; vezes: number }
export interface Premio { concurso: number; data: string; acumulou: boolean; faixas: { acertos: number; ganhadores: number; premio: number }[]; locais: string[]; ordem: number[]; arrecadado: number; proximo: { concurso: number; data: string; estimativa: number; acumulado?: number; especial?: number; local?: string } | null }
export interface ResultadoCompleto extends Resultado { primeiro: number; ultimo: number; premio: Premio }
export interface Geral {
  concurso: number; data: string;
  premio?: Premio | null;
  ultimo: { dezenas: number[]; perfil: Perfil; repetidas: number | null; voltaram: number[] };
  comum: { pares: number; soma: [number, number]; primos: number; moldura: number; repetidas: number };
  ciclo: { numero: number; concursos: number; fechouAgora: boolean; faltam: { dezena: number; atraso: number }[]; media: number; ultimos: number[] };
  inverso: { inicio: number; concursos: number; faltam: number[] };
  dezenasAtrasadas: Atrasada[]; duplasAtrasadas: Atrasada[]; triosAtrasados: Atrasada[];
  quentes: { dezena: number; vezes: number }[]; frias: { dezena: number; vezes: number }[]; seguidas: { dezena: number; seguidas: number }[];
}
export interface RespostaPergunta { entendi: string; janela: number; itens: { dezenas: number[]; vezes: number; atraso: number; texto: string }[]; dezenas: number[]; avisos: string[]; exemplos: string[] }
/** Aviso da busca de resultados: só a administração recebe (os clientes recebem 403). */
export interface SituacaoBusca { estado: 'em-dia' | 'aguardando' | 'pendente'; ultimoNoApp: number; esperando?: { concurso: number; sorteio: string }; desde?: string; motivo: string; ultimaConsulta?: string }
/** Aviso calmo para os clientes quando o resultado oficial atrasa. */
export interface AvisoCliente { aguardando: boolean; concurso?: number; sorteio?: string }
export interface ResumoUso { hoje: string; dias: { dia: string; pessoas: number; comCodigo: number; aberturas: number }[]; abas: { aba: string; vezes: number }[]; pessoas7: number; pessoas30: number }
export interface Consulta { dezenas: number[]; concursos: number; vezes: number; esperado: number; ultimos: { janela: number; vezes: number }[]; atraso: number; maiorAtraso: number; intervaloMedio: number | null; ultimoConcurso: number | null }
export interface Filtro { id: string; nome: string; cobertura: number | null; janela: number; ultimoPassou: boolean | null; liberado: boolean }
export interface CorteFiltro { id: string; nome: string; descricao: string; reprovados: number; base: number }
export type Matriz = 'quina' | 'quadra' | 'terno';
export interface RespostaJogos { garantia?: number; matrizPura: number; filtrado: boolean; cortes?: CorteFiltro[]; cortesAmostra?: boolean; total: number; jogos: number[][]; truncado: boolean; matriz: string; premium: boolean; sorteados?: boolean }
export interface PedidoJogos { fixas: number[]; fora: number[]; tolerancia: number; matriz: Matriz; desligados: string[]; quantidade?: number; usarFiltros?: boolean }

export interface Sorteio { concurso: number; data: string; dezenas: number[]; rateio?: number[] }
export interface Info { rotulo: string; valor: string; nota?: string; tom?: 'bom' | 'atencao' }
export interface Analise { concurso: number; dezenas: number; total: number; grupos: { titulo: string; itens: Info[] }[] }

/** Com servidor (VITE_API_URL, ou VITE_SERVIDOR=1 quando o próprio servidor entrega o app): login por código e
 *  filtros no servidor. Sem servidor: versão de teste, tudo no aparelho e Premium liberado. */
const BASE = (import.meta.env.VITE_API_URL as string | undefined) ?? (import.meta.env.VITE_SERVIDOR ? location.origin : undefined);
export const MODO_TESTE = !BASE;
const lerToken = () => { try { return localStorage.getItem('ntq-token'); } catch { return null; } };
let token: string | null = lerToken();
export const definirToken = (t: string | null) => {
  token = t;
  try { if (t) localStorage.setItem('ntq-token', t); else localStorage.removeItem('ntq-token'); } catch { /* navegador sem armazenamento */ }
};
export const temLogin = () => MODO_TESTE || !!token;

const esperar = (ms: number) => new Promise((ok) => setTimeout(ok, ms));

async function req<T>(metodo: string, caminho: string, corpo?: unknown): Promise<T> {
  let r: Response;
  // servidor ocupado (429/503): espera um pouco e tenta de novo sozinho antes de mostrar erro ao cliente
  for (let tentativa = 0; ; tentativa++) {
    r = await fetch(BASE + caminho, {
      method: metodo,
      headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
      body: corpo ? JSON.stringify(corpo) : undefined,
    });
    if ((r.status !== 429 && r.status !== 503) || tentativa >= 3 || caminho === '/v1/entrar' || caminho === '/v1/jogos') break;
    await esperar([2000, 5000, 10000][tentativa]);
  }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.erro ?? `erro ${r.status}`);
  return j as T;
}

// motor no aparelho (só na versão de teste; no app com servidor, o vite troca por um módulo vazio)
import { canal } from '#motor';
const leve = canal(), pesado = canal();

const local = {
  analise: (fixas: number[], variaveis: number[]) => leve<Analise>('analise', fixas, variaveis),
  ultimo: () => leve<Resultado>('ultimo'),
  resultado: (concurso?: number) => leve<ResultadoCompleto>('resultado', concurso),
  painel: () => leve<Geral>('painel'),
  pergunta: (texto: string) => leve<RespostaPergunta>('pergunta', texto),
  uso: (_visitante: string, _aba: string) => Promise.resolve({ ok: true }),
  resumoUso: () => Promise.reject<ResumoUso>(new Error('só no servidor')),
  situacaoBusca: () => Promise.reject<SituacaoBusca>(new Error('só no servidor')),
  aviso: () => Promise.resolve({ aguardando: false } as AvisoCliente),
  historico: (ultimos: number) => leve<Sorteio[]>('historico', ultimos),
  consulta: (dezenas: number[]) => leve<Consulta>('consulta', dezenas),
  estudos: (janela: number | 'todos' = 50) => leve<Painel>('estudos', janela),
  filtros: () => pesado<Filtro[]>('filtros'),
  entrar: (_codigo: string) => Promise.resolve({ token: 'teste', nome: 'Teste', premium: true }),
  conta: () => Promise.resolve({ id: 'teste', premium: true } as { id: string; premium: boolean; validoAte?: string; expirou?: boolean; admin?: boolean }),
  jogos: (p: PedidoJogos) => pesado<RespostaJogos>('jogos', p),
  conferir: (jogos: number[][], concurso?: number) => leve<{ concurso: number; resultado: number[]; acertos: number[] }>('conferir', jogos, concurso),
};

const servidor: typeof local = {
  analise: (fixas, variaveis) => req('POST', '/v1/analise', { fixas, variaveis }),
  ultimo: () => req('GET', '/v1/resultados/ultimo'),
  resultado: (concurso) => req('GET', `/v1/resultado${concurso ? `?concurso=${concurso}` : ''}`),
  painel: () => req('GET', '/v1/painel'),
  pergunta: (texto) => req('POST', '/v1/pergunta', { texto }),
  uso: (visitante, aba) => req('POST', '/v1/uso', { visitante, aba }),
  resumoUso: () => req('GET', '/v1/uso'),
  situacaoBusca: () => req('GET', '/v1/admin/situacao'),
  aviso: () => req('GET', '/v1/aviso'),
  historico: (ultimos) => req('GET', `/v1/historico?ultimos=${ultimos}`),
  consulta: (dezenas) => req('POST', '/v1/consulta', { dezenas }),
  estudos: (janela = 50) => req('GET', `/v1/estudos?janela=${janela}`),
  filtros: () => req('GET', '/v1/filtros'),
  entrar: (codigo) => req('POST', '/v1/entrar', { codigo }),
  conta: () => req('GET', '/v1/conta'),
  jogos: (p) => req('POST', '/v1/jogos', p),
  conferir: (jogos, concurso) => req('POST', '/v1/conferir', { jogos, concurso }),
};
export const api = MODO_TESTE ? local : servidor;

// Histórico completo (dado público), para a Estatística calcular no aparelho os ciclos, o equalizador e as
// combinações em recorde. Fica guardado no aparelho: na próxima vez só baixa os concursos novos.
const CHAVE_HIST = 'ntq-historico';
let histMemo: Resultado[] | null = null;
export async function historicoCompleto(ultimoConcurso: number): Promise<Resultado[]> {
  if (MODO_TESTE) return (await local.historico(1e6)).map(({ concurso, data, dezenas }) => ({ concurso, data, dezenas }));
  let h: Resultado[] = histMemo ?? [];
  if (!h.length) try { h = JSON.parse(localStorage.getItem(CHAVE_HIST) ?? '[]'); } catch { h = []; }
  // só serve se vier do concurso 1 em diante, sem buracos
  if (!Array.isArray(h) || !h.every((r, i) => r?.concurso === i + 1 && Array.isArray(r.dezenas) && r.dezenas.length === 5)) h = [];
  h = h.slice(0, ultimoConcurso);
  while (h.length < ultimoConcurso) {
    const pag = await req<Resultado[]>('GET', `/v1/resultados?desde=${h.length + 1}`);
    const antes = h.length;
    for (const r of pag) if (r.concurso === h.length + 1 && h.length < ultimoConcurso) h.push({ concurso: r.concurso, data: r.data, dezenas: r.dezenas });
    if (h.length === antes) break;
  }
  histMemo = h;
  try { localStorage.setItem(CHAVE_HIST, JSON.stringify(h)); } catch { /* sem espaço: baixa de novo na próxima */ }
  return h;
}
