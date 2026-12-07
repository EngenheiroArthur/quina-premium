import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, cp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { carregarContexto } from '../src/api/contexto.ts';
import { Assinaturas } from '../src/auth/assinaturas.ts';
import { criarApi } from '../src/api/server.ts';
import { caixa, terceiraFonte } from '../src/results/fontes.ts';
import { atualizar } from '../src/results/atualizar.ts';
import type { Fonte, Resultado } from '../src/results/types.ts';

// histórico do repositório (até 7177) com o 7173 (Quina Friday) e o 7051 (Quina de São João) marcados como especiais
let srv: Server, base = '', ctx: Awaited<ReturnType<typeof carregarContexto>>;
const get = async (p: string) => { const r = await fetch(base + p); return { status: r.status, json: await r.json() as any }; };
before(async () => {
  const dir = await mkdtemp(join(tmpdir(), 'ntq-esp-'));
  await cp(new URL('../data/', import.meta.url), dir, { recursive: true, filter: (s) => !s.includes('matrizes') });
  const arq = join(dir, 'resultados.json');
  const lista = JSON.parse(await readFile(arq, 'utf8')) as Resultado[];
  for (const n of [7051, 7173]) lista[n - 1].especial = true;
  await writeFile(arq, JSON.stringify(lista));
  ctx = await carregarContexto(pathToFileURL(dir + '/'));
  srv = criarApi(() => ctx, new Assinaturas(join(dir, 'assinaturas.json')), { segredoToken: 's', segredoWebhook: 'w', limites: { porMinuto: 1e6, pesadosPorMinuto: 1e6, errosLogin: 1e6, errosLoginGeral: 1e6 } });
  await new Promise<void>((ok) => srv.listen(0, ok));
  base = `http://127.0.0.1:${(srv.address() as AddressInfo).port}`;
});
after(() => srv.close());

test('especiais ficam guardados mas fora da estatística', async () => {
  assert.deepEqual(ctx.especiais, [7051, 7173]);
  assert.equal(ctx.resultados.length, 7177);
  assert.equal(ctx.hist.length, 7175);
  assert.ok(!ctx.numeros.includes(7173) && !ctx.numeros.includes(7051));
  assert.equal((await get('/v1/saude')).json.ultimoConcurso, 7177);
  const h = (await get('/v1/historico?ultimos=6')).json.map((r: any) => r.concurso);
  assert.deepEqual(h, [7171, 7172, 7174, 7175, 7176, 7177]);
});

test('concurso especial não é mostrado nem conferido; navegação pula o especial', async () => {
  const r = await get('/v1/resultado?concurso=7173');
  assert.equal(r.status, 404);
  assert.match(r.json.erro ?? JSON.stringify(r.json), /especial/);
  const v = await get('/v1/resultado?concurso=7174');
  assert.equal(v.json.anterior, 7172);
  assert.equal(v.json.seguinte, 7175);
});

test('painel numera pelos concursos reais (não pela posição)', async () => {
  const p = await get('/v1/painel');
  assert.equal(p.json.concurso, 7177);
  // ciclo inverso: conta só regulares e devolve o número real do concurso onde começa
  const { painel, consultar, cicloInverso } = await import('../src/studies/painel.ts');
  const ci = cicloInverso(ctx.hist, ctx.numeros), semNumeros = cicloInverso(ctx.hist);
  assert.equal(p.json.inverso.inicio, ci.inicio);
  assert.ok(ci.inicio > semNumeros.inicio, 'com especiais antes do início, o número real é maior que a posição');
  assert.equal(painel(ctx.hist, 10, ctx.numeros).concurso, 7177);
  const ult = ctx.regulares.at(-1)!;
  assert.equal(consultar(ctx.hist, ult.dezenas, ctx.numeros).ultimoConcurso, 7177);
});

test('CAIXA e terceira fonte marcam o especial (indicadorConcursoEspecial = 2)', async () => {
  const j = (ind: number) => ({ numero: 7173, dataApuracao: '29/11/2026', listaDezenas: ['01', '02', '03', '04', '05'], indicadorConcursoEspecial: ind });
  const falso = (ind: number) => (async () => new Response(JSON.stringify(j(ind)))) as unknown as typeof fetch;
  assert.equal((await caixa(falso(2)).get(7173)).especial, true);
  assert.equal((await caixa(falso(1)).get(7173)).especial, undefined);
  assert.equal((await terceiraFonte(falso(2), 'https://x').get(7173)).especial, true);
});

test('atualizar guarda o especial marcado (a numeração continua sem buracos)', async () => {
  const r = (n: number, d: number[], especial?: boolean): Resultado => ({ concurso: n, data: '29/11/2026', dezenas: d, ...(especial ? { especial } : {}) });
  const f = (nome: string, m: Record<number, Resultado>): Fonte => ({ nome, latest: async () => m[3], get: async (n) => m[n] });
  const hist = [r(1, [1, 2, 3, 4, 5])];
  const rel = await atualizar(hist, f('caixa', { 2: r(2, [6, 7, 8, 9, 10], true), 3: r(3, [11, 12, 13, 14, 15]) }), f('f2', { 2: r(2, [6, 7, 8, 9, 10]), 3: r(3, [11, 12, 13, 14, 15]) }));
  assert.deepEqual(rel.adicionados, [2, 3]);
  assert.equal(hist[1].especial, true);
  assert.equal(hist[2].especial, undefined);
});
