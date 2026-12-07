import { test } from 'node:test';
import assert from 'node:assert/strict';
import { situacao, novoRegistro, dataBrasilia } from '../src/results/situacao.ts';

const prox = { concurso: 7180, data: '07/12/2026', estimativa: 0 };

test('situação: até 21h30 do dia do sorteio é espera normal (sem aviso)', () => {
  assert.equal(situacao(7179, prox, null, new Date('2026-12-07T19:00:00Z')).estado, 'em-dia'); // 16h Brasília
  const s = situacao(7179, prox, null, new Date('2026-12-08T00:20:00Z')); // 21h20 Brasília
  assert.equal(s.estado, 'em-dia');
  assert.equal(s.esperando?.concurso, 7180);
});

test('situação: depois das 21h30, CAIXA sem publicar = aguardando desde 20h', () => {
  const reg = { ultimaConsulta: '2026-12-08T00:35:00Z', ultimoOficial: 7179, pendente: null };
  const s = situacao(7179, prox, reg, new Date('2026-12-08T00:40:00Z'));
  assert.equal(s.estado, 'aguardando');
  assert.equal(s.desde, dataBrasilia('07/12/2026', 20)!.toISOString());
  assert.match(s.motivo, /CAIXA ainda não publicou/);
});

test('situação: fonte de conferência fora do ar vira pendente com motivo e desde mantido', () => {
  const r1 = novoRegistro(null, [{ concurso: 7180, motivo: 'conferência indisponível: fonte2: 404 | fonte3: 404' }], 7180, new Date('2026-12-08T00:30:00Z'));
  const r2 = novoRegistro(r1, [{ concurso: 7180, motivo: 'conferência indisponível: fonte2: 404 | fonte3: 500' }], 7180, new Date('2026-12-08T01:30:00Z'));
  assert.equal(r2.pendente?.desde, '2026-12-08T00:30:00.000Z');
  const s = situacao(7179, prox, r2, new Date('2026-12-08T01:31:00Z'));
  assert.equal(s.estado, 'pendente');
  assert.equal(s.esperando?.concurso, 7180);
  assert.match(s.motivo, /nenhuma fonte de conferência confirmou/);
  // entrou: some o aviso
  const r3 = novoRegistro(r2, [], 7180, new Date('2026-12-08T02:30:00Z'));
  assert.equal(r3.pendente, null);
  assert.equal(situacao(7180, { ...prox, concurso: 7181, data: '08/12/2026' }, r3, new Date('2026-12-08T02:31:00Z')).estado, 'em-dia');
});
