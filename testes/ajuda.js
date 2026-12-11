// Utilitários só para testes.
export function mapaFalso() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
}

export function personagemTeste(over = {}) {
  return {
    id: 'p1', nome: 'Teste', nascimento: { ano: 3070, mes: 1 }, morte: null,
    atributos: { pilotagem: 3, combate: 3, tecnica: 3, labia: 3, ciencia: 3, vigor: 3 },
    tracos: [], humor: 5, lealdade: 5, ferido: false, relacoes: {}, estados: {}, pais: [], filhos: [], local: 'nave',
    ...over,
  };
}

// RNG falso: inteiro(-2,2) devolve sempre `rolagem`; proximo() devolve `p`.
export function rngFixo(rolagem = 0, p = 0.99) {
  const r = {
    proximo: () => p,
    inteiro: (min, max) => (min === -2 && max === 2 ? rolagem : Math.max(min, Math.min(max, min))),
    escolher: (l) => l[0],
    embaralhar: (l) => [...l],
    chance: (x) => p < x,
    estado: () => 1,
  };
  return r;
}

// Simula a pasta conteudo/ a partir de um objeto { 'eventos/x.txt': 'texto' }.
export function arquivosFalsos(arquivos) {
  const indice = { eventos: [], tracos: [], pecas: [], lugares: [], inimigos: [], nomes: [] };
  for (const caminho of Object.keys(arquivos)) indice[caminho.split('/')[0]].push(caminho);
  return async (caminho) => {
    if (caminho === 'indice.json') return JSON.stringify(indice);
    if (!(caminho in arquivos)) throw new Error('não encontrado: ' + caminho);
    return arquivos[caminho];
  };
}

// Conteúdo mínimo para testes de regras.
export function conteudoTeste() {
  const traco = (id, nome, extra = {}) => ({ id, nome, descricao: '', bonus: [], opoe: [], combina: [], herdavel: true, chanceNascer: 0, ...extra });
  return {
    eventos: {}, lugares: {}, inimigos: {},
    tracos: {
      artilheira: traco('artilheira', 'Artilheira', { bonus: [{ atributo: 'combate', valor: 1, acao: 'atirar' }] }),
      imprudente: traco('imprudente', 'Imprudente', { opoe: ['covarde'] }),
      covarde: traco('covarde', 'Covarde'),
      maldito: traco('maldito', 'Maldito', { herdavel: false }),
      lider: traco('lider', 'Líder', { bonus: [{ atributo: 'labia', valor: 1, acao: 'qualquer' }] }),
    },
    pecas: {
      canhao_velho: { id: 'canhao_velho', nome: 'Canhão Velho', encaixe: 'arma', efeitos: [{ campo: 'dano', valor: 3 }], bonus: [], risco: null, preco: 80 },
      mira_laser: { id: 'mira_laser', nome: 'Mira Laser', encaixe: 'util', efeitos: [], bonus: [{ atributo: 'combate', valor: 1, acao: 'atirar' }], risco: null, preco: 120 },
      escudo_basico: { id: 'escudo_basico', nome: 'Escudo Básico', encaixe: 'escudo', efeitos: [{ campo: 'escudo', valor: 1 }], bonus: [], risco: null, preco: 100 },
    },
    nomes: { pessoas: ['Kara', 'Bo', 'Lia', 'Tia'], naves: ['Andorinha'] },
    erros: [], avisos: [], fontes: {},
  };
}

export function naveTeste(over = {}) {
  return { nome: 'Andorinha', casco: 8, cascoMax: 8, escudo: 0, motor: 1, combustivelMax: 8, cargaMax: 10, vagas: 4,
    encaixes: { arma1: { peca: 'canhao_velho', quebrada: false }, arma2: null, motor: null, escudo: null, util1: null, util2: null },
    porao: [], historico: [], ...over };
}
