import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, cp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { carregarContexto } from '../src/api/contexto.ts';
import { Assinaturas } from '../src/auth/assinaturas.ts';
import { criarApi } from '../src/api/server.ts';
import { assinarToken } from '../src/auth/token.ts';
import { atualizar } from '../src/results/atualizar.ts';
import { premioDe } from '../src/results/premio.ts';
import type { Fonte, Resultado } from '../src/results/types.ts';

const SEG = 'segredo-de-teste', HOOK = 'Bearer webhook-teste';
let srv: Server, base = '', ctx: Awaited<ReturnType<typeof carregarContexto>>;
const call = async (method: string, path: string, body?: unknown, auth?: string) => {
  const r = await fetch(base + path, { method, headers: { 'content-type': 'application/json', ...(auth ? { authorization: auth } : {}) }, body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, json: await r.json() as any };
};
let premium = '', gratis = '';

before(async () => {
  const dir = await mkdtemp(join(tmpdir(), 'ntm-'));
  await cp(new URL('../data/', import.meta.url), dir, { recursive: true, filter: (s) => !s.includes('matrizes') });
  await writeFile(join(dir, 'convites.json'), JSON.stringify([{ codigo: 'teste', nome: 'Teste', premium: true, admin: true }, { codigo: 'GRATIS', nome: 'Grátis', premium: false }]));
  ctx = await carregarContexto(pathToFileURL(dir + '/'));
  srv = criarApi(() => ctx, new Assinaturas(join(dir, 'assinaturas.json')), { segredoToken: SEG, segredoWebhook: HOOK, limites: { porMinuto: 1e6, pesadosPorMinuto: 1e6, errosLogin: 1e6, errosLoginGeral: 1e6 } });
  await new Promise<void>((ok) => srv.listen(0, ok));
  base = `http://127.0.0.1:${(srv.address() as AddressInfo).port}`;
  premium = 'Bearer ' + (await call('POST', '/v1/entrar', { codigo: 'TESTE' })).json.token;
  gratis = 'Bearer ' + (await call('POST', '/v1/entrar', { codigo: 'gratis' })).json.token;
});
after(() => srv.close());

test('saúde, último resultado e prêmio do 7177 (acumulou)', async () => {
  const s = await call('GET', '/v1/saude');
  assert.equal(s.json.ultimoConcurso, 7177);
  const p = await call('GET', '/v1/painel');
  assert.deepEqual(p.json.ultimo.dezenas, [34, 49, 50, 59, 71]);
  assert.equal(p.json.premio.acumulou, true);
  assert.equal(p.json.premio.faixas[1].ganhadores, 13);
  assert.equal(p.json.premio.proximo.concurso, 7178);
});

test('resultado de um concurso antigo, sem estimativa do próximo', async () => {
  const r = await call('GET', '/v1/resultado?concurso=7176');
  assert.equal(r.json.concurso, 7176);
  assert.deepEqual(r.json.dezenas, [5, 14, 30, 37, 61]);
  assert.equal(r.json.premio.proximo, null);
  assert.equal((await call('GET', '/v1/resultado?concurso=99999')).status, 404);
});

test('código errado não entra; conta mostra o plano', async () => {
  assert.equal((await call('POST', '/v1/entrar', { codigo: 'NAOEXISTE' })).status, 401);
  assert.equal((await call('GET', '/v1/conta', undefined, premium)).json.premium, true);
  assert.equal((await call('GET', '/v1/conta', undefined, gratis)).json.premium, false);
});

test('aviso para os clientes: público e sem motivo', async () => {
  const r = await call('GET', '/v1/aviso');
  assert.equal(r.status, 200);
  assert.equal(typeof r.json.aguardando, 'boolean');
  assert.equal(r.json.motivo, undefined);
});

test('aviso da busca de resultados: só a administração vê', async () => {
  assert.equal((await call('GET', '/v1/admin/situacao', undefined, gratis)).status, 403);
  assert.equal((await call('GET', '/v1/admin/situacao')).status, 401);
  const r = await call('GET', '/v1/admin/situacao', undefined, premium);
  assert.equal(r.status, 200);
  assert.ok(['em-dia', 'aguardando', 'pendente'].includes(r.json.estado));
  assert.equal(r.json.ultimoNoApp, ctx.resultados.at(-1)!.concurso);
});

test('filtros: só codinome e cobertura, nunca o nome real', async () => {
  const f = (await call('GET', '/v1/filtros', undefined, gratis)).json;
  assert.equal(f.length, 54);
  const texto = JSON.stringify(f);
  for (const nome of ['ARTHUR', 'ACERTO', 'CICLO', 'MEDIA', 'LINHAS']) assert.ok(!texto.includes(nome), nome);
  assert.equal(f.filter((x: any) => x.liberado).length, 16);
});

test('jogos: quina com corte e quadra reduzida, cortes com codinome', async () => {
  const fixas: number[] = [], fora = Array.from({ length: 80 }, (_, i) => i + 1).filter((d) => ![1, 5, 9, 12, 17, 22, 28, 33, 37, 41, 50, 61, 70, 79].includes(d));
  const s = await call('POST', '/v1/jogos', { fixas, fora, tolerancia: 1, matriz: 'quina' }, premium);
  assert.equal(s.status, 200, JSON.stringify(s.json));
  assert.equal(s.json.matrizPura, 2002);
  assert.ok(s.json.total > 0 && s.json.total < 2002);
  assert.ok(s.json.cortes.every((c: any) => c.id && c.nome && !/ARTHUR|ACERTO/.test(c.nome)));
  const q = await call('POST', '/v1/jogos', { fixas, fora, tolerancia: 1, matriz: 'quadra', usarFiltros: false }, premium);
  assert.equal(q.status, 200, JSON.stringify(q.json));
  assert.equal(q.json.garantia, 4);
  assert.ok(q.json.matrizPura < 300);
  assert.equal((await call('POST', '/v1/jogos', { fixas, fora, matriz: 'quadra' }, gratis)).status, 400);
  assert.equal((await call('POST', '/v1/jogos', { fixas, fora })).status, 401);
});

test('conferir, consulta e histórico com rateio', async () => {
  const c = await call('POST', '/v1/conferir', { jogos: [[34, 49, 50, 59, 71], [1, 34, 49, 50, 60, 70, 80]] });
  assert.deepEqual(c.json.acertos, [5, 3]);
  assert.equal((await call('POST', '/v1/consulta', { dezenas: [10, 81] })).status, 400);
  assert.equal((await call('POST', '/v1/consulta', { dezenas: [10, 80] })).status, 200);
  const h = (await call('GET', '/v1/historico?ultimos=3')).json;
  assert.equal(h.length, 3);
  // rateio = [ganhadores 5, valor 5, ganhadores 4, valor 4, ganhadores 3, valor 3, ganhadores 2, valor 2]
  assert.equal(h[2].rateio[2], 13);
  assert.equal(h[2].rateio[6], 45706);
});

test('atualizar: só aceita o concurso quando as duas fontes batem', async () => {
  const r = (n: number, d: number[]): Resultado => ({ concurso: n, data: '05/12/2026', dezenas: d });
  const fonte = (nome: string, m: Record<number, Resultado>, ult: number): Fonte => ({ nome, latest: async () => m[ult], get: async (n) => m[n] });
  const hist = [r(1, [1, 2, 3, 4, 5])];
  const rel = await atualizar(hist, fonte('caixa', { 2: r(2, [7, 8, 9, 10, 80]), 3: r(3, [1, 2, 3, 4, 7]) }, 3), fonte('f2', { 2: r(2, [7, 8, 9, 10, 80]), 3: r(3, [1, 2, 3, 4, 8]) }, 3));
  assert.deepEqual(rel.adicionados, [2]);
  assert.equal(rel.pendentes[0].concurso, 3);
});

test('atualizar: terceira fonte confirma quando a segunda está atrasada; divergência sempre bloqueia', async () => {
  const r = (n: number, d: number[]): Resultado => ({ concurso: n, data: '06/12/2026', dezenas: d });
  const fonte = (nome: string, m: Record<number, Resultado>, ult: number): Fonte => ({ nome, latest: async () => m[ult],
    get: async (n) => { if (!m[n]) throw new Error('respondeu 404'); return m[n]; } });
  const caixa = fonte('caixa', { 2: r(2, [16, 19, 20, 35, 68]), 3: r(3, [1, 2, 3, 4, 7]) }, 3);
  // fonte2 atrasada (não tem 2 nem 3), fonte3 confirma o 2 e diverge no 3
  const hist = [r(1, [1, 2, 3, 4, 5])];
  const rel = await atualizar(hist, caixa, [fonte('f2', {}, 1), fonte('f3', { 2: r(2, [16, 19, 20, 35, 68]), 3: r(3, [1, 2, 3, 4, 8]) }, 3)]);
  assert.deepEqual(rel.adicionados, [2]);
  assert.equal(rel.confirmadoPor?.[2], 'f3');
  assert.match(rel.pendentes[0].motivo, /divergência/);
  // as duas conferências fora do ar: nada entra
  const h2 = [r(1, [1, 2, 3, 4, 5])];
  const rel2 = await atualizar(h2, caixa, [fonte('f2', {}, 1), fonte('f3', {}, 1)]);
  assert.deepEqual(rel2.adicionados, []);
  assert.match(rel2.pendentes[0].motivo, /indisponível/);
});

test('atualizar: acha o concurso novo pelo número quando o "último" da CAIXA está atrasado', async () => {
  const r = (n: number, d: number[]): Resultado => ({ concurso: n, data: '07/12/2026', dezenas: d });
  const m = { 2: r(2, [16, 19, 20, 35, 68]), 3: r(3, [15, 23, 29, 30, 74]) };
  const caixa: Fonte = { nome: 'caixa', latest: async () => m[2], get: async (n) => { const x = (m as any)[n]; if (!x) throw new Error('respondeu 404'); return x; } };
  const conf: Fonte = { nome: 'f3', latest: async () => m[3], get: caixa.get };
  const hist = [r(1, [1, 2, 3, 4, 5])];
  const rel = await atualizar(hist, caixa, [conf]);
  assert.deepEqual(rel.adicionados, [2, 3]);
  assert.equal(rel.ultimoOficial, 3);
  assert.equal(hist.at(-1)!.concurso, 3);
});

test('terceira fonte lê o formato da CAIXA (api.guidi)', async () => {
  const { terceiraFonte } = await import('../src/results/fontes.ts');
  const falso = (async (url: string) => new Response(JSON.stringify({ numero: 7179, dataApuracao: '06/12/2026', listaDezenas: ['16', '19', '20', '35', '68'] }), { status: url.endsWith('/7179') ? 200 : 404 })) as typeof fetch;
  const r = await terceiraFonte(falso, 'https://x/quina').get(7179);
  assert.deepEqual(r, { concurso: 7179, data: '06/12/2026', dezenas: [16, 19, 20, 35, 68] });
});

test('prêmio a partir da resposta da CAIXA', () => {
  const p = premioDe({ numero: 7177, dataApuracao: '03/12/2026', acumulado: true, dezenasSorteadasOrdemSorteio: ['50', '34', '49', '59', '71'], valorArrecadado: 6390180,
    listaRateioPremio: [{ faixa: 1, descricaoFaixa: '5 acertos', numeroDeGanhadores: 0, valorPremio: 0 }, { faixa: 2, descricaoFaixa: '4 acertos', numeroDeGanhadores: 13, valorPremio: 22601.33 }, { faixa: 3, descricaoFaixa: '3 acertos', numeroDeGanhadores: 1583, valorPremio: 176.76 }, { faixa: 4, descricaoFaixa: '2 acertos', numeroDeGanhadores: 45706, valorPremio: 6.12 }],
    numeroConcursoProximo: 7178, dataProximoConcurso: '04/12/2026', valorEstimadoProximoConcurso: 3300000, valorAcumuladoConcursoEspecial: 1017171.28 });
  assert.equal(p.acumulou, true);
  assert.deepEqual(p.faixas.map((f) => f.acertos), [5, 4, 3, 2]);
  assert.deepEqual(p.ordem, [50, 34, 49, 59, 71]);
  assert.equal(p.proximo?.especial, 1017171.28);
});

test('limites por aparelho: consulta de combinação não entra no limite das pesadas', async () => {
  const s2 = criarApi(() => ctx, new Assinaturas(join(tmpdir(), `lim-${Date.now()}.json`)), { segredoToken: SEG, segredoWebhook: HOOK, limites: { porMinuto: 6, pesadosPorMinuto: 2 } });
  await new Promise<void>((ok) => s2.listen(0, ok));
  const b = `http://127.0.0.1:${(s2.address() as AddressInfo).port}`;
  const ir = (m: string, p: string, body?: unknown) => fetch(b + p, { method: m, headers: { 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  try {
    assert.equal((await ir('GET', '/v1/estudos')).status, 200);
    assert.equal((await ir('GET', '/v1/estudos')).status, 200);
    const r = await ir('GET', '/v1/estudos');
    assert.equal(r.status, 429);
    assert.equal(r.headers.get('retry-after'), '60');
    // consulta de combinação é leve: continua respondendo depois do limite das pesadas
    assert.equal((await ir('POST', '/v1/consulta', { dezenas: [1, 2] })).status, 200);
    assert.equal((await ir('POST', '/v1/consulta', { dezenas: [1, 3] })).status, 200);
    // mas conta no limite geral (6 por minuto)
    assert.equal((await ir('GET', '/v1/saude')).status, 200);
    assert.equal((await ir('GET', '/v1/saude')).status, 429);
  } finally { s2.close(); }
});
