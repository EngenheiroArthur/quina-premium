import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { consultar, painel } from '../src/studies/painel.ts';
import { ACASO, fechamentos, fechouNoUltimo, recordes, retorno } from '../src/studies/ciclos.ts';

const H = (JSON.parse(readFileSync(new URL('../data/resultados.json', import.meta.url), 'utf8')) as Array<{ dezenas: number[] }>).map((r) => r.dezenas);

test('a dezena que fechou o ciclo no último concurso é a que faltava no concurso anterior', () => {
  let viuDezenas = 0, viuInverso = 0, viuAusentes = 0;
  for (let n = H.length - 400; n <= H.length; n++) {
    const antes = painel(H.slice(0, n - 1)), agora = painel(H.slice(0, n)), f = fechouNoUltimo(H.slice(0, n));
    if (agora.ciclo.fechouAgora) { assert.deepEqual(f.dezenas, antes.ciclo.faltam); viuDezenas++; } else assert.deepEqual(f.dezenas, []);
    if (agora.cicloAusentes.fechouAgora) { assert.deepEqual(f.ausentes, antes.cicloAusentes.faltam); viuAusentes++; } else assert.deepEqual(f.ausentes, []);
    if (f.inverso.length) { assert.deepEqual(f.inverso, antes.cicloInverso.faltam); viuInverso++; }
  }
  assert.ok(viuDezenas > 0 && viuInverso > 0 && viuAusentes > 0);
});

test('retorno: medido no histórico, perto do acaso (6,25% e 12,1%) no ciclo das dezenas', () => {
  const r = retorno(H, 'dezenas');
  assert.equal(r.casos, fechamentos(H, 'dezenas').filter(([i]) => i + 2 < H.length).reduce((s, [, f]) => s + f.length, 0));
  assert.ok(r.seguinte >= 0 && r.seguinte <= r.ate2 && r.ate2 <= 100);
  const a = retorno(H, 'ausentes');
  assert.ok(Math.abs(a.seguinte - ACASO.seguinte) < 1 && Math.abs(a.ate2 - ACASO.ate2) < 1.5);
});

test('recordes: cada combinação está acima do próprio recorde e confere com a consulta direta', () => {
  for (const k of [2, 3, 4]) {
    const r = recordes(H, k, [5, 10, 53]);
    assert.ok(r.itens.length > 0, `k=${k}`);
    for (const it of r.itens) {
      const c = consultar(H, it.dezenas);
      assert.equal(c.atraso, it.atraso);
      assert.equal(c.vezes, it.vezes);
      assert.ok(it.atraso > it.recorde && it.vezes >= 3);
    }
    for (let i = 1; i < r.itens.length; i++) assert.ok(r.itens[i - 1].daEscolha >= r.itens[i].daEscolha);
  }
});
