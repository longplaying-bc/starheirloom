import { test } from 'node:test';
import assert from 'node:assert/strict';
import { criarPersonagem, idade, envelhecer, gerarFilho } from '../js/regras/personagens.js';
import { ajustarRelacao, relacao } from '../js/regras/relacoes.js';
import { criarAleatorio } from '../js/nucleo/aleatorio.js';
import { novoEstado } from '../js/nucleo/estado.js';
import { personagemTeste, conteudoTeste } from './ajuda.js';

const data = { ano: 3100, mes: 1, semana: 0 };

test('criarPersonagem tem idade pedida, atributos 1–5 e 2–3 traços conhecidos', () => {
  const c = conteudoTeste(); const rng = criarAleatorio(3);
  for (let i = 0; i < 30; i++) {
    const p = criarPersonagem(rng, c, { idade: 22 }, data);
    assert.equal(idade(p, data), 22);
    for (const v of Object.values(p.atributos)) assert.ok(v >= 1 && v <= 5);
    assert.ok(p.tracos.length >= 2 && p.tracos.length <= 3);
    for (const t of p.tracos) assert.ok(c.tracos[t]);
    assert.ok(c.nomes.pessoas.includes(p.nome));
  }
});
test('criarPersonagem respeita traços informados', () => {
  const p = criarPersonagem(criarAleatorio(1), conteudoTeste(), { idade: 30, tracos: ['covarde'] }, data);
  assert.deepEqual(p.tracos, ['covarde']);
});

function estadoBordo(pessoas) {
  const e = novoEstado(1); e.data = { ...data };
  e.pilotoId = pessoas[0].id;
  for (const p of pessoas) e.personagens[p.id] = p;
  e.tripulacao = pessoas.slice(1).map((p) => p.id);
  return e;
}

test('ninguém morre de velhice antes dos 50', () => {
  const e = estadoBordo([personagemTeste({ id: 'a', nascimento: { ano: 3070, mes: 1 } })]);
  envelhecer(criarAleatorio(5), e, conteudoTeste(), 4 * 12 * 15); // 15 anos → chega a 45
  assert.equal(e.personagens.a.morte, null);
});
test('idosos acabam morrendo de velhice', () => {
  const e = estadoBordo([personagemTeste({ id: 'a', nascimento: { ano: 3020, mes: 1 } })]);
  envelhecer(criarAleatorio(5), e, conteudoTeste(), 4 * 12 * 40);
  assert.equal(e.personagens.a.morte.causa, 'velhice');
});
test('envelhecer avança semanas, meses e anos', () => {
  const e = estadoBordo([personagemTeste({ id: 'a' })]);
  envelhecer(criarAleatorio(1), e, conteudoTeste(), 4 * 13 + 2);
  assert.deepEqual(e.data, { ano: 3101, mes: 2, semana: 2 });
});
test('relações opostas pioram com o tempo', () => {
  const e = estadoBordo([personagemTeste({ id: 'a', tracos: ['imprudente'] }), personagemTeste({ id: 'b', tracos: ['covarde'] })]);
  envelhecer(criarAleatorio(1), e, conteudoTeste(), 12);
  assert.equal(relacao(e, 'a', 'b'), -3);
});
test('relação é simétrica e limitada a -10..10', () => {
  const e = estadoBordo([personagemTeste({ id: 'a' }), personagemTeste({ id: 'b' })]);
  ajustarRelacao(e, 'a', 'b', 25);
  assert.equal(relacao(e, 'b', 'a'), 10);
});
test('filho só herda traços herdáveis', () => {
  const c = conteudoTeste(); const rng = criarAleatorio(9);
  const mae = personagemTeste({ id: 'm', tracos: ['maldito', 'artilheira'] }), pai = personagemTeste({ id: 'p', tracos: ['covarde'] });
  for (let i = 0; i < 200; i++) assert.ok(!gerarFilho(rng, c, mae, pai, data).tracos.includes('maldito'));
});
test('filho nasce com idade 0, pais e atributos perto da média', () => {
  const c = conteudoTeste();
  const mae = personagemTeste({ id: 'm', atributos: { pilotagem: 5, combate: 5, tecnica: 5, labia: 5, ciencia: 5, vigor: 5 } });
  const pai = personagemTeste({ id: 'p', atributos: { pilotagem: 1, combate: 1, tecnica: 1, labia: 1, ciencia: 1, vigor: 1 } });
  const f = gerarFilho(criarAleatorio(2), c, mae, pai, data);
  assert.equal(idade(f, data), 0); assert.deepEqual(f.pais, ['m', 'p']);
  assert.ok(mae.filhos.includes(f.id) && pai.filhos.includes(f.id));
  for (const v of Object.values(f.atributos)) assert.ok(v >= 2 && v <= 4);
});
test('casal casado a bordo acaba tendo filho', () => {
  const a = personagemTeste({ id: 'a', nascimento: { ano: 3075, mes: 1 }, estados: { b: 'casados' } });
  const b = personagemTeste({ id: 'b', nascimento: { ano: 3075, mes: 1 }, estados: { a: 'casados' } });
  const e = estadoBordo([a, b]);
  envelhecer(criarAleatorio(4), e, conteudoTeste(), 4 * 12 * 10);
  assert.ok(a.filhos.length >= 1);
  assert.equal(e.personagens[a.filhos[0]].local, 'nave');
});
