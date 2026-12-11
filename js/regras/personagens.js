// Personagens: criação, envelhecimento, morte, filhos e herança de traços.
import { ATRIBUTOS } from '../conteudo/analisador-evento.js';
import { idadeEm } from '../conteudo/condicoes.js';
import { ajustarRelacao } from './relacoes.js';

export const idade = (p, data) => idadeEm(p, data);
export const IDADE_ADULTA = 16;
const limitar = (v) => Math.max(1, Math.min(5, v));

function novoId(rng) { return 'p' + rng.inteiro(0, 2 ** 30).toString(36); }

export function criarPersonagem(rng, conteudo, { idade: anos, tracos, pais = [], nome } = {}, data) {
  const atributos = {};
  for (const a of ATRIBUTOS) atributos[a] = rng.inteiro(1, 5);
  let lista = tracos;
  if (!lista) {
    const todos = rng.embaralhar(Object.keys(conteudo.tracos).filter((t) => conteudo.tracos[t].herdavel) /* traços não herdáveis são adquiridos na vida */);
    lista = todos.slice(0, rng.inteiro(2, 3));
  }
  return {
    id: novoId(rng), nome: nome || rng.escolher(conteudo.nomes.pessoas || []) || 'Sem Nome',
    nascimento: { ano: data.ano - anos, mes: data.mes }, morte: null, atributos, tracos: [...lista],
    humor: 5, lealdade: 5, ferido: false, relacoes: {}, estados: {}, pais, filhos: [], local: 'nave',
  };
}

export function gerarFilho(rng, conteudo, mae, pai, data) {
  const tracos = [];
  for (const t of [...mae.tracos, ...pai.tracos]) {
    if (conteudo.tracos[t]?.herdavel && !tracos.includes(t) && rng.chance(0.5)) tracos.push(t);
  }
  for (const t of rng.embaralhar(Object.values(conteudo.tracos))) {
    if (!tracos.includes(t.id) && rng.chance((t.chanceNascer || 0) / 100)) { tracos.push(t.id); break; }
  }
  const filho = criarPersonagem(rng, conteudo, { idade: 0, tracos, pais: [mae.id, pai.id] }, data);
  for (const a of ATRIBUTOS) filho.atributos[a] = limitar(Math.round((mae.atributos[a] + pai.atributos[a]) / 2) + rng.inteiro(-1, 1));
  mae.filhos.push(filho.id); pai.filhos.push(filho.id);
  filho.relacoes[mae.id] = 5; filho.relacoes[pai.id] = 5; mae.relacoes[filho.id] = 5; pai.relacoes[filho.id] = 5;
  return filho;
}

export const vivo = (p) => p && !p.morte;
export const aBordo = (estado) => Object.values(estado.personagens).filter((p) => vivo(p) && p.local === 'nave');

export function marcar(estado, texto) {
  estado.registroVida.push({ data: { ano: estado.data.ano, mes: estado.data.mes }, texto });
}

export function matar(estado, id, causa) {
  const p = estado.personagens[id];
  if (!vivo(p)) return null;
  p.morte = { ano: estado.data.ano, mes: estado.data.mes, causa };
  estado.tripulacao = estado.tripulacao.filter((t) => t !== id);
  const texto = `${p.nome} morreu (${causa}), aos ${idade(p, estado.data)} anos.`;
  marcar(estado, texto);
  return texto;
}

function passarMes(rng, estado, conteudo) {
  const textos = [];
  const bordo = aBordo(estado);
  // Traços que combinam ou se opõem mexem nas relações de quem convive.
  for (const a of bordo) for (const b of bordo) {
    if (a === b) continue;
    for (const t of a.tracos) {
      const f = conteudo.tracos[t];
      if (!f) continue;
      if (f.opoe.some((o) => b.tracos.includes(o))) ajustarRelacao(estado, a.id, b.id, -1);
      if (f.combina.some((o) => b.tracos.includes(o))) ajustarRelacao(estado, a.id, b.id, +1);
    }
  }
  for (const p of Object.values(estado.personagens)) {
    if (!vivo(p)) continue;
    const anos = idade(p, estado.data);
    if (p.local === 'nave' && anos === IDADE_ADULTA && p.nascimento.mes === estado.data.mes && p.id !== estado.pilotoId && !estado.tripulacao.includes(p.id)) {
      estado.tripulacao.push(p.id);
      textos.push(`${p.nome} fez ${IDADE_ADULTA} anos e assumiu um posto na tripulação.`);
      marcar(estado, `${p.nome} tornou-se adulto(a) a bordo.`);
    }
    if (anos > 50 && p.nascimento.mes === estado.data.mes && (anos - 50) % 10 === 0) p.atributos.vigor = limitar(p.atributos.vigor - 1);
    if (anos >= 100 || (anos > 50 && rng.chance((anos - 50) * 0.0015))) textos.push(matar(estado, p.id, 'velhice'));
  }
  const piloto = estado.personagens[estado.pilotoId];
  if (estado.memorias.regencia && vivo(piloto) && idade(piloto, estado.data) >= IDADE_ADULTA) {
    delete estado.memorias.regencia;
    textos.push(`${piloto.nome} atingiu a maioridade e assume o comando de fato.`);
    marcar(estado, `${piloto.nome} atingiu a maioridade e assumiu o comando de fato.`);
  }
  // Casais casados a bordo podem ter filhos.
  for (const a of aBordo(estado)) {
    for (const [bId, tipo] of Object.entries(a.estados)) {
      const b = estado.personagens[bId];
      if (tipo !== 'casados' || a.id > bId || !vivo(b) || b.local !== 'nave') continue;
      const ia = idade(a, estado.data), ib = idade(b, estado.data);
      if (ia < 16 || ia > 45 || ib < 16 || ib > 45 || !rng.chance(0.015)) continue;
      const filho = gerarFilho(rng, conteudo, a, b, estado.data);
      estado.personagens[filho.id] = filho;
      const t = `Nasceu ${filho.nome}, filho(a) de ${a.nome} e ${b.nome}.`;
      textos.push(t); marcar(estado, t);
    }
  }
  return textos;
}

// Avança o tempo semana a semana; a cada mês processa relações, idade, mortes e nascimentos.
export function envelhecer(rng, estado, conteudo, semanas) {
  const textos = [];
  for (let s = 0; s < semanas; s++) {
    estado.data.semana = (estado.data.semana || 0) + 1;
    if (estado.data.semana < 4) continue;
    estado.data.semana = 0;
    estado.data.mes++;
    if (estado.data.mes > 12) { estado.data.mes = 1; estado.data.ano++; }
    textos.push(...passarMes(rng, estado, conteudo));
  }
  return textos.filter(Boolean);
}
