import { el, botao, imagem } from './dom.js';
import { valorNave, instalarPeca, encaixesPara, pecasQuebradas } from '../regras/nave.js';
import { fazerAcao } from '../regras/viagem.js';

const NOME_ENCAIXE = { arma1: 'Arma 1', arma2: 'Arma 2', motor: 'Motor', escudo: 'Escudo', util1: 'Utilitário 1', util2: 'Utilitário 2' };

export function desenhar(jogo, dados) {
  const e = jogo.estado, c = jogo.conteudo, n = e.nave;
  if (!n) return el('section', {}, el('p', {}, 'Sem nave.'));
  const v = valorNave(n, c);
  const descricao = (id) => { const f = c.pecas[id]; return f ? `${f.nome}${f.descricao ? ' — ' + f.descricao : ''}` : id; };
  const encaixes = Object.entries(n.encaixes).map(([k, item]) => el('li', {}, `${NOME_ENCAIXE[k]}: `,
    item ? `${descricao(item.peca)}${item.quebrada ? ' [QUEBRADA]' : ''}` : el('span', { class: 'nota' }, 'vazio'),
    item?.quebrada && jogo.estado.telaAtual ? botao('Consertar (1 semana, 1 reposição)', () => {
      const r = jogo.agir((rng) => fazerAcao(rng, e, c, 'reparar', { tipo: 'peca', encaixe: k }));
      jogo.mostrar('nave', { textos: r.textos });
    }) : null));
  const porao = n.porao.map((id, i) => el('li', {}, descricao(id), ' ',
    ...encaixesPara(c.pecas[id] || { encaixe: '' }).map((enc) => botao(`Instalar em ${NOME_ENCAIXE[enc]}`, () => {
      jogo.agir(() => instalarPeca(n, c, id, enc));
      jogo.mostrar('nave');
    }))));
  return el('section', { class: 'nave' },
    el('div', { class: 'cabeca' }, imagem('arte/nave.png', n.nome),
      el('div', {}, el('h2', {}, n.nome),
        el('p', {}, `Casco ${n.casco}/${v.cascoMax} · Escudo ${v.escudo} · Dano ${v.dano} · Motor ${v.motor}`),
        el('p', {}, `Vagas ${e.tripulacao.length + 1}/${v.vagas} · Tanque ${v.combustivelMax} · Carga ${v.carga}`),
        pecasQuebradas(n).length ? el('p', { class: 'ferido' }, 'Há peças quebradas.') : null)),
    (dados.textos || []).length ? el('ul', { class: 'textos' }, dados.textos.map((t) => el('li', {}, t))) : null,
    el('h3', {}, 'Peças instaladas'), el('ul', {}, encaixes),
    el('h3', {}, 'Porão'), porao.length ? el('ul', {}, porao) : el('p', { class: 'nota' }, 'Vazio.'),
    el('h3', {}, 'História da nave'), el('ul', { class: 'nota' }, n.historico.map((h) => el('li', {}, h))));
}
