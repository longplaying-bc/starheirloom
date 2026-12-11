import { el, botao, lista } from './dom.js';
import { mercado, comprar, venderPeca, PRECOS } from '../regras/viagem.js';

export function desenhar(jogo, dados) {
  const e = jogo.estado, c = jogo.conteudo;
  const m = mercado(e, c);
  const tentar = (fn) => {
    let msg;
    try { msg = jogo.agir(() => fn()); } catch (err) { msg = err.message; }
    jogo.mostrar('mercado', { textos: [msg] });
  };
  const recursos = [['combustivel', 'combustível'], ['suprimentos', 'suprimentos'], ['reposicao', 'peça de reposição']];
  return el('section', { class: 'mercado' }, el('h2', {}, 'Mercado'),
    lista(dados.textos || [], 'textos'),
    el('p', {}, `Você tem ${e.recursos.creditos} créditos.`),
    el('h3', {}, 'Suprimentos'),
    el('div', { class: 'acoes' }, recursos.map(([r, n]) => botao(`Comprar 1 ${n} (${PRECOS[r]})`, () => tentar(() => comprar(e, c, { recurso: r, quantidade: 1 }))))),
    el('h3', {}, 'Peças à venda'),
    m.pecas.length ? el('ul', {}, m.pecas.map((id) => el('li', {}, `${c.pecas[id].nome} (${c.pecas[id].encaixe}) — ${c.pecas[id].descricao || ''} `,
      botao(`Comprar (${c.pecas[id].preco})`, () => tentar(() => comprar(e, c, { peca: id })))))) : el('p', { class: 'nota' }, 'Nada hoje.'),
    el('h3', {}, 'Vender do porão'),
    e.nave.porao.length ? el('ul', {}, [...new Set(e.nave.porao)].map((id) => el('li', {}, c.pecas[id]?.nome || id, ' ',
      botao(`Vender (${Math.floor((c.pecas[id]?.preco || 0) / 2)})`, () => tentar(() => venderPeca(e, c, id)))))) : el('p', { class: 'nota' }, 'Porão vazio.'),
    botao('Voltar', () => jogo.mostrar('lugar'), { class: 'principal' }));
}
