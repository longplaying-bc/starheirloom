import { test } from 'node:test';
import assert from 'node:assert/strict';
import { iniciarCombate, acoesDeCombate, turnoDeCombate } from '../js/regras/combate.js';
import { novoEstado } from '../js/nucleo/estado.js';
import { personagemTeste, naveTeste, conteudoTeste, rngFixo } from './ajuda.js';

function conteudo() {
  const c = conteudoTeste();
  c.inimigos = {
    capanga: { id: 'capanga', nome: 'Capanga', casco: 3, dano: 2, escudo: 0, intencoes: ['atirar'], recompensa: [{ tipo: 'recurso', recurso: 'creditos', delta: 150 }], negociavel: false },
    brutamontes: { id: 'brutamontes', nome: 'Brutamontes', casco: 50, dano: 20, escudo: 0, intencoes: ['atirar'], recompensa: [], negociavel: false },
    arranhador: { id: 'arranhador', nome: 'Arranhador', casco: 50, dano: 1, escudo: 0, intencoes: ['atirar'], recompensa: [], negociavel: true },
  };
  return c;
}
function estado() {
  const e = novoEstado(1);
  e.personagens.pil = personagemTeste({ id: 'pil', nome: 'Lia' });
  e.personagens.bo = personagemTeste({ id: 'bo', nome: 'Bo' });
  e.personagens.ze = personagemTeste({ id: 'ze', nome: 'Zé', local: 's0' }); // ficou na estação
  e.pilotoId = 'pil'; e.tripulacao = ['bo', 'ze']; e.nave = naveTeste(); e.recursos.creditos = 0; e.recursos.reposicao = 1;
  return e;
}

test('a intenção do inimigo é visível antes da ação', () => {
  const c = iniciarCombate('capanga', conteudo());
  assert.deepEqual(c.intencao, { tipo: 'atirar', valor: 2 });
  assert.equal(c.casco, 3); assert.equal(c.turno, 0);
});
test('vitória quando o casco do inimigo chega a 0 aplica a recompensa', () => {
  const e = estado(); const cont = conteudo(); const comb = iniciarCombate('capanga', cont);
  const r = turnoDeCombate(rngFixo(2), e, cont, comb, { acao: 'atirar', quemId: 'pil' });
  assert.equal(r.fim, 'vitoria');
  assert.equal(e.recursos.creditos, 150);
  assert.equal(e.nave.casco, 8); // inimigo não age depois de derrotado
});
test('inimigo atira depois da ação do jogador', () => {
  const e = estado(); const cont = conteudo(); const comb = iniciarCombate('arranhador', cont);
  const r = turnoDeCombate(rngFixo(-2), e, cont, comb, { acao: 'atirar', quemId: 'pil' });
  assert.equal(r.fim, null);
  assert.equal(e.nave.casco, 7);
  assert.equal(comb.turno, 1);
});
test('derrota destrói a nave e mata quem estava a bordo, mas não quem ficou numa parada', () => {
  const e = estado(); const cont = conteudo(); const comb = iniciarCombate('brutamontes', cont);
  const r = turnoDeCombate(rngFixo(-2), e, cont, comb, { acao: 'atirar', quemId: 'pil' });
  assert.equal(r.fim, 'derrota');
  assert.equal(e.nave, null);
  assert.ok(e.personagens.pil.morte); assert.ok(e.personagens.bo.morte);
  assert.equal(e.personagens.ze.morte, null);
});
test('dano pode ferir tripulante', () => {
  const e = estado(); const cont = conteudo(); const comb = iniciarCombate('arranhador', cont);
  turnoDeCombate(rngFixo(-2, 0.01), e, cont, comb, { acao: 'atirar', quemId: 'pil' });
  assert.ok(e.personagens.pil.ferido || e.personagens.bo.ferido);
});
test('fugir com sucesso encerra o combate', () => {
  const e = estado(); const cont = conteudo(); const comb = iniciarCombate('brutamontes', cont);
  const r = turnoDeCombate(rngFixo(2), e, cont, comb, { acao: 'fugir', quemId: 'pil' });
  assert.equal(r.fim, 'fuga'); assert.equal(e.nave.casco, 8);
});
test('negociar indisponível tem motivo legível', () => {
  const acoes = acoesDeCombate(estado(), conteudo(), iniciarCombate('capanga', conteudo()));
  const neg = acoes.find((a) => a.id === 'negociar');
  assert.equal(neg.disponivel, false);
  assert.match(neg.motivo, /conversa/);
});
test('negociar disponível com inimigo negociável', () => {
  const acoes = acoesDeCombate(estado(), conteudo(), iniciarCombate('arranhador', conteudo()));
  assert.equal(acoes.find((a) => a.id === 'negociar').disponivel, true);
});
test('reparar gasta reposição; sem reposição fica indisponível', () => {
  const e = estado(); const cont = conteudo(); const comb = iniciarCombate('arranhador', cont); e.nave.casco = 4;
  turnoDeCombate(rngFixo(2), e, cont, comb, { acao: 'reparar', quemId: 'pil' });
  assert.equal(e.recursos.reposicao, 0);
  assert.equal(e.nave.casco, 5); // +2, depois -1 do tiro
  assert.equal(acoesDeCombate(e, cont, comb).find((a) => a.id === 'reparar').disponivel, false);
});
