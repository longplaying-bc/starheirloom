// Lê um arquivo de evento escrito pelo autor e transforma em objeto.
import { chave } from '../nucleo/chave.js';
import { normal } from './texto.js';
import { paraLinhas, separarSeta } from './linhas.js';
import { lerCondicao } from './condicoes.js';
import { lerEfeito } from './efeitos.js';

export const ATRIBUTOS = ['pilotagem', 'combate', 'tecnica', 'labia', 'ciencia', 'vigor'];

export function nomeDoArquivo(arquivo) {
  return chave(arquivo.split('/').pop().replace(/\.txt$/i, ''));
}

export function analisarEvento(texto, arquivo) {
  const erros = [];
  const erro = (linha, mensagem) => erros.push({ arquivo, linha, mensagem });
  const linhas = paraLinhas(texto);
  let i = 0;
  while (i < linhas.length && !linhas[i].conteudo) i++;
  if (i >= linhas.length || !linhas[i].conteudo.startsWith('#')) {
    erro(linhas[i] ? linhas[i].numero : 1, 'falta o título (linha começando com #)');
    return { evento: null, erros };
  }
  const evento = { id: nomeDoArquivo(arquivo), titulo: linhas[i].conteudo.replace(/^#+\s*/, ''), lugar: ['qualquer'],
    condicoes: [], peso: 10, unico: false, texto: '', opcoes: [] };
  i++;

  // Cabeçalho: até a primeira linha em branco.
  for (; i < linhas.length && linhas[i].conteudo; i++) {
    const l = linhas[i];
    const m = l.conteudo.match(/^([^:]+):\s*(.*)$/);
    const nome = m ? normal(m[1]) : null;
    if (!m) { erro(l.numero, `linha de cabeçalho sem ":" — "${l.conteudo}" (deixe uma linha em branco antes do texto)`); continue; }
    if (nome === 'lugar') evento.lugar = m[2].split(',').map((s) => s.trim()).filter(Boolean).map(chave);
    else if (nome === 'condicao') {
      const c = lerCondicao(m[2]);
      if (c.erro) erro(l.numero, c.erro); else evento.condicoes.push(c);
    } else if (nome === 'peso') {
      const n = Number(m[2]);
      if (!Number.isFinite(n) || n <= 0) erro(l.numero, `peso precisa ser um número maior que zero, não "${m[2]}"`); else evento.peso = n;
    } else if (nome === 'unico') evento.unico = ['sim', 's', 'true'].includes(normal(m[2]));
    else erro(l.numero, `cabeçalho desconhecido: ${m[1].trim()}`);
  }

  // Corpo: até a primeira opção.
  const corpo = [];
  for (; i < linhas.length && !linhas[i].conteudo.startsWith('*'); i++) corpo.push(linhas[i].conteudo);
  evento.texto = corpo.join('\n').trim();

  // Opções.
  let opcao = null, resultado = null, resultadoIndent = 0;
  const fecharOpcao = () => {
    if (!opcao) return;
    if (opcao.teste) {
      if (!opcao.sucesso || !opcao.falha) erro(opcao.linha, "opção com teste precisa de 'sucesso:' e 'falha:'");
    } else if (!opcao.efeitos.length && !opcao.resultado && !opcao.sucesso && !opcao.falha) {
      erro(opcao.linha, `a opção "${opcao.texto}" não diz o que acontece`);
    }
    evento.opcoes.push(opcao);
  };
  const adicionarEfeito = (lista, frase, numero) => {
    const e = lerEfeito(frase);
    if (e.erro) erro(numero, e.erro); else lista.push(e);
  };

  for (; i < linhas.length; i++) {
    const l = linhas[i];
    if (!l.conteudo) continue;
    if (l.conteudo.startsWith('*')) {
      fecharOpcao();
      let t = l.conteudo.replace(/^\*\s*/, '');
      let teste = null;
      const mt = t.match(/\[\s*teste:\s*([^\]]+?)\s+(\d+)\s*\]/i);
      if (mt) {
        t = t.replace(mt[0], '').trim();
        const atributo = chave(mt[1]);
        if (!ATRIBUTOS.includes(atributo)) erro(l.numero, `atributo desconhecido no teste: "${mt[1]}" (use Pilotagem, Combate, Técnica, Lábia, Ciência ou Vigor)`);
        else teste = { atributo, dificuldade: Number(mt[2]) };
      }
      opcao = { texto: t, linha: l.numero, mostrarSe: [], teste, efeitos: [], resultado: '', sucesso: null, falha: null };
      resultado = null;
      continue;
    }
    if (!opcao) continue;
    const c = l.conteudo;
    const mr = c.match(/^(sucesso|falha):\s*(.*)$/i);
    if (mr) {
      const [txt, seta] = separarSeta(mr[2]);
      resultado = { texto: txt, efeitos: [] };
      resultadoIndent = l.indent;
      opcao[mr[1].toLowerCase()] = resultado;
      if (seta) adicionarEfeito(resultado.efeitos, seta, l.numero);
      continue;
    }
    if (resultado && l.indent <= resultadoIndent) resultado = null;
    const ms = c.match(/^se:\s*(.+)$/i);
    if (ms && !resultado) {
      const cond = lerCondicao(ms[1]);
      if (cond.erro) erro(l.numero, cond.erro); else opcao.mostrarSe.push(cond);
      continue;
    }
    if (c.startsWith('-') || c.startsWith('→')) {
      const frase = c.startsWith('-') && !c.startsWith('->') ? c.replace(/^-\s*/, '') : c;
      adicionarEfeito(resultado ? resultado.efeitos : opcao.efeitos, frase, l.numero);
      continue;
    }
    // Texto simples: continua o resultado ou vira texto do resultado da opção.
    const [txt, seta] = separarSeta(c);
    if (resultado) {
      resultado.texto = (resultado.texto + ' ' + txt).trim();
      if (seta) adicionarEfeito(resultado.efeitos, seta, l.numero);
    } else {
      opcao.resultado = (opcao.resultado + ' ' + txt).trim();
      if (seta) adicionarEfeito(opcao.efeitos, seta, l.numero);
    }
  }
  fecharOpcao();
  if (!evento.opcoes.length) erro(linhas[linhas.length - 1]?.numero || 1, 'o evento não tem opções (linhas começando com *)');
  return { evento, erros };
}
