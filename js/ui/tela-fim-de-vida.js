import { el, botao } from './dom.js';
import { escreverCronica, herdeirosPossiveis, passarHeranca, encerrarDinastia } from '../regras/heranca.js';
import { cartaoPersonagem } from './tela-tripulacao.js';

export function desenhar(jogo) {
  const e = jogo.estado, c = jogo.conteudo;
  const piloto = e.personagens[e.pilotoId];
  const herdeiros = herdeirosPossiveis(e);
  const escolher = (id) => {
    const r = jogo.agir((rng) => passarHeranca(rng, e, c, id));
    jogo.mostrar('lugar', { textos: [`${e.personagens[id].nome} assume o comando.`, ...r.saem.map((n) => `${n} não confia no novo comando e vai embora.`)] });
  };
  return el('section', { class: 'fim' },
    el('h2', {}, `${piloto.nome} ${e.dinastia.nome} (${piloto.nascimento.ano}–${piloto.morte?.ano ?? '?'})`),
    el('blockquote', { class: 'cronica' }, escreverCronica(e)),
    herdeiros.length
      ? el('div', {}, el('h3', {}, 'Quem herda a nave e a busca?'),
        el('p', { class: 'nota' }, 'O herdeiro recebe a nave, as pistas e um quarto dos créditos. Quem não confiar no novo comando vai embora.'),
        ...herdeiros.map((h) => cartaoPersonagem(jogo, e.personagens[h.id],
          botao(`Escolher ${e.personagens[h.id].nome}${h.tipo === 'filho' ? ' (filho/a)' : ''}${h.menor ? ' — ainda criança: haverá regência' : ''}`, () => escolher(h.id)))))
      : el('div', {}, el('p', {}, 'Não há ninguém para continuar.'),
        botao('Encerrar a dinastia', () => { jogo.agir(() => encerrarDinastia(e, 'sem_herdeiro')); jogo.mostrar('dinastia'); }, { class: 'principal' })));
}
