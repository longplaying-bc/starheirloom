// Viagem entre paradas, ações em cada lugar e situações de apuro.
import { distanciaParadas } from './mundo.js';
import { envelhecer, aBordo, marcar, criarPersonagem } from './personagens.js';
import { escolherEvento } from './eventos.js';
import { valorNave, reparar, consertarPeca } from './nave.js';

export const PRECOS = { combustivel: 15, suprimentos: 5, reposicao: 30 };
const CHANCE_EVENTO_VIAGEM = 0.35;

const paradaAtual = (estado) => estado.mundo.paradas[estado.posicao];
const fichaLugar = (conteudo, parada) => Object.values(conteudo.lugares).find((l) => l.tipo === parada.tipo);

export function destinosPossiveis(estado) {
  const aqui = paradaAtual(estado);
  return aqui.ligacoes.map((id) => {
    const custo = Math.max(1, Math.round(distanciaParadas(aqui, estado.mundo.paradas[id]) / 25));
    return { paradaId: id, combustivel: custo, meses: custo, alcancavel: estado.recursos.combustivel >= custo };
  });
}

export function viajar(rng, estado, conteudo, paradaId) {
  const destino = destinosPossiveis(estado).find((d) => d.paradaId === paradaId);
  if (!destino) throw new Error('Não há rota direta para esse destino.');
  if (!destino.alcancavel) throw new Error('Não há combustível suficiente para essa viagem.');
  estado.recursos.combustivel -= destino.combustivel;
  const consumo = destino.meses * aBordo(estado).length;
  const faltou = consumo > estado.recursos.suprimentos;
  estado.recursos.suprimentos = Math.max(0, estado.recursos.suprimentos - consumo);
  const textos = envelhecer(rng, estado, conteudo, destino.meses * 4);
  if (faltou) {
    textos.push('Os suprimentos acabaram no meio da viagem. Todos chegam fracos e famintos.');
    for (const p of aBordo(estado)) p.humor = Math.max(0, p.humor - 2);
  }
  estado.posicao = paradaId;
  const p = paradaAtual(estado);
  if (!p.visitada) { p.visitada = true; marcar(estado, `Chegou pela primeira vez a ${p.nome}.`); }
  const eventoViagem = rng.chance(CHANCE_EVENTO_VIAGEM) ? escolherEvento(rng, estado, conteudo, 'viagem') : null;
  return { eventoViagem, textos };
}

const todasPistas = (estado) => estado.mundo.pistas.every((p) => p.encontrada);

export function acoesDoLugar(estado, conteudo) {
  const aqui = paradaAtual(estado);
  const acoes = [...(fichaLugar(conteudo, aqui)?.acoes || ['explorar'])];
  const pistaAqui = estado.mundo.pistas.some((p) => p.paradaId === aqui.id && !p.encontrada);
  if (pistaAqui || (todasPistas(estado) && !aqui.descartada && !estado.dinastia.tesouroEncontrado)) acoes.push('investigar');
  return acoes;
}

export function eventoPistaPadrao() {
  return { id: '_pista_padrao', titulo: 'Rastros do Tesouro', lugar: ['pista'], condicoes: [], peso: 1, unico: false,
    texto: 'Entre destroços e registros esquecidos, {piloto} encontra coordenadas riscadas à mão. Alguém esteve aqui procurando a mesma coisa.',
    opcoes: [{ texto: 'Copiar as coordenadas', linha: 0, mostrarSe: [], teste: null, efeitos: [{ tipo: 'pista' }], resultado: 'O mapa fica um pouco menos vazio.', sucesso: null, falha: null }] };
}

export function mercado(estado, conteudo) {
  // Oferta muda por lugar e por ano, mas é estável enquanto você está lá.
  const semente = [...estado.posicao].reduce((s, c) => s + c.charCodeAt(0), 0) + estado.data.ano;
  const pecas = Object.keys(conteudo.pecas).sort();
  const oferta = pecas.filter((_, i) => (i * 7 + semente) % 3 === 0).slice(0, 4);
  return { pecas: oferta, precos: PRECOS };
}

export function comprar(estado, conteudo, { recurso, quantidade = 1, peca }) {
  if (peca) {
    const f = conteudo.pecas[peca];
    if (estado.recursos.creditos < f.preco) throw new Error('Faltam créditos.');
    estado.recursos.creditos -= f.preco; estado.nave.porao.push(peca);
    return `Comprou ${f.nome}.`;
  }
  const custo = PRECOS[recurso] * quantidade;
  if (recurso === 'combustivel' && estado.recursos.combustivel + quantidade > valorNave(estado.nave, conteudo).combustivelMax) throw new Error('Não cabe tanto no tanque.');
  if (estado.recursos.creditos < custo) throw new Error('Faltam créditos.');
  estado.recursos.creditos -= custo; estado.recursos[recurso] += quantidade;
  return `Comprou ${quantidade} de ${recurso}.`;
}

export function venderPeca(estado, conteudo, peca) {
  const i = estado.nave.porao.indexOf(peca);
  if (i < 0) throw new Error('Essa peça não está no porão.');
  estado.nave.porao.splice(i, 1);
  const valor = Math.floor(conteudo.pecas[peca].preco / 2);
  estado.recursos.creditos += valor;
  return `Vendeu ${conteudo.pecas[peca].nome} por ${valor} créditos.`;
}

export const CUSTO_RECRUTA = 100;
export function candidatosRecruta(rng, estado, conteudo) {
  return [0, 1].map(() => criarPersonagem(rng, conteudo, { idade: rng.inteiro(18, 55) }, estado.data));
}
export function contratar(estado, conteudo, candidato) {
  if (estado.tripulacao.length + 1 >= valorNave(estado.nave, conteudo).vagas) throw new Error('Não há vaga a bordo.');
  if (estado.recursos.creditos < CUSTO_RECRUTA) throw new Error('Faltam créditos.');
  estado.recursos.creditos -= CUSTO_RECRUTA;
  candidato.lealdade = 4;
  estado.personagens[candidato.id] = candidato; estado.tripulacao.push(candidato.id);
  marcar(estado, `${candidato.nome} juntou-se à tripulação.`);
  return `${candidato.nome} agora faz parte da tripulação.`;
}

// Cada ação custa 1 semana.
export function fazerAcao(rng, estado, conteudo, acao, opcoes = {}) {
  const textos = envelhecer(rng, estado, conteudo, 1);
  const r = { textos, evento: null };
  const aqui = paradaAtual(estado);
  if (acao === 'explorar') {
    r.evento = escolherEvento(rng, estado, conteudo, aqui.tipo) || escolherEvento(rng, estado, conteudo, 'qualquer');
    if (!r.evento) textos.push('Você explora, mas nada de interessante acontece.');
  } else if (acao === 'investigar') {
    const pistaAqui = estado.mundo.pistas.find((p) => p.paradaId === aqui.id && !p.encontrada);
    if (pistaAqui) {
      r.evento = escolherEvento(rng, estado, conteudo, 'pista') || { evento: eventoPistaPadrao(), ligacoes: {} };
    } else if (todasPistas(estado) && aqui.id === estado.mundo.tesouro.paradaId) {
      estado.dinastia.tesouroEncontrado = true;
      marcar(estado, `Encontrou o tesouro perdido em ${aqui.nome}!`);
      r.tesouro = true;
      textos.push(`Depois de gerações de busca, o tesouro está diante de vocês, em ${aqui.nome}.`);
    } else {
      aqui.descartada = true;
      textos.push(`Vocês vasculham ${aqui.nome} inteira. O tesouro não está aqui.`);
    }
  } else if (acao === 'reparar') {
    const tecnico = Math.max(...aBordo(estado).map((p) => p.atributos.tecnica));
    if (estado.recursos.reposicao >= 1) estado.recursos.reposicao -= 1;
    else if (estado.recursos.creditos >= 40) estado.recursos.creditos -= 40;
    else { textos.push('Sem peças de reposição nem créditos para o reparo.'); return r; }
    if (opcoes.tipo === 'peca') { consertarPeca(estado.nave, opcoes.encaixe); textos.push('A peça voltou a funcionar.'); }
    else { reparar(estado.nave, 2 + (tecnico >= 5 ? 1 : 0), conteudo); textos.push('O casco foi remendado.'); }
    for (const [, e] of Object.entries(estado.nave.encaixes)) {
      const f = e && !e.quebrada && conteudo.pecas[e.peca];
      if (f?.risco?.quando === 'reparar' && rng.chance(f.risco.chance)) {
        estado.nave.casco = Math.max(1, estado.nave.casco - 1);
        textos.push(`${f.nome} falhou durante o reparo: ${f.risco.resultado}.`);
      }
    }
  } else if (acao === 'descansar') {
    for (const p of aBordo(estado)) {
      p.humor = Math.min(10, p.humor + 1);
      if (p.ferido && rng.chance(0.5)) { p.ferido = false; textos.push(`${p.nome} se recuperou dos ferimentos.`); }
    }
    textos.push('A tripulação descansa.');
  } else if (acao === 'comerciar') {
    r.mercado = mercado(estado, conteudo);
  } else if (acao === 'recrutar') {
    r.candidatos = candidatosRecruta(rng, estado, conteudo);
  }
  return r;
}

export function emApuros(estado, conteudo) {
  if (estado.recursos.suprimentos <= 0) return true;
  const menor = Math.min(...destinosPossiveis(estado).map((d) => d.combustivel));
  if (estado.recursos.combustivel >= menor) return false;
  const temMercado = (fichaLugar(conteudo, paradaAtual(estado))?.acoes || []).includes('comerciar');
  return !(temMercado && estado.recursos.creditos >= PRECOS.combustivel * (menor - estado.recursos.combustivel));
}

export function resgateDePadrao(estado) {
  estado.recursos.combustivel += 2;
  estado.recursos.suprimentos += 3;
  estado.recursos.creditos = Math.floor(estado.recursos.creditos / 2);
  estado.registroVida.push({ data: { ano: estado.data.ano, mes: estado.data.mes }, texto: 'Foi rebocado por caridade.', cronica: true });
  return 'Uma nave de peregrinos rebocou vocês por caridade, e cobrou metade dos seus créditos pela "doação voluntária".';
}
