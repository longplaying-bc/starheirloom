// Forma do estado do jogo, salvamento automático e exportar/importar.
// Morte definitiva: existe um único save por dinastia.

export const CHAVE_SAVE = 'herdeiros.save.v1';

export function novoEstado(semente) {
  return {
    versao: 1,
    rng: semente >>> 0,
    data: { ano: 3100, mes: 1, semana: 0 },
    dinastia: { nome: '', geracao: 1, cronicas: [], terminada: false, tesouroEncontrado: false },
    pilotoId: null,
    personagens: {},
    tripulacao: [],
    nave: null,
    recursos: { creditos: 0, combustivel: 0, suprimentos: 0, reposicao: 0, carga: 0 },
    mundo: { semente: semente >>> 0, galaxias: [], paradas: {}, tesouro: null, pistas: [] },
    posicao: null,
    memorias: {},
    eventosVistos: {},
    registroVida: [],
    telaAtual: { tipo: 'inicio', dados: null },
  };
}

function armazenamentoPadrao() { return globalThis.localStorage; }

export function salvar(estado, armazenamento = armazenamentoPadrao()) {
  armazenamento.setItem(CHAVE_SAVE, JSON.stringify(estado));
}

export function carregar(armazenamento = armazenamentoPadrao()) {
  const texto = armazenamento.getItem(CHAVE_SAVE);
  if (!texto) return null;
  try { return validar(JSON.parse(texto)); } catch { return null; }
}

export function apagarSave(armazenamento = armazenamentoPadrao()) {
  armazenamento.removeItem(CHAVE_SAVE);
}

export function exportar(estado) { return JSON.stringify(estado, null, 1); }

export function importar(texto, conteudo) {
  let estado;
  try { estado = validar(JSON.parse(texto)); } catch { throw new Error('Save inválido: o arquivo não é um save deste jogo.'); }
  limparReferencias(estado, conteudo);
  return estado;
}

function validar(e) {
  if (!e || typeof e !== 'object' || e.versao !== 1 || !e.personagens || !e.recursos) throw new Error('save inválido');
  return e;
}

// Remove referências a conteúdo que não existe mais (traço/peça/evento apagado ou renomeado).
export function limparReferencias(estado, conteudo) {
  const avisos = [];
  for (const p of Object.values(estado.personagens)) {
    const antes = p.tracos;
    p.tracos = antes.filter((t) => conteudo.tracos[t]);
    for (const t of antes) if (!conteudo.tracos[t]) avisos.push(`Traço "${t}" de ${p.nome} não existe mais e foi removido.`);
  }
  if (estado.nave) {
    for (const [encaixe, item] of Object.entries(estado.nave.encaixes || {})) {
      if (item && !conteudo.pecas[item.peca]) {
        avisos.push(`Peça "${item.peca}" não existe mais e foi removida da nave.`);
        estado.nave.encaixes[encaixe] = null;
      }
    }
    estado.nave.porao = (estado.nave.porao || []).filter((p) => {
      if (!conteudo.pecas[p]) { avisos.push(`Peça "${p}" não existe mais e foi removida do porão.`); return false; }
      return true;
    });
  }
  for (const id of Object.keys(estado.eventosVistos || {})) {
    if (!conteudo.eventos[id]) delete estado.eventosVistos[id];
  }
  for (const a of avisos) console.warn(a);
  return avisos;
}
