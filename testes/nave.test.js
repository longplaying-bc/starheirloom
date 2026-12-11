import { test } from 'node:test';
import assert from 'node:assert/strict';
import { valorNave, quebrarPeca, reparar, instalarPeca, consertarPeca } from '../js/regras/nave.js';
import { criarAleatorio } from '../js/nucleo/aleatorio.js';
import { conteudoTeste, naveTeste } from './ajuda.js';

test('valorNave soma peças instaladas', () => {
  const n = naveTeste({ encaixes: { ...naveTeste().encaixes, escudo: { peca: 'escudo_basico', quebrada: false } } });
  assert.deepEqual(valorNave(n, conteudoTeste()), { dano: 3, escudo: 1, motor: 1, vagas: 4, carga: 10, cascoMax: 8, combustivelMax: 8 });
});
test('peça quebrada não conta em valorNave', () => {
  const n = naveTeste(); n.encaixes.arma1.quebrada = true;
  assert.equal(valorNave(n, conteudoTeste()).dano, 0);
});
test('quebrarPeca quebra uma peça instalada e devolve o nome', () => {
  const n = naveTeste();
  assert.equal(quebrarPeca(criarAleatorio(1), n, conteudoTeste()), 'Canhão Velho');
  assert.equal(n.encaixes.arma1.quebrada, true);
  assert.equal(quebrarPeca(criarAleatorio(1), n, conteudoTeste()), null);
});
test('reparar não passa do máximo', () => {
  const n = naveTeste({ casco: 5 }); reparar(n, 10, conteudoTeste()); assert.equal(n.casco, 8);
});
test('consertarPeca conserta', () => {
  const n = naveTeste(); n.encaixes.arma1.quebrada = true; consertarPeca(n, 'arma1'); assert.equal(n.encaixes.arma1.quebrada, false);
});
test('instalarPeca manda a antiga para o porão', () => {
  const n = naveTeste({ porao: ['canhao_velho'] });
  n.encaixes.arma1 = { peca: 'mira_laser', quebrada: false }; // situação estranha, mas testa a troca
  instalarPeca(n, conteudoTeste(), 'canhao_velho', 'arma1');
  assert.deepEqual(n.encaixes.arma1, { peca: 'canhao_velho', quebrada: false });
  assert.deepEqual(n.porao, ['mira_laser']);
});
test('instalarPeca recusa encaixe errado', () => {
  assert.throws(() => instalarPeca(naveTeste(), conteudoTeste(), 'canhao_velho', 'motor'), /não encaixa/);
});
