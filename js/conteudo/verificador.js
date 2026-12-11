// Confere se o conteúdo faz referência a coisas que existem
// (traços, peças, inimigos, lugares, eventos) e sugere nomes parecidos.
import { chave } from '../nucleo/chave.js';
import { normal } from './texto.js';

export const LUGARES_ESPECIAIS = ['qualquer', 'viagem', 'desespero', 'pista'];

export function distancia(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++)
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}

// Procura no texto-fonte a linha e a grafia original de um nome (comparando pela chave).
function localizar(fonte, alvo) {
  const linhas = (fonte || '').split('\n');
  for (let i = 0; i < linhas.length; i++) {
    const palavras = linhas[i].replace(/["“”]/g, ' ').split(/[\s,:]+/).filter(Boolean);
    for (let n = 1; n <= 5; n++) for (let k = 0; k + n <= palavras.length; k++) {
      const trecho = palavras.slice(k, k + n).join(' ');
      if (chave(trecho) === alvo) return { linha: i + 1, original: trecho };
    }
  }
  return { linha: 1, original: alvo };
}

export function verificarReferencias(conteudo) {
  const erros = [], avisos = [];
  const grupos = {
    traço: conteudo.tracos, peça: conteudo.pecas, inimigo: conteudo.inimigos, evento: conteudo.eventos,
  };
  const lugaresValidos = new Set([...LUGARES_ESPECIAIS, ...Object.values(conteudo.lugares).map((l) => l.tipo)]);

  const conferir = (tipo, id, arquivo, existe, nomesPossiveis) => {
    if (existe) return;
    const { linha, original } = localizar(conteudo.fontes[arquivo], id);
    let msg = `${tipo} "${original}" não existe`;
    const parecido = nomesPossiveis.map((n) => ({ n, d: distancia(id, chave(n.id)) })).sort((a, b) => a.d - b.d)[0];
    if (parecido && parecido.d <= 2) msg += ` — você quis dizer "${parecido.n.nome}"?`;
    erros.push({ arquivo, linha, mensagem: msg });
  };
  const ref = (tipo, id, arquivo) => {
    const g = grupos[tipo];
    conferir(tipo, id, arquivo, !!g[id], Object.values(g).map((x) => ({ id: x.id, nome: x.nome || x.titulo })));
  };

  const lembradas = new Map(), consultadas = new Set();
  const verEfeitos = (efeitos, arquivo) => {
    for (const e of efeitos) {
      if (e.tipo === 'traco') ref('traço', e.traco, arquivo);
      if (e.tipo === 'recrutar' && e.traco) ref('traço', e.traco, arquivo);
      if (e.tipo === 'ganharPeca') ref('peça', e.peca, arquivo);
      if (e.tipo === 'irCombate') ref('inimigo', e.id, arquivo);
      if (e.tipo === 'irEvento') ref('evento', e.id, arquivo);
      if (e.tipo === 'memoria' && e.lembrar && !lembradas.has(e.chave)) lembradas.set(e.chave, arquivo);
      if (e.tipo === 'memoria' && !e.lembrar) consultadas.add(e.chave);
    }
  };
  const verCondicoes = (conds, arquivo) => {
    for (const c of conds) {
      if (c.tipo === 'tripulanteTraco' || c.tipo === 'pilotoTraco') c.tracos.forEach((t) => ref('traço', t, arquivo));
      if (c.tipo === 'peca') ref('peça', c.peca, arquivo);
      if (c.tipo === 'memoria') consultadas.add(c.chave);
    }
  };

  for (const ev of Object.values(conteudo.eventos)) {
    const arq = ev.arquivo;
    for (const l of ev.lugar) {
      conferir('lugar', l, arq, lugaresValidos.has(l), [...lugaresValidos].map((x) => ({ id: x, nome: x })));
    }
    verCondicoes(ev.condicoes, arq);
    for (const o of ev.opcoes) {
      verCondicoes(o.mostrarSe, arq);
      verEfeitos(o.efeitos, arq);
      if (o.sucesso) verEfeitos(o.sucesso.efeitos, arq);
      if (o.falha) verEfeitos(o.falha.efeitos, arq);
    }
  }
  for (const t of Object.values(conteudo.tracos)) {
    for (const o of [...t.opoe, ...t.combina]) ref('traço', o, t.arquivo);
  }
  for (const [m, arquivo] of lembradas) {
    if (!consultadas.has(m)) avisos.push({ arquivo, linha: localizar(conteudo.fontes[arquivo], m).linha,
      mensagem: `a memória "${m}" é gravada mas nenhum evento pergunta por ela (ainda)` });
  }
  return { erros, avisos };
}

export { normal };
