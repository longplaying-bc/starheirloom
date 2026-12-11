import { el, botao } from './dom.js';
import { destinosPossiveis, viajar } from '../regras/viagem.js';

const SVG = 'http://www.w3.org/2000/svg';
const svg = (tag, attrs) => { const e = document.createElementNS(SVG, tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); return e; };

export function desenhar(jogo) {
  const e = jogo.estado, c = jogo.conteudo, paradas = e.mundo.paradas;
  const destinos = destinosPossiveis(e);
  const ir = (id) => {
    const r = jogo.agir((rng) => viajar(rng, e, c, id));
    if (r.eventoViagem) return jogo.mostrar('evento', { eventoId: r.eventoViagem.evento.id, ligacoes: r.eventoViagem.ligacoes, textos: r.textos });
    jogo.mostrar('lugar', { textos: r.textos });
  };
  const desenho = svg('svg', { viewBox: '-5 -5 110 110', class: 'mapa' });
  const feitas = new Set();
  for (const p of Object.values(paradas)) for (const l of p.ligacoes) {
    const k = [p.id, l].sort().join('-'); if (feitas.has(k)) continue; feitas.add(k);
    desenho.append(svg('line', { x1: p.x, y1: p.y, x2: paradas[l].x, y2: paradas[l].y, class: 'rota' }));
  }
  for (const p of Object.values(paradas)) {
    const destino = destinos.find((d) => d.paradaId === p.id);
    const classe = ['parada', p.id === e.posicao && 'aqui', p.visitada && 'visitada', p.descartada && 'descartada', destino && destino.alcancavel && 'destino'].filter(Boolean).join(' ');
    const ponto = svg('circle', { cx: p.x, cy: p.y, r: p.id === e.posicao ? 2.6 : 1.8, class: classe });
    if (destino && destino.alcancavel) ponto.addEventListener('click', () => ir(p.id));
    const titulo = svg('title', {}); titulo.textContent = p.nome + (p.descartada ? ' (o tesouro não está aqui)' : '');
    ponto.append(titulo);
    desenho.append(ponto);
    if (p.visitada || destino) { const t = svg('text', { x: p.x + 2.5, y: p.y + 1, class: 'rotulo' }); t.textContent = p.nome; desenho.append(t); }
  }
  return el('section', { class: 'tela-mapa' },
    el('h2', {}, `Mapa: ${e.mundo.galaxias[0]?.nome || 'galáxia'}`),
    el('p', { class: 'nota' }, 'Pontos apagados: regiões que as pistas já descartaram. Clique num destino ligado para viajar.'),
    el('div', { class: 'mapa-caixa' }, desenho),
    el('div', { class: 'acoes' }, destinos.map((d) => botao(`${paradas[d.paradaId].nome} — ${d.combustivel} comb., ${d.meses} mês(es)`,
      () => ir(d.paradaId), { disabled: !d.alcancavel, title: d.alcancavel ? '' : 'Combustível insuficiente' }))));
}
