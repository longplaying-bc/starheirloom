import { test } from 'node:test';
import assert from 'node:assert/strict';
import { criarAleatorio, restaurarAleatorio } from '../js/nucleo/aleatorio.js';
import { chave } from '../js/nucleo/chave.js';

test('mesma semente, mesma sequência', () => {
  const a = criarAleatorio(42), b = criarAleatorio(42);
  assert.deepEqual([a.proximo(), a.proximo()], [b.proximo(), b.proximo()]);
});
test('restaurar continua de onde parou', () => {
  const a = criarAleatorio(7); a.proximo();
  const b = restaurarAleatorio(a.estado());
  assert.equal(a.proximo(), b.proximo());
});
test('inteiro é inclusivo e dentro do intervalo', () => {
  const a = criarAleatorio(1); const vistos = new Set();
  for (let i = 0; i < 500; i++) { const n = a.inteiro(1, 3); assert.ok(n >= 1 && n <= 3); vistos.add(n); }
  assert.equal(vistos.size, 3);
});
test('embaralhar não altera a lista original', () => {
  const l = [1, 2, 3, 4]; const e = criarAleatorio(3).embaralhar(l);
  assert.deepEqual(l, [1, 2, 3, 4]); assert.deepEqual([...e].sort(), [1, 2, 3, 4]);
});
test('chave normaliza', () => {
  assert.equal(chave('Ex-Contrabandista'), 'ex_contrabandista');
  assert.equal(chave('cicatriz-de-batalha'), chave('Cicatriz de Batalha'));
  assert.equal(chave('  Cicatriz de Batalha '), 'cicatriz_de_batalha');
  assert.equal(chave('Lábia'), 'labia');
});
