import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fazerTeste, preverChance } from '../js/regras/testes.js';
import { novoEstado } from '../js/nucleo/estado.js';
import { personagemTeste, conteudoTeste, naveTeste, rngFixo } from './ajuda.js';

function estadoComKara(over = {}) {
  const e = novoEstado(1);
  e.personagens.kara = personagemTeste({ id: 'kara', nome: 'Kara', tracos: ['artilheira'], ...over });
  e.pilotoId = 'kara'; e.nave = naveTeste();
  return e;
}
const p = { quemId: 'kara', atributo: 'combate', dificuldade: 4, acao: 'atirar' };

test('modificadores aparecem nomeados', () => {
  const r = fazerTeste(rngFixo(0), estadoComKara(), conteudoTeste(), p);
  assert.deepEqual(r.modificadores, [{ fonte: 'Kara (Artilheira)', valor: 1 }]);
  assert.equal(r.total, 4); assert.equal(r.rolagem, 0); assert.equal(r.sucesso, true);
});
test('bônus de traço com outra ação não conta', () => {
  const r = fazerTeste(rngFixo(0), estadoComKara(), conteudoTeste(), { ...p, acao: 'reparar' });
  assert.deepEqual(r.modificadores, []); assert.equal(r.sucesso, false);
});
test('peça instalada também dá bônus', () => {
  const e = estadoComKara(); e.nave.encaixes.util1 = { peca: 'mira_laser', quebrada: false };
  const r = fazerTeste(rngFixo(0), e, conteudoTeste(), p);
  assert.deepEqual(r.modificadores, [{ fonte: 'Kara (Artilheira)', valor: 1 }, { fonte: 'Mira Laser', valor: 1 }]);
});
test('ferido tem -2', () => {
  const r = fazerTeste(rngFixo(0), estadoComKara({ ferido: true }), conteudoTeste(), p);
  assert.deepEqual(r.modificadores.at(-1), { fonte: 'Kara (ferido)', valor: -2 });
});
test('chance prevista de 3 contra 4 é 40%', () => {
  const e = estadoComKara({ tracos: [] });
  assert.equal(preverChance(e, conteudoTeste(), p).chance, 0.4);
});
