// Fim de uma vida: crônica, escolha de herdeiro e o que passa para a próxima geração.
import { idade, vivo, marcar, IDADE_ADULTA } from './personagens.js';
import { relacao } from './relacoes.js';
import { encaixesPara } from './nave.js';

export function vidaTerminou(estado) {
  return !vivo(estado.personagens[estado.pilotoId]);
}

const IMPORTANTE = /morreu|casaram|romance|Nasceu|pista|tesouro|Derrotou|maioridade/;

export function escreverCronica(estado) {
  const p = estado.personagens[estado.pilotoId];
  const data = p.morte || estado.data;
  const anos = idade(p, data);
  const marcos = estado.registroVida.map((r, i) => ({ ...r, i }))
    .filter((r) => !r.texto.startsWith(`${p.nome} morreu`));
  const peso = (r) => (r.cronica ? 2 : IMPORTANTE.test(r.texto) ? 1 : 0);
  const escolhidos = [...marcos].sort((a, b) => peso(b) - peso(a) || a.i - b.i).slice(0, 5).sort((a, b) => a.i - b.i);
  const partes = [`${p.nome} ${estado.dinastia.nome}, ${anos} anos.`, ...escolhidos.map((r) => r.texto)];
  const faltam = estado.mundo.pistas.filter((x) => !x.encontrada).length;
  if (estado.dinastia.tesouroEncontrado) partes.push('Encontrou o tesouro perdido.');
  if (p.morte) partes.push(`Morreu (${p.morte.causa})${!estado.dinastia.tesouroEncontrado && faltam ? `, a ${faltam} pista${faltam > 1 ? 's' : ''} do tesouro` : ''}.`);
  return partes.join(' ');
}

export function herdeirosPossiveis(estado) {
  const p = estado.personagens[estado.pilotoId];
  const filhos = p.filhos.map((id) => estado.personagens[id]).filter(vivo)
    .map((f) => ({ id: f.id, tipo: 'filho', menor: idade(f, estado.data) < IDADE_ADULTA }));
  const tripulantes = estado.tripulacao.map((id) => estado.personagens[id])
    .filter((t) => vivo(t) && t.lealdade >= 5 && !p.filhos.includes(t.id))
    .map((t) => ({ id: t.id, tipo: 'tripulante', menor: false }));
  return [...filhos, ...tripulantes];
}

function registrarCronica(estado) {
  const p = estado.personagens[estado.pilotoId];
  if (estado.dinastia.cronicas.some((c) => c.personagemId === p.id)) return;
  estado.dinastia.cronicas.push({ personagemId: p.id, nome: p.nome, geracao: estado.dinastia.geracao, texto: escreverCronica(estado), nascimento: p.nascimento, morte: p.morte });
}

function naveVelha(conteudo) {
  const nave = { nome: 'Sucata Teimosa', casco: 5, cascoMax: 8, escudo: 0, motor: 1, combustivelMax: 8, cargaMax: 10, vagas: 4,
    encaixes: { arma1: null, arma2: null, motor: null, escudo: null, util1: null, util2: null }, porao: [], historico: [] };
  const arma = Object.values(conteudo.pecas).filter((p) => p.encaixe === 'arma').sort((a, b) => a.preco - b.preco)[0];
  if (arma) nave.encaixes[encaixesPara(arma)[0]] = { peca: arma.id, quebrada: false };
  return nave;
}

export function passarHeranca(rng, estado, conteudo, herdeiroId) {
  const antigo = estado.personagens[estado.pilotoId];
  const herdeiro = estado.personagens[herdeiroId];
  registrarCronica(estado);
  estado.recursos.creditos = Math.floor(estado.recursos.creditos * 0.25);
  estado.recursos.carga = Math.floor(estado.recursos.carga * 0.5);
  if (!estado.nave) {
    estado.nave = naveVelha(conteudo);
    estado.nave.historico.push(`Comprada às pressas por ${herdeiro.nome} depois que a nave da família se perdeu.`);
  }
  if (herdeiro.local !== 'nave') { estado.posicao = herdeiro.local; herdeiro.local = 'nave'; }
  estado.tripulacao = estado.tripulacao.filter((id) => id !== herdeiroId);
  estado.pilotoId = herdeiroId;

  // Quem não confia no novo comando vai embora.
  const saem = [];
  for (const id of [...estado.tripulacao]) {
    const t = estado.personagens[id];
    if (antigo.filhos.includes(id)) continue;
    if (t.lealdade < 3 || relacao(estado, id, herdeiroId) < 0) {
      t.local = estado.posicao; saem.push(t.nome);
      estado.tripulacao = estado.tripulacao.filter((x) => x !== id);
    }
  }
  if (idade(herdeiro, estado.data) < IDADE_ADULTA) {
    const regente = estado.tripulacao.map((id) => estado.personagens[id]).filter(vivo).sort((a, b) => b.lealdade - a.lealdade)[0];
    estado.memorias.regencia = { desde: { ano: estado.data.ano, mes: estado.data.mes }, sobre: regente ? regente.id : null };
  }
  estado.dinastia.geracao++;
  estado.registroVida = [];
  estado.nave.historico.push(`Herdada por ${herdeiro.nome} em ${estado.data.ano} (geração ${estado.dinastia.geracao}).`);
  marcar(estado, `${herdeiro.nome} assumiu o comando da ${estado.nave.nome}.`);
  return { saem };
}

export function encerrarDinastia(estado, motivo) {
  registrarCronica(estado);
  const n = estado.dinastia.geracao, nome = estado.dinastia.nome;
  const p = estado.personagens[estado.pilotoId];
  estado.dinastia.terminada = true;
  estado.dinastia.final = motivo === 'tesouro'
    ? `A família ${nome} encontrou o tesouro perdido depois de ${n} geraç${n > 1 ? 'ões' : 'ão'}. ${p.nome} viveu para ver o fim da busca.`
    : `A família ${nome} terminou com ${p.nome}. Não restou ninguém para continuar a busca pelo tesouro.`;
  return estado.dinastia.final;
}
