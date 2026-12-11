// Controla o jogo na tela: guarda o estado, roda as regras com o RNG do save,
// salva depois de cada ação e desenha a tela atual.
import { restaurarAleatorio } from '../nucleo/aleatorio.js';
import { salvar } from '../nucleo/estado.js';
import { el, botao } from './dom.js';
import { tocar } from './audio.js';
import { vidaTerminou } from '../regras/heranca.js';
import { valorNave } from '../regras/nave.js';
import { idade } from '../regras/personagens.js';
import * as inicio from './tela-inicio.js';
import * as lugar from './tela-lugar.js';
import * as mapa from './tela-mapa.js';
import * as evento from './tela-evento.js';
import * as combate from './tela-combate.js';
import * as tripulacao from './tela-tripulacao.js';
import * as nave from './tela-nave.js';
import * as mercado from './tela-mercado.js';
import * as recrutar from './tela-recrutar.js';
import * as fimDeVida from './tela-fim-de-vida.js';
import * as dinastia from './tela-dinastia.js';

const TELAS = { inicio, lugar, mapa, evento, combate, tripulacao, nave, mercado, recrutar, fimDeVida, dinastia };
const MUSICA = { lugar: 'lugar', mapa: 'mapa', evento: 'lugar', combate: 'combate', fimDeVida: 'morte', dinastia: 'morte', inicio: 'mapa' };
const COM_BARRA = ['lugar', 'mapa', 'tripulacao', 'nave', 'mercado', 'recrutar', 'dinastia'];

export function criarJogo(conteudo, armazenamento, raiz) {
  const jogo = {
    conteudo, armazenamento, estado: null,
    // Roda uma regra com o RNG do save e grava tudo em seguida.
    agir(fn) {
      const rng = restaurarAleatorio(jogo.estado.rng);
      try { return fn(rng); }
      finally { jogo.estado.rng = rng.estado(); salvar(jogo.estado, armazenamento); }
    },
    mostrar(tipo, dados = null) {
      if (jogo.estado && tipo !== 'inicio') {
        if (vidaTerminou(jogo.estado) && !['fimDeVida', 'dinastia', 'evento', 'combate'].includes(tipo)) tipo = 'fimDeVida';
        jogo.estado.telaAtual = { tipo, dados };
        salvar(jogo.estado, armazenamento);
      }
      jogo.desenhar();
    },
    desenhar() {
      const { tipo, dados } = jogo.estado ? jogo.estado.telaAtual : { tipo: 'inicio', dados: null };
      const tela = TELAS[tipo] || lugar;
      tocar(MUSICA[tipo] || 'lugar');
      let corpo;
      try { corpo = tela.desenhar(jogo, dados || {}); }
      catch (e) { console.error(e); corpo = el('div', { class: 'erro' }, `Algo deu errado nesta tela: ${e.message}`, botao('Voltar ao lugar', () => jogo.mostrar('lugar'))); }
      raiz.replaceChildren(...(COM_BARRA.includes(tipo) && jogo.estado ? [barra(jogo, tipo)] : []), corpo);
      window.scrollTo?.(0, 0);
    },
  };
  return jogo;
}

function barra(jogo, ativa) {
  const e = jogo.estado, r = e.recursos;
  const piloto = e.personagens[e.pilotoId];
  const v = e.nave ? valorNave(e.nave, jogo.conteudo) : null;
  const pistas = e.mundo.pistas.map((p) => (p.encontrada ? '●' : '○')).join('');
  const nav = [['lugar', 'Lugar'], ['mapa', 'Mapa'], ['nave', 'Nave'], ['tripulacao', 'Tripulação'], ['dinastia', 'Dinastia']];
  return el('header', { class: 'barra' },
    el('div', {}, el('strong', {}, `Ano ${e.data.ano}, mês ${e.data.mes}`), ` · ${piloto.nome} ${e.dinastia.nome}, ${idade(piloto, e.data)} anos · geração ${e.dinastia.geracao}`),
    el('div', {}, `Créditos ${r.creditos} · Comb. ${r.combustivel}/${v ? v.combustivelMax : '-'} · Supr. ${r.suprimentos} · Repos. ${r.reposicao}`,
      v ? ` · Casco ${e.nave.casco}/${v.cascoMax}` : '', ` · Pistas ${pistas}`),
    el('nav', {}, nav.map(([t, n]) => botao(n, () => jogo.mostrar(t), { class: t === ativa ? 'ativo' : '' })),
      botao('Menu', () => { e.telaAtual = { tipo: 'inicio', dados: { voltar: e.telaAtual } }; jogo.desenhar(); })));
}
