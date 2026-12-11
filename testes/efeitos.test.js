import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lerEfeito } from '../js/conteudo/efeitos.js';

const casos = [
  ['créditos -300', { tipo: 'recurso', recurso: 'creditos', delta: -300 }],
  ['combustível +2', { tipo: 'recurso', recurso: 'combustivel', delta: 2 }],
  ['casco -1', { tipo: 'recurso', recurso: 'casco', delta: -1 }],
  ['{tripulante} lealdade +2', { tipo: 'atributo', quem: 'tripulante', campo: 'lealdade', delta: 2 }],
  ['{piloto} Lábia +1', { tipo: 'atributo', quem: 'piloto', campo: 'labia', delta: 1 }],
  ['{tripulante} ganha traço "Ressentido"', { tipo: 'traco', quem: 'tripulante', traco: 'ressentido', ganhar: true }],
  ['{alvo} perde traço "Covarde"', { tipo: 'traco', quem: 'alvo', traco: 'covarde', ganhar: false }],
  ['{tripulante} ferido', { tipo: 'ferir', quem: 'tripulante' }],
  ['{piloto} morre', { tipo: 'morrer', quem: 'piloto' }],
  ['relação {piloto} {tripulante} +2', { tipo: 'relacao', a: 'piloto', b: 'tripulante', delta: 2 }],
  ['romance {piloto} {tripulante}', { tipo: 'romance', a: 'piloto', b: 'tripulante' }],
  ['casamento {piloto} {tripulante}', { tipo: 'casamento', a: 'piloto', b: 'tripulante' }],
  ['lembrar: dívida paga', { tipo: 'memoria', chave: 'divida_paga', lembrar: true }],
  ['esquecer: divida_ativa', { tipo: 'memoria', chave: 'divida_ativa', lembrar: false }],
  ['pista', { tipo: 'pista' }],
  ['crônica: Pagou a dívida de um contrabandista.', { tipo: 'cronica', texto: 'Pagou a dívida de um contrabandista.' }],
  ['recrutar', { tipo: 'recrutar' }],
  ['recrutar com traço Artilheira', { tipo: 'recrutar', traco: 'artilheira' }],
  ['ganhar peça Canhão Velho', { tipo: 'ganharPeca', peca: 'canhao_velho' }],
  ['quebrar peça aleatória', { tipo: 'quebrarPeca' }],
  ['tempo +2 meses', { tipo: 'tempo', semanas: 8 }],
  ['tempo +1 semana', { tipo: 'tempo', semanas: 1 }],
  ['→ combate: capanga', { tipo: 'irCombate', id: 'capanga' }],
  ['-> evento: divida_cobrada', { tipo: 'irEvento', id: 'divida_cobrada' }],
];
for (const [frase, esperado] of casos) {
  test(`efeito: ${frase}`, () => assert.deepEqual(lerEfeito(frase), esperado));
}
test('frase desconhecida devolve erro em português', () =>
  assert.match(lerEfeito('dançar muito').erro, /não entendi/i));
