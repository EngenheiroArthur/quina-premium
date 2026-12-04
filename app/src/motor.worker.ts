import { funcoes, iniciar, type Dados, type Funcoes } from './motor';

self.onmessage = (e: MessageEvent<{ id: number; fn: keyof Funcoes | 'iniciar'; args: unknown[] }>) => {
  const { id, fn, args } = e.data;
  try {
    if (fn === 'iniciar') { iniciar(args[0] as Dados); postMessage({ id, ok: true, r: null }); return; }
    const r = (funcoes[fn] as (...a: unknown[]) => unknown)(...args);
    postMessage({ id, ok: true, r });
  } catch (err) {
    postMessage({ id, ok: false, erro: (err as Error).message ?? String(err) });
  }
};
