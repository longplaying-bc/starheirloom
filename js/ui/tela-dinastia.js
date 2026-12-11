import { el, botao } from './dom.js';
import { escreverCronica } from '../regras/heranca.js';

export function desenhar(jogo) {
  const e = jogo.estado;
  const d = e.dinastia;
  const vivo = !d.terminada && !e.personagens[e.pilotoId].morte;
  return el('section', { class: 'dinastia' },
    el('h2', {}, `Família ${d.nome}`),
    d.terminada ? el('blockquote', { class: 'cronica final' }, d.final) : null,
    ...d.cronicas.map((cr) => el('div', { class: 'geracao' }, el('h3', {}, `Geração ${cr.geracao}: ${cr.nome}`), el('blockquote', { class: 'cronica' }, cr.texto))),
    vivo ? el('div', { class: 'geracao' }, el('h3', {}, `Geração ${d.geracao}: ${e.personagens[e.pilotoId].nome} (em vida)`), el('blockquote', { class: 'cronica' }, escreverCronica(e))) : null,
    d.terminada ? botao('Nova dinastia', () => { jogo.estado.telaAtual = { tipo: 'inicio', dados: null }; jogo.desenhar(); }, { class: 'principal' }) : null);
}
