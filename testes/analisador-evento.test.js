import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { analisarEvento } from '../js/conteudo/analisador-evento.js';

const lerExemplo = (n) => readFileSync(new URL(`./exemplos/${n}`, import.meta.url), 'utf8');

test('analisa Dívida Antiga', () => {
  const { evento, erros } = analisarEvento(lerExemplo('divida-antiga.txt'), 'divida-antiga.txt');
  assert.deepEqual(erros, []);
  assert.equal(evento.id, 'divida-antiga');
  assert.equal(evento.titulo, 'Dívida Antiga');
  assert.deepEqual(evento.lugar, ['estacao']);
  assert.deepEqual(evento.condicoes, [{ tipo: 'tripulanteTraco', tracos: ['ex-contrabandista', 'apostador'] }]);
  assert.equal(evento.peso, 10);
  assert.equal(evento.unico, false);
  assert.match(evento.texto, /^Um homem de olho biônico bloqueia a rampa\.\n"\{tripulante\}/);
  assert.equal(evento.opcoes.length, 3);
  assert.equal(evento.opcoes[0].texto, 'Pagar a dívida');
  assert.equal(evento.opcoes[0].efeitos.length, 3);
  assert.equal(evento.opcoes[1].texto, 'Negar conhecê-lo');
  assert.deepEqual(evento.opcoes[1].teste, { atributo: 'labia', dificuldade: 4 });
  assert.deepEqual(evento.opcoes[1].sucesso, { texto: 'Ele hesita e vai embora resmungando.', efeitos: [] });
  assert.deepEqual(evento.opcoes[1].falha, { texto: 'Ele saca uma arma.', efeitos: [{ tipo: 'irCombate', id: 'capanga' }] });
});

test('opção vazia gera erro com linha', () => {
  const { erros } = analisarEvento('# X\nlugar: estação\n\nTexto.\n\n* Fugir\n', 'x.txt');
  assert.deepEqual(erros[0], { arquivo: 'x.txt', linha: 6, mensagem: 'a opção "Fugir" não diz o que acontece' });
});

test('sem título é erro', () => {
  const { evento, erros } = analisarEvento('lugar: estação\n\nTexto.\n', 'y.txt');
  assert.equal(evento, null);
  assert.equal(erros[0].mensagem, 'falta o título (linha começando com #)');
});

test('teste sem sucesso/falha é erro', () => {
  const { erros } = analisarEvento('# X\nlugar: estação\n\nT.\n\n* Tentar [teste: Combate 3]\n  sucesso: ok\n', 'x.txt');
  assert.equal(erros[0].mensagem, "opção com teste precisa de 'sucesso:' e 'falha:'");
});

test('cabeçalho desconhecido é erro', () => {
  const { erros } = analisarEvento('# X\ncor: azul\n\nT.\n\n* Ok\n  - créditos +1\n', 'x.txt');
  assert.deepEqual(erros[0], { arquivo: 'x.txt', linha: 2, mensagem: 'cabeçalho desconhecido: cor' });
});

test('aceita tabs e espaços misturados na indentação', () => {
  const texto = lerExemplo('divida-antiga.txt').replace(/\n  sucesso/, '\n\tsucesso').replace(/\n  - créditos/, '\n\t- créditos');
  const { evento, erros } = analisarEvento(texto, 'd.txt');
  assert.deepEqual(erros, []);
  assert.equal(evento.opcoes[0].efeitos[0].delta, -300);
  assert.ok(evento.opcoes[1].sucesso);
});

test('efeito ilegível vira erro mas o resto é analisado', () => {
  const { evento, erros } = analisarEvento('# X\nlugar: estação\n\nT.\n\n* Ok\n  - dançar\n  - créditos +1\n', 'x.txt');
  assert.ok(evento);
  assert.equal(erros.length, 1);
  assert.equal(erros[0].linha, 7);
  assert.deepEqual(evento.opcoes[0].efeitos, [{ tipo: 'recurso', recurso: 'creditos', delta: 1 }]);
});

test('texto simples sob a opção vira resultado; se: vira condição de exibição; único e peso', () => {
  const { evento, erros } = analisarEvento('# X\nlugar: viagem, estação\npeso: 3\núnico: sim\n\nT.\n\n* Ok\n  se: créditos >= 10\n  Você segue viagem.\n', 'x.txt');
  assert.deepEqual(erros, []);
  assert.deepEqual(evento.lugar, ['viagem', 'estacao']);
  assert.equal(evento.peso, 3); assert.equal(evento.unico, true);
  assert.equal(evento.opcoes[0].resultado, 'Você segue viagem.');
  assert.deepEqual(evento.opcoes[0].mostrarSe, [{ tipo: 'recurso', recurso: 'creditos', op: '>=', valor: 10 }]);
});

test('comentários com // são ignorados', () => {
  const { erros } = analisarEvento('# X\n// nota\nlugar: estação\n\nT.\n\n* Ok\n  - créditos +1\n', 'x.txt');
  assert.deepEqual(erros, []);
});
