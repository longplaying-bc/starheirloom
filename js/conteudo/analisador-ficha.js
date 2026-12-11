// Lê fichas simples: traços, peças, lugares e inimigos.
// Formato: "# Nome", linhas "campo: valor", linha em branco, descrição livre.
import { chave } from '../nucleo/chave.js';
import { normal } from './texto.js';
import { paraLinhas } from './linhas.js';
import { lerEfeito } from './efeitos.js';
import { ATRIBUTOS, nomeDoArquivo } from './analisador-evento.js';

export const ENCAIXES = ['arma', 'motor', 'escudo', 'util'];
export const ACOES_LUGAR = ['comerciar', 'reparar', 'recrutar', 'descansar', 'explorar'];
export const INTENCOES = ['atirar', 'carregar', 'defender', 'abordar'];
const ACOES_BONUS = ['atirar', 'reparar', 'fugir', 'negociar', 'eventos', 'qualquer'];
const CAMPOS_PECA = ['dano', 'escudo', 'motor', 'vagas', 'carga', 'casco', 'combustivel'];
const lista = (v) => v.split(',').map((s) => s.trim()).filter(Boolean);
const sim = (v) => ['sim', 's', 'true'].includes(normal(v));

function lerBonus(valor) {
  const m = normal(valor).match(/^(\w+) ([+-]\d+)(?: em (.+))?$/);
  if (!m || !ATRIBUTOS.includes(m[1])) return { erro: `bônus inválido: "${valor}" (exemplo: "Combate +1 em atirar")` };
  let acao = m[3] ? m[3].replace(/^qualquer teste$/, 'qualquer') : 'qualquer';
  if (!ACOES_BONUS.includes(acao)) return { erro: `ação do bônus desconhecida: "${m[3]}" (use atirar, reparar, fugir, negociar, eventos ou qualquer teste)` };
  return { atributo: m[1], valor: Number(m[2]), acao };
}

const PADROES = {
  traco: () => ({ bonus: [], opoe: [], combina: [], herdavel: true, chanceNascer: 10 }),
  peca: () => ({ encaixe: null, efeitos: [], bonus: [], risco: null, preco: 100 }),
  lugar: (id) => ({ tipo: id, acoes: [], nomes: [] }),
  inimigo: () => ({ casco: 5, dano: 2, escudo: 0, intencoes: ['atirar'], recompensa: [], negociavel: false }),
};

export function analisarFicha(texto, arquivo, tipo) {
  const erros = [];
  const erro = (linha, mensagem) => erros.push({ arquivo, linha, mensagem });
  const linhas = paraLinhas(texto);
  let i = 0;
  while (i < linhas.length && !linhas[i].conteudo) i++;
  if (i >= linhas.length || !linhas[i].conteudo.startsWith('#')) {
    erro(linhas[i] ? linhas[i].numero : 1, 'falta o nome (linha começando com #)');
    return { ficha: null, erros };
  }
  const id = nomeDoArquivo(arquivo);
  const base = { id, nome: linhas[i].conteudo.replace(/^#+\s*/, ''), descricao: '' };
  const ficha = Object.assign(base, PADROES[tipo](id));
  i++;
  for (; i < linhas.length && linhas[i].conteudo; i++) {
    const l = linhas[i];
    const m = l.conteudo.match(/^([^:]+):\s*(.*)$/);
    if (!m) { erro(l.numero, `linha sem ":" — "${l.conteudo}"`); continue; }
    const campo = normal(m[1]), valor = m[2].trim();
    const r = aplicarCampo(tipo, ficha, campo, valor);
    if (r === false) erro(l.numero, `campo desconhecido: ${m[1].trim()}`);
    else if (typeof r === 'string') erro(l.numero, r);
  }
  ficha.descricao = linhas.slice(i).map((l) => l.conteudo).join('\n').trim();
  if (tipo === 'peca' && !ficha.encaixe) erro(1, 'a peça precisa de "encaixe:" (arma, motor, escudo ou util)');
  return { ficha, erros };
}

// Devolve true (ok), false (campo desconhecido) ou uma mensagem de erro.
function aplicarCampo(tipo, f, campo, valor) {
  const numero = (nome) => { const n = Number(valor); if (!Number.isFinite(n)) return `${nome} precisa ser um número, não "${valor}"`; f[nome === 'chance de nascer' ? 'chanceNascer' : nome] = n; return true; };
  const bonus = () => { const b = lerBonus(valor); if (b.erro) return b.erro; f.bonus.push(b); return true; };
  if (tipo === 'traco') {
    if (campo === 'bonus') return bonus();
    if (campo === 'opoe') { f.opoe.push(...lista(valor).map(chave)); return true; }
    if (campo === 'combina') { f.combina.push(...lista(valor).map(chave)); return true; }
    if (campo === 'herdavel') { f.herdavel = sim(valor); return true; }
    if (campo === 'chance de nascer') return numero('chance de nascer');
    return false;
  }
  if (tipo === 'peca') {
    if (campo === 'encaixe') {
      const e = chave(valor);
      if (!ENCAIXES.includes(e)) return `encaixe desconhecido: ${valor} (use arma, motor, escudo ou util)`;
      f.encaixe = e; return true;
    }
    if (campo === 'efeito') {
      const m = normal(valor).match(/^(\w+) \+?(-?\d+)$/);
      if (!m || !CAMPOS_PECA.includes(m[1])) return `efeito de peça inválido: "${valor}" (exemplos: "dano 3", "escudo +1", "vagas +1")`;
      f.efeitos.push({ campo: m[1], valor: Number(m[2]) }); return true;
    }
    if (campo === 'bonus') return bonus();
    if (campo === 'risco') {
      const m = normal(valor).match(/^(\d+)% (.+?) ao (\w+)$/);
      if (!m) return `risco inválido: "${valor}" (exemplo: "15% dano interno ao reparar")`;
      f.risco = { chance: Number(m[1]) / 100, resultado: m[2], quando: m[3] }; return true;
    }
    if (campo === 'preco') return numero('preco');
    return false;
  }
  if (tipo === 'lugar') {
    if (campo === 'tipo') { f.tipo = chave(valor); return true; }
    if (campo === 'acoes') {
      const originais = lista(valor), acoes = originais.map(chave);
      const ruim = originais.find((a) => !ACOES_LUGAR.includes(chave(a)));
      if (ruim) return `ação desconhecida: ${ruim} (use ${ACOES_LUGAR.join(', ')})`;
      f.acoes = acoes; return true;
    }
    if (campo === 'nomes') { f.nomes.push(...lista(valor)); return true; }
    return false;
  }
  if (tipo === 'inimigo') {
    if (['casco', 'dano', 'escudo'].includes(campo)) return numero(campo);
    if (campo === 'intencoes') {
      const originais = lista(valor), its = originais.map(chave);
      const ruim = originais.find((a) => !INTENCOES.includes(chave(a)));
      if (ruim) return `intenção desconhecida: ${ruim} (use ${INTENCOES.join(', ')})`;
      f.intencoes = its; return true;
    }
    if (campo === 'recompensa') { const e = lerEfeito(valor); if (e.erro) return e.erro; f.recompensa.push(e); return true; }
    if (campo === 'negociavel') { f.negociavel = sim(valor); return true; }
    return false;
  }
  return false;
}

export function analisarNomes(texto) {
  return paraLinhas(texto).map((l) => l.conteudo).filter(Boolean);
}
