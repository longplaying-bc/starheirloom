import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analisarFicha, analisarNomes } from '../js/conteudo/analisador-ficha.js';

test('traço', () => {
  const { ficha, erros } = analisarFicha('# Artilheira\nbônus: Combate +1 em atirar\nbônus: Lábia -1\nopõe: Covarde\ncombina: Obsessivo, Imprudente\nherdável: não\nchance de nascer: 5\n\nMira boa, paciência curta.\n', 'tracos/artilheira.txt', 'traco');
  assert.deepEqual(erros, []);
  assert.deepEqual(ficha, { id: 'artilheira', nome: 'Artilheira', descricao: 'Mira boa, paciência curta.',
    bonus: [{ atributo: 'combate', valor: 1, acao: 'atirar' }, { atributo: 'labia', valor: -1, acao: 'qualquer' }],
    opoe: ['covarde'], combina: ['obsessivo', 'imprudente'], herdavel: false, chanceNascer: 5 });
});
test('traço com padrões', () => {
  const { ficha } = analisarFicha('# Covarde\n', 'tracos/covarde.txt', 'traco');
  assert.equal(ficha.herdavel, true); assert.equal(ficha.chanceNascer, 10); assert.deepEqual(ficha.bonus, []);
});
test('peça', () => {
  const { ficha, erros } = analisarFicha('# Reator Instável\nencaixe: util\nefeito: motor +1\nbônus: Técnica +2 em reparar\nrisco: 15% dano interno ao reparar\npreço: 200\n\nRonrona como um gato. Um gato radioativo.\n', 'pecas/reator-instavel.txt', 'peca');
  assert.deepEqual(erros, []);
  assert.deepEqual(ficha, { id: 'reator_instavel', nome: 'Reator Instável', descricao: 'Ronrona como um gato. Um gato radioativo.',
    encaixe: 'util', efeitos: [{ campo: 'motor', valor: 1 }], bonus: [{ atributo: 'tecnica', valor: 2, acao: 'reparar' }],
    risco: { chance: 0.15, resultado: 'dano interno', quando: 'reparar' }, preco: 200 });
});
test('peça de arma com dano', () => {
  const { ficha } = analisarFicha('# Canhão Velho\nencaixe: arma\nefeito: dano 3\npreço: 80\n', 'pecas/canhao-velho.txt', 'peca');
  assert.deepEqual(ficha.efeitos, [{ campo: 'dano', valor: 3 }]);
  assert.equal(ficha.risco, null);
});
test('encaixe desconhecido é erro', () => {
  const { erros } = analisarFicha('# X\nencaixe: teto\n', 'pecas/x.txt', 'peca');
  assert.equal(erros[0].mensagem, 'encaixe desconhecido: teto (use arma, motor, escudo ou util)');
  assert.equal(erros[0].linha, 2);
});
test('lugar', () => {
  const { ficha, erros } = analisarFicha('# Estação Espacial\ntipo: estação\nações: comerciar, reparar, recrutar, descansar, explorar\nnomes: Porto Kessa, Anel de Vidro\n\nAço, neon e gente demais.\n', 'lugares/estacao.txt', 'lugar');
  assert.deepEqual(erros, []);
  assert.deepEqual(ficha, { id: 'estacao', nome: 'Estação Espacial', descricao: 'Aço, neon e gente demais.', tipo: 'estacao',
    acoes: ['comerciar', 'reparar', 'recrutar', 'descansar', 'explorar'], nomes: ['Porto Kessa', 'Anel de Vidro'] });
});
test('ação de lugar desconhecida é erro', () => {
  const { erros } = analisarFicha('# L\nações: dançar\n', 'lugares/l.txt', 'lugar');
  assert.match(erros[0].mensagem, /ação desconhecida: dançar/);
});
test('inimigo', () => {
  const { ficha, erros } = analisarFicha('# Capanga\ncasco: 6\ndano: 2\nescudo: 0\nintenções: atirar, atirar, carregar\nrecompensa: créditos +150\nrecompensa: reposição +1\nnegociável: sim\n\nUm sujeito com uma nave pior que a sua.\n', 'inimigos/capanga.txt', 'inimigo');
  assert.deepEqual(erros, []);
  assert.deepEqual(ficha, { id: 'capanga', nome: 'Capanga', descricao: 'Um sujeito com uma nave pior que a sua.', casco: 6, dano: 2, escudo: 0,
    intencoes: ['atirar', 'atirar', 'carregar'], recompensa: [{ tipo: 'recurso', recurso: 'creditos', delta: 150 }, { tipo: 'recurso', recurso: 'reposicao', delta: 1 }], negociavel: true });
});
test('intenção desconhecida é erro', () => {
  const { erros } = analisarFicha('# I\ncasco: 3\nintenções: cantar\n', 'inimigos/i.txt', 'inimigo');
  assert.match(erros[0].mensagem, /intenção desconhecida: cantar/);
});
test('campo desconhecido é erro', () => {
  const { erros } = analisarFicha('# T\ncor: azul\n', 'tracos/t.txt', 'traco');
  assert.equal(erros[0].mensagem, 'campo desconhecido: cor');
});
test('nomes: um por linha, ignora vazias e comentários', () =>
  assert.deepEqual(analisarNomes('Kara Vex\n\n// nota\nBo Tannick\n'), ['Kara Vex', 'Bo Tannick']));
