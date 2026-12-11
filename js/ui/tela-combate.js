import { el, botao, imagem, lista } from './dom.js';
import { acoesDeCombate, turnoDeCombate, descreverIntencao } from '../regras/combate.js';
import { valorNave } from '../regras/nave.js';
import { seletorDeQuem, descreverTeste } from './tela-evento.js';
import { melhorParaTeste } from '../regras/eventos.js';

const barraVida = (atual, max) => `${'█'.repeat(Math.max(0, atual))}${'░'.repeat(Math.max(0, max - atual))} ${atual}/${max}`;

export function desenhar(jogo, dados) {
  const e = jogo.estado, c = jogo.conteudo;
  const comb = dados.combate;
  const ficha = c.inimigos[comb.inimigoId];
  const ultimo = dados.ultimo;
  const cab = [
    el('div', { class: 'cabeca' }, imagem(`arte/inimigos/${comb.inimigoId}.png`, ficha.nome, 96),
      el('div', {}, el('h2', {}, ficha.nome), el('p', {}, ficha.descricao || ''),
        el('p', { class: 'casco' }, `Casco inimigo: ${barraVida(comb.casco, comb.cascoMax)}`))),
  ];
  if (ultimo?.teste) cab.push(el('p', { class: `teste ${ultimo.teste.sucesso ? 'ok' : 'falhou'}` }, descreverTeste(ultimo.teste, e)));
  if (ultimo) cab.push(lista(ultimo.textos, 'textos'));
  if (dados.fim) {
    const msg = { vitoria: 'Vitória!', fuga: 'Vocês escaparam.', acordo: 'Acordo feito.', derrota: 'A nave foi destruída.' }[dados.fim];
    return el('section', { class: 'combate' }, ...cab, el('h3', {}, msg), botao('Continuar', () => jogo.mostrar('lugar'), { class: 'principal' }));
  }
  const v = valorNave(e.nave, c);
  const acoes = acoesDeCombate(e, c, comb).map((a) => {
    if (!a.disponivel) return el('div', { class: 'opcao' }, botao(a.nome, null, { disabled: true }), el('span', { class: 'nota' }, ` ${a.motivo}`));
    const sel = seletorDeQuem(jogo, a.atributo, a.dificuldade, a.id, melhorParaTeste(e, c, a.atributo, a.id));
    return el('div', { class: 'opcao' }, botao(`${a.nome} [dif. ${a.dificuldade}]`, () => {
      const r = jogo.agir((rng) => turnoDeCombate(rng, e, c, comb, { acao: a.id, quemId: sel.value }));
      jogo.mostrar('combate', { combate: comb, ultimo: { teste: r.teste, textos: r.textos }, fim: r.fim });
    }), el('span', { class: 'nota' }, ' quem: '), sel);
  });
  return el('section', { class: 'combate' }, ...cab,
    el('p', { class: 'intencao' }, `${ficha.nome} ${descreverIntencao(comb.intencao)}.`),
    el('p', { class: 'casco' }, `Sua nave: ${barraVida(e.nave.casco, v.cascoMax)} · escudo ${v.escudo} · dano ${v.dano}`),
    el('div', { class: 'opcoes' }, acoes));
}
