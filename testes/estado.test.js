import { test } from 'node:test';
import assert from 'node:assert/strict';
import { novoEstado, salvar, carregar, exportar, importar, limparReferencias, CHAVE_SAVE } from '../js/nucleo/estado.js';
import { mapaFalso, personagemTeste } from './ajuda.js';

const conteudoVazio = { tracos: {}, pecas: {}, eventos: {} };

test('chave do save é herdeiros.save.v1', () => assert.equal(CHAVE_SAVE, 'herdeiros.save.v1'));
test('salvar e carregar devolvem o mesmo estado', () => {
  const mem = mapaFalso(); const e = novoEstado(5);
  salvar(e, mem); assert.deepEqual(carregar(mem), e);
});
test('sem save, carregar devolve null', () => assert.equal(carregar(mapaFalso()), null));
test('save corrompido devolve null em vez de quebrar', () => {
  const mem = mapaFalso(); mem.setItem(CHAVE_SAVE, '{quebrado'); assert.equal(carregar(mem), null);
});
test('exportar e importar ida e volta', () => {
  const e = novoEstado(9); assert.deepEqual(importar(exportar(e), conteudoVazio), e);
});
test('importar texto inválido lança erro em português', () =>
  assert.throws(() => importar('lixo', conteudoVazio), /save inválido/i));
test('traço removido do conteúdo é descartado com aviso', () => {
  const e = novoEstado(1);
  e.personagens.p1 = personagemTeste({ tracos: ['artilheira', 'traco_apagado'] });
  const avisos = limparReferencias(e, { tracos: { artilheira: {} }, pecas: {}, eventos: {} });
  assert.deepEqual(e.personagens.p1.tracos, ['artilheira']);
  assert.match(avisos[0], /traco_apagado/);
});
test('peça removida do conteúdo some do encaixe e do porão', () => {
  const e = novoEstado(1);
  e.nave = { encaixes: { arma1: { peca: 'canhao_velho', quebrada: false }, arma2: { peca: 'sumida', quebrada: false } }, porao: ['sumida', 'canhao_velho'] };
  limparReferencias(e, { tracos: {}, pecas: { canhao_velho: {} }, eventos: {} });
  assert.equal(e.nave.encaixes.arma2, null);
  assert.deepEqual(e.nave.porao, ['canhao_velho']);
});
