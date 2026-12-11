import { el, botao, imagem, paragrafos, lista } from './dom.js';
import { acoesDoLugar, fazerAcao, emApuros, resgateDePadrao } from '../regras/viagem.js';
import { escolherEvento } from '../regras/eventos.js';
import { encerrarDinastia } from '../regras/heranca.js';

const NOMES = { comerciar: 'Comerciar', reparar: 'Reparar o casco', recrutar: 'Recrutar', descansar: 'Descansar', explorar: 'Explorar', investigar: 'Investigar' };

export function desenhar(jogo, dados) {
  const e = jogo.estado, c = jogo.conteudo;
  const aqui = e.mundo.paradas[e.posicao];
  const ficha = Object.values(c.lugares).find((l) => l.tipo === aqui.tipo);
  const agir = (acao) => {
    const r = jogo.agir((rng) => fazerAcao(rng, e, c, acao));
    if (r.tesouro) { jogo.agir(() => encerrarDinastia(e, 'tesouro')); return jogo.mostrar('dinastia'); }
    if (r.evento) return jogo.mostrar('evento', { eventoId: r.evento.evento.id, ligacoes: r.evento.ligacoes, textos: r.textos });
    if (r.mercado) return jogo.mostrar('mercado', { textos: r.textos });
    if (r.candidatos) return jogo.mostrar('recrutar', { candidatos: r.candidatos, textos: r.textos });
    jogo.mostrar('lugar', { textos: r.textos });
  };
  const ajuda = () => {
    const ev = jogo.agir((rng) => escolherEvento(rng, e, c, 'desespero'));
    if (ev) return jogo.mostrar('evento', { eventoId: ev.evento.id, ligacoes: ev.ligacoes });
    const t = jogo.agir(() => resgateDePadrao(e));
    jogo.mostrar('lugar', { textos: [t] });
  };
  const apuros = emApuros(e, c);
  return el('section', { class: 'lugar' },
    el('div', { class: 'cabeca' }, imagem(`arte/lugares/${aqui.tipo}.png`, aqui.nome),
      el('div', {}, el('h2', {}, aqui.nome), el('p', { class: 'tipo' }, ficha ? ficha.nome : aqui.tipo), ...paragrafos(ficha?.descricao))),
    lista(dados.textos || [], 'textos'),
    apuros ? el('div', { class: 'alerta' }, el('p', {}, 'Vocês estão sem combustível ou sem suprimentos para seguir.'), botao('Pedir ajuda pelo rádio', ajuda)) : null,
    el('div', { class: 'acoes' },
      acoesDoLugar(e, c).map((a) => botao(a === 'investigar' && e.mundo.pistas.every((p) => p.encontrada) ? 'Procurar o tesouro' : NOMES[a], () => agir(a))),
      botao('Partir (mapa)', () => jogo.mostrar('mapa'), { class: 'principal' })));
}
