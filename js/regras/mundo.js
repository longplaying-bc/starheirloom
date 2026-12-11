// Geração da galáxia, do tesouro e das pistas; início de uma nova dinastia.
import { criarAleatorio } from '../nucleo/aleatorio.js';
import { novoEstado } from '../nucleo/estado.js';
import { criarPersonagem } from './personagens.js';
import { encaixesPara } from './nave.js';

const RAIOS = [60, 35, 15]; // região restante após 1, 2, 3 pistas
const NOMES_RESERVA = ['Kessa', 'Varda', 'Orrin', 'Tahl', 'Mirelle', 'Quon', 'Saffra', 'Ixo', 'Belum', 'Dravo', 'Nim', 'Corva', 'Haldis', 'Yr', 'Pell', 'Zenda', 'Ossik', 'Lumen'];

export const distanciaParadas = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export function gerarMundo(rng, conteudo, { paradas: total = 15, pistas: nPistas = 3 } = {}) {
  const tipos = Object.values(conteudo.lugares);
  const usados = new Set();
  const nomeLivre = (ficha) => {
    const livres = (l) => l.filter((n) => !usados.has(n));
    const proprios = livres(ficha?.nomes || []);
    const n = rng.escolher(proprios.length ? proprios : livres(NOMES_RESERVA)) || `Parada ${usados.size + 1}`;
    usados.add(n); return n;
  };
  const paradas = {};
  const lista = [];
  for (let i = 0; i < total; i++) {
    let x, y, tentativas = 0;
    do { x = rng.inteiro(5, 95); y = rng.inteiro(5, 95); tentativas++; }
    while (tentativas < 200 && lista.some((p) => Math.hypot(p.x - x, p.y - y) < 12));
    const ficha = rng.escolher(tipos);
    const p = { id: `s${i}`, nome: nomeLivre(ficha), tipo: ficha ? ficha.tipo : 'planeta', galaxia: 'g0', x, y,
      ligacoes: [], visitada: false, descartada: false, pistaIndice: null };
    paradas[p.id] = p; lista.push(p);
  }
  const ligar = (a, b) => { if (!a.ligacoes.includes(b.id)) { a.ligacoes.push(b.id); b.ligacoes.push(a.id); } };
  // Árvore mínima (Prim): garante que tudo é alcançável.
  const dentro = new Set([lista[0].id]);
  while (dentro.size < lista.length) {
    let melhor = null;
    for (const a of lista) if (dentro.has(a.id)) for (const b of lista) if (!dentro.has(b.id)) {
      const d = distanciaParadas(a, b);
      if (!melhor || d < melhor.d) melhor = { a, b, d };
    }
    ligar(melhor.a, melhor.b); dentro.add(melhor.b.id);
  }
  // Atalhos: cada parada ganha uma ligação extra com a vizinha mais próxima ainda não ligada.
  for (const a of lista) {
    const candidata = lista.filter((b) => b !== a && !a.ligacoes.includes(b.id)).sort((p, q) => distanciaParadas(a, p) - distanciaParadas(a, q))[0];
    if (candidata && distanciaParadas(a, candidata) < 40) ligar(a, candidata);
  }
  for (const p of lista) p.ligacoes.sort();

  const inicio = lista[0];
  const sorteadas = rng.embaralhar(lista.slice(1)).slice(0, 3);
  const tesouro = sorteadas.sort((a, b) => distanciaParadas(inicio, b) - distanciaParadas(inicio, a))[0];
  const locaisPista = rng.embaralhar(lista.filter((p) => p !== inicio && p !== tesouro)).slice(0, nPistas);
  const pistas = locaisPista.map((p, indice) => { p.pistaIndice = indice; return { indice, paradaId: p.id, encontrada: false, texto: '' }; });
  return { semente: rng.estado(), galaxias: [{ id: 'g0', nome: 'Braço de Orrin' }], paradas, inicio: inicio.id, tesouro: { paradaId: tesouro.id }, pistas };
}

// Marca a pista como encontrada e descarta as paradas fora da nova região.
export function encontrarPista(mundo, indice) {
  const pista = mundo.pistas.find((p) => p.indice === indice);
  if (!pista || pista.encontrada) return 0;
  pista.encontrada = true;
  const achadas = mundo.pistas.filter((p) => p.encontrada).length;
  const raio = RAIOS[Math.min(achadas, RAIOS.length) - 1];
  const alvo = mundo.paradas[mundo.tesouro.paradaId];
  let descartadas = 0;
  const restantes = Object.values(mundo.paradas).filter((p) => !p.descartada && distanciaParadas(p, alvo) <= raio)
    .sort((a, b) => distanciaParadas(a, alvo) - distanciaParadas(b, alvo));
  // Na última pista, sobram no máximo 3 candidatas (o tesouro e as 2 mais próximas).
  const manter = new Set((achadas >= mundo.pistas.length ? restantes.slice(0, 3) : restantes).map((p) => p.id));
  for (const p of Object.values(mundo.paradas)) {
    if (!p.descartada && !manter.has(p.id)) { p.descartada = true; descartadas++; }
  }
  return descartadas;
}

function naveInicial(rng, conteudo) {
  const nave = { nome: rng.escolher(conteudo.nomes.naves || []) || 'Andorinha', casco: 8, cascoMax: 8, escudo: 0, motor: 1,
    combustivelMax: 8, cargaMax: 10, vagas: 4,
    encaixes: { arma1: null, arma2: null, motor: null, escudo: null, util1: null, util2: null }, porao: [], historico: [] };
  const pecas = Object.values(conteudo.pecas).sort((a, b) => a.preco - b.preco);
  const arma = pecas.find((p) => p.encaixe === 'arma');
  const outra = pecas.find((p) => p.encaixe !== 'arma');
  for (const p of [arma, outra]) if (p) nave.encaixes[encaixesPara(p)[0]] = { peca: p.id, quebrada: false };
  return nave;
}

export function iniciarDinastia(semente, conteudo, nomeDinastia = 'Sem Nome') {
  const estado = novoEstado(semente);
  const rng = criarAleatorio(semente);
  estado.mundo = gerarMundo(rng, conteudo);
  estado.dinastia.nome = nomeDinastia;
  const piloto = criarPersonagem(rng, conteudo, { idade: rng.inteiro(20, 25) }, estado.data);
  const tripulante = criarPersonagem(rng, conteudo, { idade: rng.inteiro(20, 45) }, estado.data);
  tripulante.lealdade = 6;
  estado.personagens[piloto.id] = piloto; estado.personagens[tripulante.id] = tripulante;
  piloto.relacoes[tripulante.id] = 2; tripulante.relacoes[piloto.id] = 2;
  estado.pilotoId = piloto.id; estado.tripulacao = [tripulante.id];
  estado.nave = naveInicial(rng, conteudo);
  estado.nave.historico.push(`Comprada usada por ${piloto.nome} ${nomeDinastia} em ${estado.data.ano}.`);
  estado.recursos = { creditos: 300, combustivel: 6, suprimentos: 10, reposicao: 3, carga: 0 };
  estado.posicao = estado.mundo.inicio;
  estado.mundo.paradas[estado.posicao].visitada = true;
  estado.telaAtual = { tipo: 'lugar', dados: null };
  estado.rng = rng.estado();
  return estado;
}
