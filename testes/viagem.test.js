import { test } from 'node:test';
import assert from 'node:assert/strict';
import { destinosPossiveis, viajar, acoesDoLugar, fazerAcao, emApuros, resgateDePadrao, comprar } from '../js/regras/viagem.js';
import { criarAleatorio } from '../js/nucleo/aleatorio.js';
import { novoEstado } from '../js/nucleo/estado.js';
import { personagemTeste, naveTeste, conteudoTeste } from './ajuda.js';

function conteudo() {
  const c = conteudoTeste();
  c.lugares = { estacao: { id: 'estacao', nome: 'Estação', tipo: 'estacao', acoes: ['comerciar', 'reparar', 'recrutar', 'descansar', 'explorar'], nomes: [] },
    ruina: { id: 'ruina', nome: 'Ruína', tipo: 'ruina', acoes: ['explorar'], nomes: [] } };
  return c;
}
function estado(over = {}) {
  const e = novoEstado(1); e.data = { ano: 3100, mes: 1, semana: 0 };
  e.personagens.pil = personagemTeste({ id: 'pil', nascimento: { ano: 3075, mes: 1 } });
  e.personagens.bo = personagemTeste({ id: 'bo', nascimento: { ano: 3075, mes: 1 } });
  e.pilotoId = 'pil'; e.tripulacao = ['bo']; e.nave = naveTeste();
  e.mundo.paradas = {
    a: { id: 'a', nome: 'A', tipo: 'estacao', x: 0, y: 0, ligacoes: ['b', 'c'], visitada: true, descartada: false, pistaIndice: null },
    b: { id: 'b', nome: 'B', tipo: 'ruina', x: 50, y: 0, ligacoes: ['a'], visitada: false, descartada: false, pistaIndice: 0 },
    c: { id: 'c', nome: 'C', tipo: 'ruina', x: 0, y: 90, ligacoes: ['a'], visitada: false, descartada: false, pistaIndice: null },
  };
  e.mundo.pistas = [{ indice: 0, paradaId: 'b', encontrada: false, texto: '' }];
  e.mundo.tesouro = { paradaId: 'c' };
  e.posicao = 'a';
  Object.assign(e.recursos, { creditos: 100, combustivel: 6, suprimentos: 10, reposicao: 2 }, over);
  return e;
}

test('destinos têm custo de combustível pela distância', () => {
  assert.deepEqual(destinosPossiveis(estado(), conteudo()), [
    { paradaId: 'b', combustivel: 2, meses: 2, alcancavel: true },
    { paradaId: 'c', combustivel: 4, meses: 4, alcancavel: true },
  ]);
});
test('viajar avança o tempo e consome combustível e suprimentos', () => {
  const e = estado();
  viajar(criarAleatorio(1), e, conteudo(), 'b');
  assert.equal(e.posicao, 'b');
  assert.equal(e.recursos.combustivel, 4);
  assert.equal(e.recursos.suprimentos, 6); // 2 meses × 2 pessoas
  assert.deepEqual(e.data, { ano: 3100, mes: 3, semana: 0 });
  assert.equal(e.mundo.paradas.b.visitada, true);
});
test('viajar sem combustível suficiente é recusado', () => {
  assert.throws(() => viajar(criarAleatorio(1), estado({ combustivel: 1 }), conteudo(), 'b'), /combustível/);
});
test('viajar para parada não ligada é recusado', () => {
  const e = estado(); e.posicao = 'b';
  assert.throws(() => viajar(criarAleatorio(1), e, conteudo(), 'c'), /rota/);
});
test('ações do lugar vêm da ficha; investigar só com pista', () => {
  assert.deepEqual(acoesDoLugar(estado(), conteudo()), ['comerciar', 'reparar', 'recrutar', 'descansar', 'explorar']);
  const e = estado(); e.posicao = 'b';
  assert.deepEqual(acoesDoLugar(e, conteudo()), ['explorar', 'investigar']);
});
test('investigar entrega a pista (evento padrão) e cada ação custa 1 semana', () => {
  const e = estado(); e.posicao = 'b';
  const r = fazerAcao(criarAleatorio(1), e, conteudo(), 'investigar');
  assert.equal(r.evento.evento.id, '_pista_padrao');
  assert.deepEqual(e.data, { ano: 3100, mes: 1, semana: 1 });
});
test('com todas as pistas, investigar no tesouro encontra o tesouro', () => {
  const e = estado(); e.mundo.pistas[0].encontrada = true; e.posicao = 'c';
  assert.ok(acoesDoLugar(e, conteudo()).includes('investigar'));
  const r = fazerAcao(criarAleatorio(1), e, conteudo(), 'investigar');
  assert.equal(r.tesouro, true);
  assert.equal(e.dinastia.tesouroEncontrado, true);
});
test('reparar gasta reposição e recupera casco', () => {
  const e = estado(); e.nave.casco = 3;
  fazerAcao(criarAleatorio(1), e, conteudo(), 'reparar', { tipo: 'casco' });
  assert.equal(e.nave.casco, 5); assert.equal(e.recursos.reposicao, 1);
});
test('comprar combustível desconta créditos', () => {
  const e = estado();
  comprar(e, conteudo(), { recurso: 'combustivel', quantidade: 2 });
  assert.equal(e.recursos.combustivel, 8); assert.equal(e.recursos.creditos, 70);
});
test('não compra além do tanque nem sem dinheiro', () => {
  assert.throws(() => comprar(estado(), conteudo(), { recurso: 'combustivel', quantidade: 5 }), /tanque/);
  assert.throws(() => comprar(estado({ creditos: 10 }), conteudo(), { recurso: 'combustivel', quantidade: 1 }), /créditos/);
});
test('sem combustível e sem evento de desespero, o resgate padrão salva o jogador', () => {
  const e = estado({ combustivel: 0, suprimentos: 0, creditos: 100 });
  e.mundo.paradas.a.tipo = 'ruina';
  assert.equal(emApuros(e, conteudo()), true);
  resgateDePadrao(e);
  assert.equal(emApuros(e, conteudo()), false);
  assert.equal(e.recursos.creditos, 50);
});
test('sem combustível numa estação com dinheiro não é apuro', () => {
  assert.equal(emApuros(estado({ combustivel: 0 }), conteudo()), false);
});
