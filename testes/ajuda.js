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
