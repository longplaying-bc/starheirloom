import { el, botao, imagem, paragrafos, lista } from './dom.js';
import { textoComNomes, opcoesVisiveis, escolherOpcao, melhorParaTeste } from '../regras/eventos.js';
import { eventoPistaPadrao } from '../regras/viagem.js';
import { iniciarCombate } from '../regras/combate.js';
import { preverChance } from '../regras/testes.js';
import { aBordo } from '../regras/personagens.js';

const NOME_ATRIBUTO = { pilotagem: 'Pilotagem', combate: 'Combate', tecnica: 'Técnica', labia: 'Lábia', ciencia: 'Ciência', vigor: 'Vigor' };
export const pct = (x) => `${Math.round(x * 100)}%`;

export function obterEvento(conteudo, id) {
  return id === '_pista_padrao' ? eventoPistaPadrao() : conteudo.eventos[id];
}

export function descreverTeste(t, estado) {
  const quem = estado.personagens[t.quemId];
  const partes = [`${quem.nome}: ${NOME_ATRIBUTO[t.atributo]} ${quem.atributos[t.atributo]}`,
    ...t.modificadores.map((m) => `${m.valor >= 0 ? '+' : '−'}${Math.abs(m.valor)} ${m.fonte}`),
    `${t.rolagem >= 0 ? '+' : '−'}${Math.abs(t.rolagem)} sorte`];
  return `${partes.join(' ')} = ${t.total} contra ${t.dificuldade} → ${t.sucesso ? 'SUCESSO' : 'FALHA'}`;
}

// Seletor de quem faz o teste, mostrando a chance de cada um.
export function seletorDeQuem(jogo, atributo, dificuldade, acao, padrao) {
  const e = jogo.estado;
  const sel = el('select', { class: 'quem' });
  for (const p of aBordo(e).filter((p) => p.id === e.pilotoId || e.tripulacao.includes(p.id))) {
    const prev = preverChance(e, jogo.conteudo, { quemId: p.id, atributo, dificuldade, acao });
    const mods = prev.modificadores.map((m) => `${m.valor >= 0 ? '+' : ''}${m.valor} ${m.fonte}`).join(', ');
    sel.append(el('option', { value: p.id, selected: p.id === padrao, title: mods }, `${p.nome} (${pct(prev.chance)}${mods ? ' · ' + mods : ''})`));
  }
  return sel;
}

export function desenhar(jogo, dados) {
  const e = jogo.estado, c = jogo.conteudo;
  const ev = obterEvento(c, dados.eventoId);
  if (!ev) return el('section', {}, el('p', {}, 'Este evento não existe mais.'), botao('Continuar', () => jogo.mostrar('lugar')));
  const lig = dados.ligacoes || {};
  const topo = [
    lista(dados.textos || [], 'textos'),
    el('div', { class: 'cabeca' }, imagem(`arte/eventos/${ev.id}.png`, ev.titulo, 96), el('h2', {}, ev.titulo)),
    ...paragrafos(textoComNomes(ev.texto, e, lig)),
  ];
  if (dados.resultado) {
    const r = dados.resultado;
    const seguir = () => {
      if (r.seguir?.tipo === 'combate' && e.nave && c.inimigos[r.seguir.id]) return jogo.mostrar('combate', { combate: iniciarCombate(r.seguir.id, c) });
      if (r.seguir?.tipo === 'evento' && obterEvento(c, r.seguir.id)) return jogo.mostrar('evento', { eventoId: r.seguir.id, ligacoes: lig });
      jogo.mostrar('lugar');
    };
    return el('section', { class: 'evento' }, ...topo,
      el('div', { class: 'resultado' },
        el('p', { class: 'escolha' }, `» ${textoComNomes(ev.opcoes[r.indice].texto, e, lig)}`),
        r.teste ? el('p', { class: `teste ${r.teste.sucesso ? 'ok' : 'falhou'}` }, descreverTeste(r.teste, e)) : null,
        ...paragrafos(r.texto),
        lista(r.aplicados, 'efeitos')),
      botao('Continuar', seguir, { class: 'principal' }));
  }
  const opcoes = opcoesVisiveis(ev, e, lig).map((i) => {
    const o = ev.opcoes[i];
    if (!o.teste) return el('div', { class: 'opcao' }, botao(textoComNomes(o.texto, e, lig), () => escolher(i)));
    const sel = seletorDeQuem(jogo, o.teste.atributo, o.teste.dificuldade, 'eventos', melhorParaTeste(e, c, o.teste.atributo));
    return el('div', { class: 'opcao' },
      botao(`${textoComNomes(o.texto, e, lig)} [${NOME_ATRIBUTO[o.teste.atributo]} ${o.teste.dificuldade}]`, () => escolher(i, sel.value)),
      el('span', { class: 'nota' }, ' quem tenta: '), sel);
  });
  function escolher(i, quem) {
    const r = jogo.agir((rng) => escolherOpcao(rng, e, c, { evento: ev, ligacoes: lig }, i, quem));
    jogo.mostrar('evento', { ...dados, resultado: { ...r, indice: i } });
  }
  return el('section', { class: 'evento' }, ...topo, el('div', { class: 'opcoes' }, opcoes));
}
