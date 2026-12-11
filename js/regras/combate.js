// Combate por turnos: o jogador escolhe uma ação e quem a executa; depois o inimigo
// cumpre a intenção que estava à mostra e escolhe a próxima.
import { fazerTeste } from './testes.js';
import { valorNave, quebrarPeca, reparar } from './nave.js';
import { aBordo, matar, marcar } from './personagens.js';
import { aplicarEfeitos } from './eventos.js';

const ACOES = {
  atirar: { atributo: 'combate', nome: 'Atirar' },
  reparar: { atributo: 'tecnica', nome: 'Reparar' },
  fugir: { atributo: 'pilotagem', nome: 'Fugir' },
  negociar: { atributo: 'labia', nome: 'Negociar' },
};
const TAXA_ACORDO = 50;

function intencao(ficha, tipo, carregado) {
  const valor = tipo === 'atirar' ? ficha.dano * (carregado ? 2 : 1) : 0;
  return { tipo, valor };
}

export function iniciarCombate(inimigoId, conteudo) {
  const f = conteudo.inimigos[inimigoId];
  return { inimigoId, nome: f.nome, casco: f.casco, cascoMax: f.casco, escudo: f.escudo, turno: 0,
    carregado: false, defendendo: false, intencao: intencao(f, f.intencoes[0], false), log: [] };
}

export function descreverIntencao(it) {
  return { atirar: `vai atirar (${it.valor} de dano)`, carregar: 'está carregando um tiro forte', defender: 'vai se proteger', abordar: 'vai tentar abordar a nave' }[it.tipo];
}

function alguemNegocia(estado, conteudo) {
  return aBordo(estado).some((p) => p.tracos.some((t) => conteudo.tracos[t]?.bonus.some((b) => b.acao === 'negociar')));
}

export function acoesDeCombate(estado, conteudo, combate) {
  const ficha = conteudo.inimigos[combate.inimigoId];
  const nave = valorNave(estado.nave, conteudo);
  const lista = [
    { id: 'atirar', dificuldade: 3, disponivel: nave.dano > 0, motivo: 'Nenhuma arma funcionando.' },
    { id: 'reparar', dificuldade: 3, disponivel: estado.recursos.reposicao > 0, motivo: 'Sem peças de reposição.' },
    { id: 'fugir', dificuldade: Math.max(2, 4 - (nave.motor - 1)), disponivel: true },
    { id: 'negociar', dificuldade: 5, disponivel: ficha.negociavel || alguemNegocia(estado, conteudo), motivo: 'Eles não estão interessados em conversa.' },
  ];
  return lista.map((a) => ({ ...a, atributo: ACOES[a.id].atributo, nome: ACOES[a.id].nome, motivo: a.disponivel ? undefined : a.motivo }));
}

function destruirNave(estado) {
  const textos = [];
  for (const p of aBordo(estado)) textos.push(matar(estado, p.id, 'nave destruída em combate'));
  estado.nave = null;
  return textos;
}

export function turnoDeCombate(rng, estado, conteudo, combate, { acao, quemId }) {
  const ficha = conteudo.inimigos[combate.inimigoId];
  const textos = [];
  const quem = estado.personagens[quemId];
  const def = acoesDeCombate(estado, conteudo, combate).find((a) => a.id === acao);
  if (!def || !def.disponivel) throw new Error(def?.motivo || 'Ação inválida.');
  const teste = fazerTeste(rng, estado, conteudo, { quemId, atributo: def.atributo, dificuldade: def.dificuldade, acao });
  let fim = null;

  if (acao === 'reparar') estado.recursos.reposicao -= 1;
  if (!teste.sucesso) textos.push(`${quem.nome} tenta ${def.nome.toLowerCase()}, mas falha.`);
  else if (acao === 'atirar') {
    const critico = teste.total >= def.dificuldade + 2;
    const dano = Math.max(0, valorNave(estado.nave, conteudo).dano + (critico ? 1 : 0) - combate.escudo - (combate.defendendo ? 1 : 0));
    combate.casco = Math.max(0, combate.casco - dano);
    textos.push(`${quem.nome} acerta${critico ? ' em cheio' : ''}: ${dano} de dano.`);
    if (combate.casco <= 0) {
      fim = 'vitoria';
      textos.push(`${ficha.nome} foi derrotado!`);
      textos.push(...aplicarEfeitos(rng, estado, conteudo, ficha.recompensa, {}, {}).aplicados);
      marcar(estado, `Derrotou ${ficha.nome} em combate.`);
    }
  } else if (acao === 'reparar') {
    reparar(estado.nave, 2, conteudo);
    textos.push(`${quem.nome} remenda o casco (+2).`);
  } else if (acao === 'fugir') {
    fim = 'fuga';
    textos.push(`${quem.nome} acelera e deixa ${ficha.nome} para trás.`);
  } else if (acao === 'negociar') {
    fim = 'acordo';
    const taxa = Math.min(TAXA_ACORDO, estado.recursos.creditos);
    estado.recursos.creditos -= taxa;
    textos.push(`${quem.nome} convence ${ficha.nome} a deixar vocês em paz${taxa ? ` por ${taxa} créditos` : ''}.`);
  }
  combate.defendendo = false;

  if (!fim) {
    const it = combate.intencao;
    if (it.tipo === 'atirar') {
      const dano = Math.max(0, it.valor - valorNave(estado.nave, conteudo).escudo);
      estado.nave.casco = Math.max(0, estado.nave.casco - dano);
      textos.push(`${ficha.nome} atira: ${dano} de dano no casco.`);
      combate.carregado = false;
      if (dano > 0 && rng.chance(0.25)) {
        const ferido = rng.escolher(aBordo(estado));
        if (ferido) { ferido.ferido = true; textos.push(`${ferido.nome} se fere com o impacto.`); }
      }
      if (dano > 0 && rng.chance(0.15)) {
        const peca = quebrarPeca(rng, estado.nave, conteudo);
        if (peca) textos.push(`${peca} quebrou!`);
      }
    } else if (it.tipo === 'carregar') { combate.carregado = true; textos.push(`${ficha.nome} carrega as armas…`); }
    else if (it.tipo === 'defender') { combate.defendendo = true; textos.push(`${ficha.nome} ergue as defesas.`); }
    else if (it.tipo === 'abordar') {
      textos.push(`${ficha.nome} tenta abordar a nave!`);
      if (rng.chance(0.5)) {
        const ferido = rng.escolher(aBordo(estado));
        if (ferido) { ferido.ferido = true; textos.push(`${ferido.nome} se fere na luta corpo a corpo.`); }
      } else textos.push('A tripulação repele a abordagem.');
    }
    if (estado.nave.casco <= 0) {
      fim = 'derrota';
      textos.push(`A ${estado.nave.nome} se parte ao meio.`);
      textos.push(...destruirNave(estado));
    }
  }
  combate.turno++;
  if (!fim) combate.intencao = intencao(ficha, rng.escolher(ficha.intencoes), combate.carregado);
  combate.log.push(...textos);
  return { teste, textos, fim };
}
