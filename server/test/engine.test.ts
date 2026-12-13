import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { csnOf, stats, toMask, toNums, TOTAL, Cnk, inter } from '../src/engine/bits.ts';
import { run, falhas, contarAcertos, indexar, SEM_FILTROS } from '../src/engine/generate.ts';
import { parseClg, autoUpdate, compile, toClg, dezenasDinamicas, maxPorTamanho } from '../src/filters/clg.ts';
import { backtest } from '../src/studies/backtest.ts';
import { LINHAS_AUTO } from '../src/api/contexto.ts';

const url = (p: string) => new URL(p, import.meta.url);
const R: number[][] = JSON.parse(readFileSync(url('../data/resultados.json'), 'utf8')).map((r: any) => r.dezenas);
const base = JSON.parse(readFileSync(url('../data/acertos-base.json'), 'utf8'));
// quina 2026.clg do Antonio (pasta RESULTADOS\2026\Novembro\Quina), montado para o concurso 7173
const clgNov = readFileSync(url('./quina-2026-11.clg'), 'latin1');
const clgDados = readFileSync(url('../data/filtros.clg'), 'latin1');
const lerJogos = (arq: string) => readFileSync(url(arq), 'latin1').split(/\r?\n/).filter((l) => /^\d/.test(l)).map((l) => l.trim().split(/\s+/).map(Number));

test('CSN vai de 1 a C(80,5)', () => {
  assert.equal(TOTAL, Cnk(80, 5));
  assert.equal(TOTAL, 24040016);
  assert.equal(csnOf([1, 2, 3, 4, 5]), 1);
  assert.equal(csnOf([1, 2, 3, 4, 6]), 2);
  assert.equal(csnOf([76, 77, 78, 79, 80]), TOTAL);
});

test('máscaras de 3 palavras (1-30, 31-60, 61-80) e estatísticas', () => {
  const m = toMask([1, 30, 31, 60, 80]);
  assert.deepEqual(toNums(m.lo, m.mi, m.hi), [1, 30, 31, 60, 80]);
  assert.equal(inter(m, toMask([30, 31, 61, 79, 80])), 3);
  assert.deepEqual(stats([1, 2, 3, 61, 80]), { s: 147, best: 3, pairs: 2, amp: 79 });
});

test('ACERTOS por bits confere com a conta direta', () => {
  const H = R.slice(0, 2000), idx = indexar(H), jogo = [4, 29, 33, 61, 80];
  const direto = new Array(6).fill(0);
  for (const s of H) direto[s.filter((d) => jogo.includes(d)).length]++;
  assert.deepEqual([...contarAcertos(jogo, idx)], direto);
});

test('gerador sem filtros percorre todas as combinações', () => {
  const r = run(SEM_FILTROS, 0, [7], [1, 2, 3, 4, 5, 6, 8, 9, 10, 71]);
  assert.equal(r.total, Cnk(10, 4));
  assert.ok(r.jogos.every((j) => j.includes(7) && j.length === 5));
});

test('grupos automáticos reproduzem o quina 2026.clg de novembro (concurso 7173)', () => {
  const orig = parseClg(clgNov), f = parseClg(clgNov);
  const H = R.slice(0, 7172);
  autoUpdate(f, H, base);
  const nome = (n: string) => [f.find((x) => x.name === n)!, orig.find((x) => x.name === n)!];
  for (const n of ['ULTIMO CONCURSO', 'L01', 'L02', 'L03', 'L04', 'CICLO']) {
    const [a, b] = nome(n);
    assert.deepEqual(a.nums, b.nums, n);
  }
  // MEDIA ZERO desse arquivo foi preenchida à mão com o histórico até o 7168
  assert.deepEqual(dezenasDinamicas('MEDIA0', R.slice(0, 7168)), nome('MEDIA ZERO')[1].nums);
});

for (const arq of ['./quina-2026-11-1200-jogos.txt', './quina-2026-11-1682-jogos.txt']) {
  test(`os jogos do COLOGA (${arq.slice(16, -4)}) passam em todos os filtros do motor`, () => {
    const jogos = lerJogos(arq);
    assert.ok(jogos.length >= 1200);
    const C = compile(parseClg(clgNov), R.slice(0, 7172));
    for (const j of jogos) { const m = toMask(j); assert.equal(falhas(C, j, m.lo, m.mi, m.hi, 0), 0, j.join(' ')); }
  });
}

test('.clg é regravado igual', () => {
  assert.equal(toClg(parseClg(clgDados)), clgDados.replace(/\r?\n?$/, '\r\n'));
});

test('backtest roda e concorda com o gerador', () => {
  const b = backtest(clgDados, R, base, R.length - 49);
  assert.equal(b.concursos, 50);
  assert.equal(b.porFalhas.reduce((a, c) => a + c, 0), 50);
});

test('L00 a L04 dividem as 80 dezenas pelas vezes nos últimos 10', () => {
  for (const n of [7168, 7172, R.length]) {
    const H = R.slice(0, n), linhas = (['L0', 'L1', 'L2', 'L3', 'L4'] as const).map((d) => dezenasDinamicas(d, H));
    assert.equal(linhas.flat().length, 80);
    assert.equal(new Set(linhas.flat()).size, 80);
  }
});

test('faixa automática das linhas pelo tamanho (95%)', () => {
  for (const n of [1, 5, 10, 20, 40, 60]) { const m = maxPorTamanho(n, LINHAS_AUTO); assert.ok(m >= 1 && m <= 5, `${n}: ${m}`); }
  const f = parseClg(clgDados); autoUpdate(f, R, base, { linhasAuto: LINHAS_AUTO });
  const l = (nome: string) => f.find((x) => x.name === nome)!;
  for (const nome of ['L02', 'L03', 'L04', 'CICLO']) assert.equal(l(nome).max, maxPorTamanho(l(nome).nums!.length, LINHAS_AUTO));
});

test('filtros da Quina (13/12/2026): recalibrados pelos 95%, 54 filtros, nomes das pedras do dicionário', () => {
  const f = parseClg(clgDados), nomes = f.map((x) => x.name);
  assert.equal(nomes.length, 54);
  for (const fora of ['Q1', 'LADO MIOLO 1', 'MULTIPLOS 3', 'L01', 'LADO SUPERIOR', 'ARTHUR 01', 'ARTHUR 10', 'ARTHUR 18', 'ARTHUR 23']) assert.ok(!nomes.includes(fora), fora);
  for (const dentro of ['TOP 60', 'DOW 60', 'MEDIA ZERO', 'AMPLITUDE', 'QUADRANTE 1', 'QUADRANTE 4']) assert.ok(nomes.includes(dentro), dentro);
  for (let i = 1; i <= 8; i++) assert.ok(nomes.includes(`LINHAS ${i}`), `LINHAS ${i}`);
  for (let k = 0; k <= 5; k++) assert.ok(nomes.includes(`ACERTO ${k}`), `ACERTO ${k}`);
  const soma = f.find((x) => x.name === 'SOMA DEZENAS')!, csn = f.find((x) => x.name === 'CSN')!, amp = f.find((x) => x.name === 'AMPLITUDE')!;
  assert.deepEqual([soma.min, soma.max, csn.min, csn.max, amp.kind, amp.min, amp.max], [105, 300, 480000, 23560000, 'amp', 26, 79]);
  const imp = f.find((x) => x.name === 'IMPARES')!, esq = f.find((x) => x.name === 'LADO ESQUERDO')!;
  assert.deepEqual([imp.min, imp.max, esq.min, esq.max], [1, 5, 0, 4]);
  const gratis: string[] = JSON.parse(readFileSync(url('../data/plano-gratis.json'), 'utf8'));
  assert.equal(gratis.length, 16);
  assert.ok(gratis.every((g) => nomes.includes(g)), 'plano grátis só com filtros que existem');
  const cod: Record<string, string> = JSON.parse(readFileSync(url('../data/codinomes.json'), 'utf8'));
  assert.ok(nomes.every((n) => cod[n]), 'toda pedra tem nome');
  assert.equal(new Set(Object.values(cod)).size, Object.keys(cod).length, 'nomes sem repetir');
  assert.deepEqual([cod['SOMA DEZENAS'], cod['CSN'], cod['ACERTO 5'], cod['TOP 60'], cod['MEDIA ZERO']], ['Labradorita', 'Pirita', 'Heliotrópio', 'Wulfenita', 'Rodonita']);
});

test('MÉDIA ZERO: faixa automática de 95% e grupo pequeno não conta (como na Mega)', () => {
  const f = parseClg('MEDIA ZERO | 00 | 02 | 01 |  01 02 03\r\n');
  const H = R.slice(0, 7000);
  autoUpdate(f, H, base, { linhasAuto: LINHAS_AUTO });
  const m = f[0];
  assert.equal(m.max, maxPorTamanho(m.nums!.length, LINHAS_AUTO));
  assert.equal(m.semEfeito, m.max >= Math.min(m.nums!.length, 5));
  const pequeno = parseClg('MEDIA ZERO | 00 | 02 | 01 |  01\r\n')[0];
  pequeno.nums = [7]; pequeno.din = undefined; pequeno.max = 1; pequeno.semEfeito = true;
  assert.equal(compile([pequeno], H).grp.length, 0);
});

import { matrizCobertura, matrizRapida, confereCobertura, fechar } from '../src/engine/fechamento.ts';
import { montarBolao } from '../src/engine/bolao.ts';

test('fechamentos quadra e terno garantem o prometido', () => {
  for (const [v, t] of [[10, 4], [13, 4], [12, 3], [16, 3]] as const) {
    assert.ok(confereCobertura(matrizCobertura(v, 5, t), v, 5, t), `guloso ${v}/${t}`);
    assert.ok(confereCobertura(matrizRapida(v, 5, t), v, 5, t), `rápido ${v}/${t}`);
  }
});

test('fechamento com fixas: toda quina possível dentro das dezenas leva à garantia', () => {
  const fixas = [7, 33], vars = [1, 4, 9, 12, 18, 21, 25, 40, 44, 61, 78];
  const jogos = fechar('quadra', fixas, vars);
  assert.ok(jogos.every((j) => fixas.every((f) => j.includes(f)) && j.length === 5));
  const todas = run(SEM_FILTROS, 0, fixas, vars).jogos;
  for (const s of todas) assert.ok(jogos.some((j) => j.filter((d) => s.includes(d)).length >= 4), s.join(' '));
});

test('bolão: fechamento e depois filtros', () => {
  const H = R.slice(0, 7172), f = parseClg(clgNov), C = compile(f, H);
  const vars = ['L2', 'L3', 'L4'].flatMap((d) => dezenasDinamicas(d as any, H)).slice(0, 18);
  const quina = montarBolao({ fixas: [], variaveis: vars, tipo: 'quina' }, C);
  const quadra = montarBolao({ fixas: [], variaveis: vars, tipo: 'quadra' }, C);
  assert.equal(quina.fechamento, Cnk(18, 5));
  assert.ok(quadra.fechamento < quina.fechamento && quadra.total <= quadra.fechamento);
});

test('ACERTO 5: nenhum jogo igual a uma quina já sorteada passa no corte', () => {
  const f = parseClg(clgDados);
  const a5 = f.find((x) => x.name === 'ACERTO 5');
  assert.ok(a5 && a5.kind === 'ac' && a5.k === 5);
  autoUpdate(f, R, base);
  assert.deepEqual([a5.min, a5.max], [0, 0]);
  const C = compile(f.filter((x) => x.name === 'ACERTO 5'), R);
  const repete = [...R[R.length - 1]].sort((a, b) => a - b), m = toMask(repete);
  assert.equal(falhas(C, repete, m.lo, m.mi, m.hi, 0), 1);
  // um jogo que nunca saiu passa
  let novo: number[] = [];
  for (let a = 1; !novo.length; a++) { const j = [a, a + 11, a + 23, a + 37, a + 42]; if (!R.some((s) => j.every((d) => s.includes(d)))) novo = j; }
  const k = toMask(novo);
  assert.equal(falhas(C, novo, k.lo, k.mi, k.hi, 0), 0);
});
