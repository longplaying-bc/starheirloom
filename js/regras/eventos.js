// Motor de eventos: escolher um evento possível, mostrar com nomes, aplicar a opção escolhida.
import { avaliarTodas } from '../conteudo/condicoes.js';
import { criarPersonagem, envelhecer, matar, marcar, vivo } from './personagens.js';
import { ajustarRelacao, definirEstado } from './relacoes.js';
import { quebrarPeca, valorNave } from './nave.js';
import { encontrarPista } from './mundo.js';
import { fazerTeste, preverChance } from './testes.js';

const ESPECIAIS = ['desespero', 'pista'];
const NOME_RECURSO = { creditos: 'créditos', combustivel: 'combustível', suprimentos: 'suprimentos', reposicao: 'reposição', carga: 'carga', casco: 'casco' };
const NOME_CAMPO = { lealdade: 'lealdade', humor: 'humor', pilotagem: 'Pilotagem', combate: 'Combate', tecnica: 'Técnica', labia: 'Lábia', ciencia: 'Ciência', vigor: 'Vigor' };
const sinal = (n) => (n < 0 ? `−${-n}` : `+${n}`);

function cabe(evento, contexto) {
  if (evento.lugar.includes(contexto)) return true;
  return evento.lugar.includes('qualquer') && !ESPECIAIS.includes(contexto);
}

export function escolherEvento(rng, estado, conteudo, contexto) {
  const candidatos = [];
  for (const ev of Object.values(conteudo.eventos)) {
    const vistos = estado.eventosVistos[ev.id] || 0;
    if (!cabe(ev, contexto) || (ev.unico && vistos)) continue;
    const r = avaliarTodas(ev.condicoes, { estado, ligacoes: {}, rng });
    if (r.ok) candidatos.push({ evento: ev, ligacoes: r.ligacoes, peso: ev.peso / (1 + vistos) });
  }
  if (!candidatos.length) return null;
  let alvo = rng.proximo() * candidatos.reduce((s, c) => s + c.peso, 0);
  let escolhido = candidatos[candidatos.length - 1];
  for (const c of candidatos) { alvo -= c.peso; if (alvo < 0) { escolhido = c; break; } }
  estado.eventosVistos[escolhido.evento.id] = (estado.eventosVistos[escolhido.evento.id] || 0) + 1;
  return { evento: escolhido.evento, ligacoes: escolhido.ligacoes };
}

const quemId = (estado, ligacoes, quem) => (quem === 'piloto' ? estado.pilotoId : ligacoes[quem]);

export function textoComNomes(texto, estado, ligacoes = {}) {
  const nome = (q) => estado.personagens[quemId(estado, ligacoes, q)]?.nome || 'alguém';
  return String(texto)
    .replace(/\{piloto\}/g, nome('piloto')).replace(/\{tripulante\}/g, nome('tripulante')).replace(/\{alvo\}/g, nome('alvo'))
    .replace(/\{lugar\}/g, estado.mundo.paradas[estado.posicao]?.nome || 'lugar nenhum')
    .replace(/\{nave\}/g, estado.nave?.nome || 'a nave');
}

export function opcoesVisiveis(evento, estado, ligacoes) {
  return evento.opcoes.map((o, i) => [o, i]).filter(([o]) => avaliarTodas(o.mostrarSe, { estado, ligacoes }).ok).map(([, i]) => i);
}

// Quem da tripulação a bordo (piloto incluído) tem mais chance no teste.
export function melhorParaTeste(estado, conteudo, atributo, acao = 'eventos') {
  const pessoas = [estado.pilotoId, ...estado.tripulacao].filter((id) => vivo(estado.personagens[id]) && estado.personagens[id].local === 'nave');
  let melhor = null;
  for (const id of pessoas) {
    const { chance, base } = preverChance(estado, conteudo, { quemId: id, atributo, dificuldade: 0, acao });
    if (!melhor || base > melhor.base) melhor = { id, base, chance };
  }
  return melhor ? melhor.id : estado.pilotoId;
}

export function aplicarEfeito(rng, estado, conteudo, ef, ligacoes, contexto = {}) {
  const alvoId = ef.quem ? quemId(estado, ligacoes, ef.quem) : null;
  const alvo = alvoId ? estado.personagens[alvoId] : null;
  if (ef.quem && !vivo(alvo)) return null;
  switch (ef.tipo) {
    case 'recurso': {
      if (ef.recurso === 'casco') {
        if (!estado.nave) return null;
        estado.nave.casco = Math.max(0, Math.min(valorNave(estado.nave, conteudo).cascoMax, estado.nave.casco + ef.delta));
      } else estado.recursos[ef.recurso] = Math.max(0, estado.recursos[ef.recurso] + ef.delta);
      return `${sinal(ef.delta)} ${NOME_RECURSO[ef.recurso]}`;
    }
    case 'atributo': {
      const social = ef.campo === 'lealdade' || ef.campo === 'humor';
      const tabela = social ? alvo : alvo.atributos;
      tabela[ef.campo] = Math.max(social ? 0 : 1, Math.min(social ? 10 : 5, tabela[ef.campo] + ef.delta));
      return `${alvo.nome}: ${NOME_CAMPO[ef.campo]} ${sinal(ef.delta)}`;
    }
    case 'traco': {
      const nomeTraco = conteudo.tracos[ef.traco]?.nome || ef.traco;
      if (ef.ganhar) { if (alvo.tracos.includes(ef.traco)) return null; alvo.tracos.push(ef.traco); return `${alvo.nome} ganhou o traço ${nomeTraco}`; }
      if (!alvo.tracos.includes(ef.traco)) return null;
      alvo.tracos = alvo.tracos.filter((t) => t !== ef.traco);
      return `${alvo.nome} perdeu o traço ${nomeTraco}`;
    }
    case 'ferir': alvo.ferido = true; return `${alvo.nome} ficou ferido(a)`;
    case 'morrer': return matar(estado, alvoId, contexto.causa || 'tragédia');
    case 'relacao': case 'romance': case 'casamento': {
      const a = quemId(estado, ligacoes, ef.a), b = quemId(estado, ligacoes, ef.b);
      const pa = estado.personagens[a], pb = estado.personagens[b];
      if (!vivo(pa) || !vivo(pb) || a === b) return null;
      if (ef.tipo === 'relacao') { ajustarRelacao(estado, a, b, ef.delta); return `${pa.nome} e ${pb.nome}: relação ${sinal(ef.delta)}`; }
      definirEstado(estado, a, b, ef.tipo === 'romance' ? 'romance' : 'casados');
      ajustarRelacao(estado, a, b, 2);
      const t = ef.tipo === 'romance' ? `${pa.nome} e ${pb.nome} começaram um romance` : `${pa.nome} e ${pb.nome} se casaram`;
      marcar(estado, t + '.');
      return t;
    }
    case 'memoria':
      if (ef.lembrar) estado.memorias[ef.chave] = { desde: { ano: estado.data.ano, mes: estado.data.mes }, sobre: ligacoes.tripulante || null };
      else delete estado.memorias[ef.chave];
      return null;
    case 'pista': {
      const aqui = estado.mundo.pistas.find((p) => p.paradaId === estado.posicao && !p.encontrada);
      const pista = aqui || estado.mundo.pistas.find((p) => !p.encontrada);
      if (!pista) return null;
      encontrarPista(estado.mundo, pista.indice);
      const n = estado.mundo.pistas.filter((p) => p.encontrada).length;
      marcar(estado, `Encontrou uma pista do tesouro (${n}/${estado.mundo.pistas.length}).`);
      return `Pista do tesouro encontrada! (${n}/${estado.mundo.pistas.length})`;
    }
    case 'cronica': {
      const t = textoComNomes(ef.texto, estado, ligacoes);
      estado.registroVida.push({ data: { ano: estado.data.ano, mes: estado.data.mes }, texto: t, cronica: true });
      return null;
    }
    case 'recrutar': {
      const vagas = valorNave(estado.nave, conteudo).vagas;
      if (estado.tripulacao.length + 1 >= vagas) return 'Não há vaga a bordo para mais ninguém.';
      const p = criarPersonagem(rng, conteudo, { idade: rng.inteiro(18, 50), tracos: undefined }, estado.data);
      if (ef.traco && !p.tracos.includes(ef.traco)) p.tracos.push(ef.traco);
      p.lealdade = 4;
      estado.personagens[p.id] = p; estado.tripulacao.push(p.id);
      marcar(estado, `${p.nome} juntou-se à tripulação.`);
      return `${p.nome} juntou-se à tripulação`;
    }
    case 'ganharPeca': estado.nave?.porao.push(ef.peca); return `Peça no porão: ${conteudo.pecas[ef.peca]?.nome || ef.peca}`;
    case 'quebrarPeca': { const n = estado.nave && quebrarPeca(rng, estado.nave, conteudo); return n ? `${n} quebrou` : null; }
    case 'tempo': {
      const textos = envelhecer(rng, estado, conteudo, ef.semanas);
      return [`O tempo passa (${ef.semanas} semana(s))`, ...textos].join('. ');
    }
    default: return null;
  }
}

// Aplica uma lista de efeitos. Devolve frases legíveis e para onde seguir (combate/evento).
export function aplicarEfeitos(rng, estado, conteudo, efeitos, ligacoes, contexto) {
  const aplicados = []; let seguir = null;
  for (const ef of efeitos) {
    if (ef.tipo === 'irCombate') { seguir = { tipo: 'combate', id: ef.id }; continue; }
    if (ef.tipo === 'irEvento') { seguir = { tipo: 'evento', id: ef.id }; continue; }
    const frase = aplicarEfeito(rng, estado, conteudo, ef, ligacoes, contexto);
    if (frase) aplicados.push(frase);
  }
  return { aplicados, seguir };
}

export function escolherOpcao(rng, estado, conteudo, { evento, ligacoes }, indice, quem) {
  const opcao = evento.opcoes[indice];
  const contexto = { causa: evento.titulo.toLowerCase() };
  let teste = null, texto = opcao.resultado, efeitos = [...opcao.efeitos];
  if (opcao.teste) {
    const id = quem || melhorParaTeste(estado, conteudo, opcao.teste.atributo);
    teste = fazerTeste(rng, estado, conteudo, { quemId: id, ...opcao.teste, acao: 'eventos' });
    const ramo = teste.sucesso ? opcao.sucesso : opcao.falha;
    texto = [texto, ramo.texto].filter(Boolean).join(' ');
    efeitos = [...efeitos, ...ramo.efeitos];
  }
  const { aplicados, seguir } = aplicarEfeitos(rng, estado, conteudo, efeitos, ligacoes, contexto);
  return { texto: textoComNomes(texto || '', estado, ligacoes), teste, aplicados, seguir };
}
