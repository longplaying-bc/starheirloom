import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gerarMundo, encontrarPista, iniciarDinastia, distanciaParadas } from '../js/regras/mundo.js';
import { criarAleatorio } from '../js/nucleo/aleatorio.js';
import { salvar, carregar } from '../js/nucleo/estado.js';
import { conteudoTeste, mapaFalso } from './ajuda.js';

function conteudoMundo() {
  const c = conteudoTeste();
  c.lugares = {
    estacao: { id: 'estacao', nome: 'Estação', tipo: 'estacao', acoes: ['comerciar'], nomes: ['Porto Kessa', 'Anel de Vidro'] },
    planeta: { id: 'planeta', nome: 'Planeta', tipo: 'planeta', acoes: ['explorar'], nomes: ['Varda'] },
  };
  return c;
}

test('mesma semente gera mundo idêntico', () => {
  assert.deepEqual(gerarMundo(criarAleatorio(11), conteudoMundo()), gerarMundo(criarAleatorio(11), conteudoMundo()));
});
test('15 paradas, todas alcançáveis a partir do início', () => {
  for (let s = 1; s <= 20; s++) {
    const m = gerarMundo(criarAleatorio(s), conteudoMundo());
    const ids = Object.keys(m.paradas);
    assert.equal(ids.length, 15);
    const vistos = new Set([m.inicio]); const fila = [m.inicio];
    while (fila.length) for (const v of m.paradas[fila.shift()].ligacoes) if (!vistos.has(v)) { vistos.add(v); fila.push(v); }
    assert.equal(vistos.size, 15);
  }
});
test('ligações são de mão dupla', () => {
  const m = gerarMundo(criarAleatorio(3), conteudoMundo());
  for (const p of Object.values(m.paradas)) for (const l of p.ligacoes) assert.ok(m.paradas[l].ligacoes.includes(p.id));
});
test('3 pistas em paradas distintas, nenhuma no tesouro nem no início', () => {
  for (let s = 1; s <= 20; s++) {
    const m = gerarMundo(criarAleatorio(s), conteudoMundo());
    const lugares = m.pistas.map((p) => p.paradaId);
    assert.equal(new Set(lugares).size, 3);
    assert.ok(!lugares.includes(m.tesouro.paradaId));
    assert.ok(!lugares.includes(m.inicio));
    for (const p of m.pistas) assert.equal(m.paradas[p.paradaId].pistaIndice, p.indice);
  }
});
test('encontrar as 3 pistas deixa no máximo 3 paradas possíveis, incluindo o tesouro', () => {
  for (let s = 1; s <= 20; s++) {
    const m = gerarMundo(criarAleatorio(s), conteudoMundo());
    for (const p of m.pistas) encontrarPista(m, p.indice);
    const restantes = Object.values(m.paradas).filter((p) => !p.descartada);
    assert.ok(restantes.length <= 3, `semente ${s}: ${restantes.length}`);
    assert.ok(restantes.some((p) => p.id === m.tesouro.paradaId));
  }
});
test('cada pista encolhe a região', () => {
  const m = gerarMundo(criarAleatorio(5), conteudoMundo());
  const contar = () => Object.values(m.paradas).filter((p) => !p.descartada).length;
  const antes = contar(); encontrarPista(m, 0); const depois1 = contar(); encontrarPista(m, 1); const depois2 = contar();
  assert.ok(antes >= depois1 && depois1 >= depois2);
  assert.equal(antes, 15);
});
test('iniciarDinastia monta um estado jogável que sobrevive ao save', () => {
  const e = iniciarDinastia(42, conteudoMundo(), 'Vorn');
  const piloto = e.personagens[e.pilotoId];
  const anos = e.data.ano - piloto.nascimento.ano;
  assert.ok(anos >= 20 && anos <= 25);
  assert.equal(e.tripulacao.length, 1);
  assert.deepEqual(e.recursos, { creditos: 300, combustivel: 6, suprimentos: 10, reposicao: 3, carga: 0 });
  assert.equal(e.posicao, e.mundo.inicio);
  assert.equal(e.mundo.paradas[e.posicao].visitada, true);
  assert.equal(e.dinastia.nome, 'Vorn');
  assert.equal(Object.values(e.nave.encaixes).filter(Boolean).length, 2);
  assert.ok(distanciaParadas(e.mundo.paradas.s0, e.mundo.paradas.s1) > 0);
  const mem = mapaFalso(); salvar(e, mem); assert.deepEqual(carregar(mem), e);
});
