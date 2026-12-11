// Ponto de partida: carrega o conteúdo e abre o jogo (ou o modo autor, com ?autor no endereço).
import { carregarConteudo } from './conteudo/carregador.js';
import { carregar, limparReferencias } from './nucleo/estado.js';
import { criarJogo } from './ui/telas.js';

const raiz = document.getElementById('tela');

async function lerArquivo(caminho) {
  const r = await fetch(`conteudo/${caminho}`, { cache: 'no-store' });
  if (!r.ok) throw new Error(`Não encontrei conteudo/${caminho}`);
  return r.text();
}

async function iniciar() {
  const conteudo = await carregarConteudo(lerArquivo);
  for (const e of conteudo.erros) console.warn(`Conteúdo com problema: ${e.arquivo}:${e.linha} — ${e.mensagem}`);
  if (new URLSearchParams(location.search).has('autor')) {
    const { desenhar } = await import('./ui/tela-autor.js');
    return desenhar(raiz, conteudo);
  }
  const jogo = criarJogo(conteudo, localStorage, raiz);
  const salvo = carregar(localStorage);
  if (salvo) { limparReferencias(salvo, conteudo); jogo.estado = salvo; }
  jogo.desenhar(); // retoma exatamente onde parou (ou abre a tela inicial)
}

iniciar().catch((e) => { console.error(e); raiz.textContent = `Não foi possível carregar o jogo: ${e.message}`; });
