import { el, imagem } from './dom.js';
import { idade, aBordo } from '../regras/personagens.js';
import { relacao, descreverRelacao } from '../regras/relacoes.js';

const ATR = [['pilotagem', 'Pil'], ['combate', 'Com'], ['tecnica', 'Téc'], ['labia', 'Láb'], ['ciencia', 'Ciê'], ['vigor', 'Vig']];

export function cartaoPersonagem(jogo, p, extra = null) {
  const e = jogo.estado, c = jogo.conteudo;
  const tracos = p.tracos.map((t) => c.tracos[t]).filter(Boolean)
    .map((f) => el('span', { class: 'traco', title: [f.descricao, ...f.bonus.map((b) => `${b.valor >= 0 ? '+' : ''}${b.valor} ${b.atributo}${b.acao !== 'qualquer' ? ' em ' + b.acao : ''}`)].filter(Boolean).join(' · ') }, f.nome));
  const lacos = Object.entries(p.estados).map(([id, s]) => `${s === 'casados' ? 'casado(a) com' : s} ${e.personagens[id]?.nome}`);
  const comPiloto = p.id !== e.pilotoId ? `Com ${e.personagens[e.pilotoId].nome}: ${descreverRelacao(relacao(e, p.id, e.pilotoId))}` : 'Piloto';
  return el('div', { class: 'cartao' },
    imagem(`arte/retratos/${p.id}.png`, p.nome, 48),
    el('div', {},
      el('strong', {}, `${p.nome}, ${idade(p, e.data)} anos`), p.ferido ? el('span', { class: 'ferido' }, ' (ferido)') : null,
      el('div', { class: 'atributos' }, ATR.map(([k, n]) => `${n} ${p.atributos[k]}`).join(' · ')),
      el('div', {}, tracos.length ? tracos : el('span', { class: 'nota' }, 'sem traços marcantes')),
      el('div', { class: 'nota' }, `${comPiloto} · lealdade ${p.lealdade} · humor ${p.humor}${lacos.length ? ' · ' + lacos.join(', ') : ''}`),
      extra));
}

export function desenhar(jogo) {
  const e = jogo.estado;
  const pessoas = aBordo(e).sort((a, b) => (a.id === e.pilotoId ? -1 : b.id === e.pilotoId ? 1 : 0));
  return el('section', { class: 'tripulacao' }, el('h2', {}, `A bordo da ${e.nave?.nome || 'nave'}`),
    ...pessoas.map((p) => cartaoPersonagem(jogo, p, e.tripulacao.includes(p.id) || p.id === e.pilotoId ? null : el('div', { class: 'nota' }, 'criança a bordo'))));
}
