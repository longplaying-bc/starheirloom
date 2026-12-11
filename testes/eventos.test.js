import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { escolherEvento, textoComNomes, opcoesVisiveis, escolherOpcao } from '../js/regras/eventos.js';
import { carregarConteudo } from '../js/conteudo/carregador.js';
import { criarAleatorio } from '../js/nucleo/aleatorio.js';
import { novoEstado } from '../js/nucleo/estado.js';
import { arquivosFalsos, personagemTeste, naveTeste, rngFixo } from './ajuda.js';

const divida = readFileSync(new URL('./exemplos/divida-antiga.txt', import.meta.url), 'utf8');
async function conteudo(extra = {}) {
  return carregarConteudo(arquivosFalsos({
    'lugares/estacao.txt': '# Estação\ntipo: estação\nações: comerciar, explorar\nnomes: Porto Kessa\n',
    'tracos/ex-contrabandista.txt': '# Ex-Contrabandista\n', 'tracos/apostador.txt': '# Apostador\n', 'tracos/ressentido.txt': '# Ressentido\n',
    'inimigos/capanga.txt': '# Capanga\ncasco: 4\n',
    'eventos/divida-antiga.txt': divida.replace('- lembrar: divida_paga', '- lembrar: divida_paga\n  - crônica: Pagou a dívida de {tripulante}.'),
    'eventos/raro.txt': '# Raro\nlugar: estação\nprecisa: x\n\nT.\n\n* Ok\n  - créditos +1\n',
    ...extra,
  }));
}
function estado({ tracosKara = ['apostador'], creditos = 500 } = {}) {
  const e = novoEstado(1);
  e.personagens.pil = personagemTeste({ id: 'pil', nome: 'Lia' });
  e.personagens.bo = personagemTeste({ id: 'bo', nome: 'Bo' });
  e.personagens.kara = personagemTeste({ id: 'kara', nome: 'Kara', tracos: tracosKara });
  e.pilotoId = 'pil'; e.tripulacao = ['bo', 'kara']; e.nave = naveTeste();
  e.recursos.creditos = creditos;
  e.mundo.paradas.s0 = { id: 's0', nome: 'Porto Kessa', tipo: 'estacao', x: 0, y: 0, ligacoes: [], pistaIndice: null };
  e.posicao = 's0';
  return e;
}

test('evento com erro no arquivo não entra no jogo', async () => {
  const c = await conteudo();
  assert.equal(c.eventos.raro, undefined);
});
test('Dívida Antiga só aparece com Ex-Contrabandista ou Apostador a bordo', async () => {
  const c = await conteudo();
  assert.equal(escolherEvento(criarAleatorio(1), estado({ tracosKara: [] }), c, 'estacao'), null);
  const r = escolherEvento(criarAleatorio(1), estado(), c, 'estacao');
  assert.equal(r.evento.id, 'divida-antiga');
});
test('evento de estação não aparece em viagem', async () => {
  assert.equal(escolherEvento(criarAleatorio(1), estado(), await conteudo(), 'viagem'), null);
});
test('{tripulante} vira o nome de quem satisfez a condição', async () => {
  const c = await conteudo(); const e = estado();
  const { evento, ligacoes } = escolherEvento(criarAleatorio(1), e, c, 'estacao');
  assert.deepEqual(ligacoes, { tripulante: 'kara' });
  assert.match(textoComNomes(evento.texto, e, ligacoes), /^Um homem de olho biônico bloqueia a rampa\.\n"Kara, quanto tempo/);
  assert.equal(textoComNomes('{piloto} em {lugar}', e, ligacoes), 'Lia em Porto Kessa');
});
test('evento único não se repete', async () => {
  const c = await conteudo({ 'eventos/unico.txt': '# U\nlugar: viagem\núnico: sim\n\nT.\n\n* Ok\n  - créditos +1\n' });
  const e = estado();
  assert.ok(escolherEvento(criarAleatorio(1), e, c, 'viagem'));
  assert.equal(escolherEvento(criarAleatorio(1), e, c, 'viagem'), null);
});
test('pagar a dívida tira 300 créditos, grava memória e crônica', async () => {
  const c = await conteudo(); const e = estado();
  const sel = escolherEvento(criarAleatorio(1), e, c, 'estacao');
  const r = escolherOpcao(criarAleatorio(1), e, c, sel, 0);
  assert.ok(r.aplicados.includes('−300 créditos'));
  assert.ok(r.aplicados.includes('Kara: lealdade +2'));
  assert.equal(e.recursos.creditos, 200);
  assert.equal(e.personagens.kara.lealdade, 7);
  assert.ok(e.memorias.divida_paga);
  assert.equal(e.registroVida.at(-1).texto, 'Pagou a dívida de Kara.');
  assert.equal(r.seguir, null);
});
test('falha no teste segue para o combate capanga', async () => {
  const c = await conteudo(); const e = estado();
  const sel = escolherEvento(criarAleatorio(1), e, c, 'estacao');
  const r = escolherOpcao(rngFixo(-2), e, c, sel, 1, 'bo'); // Bo: Lábia 3 - 2 = 1 < 4
  assert.equal(r.teste.sucesso, false);
  assert.equal(r.texto, 'Ele saca uma arma.');
  assert.deepEqual(r.seguir, { tipo: 'combate', id: 'capanga' });
});
test('sem quem indicado, o teste usa quem tem mais chance', async () => {
  const c = await conteudo(); const e = estado();
  e.personagens.bo.atributos.labia = 5;
  const sel = escolherEvento(criarAleatorio(1), e, c, 'estacao');
  const r = escolherOpcao(rngFixo(0), e, c, sel, 1);
  assert.equal(r.teste.quemId, 'bo');
  assert.equal(r.teste.sucesso, true);
});
test('ganhar traço e opções visíveis', async () => {
  const c = await conteudo(); const e = estado();
  const sel = escolherEvento(criarAleatorio(1), e, c, 'estacao');
  assert.deepEqual(opcoesVisiveis(sel.evento, e, sel.ligacoes), [0, 1, 2]);
  escolherOpcao(criarAleatorio(1), e, c, sel, 2);
  assert.ok(e.personagens.kara.tracos.includes('ressentido'));
});
test('opção com se: some quando a condição falha', async () => {
  const c = await conteudo({ 'eventos/s.txt': '# S\nlugar: viagem\n\nT.\n\n* Pagar\n  se: créditos >= 1000\n  - créditos -1000\n* Sair\n  Você sai.\n' });
  const e = estado();
  const sel = escolherEvento(criarAleatorio(1), e, c, 'viagem');
  assert.deepEqual(opcoesVisiveis(sel.evento, e, sel.ligacoes), [1]);
});
