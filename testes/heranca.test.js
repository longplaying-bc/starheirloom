import { test } from 'node:test';
import assert from 'node:assert/strict';
import { vidaTerminou, escreverCronica, herdeirosPossiveis, passarHeranca, encerrarDinastia } from '../js/regras/heranca.js';
import { envelhecer } from '../js/regras/personagens.js';
import { fazerTeste } from '../js/regras/testes.js';
import { criarAleatorio } from '../js/nucleo/aleatorio.js';
import { novoEstado } from '../js/nucleo/estado.js';
import { personagemTeste, naveTeste, conteudoTeste, rngFixo } from './ajuda.js';

function estado() {
  const e = novoEstado(1); e.data = { ano: 3130, mes: 6, semana: 0 };
  e.dinastia.nome = 'Vorn';
  e.personagens.lia = personagemTeste({ id: 'lia', nome: 'Lia', nascimento: { ano: 3080, mes: 1 }, morte: { ano: 3130, mes: 6, causa: 'tempestade iônica' }, filhos: ['tia'] });
  e.personagens.tia = personagemTeste({ id: 'tia', nome: 'Tia', nascimento: { ano: 3122, mes: 1 }, pais: ['lia', 'bo'] });
  e.personagens.bo = personagemTeste({ id: 'bo', nome: 'Bo', lealdade: 6, relacoes: { tia: 5 } });
  e.personagens.ka = personagemTeste({ id: 'ka', nome: 'Kara', lealdade: 2 });
  e.pilotoId = 'lia'; e.tripulacao = ['bo', 'ka']; e.nave = naveTeste();
  e.recursos = { creditos: 401, combustivel: 3, suprimentos: 5, reposicao: 1, carga: 5 };
  e.memorias = { divida_paga: { desde: { ano: 3110, mes: 1 } } };
  e.mundo.pistas = [{ indice: 0, encontrada: true }, { indice: 1, encontrada: false }, { indice: 2, encontrada: false }];
  e.mundo.paradas.s0 = { id: 's0', nome: 'Porto', tipo: 'estacao', x: 0, y: 0, ligacoes: [] };
  e.posicao = 's0';
  e.registroVida = [
    { data: { ano: 3110, mes: 1 }, texto: 'Pagou a dívida de um contrabandista.', cronica: true },
    { data: { ano: 3112, mes: 1 }, texto: 'Chegou pela primeira vez a Porto.' },
    { data: { ano: 3115, mes: 1 }, texto: 'Lia e Bo se casaram.' },
  ];
  return e;
}

test('vidaTerminou quando o piloto morre', () => {
  assert.equal(vidaTerminou(estado()), true);
  const e = estado(); e.personagens.lia.morte = null; assert.equal(vidaTerminou(e), false);
});
test('crônica cita idade, marcos, causa da morte e pistas restantes', () => {
  const t = escreverCronica(estado());
  assert.match(t, /^Lia Vorn, 50 anos\./);
  assert.match(t, /Pagou a dívida de um contrabandista\./);
  assert.match(t, /tempestade iônica/);
  assert.match(t, /a 2 pistas do tesouro/);
});
test('herdeiros: filhos de qualquer idade e tripulantes leais', () => {
  assert.deepEqual(herdeirosPossiveis(estado()), [
    { id: 'tia', tipo: 'filho', menor: true },
    { id: 'bo', tipo: 'tripulante', menor: false },
  ]);
});
test('herança mantém pistas e memórias e passa 25% dos créditos e metade da carga', () => {
  const e = estado();
  passarHeranca(criarAleatorio(1), e, conteudoTeste(), 'bo');
  assert.equal(e.pilotoId, 'bo');
  assert.equal(e.recursos.creditos, 100);
  assert.equal(e.recursos.carga, 2);
  assert.ok(e.memorias.divida_paga);
  assert.equal(e.mundo.pistas[0].encontrada, true);
  assert.equal(e.dinastia.geracao, 2);
  assert.equal(e.dinastia.cronicas.length, 1);
  assert.equal(e.dinastia.cronicas[0].personagemId, 'lia');
  assert.ok(!e.tripulacao.includes('bo'));
  assert.equal(e.registroVida.length, 1);
});
test('tripulante com lealdade baixa vai embora', () => {
  const e = estado();
  passarHeranca(criarAleatorio(1), e, conteudoTeste(), 'bo');
  assert.ok(!e.tripulacao.includes('ka'));
  assert.equal(e.personagens.ka.local, 's0');
});
test('nave destruída: herdeiro recebe nave velha', () => {
  const e = estado(); e.nave = null; e.personagens.bo.local = 's0';
  passarHeranca(criarAleatorio(1), e, conteudoTeste(), 'bo');
  assert.equal(e.nave.casco, 5); assert.equal(e.nave.cascoMax, 8);
  assert.equal(Object.values(e.nave.encaixes).filter(Boolean).length, 1);
  assert.equal(e.personagens.bo.local, 'nave');
});
test('herdeiro menor tem regência e -1 nos testes até os 16', () => {
  const e = estado();
  passarHeranca(criarAleatorio(1), e, conteudoTeste(), 'tia');
  assert.equal(e.memorias.regencia.sobre, 'bo');
  const r = fazerTeste(rngFixo(0), e, conteudoTeste(), { quemId: 'tia', atributo: 'combate', dificuldade: 1, acao: 'atirar' });
  assert.deepEqual(r.modificadores, [{ fonte: 'Tia (jovem demais)', valor: -1 }]);
  envelhecer(criarAleatorio(1), e, conteudoTeste(), 4 * 12 * 9);
  assert.equal(e.memorias.regencia, undefined);
});
test('sem herdeiro, a dinastia termina com crônica final', () => {
  const e = estado();
  e.personagens.tia.morte = { ano: 3130, mes: 1, causa: 'x' }; e.personagens.bo.morte = { ano: 3130, mes: 1, causa: 'x' };
  assert.deepEqual(herdeirosPossiveis(e), []);
  encerrarDinastia(e, 'sem_herdeiro');
  assert.equal(e.dinastia.terminada, true);
  assert.match(e.dinastia.final, /Vorn/);
  assert.equal(e.dinastia.cronicas.length, 1);
});
test('tesouro encerra a dinastia com o piloto vivo na crônica', () => {
  const e = estado(); e.personagens.lia.morte = null; e.dinastia.tesouroEncontrado = true;
  encerrarDinastia(e, 'tesouro');
  assert.match(e.dinastia.final, /tesouro/);
  assert.match(e.dinastia.cronicas[0].texto, /encontrou o tesouro/i);
});
