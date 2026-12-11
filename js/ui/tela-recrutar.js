import { el, botao, lista } from './dom.js';
import { contratar, CUSTO_RECRUTA } from '../regras/viagem.js';
import { cartaoPersonagem } from './tela-tripulacao.js';

export function desenhar(jogo, dados) {
  const e = jogo.estado, c = jogo.conteudo;
  const candidatos = dados.candidatos || [];
  return el('section', { class: 'recrutar' }, el('h2', {}, 'Gente procurando trabalho'),
    lista(dados.textos || [], 'textos'),
    ...candidatos.map((p, i) => cartaoPersonagem(jogo, p, botao(`Contratar (${CUSTO_RECRUTA} créditos)`, () => {
      let msg;
      try { msg = jogo.agir(() => contratar(e, c, p)); } catch (err) { msg = err.message; }
      jogo.mostrar('recrutar', { candidatos: candidatos.filter((_, j) => j !== i || !e.personagens[p.id]), textos: [msg] });
    }))),
    candidatos.length ? null : el('p', { class: 'nota' }, 'Ninguém mais por aqui.'),
    botao('Voltar', () => jogo.mostrar('lugar'), { class: 'principal' }));
}
