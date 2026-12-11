import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lerCondicao, avaliar } from '../js/conteudo/condicoes.js';
import { novoEstado } from '../js/nucleo/estado.js';
import { personagemTeste } from './ajuda.js';

const casos = [
  ['tripulante com traço Ex-Contrabandista ou Apostador', { tipo: 'tripulanteTraco', tracos: ['ex_contrabandista', 'apostador'] }],
  ['piloto com traço Imprudente', { tipo: 'pilotoTraco', tracos: ['imprudente'] }],
  ['piloto idade > 50', { tipo: 'idade', quem: 'piloto', op: '>', valor: 50 }],
  ['tripulante idade <= 30', { tipo: 'idade', quem: 'tripulante', op: '<=', valor: 30 }],
  ['créditos >= 100', { tipo: 'recurso', recurso: 'creditos', op: '>=', valor: 100 }],
  ['casco < 3', { tipo: 'recurso', recurso: 'casco', op: '<', valor: 3 }],
  ['tripulação >= 3', { tipo: 'tamanhoTripulacao', op: '>=', valor: 3 }],
  ['lembra divida_paga', { tipo: 'memoria', chave: 'divida_paga', negar: false }],
  ['não lembra divida paga', { tipo: 'memoria', chave: 'divida_paga', negar: true }],
  ['pistas >= 2', { tipo: 'pistas', op: '>=', valor: 2 }],
  ['tem peça Reator Instável', { tipo: 'peca', peca: 'reator_instavel' }],
  ['piloto em romance', { tipo: 'romance' }],
  ['tripulante em romance', { tipo: 'tripulanteRomance' }],
];
for (const [frase, esperado] of casos) {
  test(`condição: ${frase}`, () => assert.deepEqual(lerCondicao(frase), esperado));
}

test('condição desconhecida devolve erro em português', () =>
  assert.match(lerCondicao('quando chover').erro, /não entendi/i));

function estadoCom({ tripulacao = [], piloto = personagemTeste({ id: 'pil' }), recursos = {}, memorias = {} } = {}) {
  const e = novoEstado(1);
  e.pilotoId = piloto.id; e.personagens[piloto.id] = piloto;
  for (const t of tripulacao) { e.personagens[t.id] = t; e.tripulacao.push(t.id); }
  Object.assign(e.recursos, recursos); e.memorias = memorias;
  return e;
}

test('tripulante com traço liga quem tem o traço', () => {
  const estado = estadoCom({ tripulacao: [personagemTeste({ id: 'b' }), personagemTeste({ id: 'k', tracos: ['apostador'] })] });
  const r = avaliar(lerCondicao('tripulante com traço Ex-Contrabandista ou Apostador'), { estado, ligacoes: {} });
  assert.deepEqual(r, { ok: true, ligacoes: { tripulante: 'k' } });
});
test('tripulante morto não conta', () => {
  const estado = estadoCom({ tripulacao: [personagemTeste({ id: 'k', tracos: ['apostador'], morte: { ano: 1, mes: 1, causa: 'x' } })] });
  assert.equal(avaliar(lerCondicao('tripulante com traço Apostador'), { estado, ligacoes: {} }).ok, false);
});
test('não lembra X é verdadeiro sem a memória', () =>
  assert.equal(avaliar(lerCondicao('não lembra divida_paga'), { estado: novoEstado(1), ligacoes: {} }).ok, true));
test('créditos >= 100 compara recursos', () => {
  assert.equal(avaliar(lerCondicao('créditos >= 100'), { estado: estadoCom({ recursos: { creditos: 100 } }), ligacoes: {} }).ok, true);
  assert.equal(avaliar(lerCondicao('créditos >= 100'), { estado: estadoCom({ recursos: { creditos: 99 } }), ligacoes: {} }).ok, false);
});
test('idade do piloto usa a data atual', () => {
  const e = estadoCom({ piloto: personagemTeste({ id: 'pil', nascimento: { ano: 3040, mes: 1 } }) });
  assert.equal(avaliar(lerCondicao('piloto idade > 50'), { estado: e, ligacoes: {} }).ok, true);
});

test('tripulante em romance liga o par do piloto', () => {
  const estado = estadoCom({ piloto: personagemTeste({ id: 'pil', estados: { k: 'romance' } }),
    tripulacao: [personagemTeste({ id: 'b' }), personagemTeste({ id: 'k', estados: { pil: 'romance' } })] });
  assert.deepEqual(avaliar(lerCondicao('tripulante em romance'), { estado, ligacoes: {} }), { ok: true, ligacoes: { tripulante: 'k' } });
});
