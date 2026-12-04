// Canal com o motor no aparelho (versão de teste sem servidor).
import type { Dados, Funcoes } from './motor';
import MotorWorker from './motor.worker.ts?worker&inline';

type Fn = keyof Funcoes | 'iniciar';
let dados: Promise<Dados> | null = null;
const carregarDados = () => (dados ??= fetch('dados.json').then((r) => { if (!r.ok) throw new Error('Não consegui carregar os resultados.'); return r.json(); }));

/** Um Worker (ou, sem Worker, o próprio motor na página). Dois deles: um para gerar jogos, outro para o resto. */
export function canal() {
  let pronto: Promise<(fn: Fn, args: unknown[]) => Promise<unknown>> | null = null;
  const abrir = async () => {
    const d = await carregarDados();
    try {
      const w: Worker = new MotorWorker();
      let seq = 0;
      const espera = new Map<number, { ok: (v: unknown) => void; nao: (e: Error) => void }>();
      w.onmessage = (e) => { const p = espera.get(e.data.id); if (!p) return; espera.delete(e.data.id); if (e.data.ok) p.ok(e.data.r); else p.nao(new Error(e.data.erro)); };
      const chamar = (fn: Fn, args: unknown[]) => new Promise<unknown>((ok, nao) => { const id = ++seq; espera.set(id, { ok, nao }); w.postMessage({ id, fn, args }); });
      await Promise.race([chamar('iniciar', [d]), new Promise((_, nao) => { w.onerror = () => nao(new Error('worker')); })]);
      return chamar;
    } catch {
      const m = await import('./motor');
      m.iniciar(d);
      return async (fn: Fn, args: unknown[]) => { await new Promise((ok) => setTimeout(ok, 20)); return (m.funcoes[fn as keyof Funcoes] as (...a: unknown[]) => unknown)(...args); };
    }
  };
  return <T,>(fn: Fn, ...args: unknown[]) => { pronto ??= abrir(); return pronto.then((c) => c(fn, args) as Promise<T>); };
}
