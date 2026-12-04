// Montagem em andamento do "Faça seu jogo", guardada enquanto o app está aberto (sessionStorage).
// Assim, ir à Estatística escolher dezenas e voltar não apaga nada; ao abrir o app de novo, o cartão começa vazio.
import type { Matriz } from './api';
export type EstadoDz = 0 | 1 | 2; // não usada, fixa, variável
export type JogoAtual = { cartao: EstadoDz[]; meta: { total: number; fixas: number } | null; matriz: Matriz; tol: number; usarFiltros: boolean; coroa: number[] };
const CHAVE = 'ntq-jogo-atual';
export const lerJogoAtual = (): Partial<JogoAtual> | null => { try { const s = sessionStorage.getItem(CHAVE); return s ? JSON.parse(s) : null; } catch { return null; } };
export const salvarJogoAtual = (j: Partial<JogoAtual>) => { try { sessionStorage.setItem(CHAVE, JSON.stringify({ ...(lerJogoAtual() ?? {}), ...j })); } catch { /* sem armazenamento */ } };
