// Condições de eventos: frase em português → objeto; e avaliação contra o estado.
import { chave } from '../nucleo/chave.js';
import { normal } from './texto.js';

const OP = '(>=|<=|>|<|=)';
const RECURSOS = '(creditos|combustivel|suprimentos|reposicao|carga|casco)';
const listaTracos = (s) => s.split(/ ou /).map(chave);

const REGRAS = [
  [/^tripulante com traco (.+)$/, (m) => ({ tipo: 'tripulanteTraco', tracos: listaTracos(m[1]) })],
  [/^piloto com traco (.+)$/, (m) => ({ tipo: 'pilotoTraco', tracos: listaTracos(m[1]) })],
  [new RegExp(`^\\{?(piloto|tripulante)\\}? idade ${OP} (\\d+)$`), (m) => ({ tipo: 'idade', quem: m[1], op: m[2], valor: Number(m[3]) })],
  [new RegExp(`^${RECURSOS} ${OP} (-?\\d+)$`), (m) => ({ tipo: 'recurso', recurso: m[1], op: m[2], valor: Number(m[3]) })],
  [new RegExp(`^tripulacao ${OP} (\\d+)$`), (m) => ({ tipo: 'tamanhoTripulacao', op: m[1], valor: Number(m[2]) })],
  [/^(nao )?lembra (.+)$/, (m) => ({ tipo: 'memoria', chave: chave(m[2]), negar: !!m[1] })],
  [new RegExp(`^pistas ${OP} (\\d+)$`), (m) => ({ tipo: 'pistas', op: m[1], valor: Number(m[2]) })],
  [/^tem peca (.+)$/, (m) => ({ tipo: 'peca', peca: chave(m[1]) })],
  [/^piloto em romance$/, () => ({ tipo: 'romance' })],
  [/^tripulante em romance$/, () => ({ tipo: 'tripulanteRomance' })],
];

export function lerCondicao(frase) {
  const n = normal(frase);
  for (const [re, criar] of REGRAS) { const m = n.match(re); if (m) return criar(m); }
  return { erro: `Não entendi a condição "${frase}".` };
}

export function comparar(a, op, b) {
  switch (op) { case '>': return a > b; case '<': return a < b; case '>=': return a >= b; case '<=': return a <= b; default: return a === b; }
}

export function idadeEm(p, data) {
  return data.ano - p.nascimento.ano - (data.mes < p.nascimento.mes ? 1 : 0);
}

const vivo = (p) => p && !p.morte;

function tripulantesVivos(estado) {
  return estado.tripulacao.map((id) => estado.personagens[id]).filter(vivo);
}

// Encontra (ou confere) o tripulante ligado que satisfaz `teste`.
function ligarTripulante(ctx, teste) {
  const { estado, ligacoes } = ctx;
  if (ligacoes.tripulante) {
    const p = estado.personagens[ligacoes.tripulante];
    return { ok: vivo(p) && teste(p), ligacoes };
  }
  let candidatos = tripulantesVivos(estado).filter(teste);
  if (ctx.rng) candidatos = ctx.rng.embaralhar(candidatos);
  if (!candidatos.length) return { ok: false, ligacoes };
  return { ok: true, ligacoes: { ...ligacoes, tripulante: candidatos[0].id } };
}

export function avaliar(cond, ctx) {
  const { estado, ligacoes } = ctx;
  const piloto = estado.personagens[estado.pilotoId];
  const r = (ok) => ({ ok: !!ok, ligacoes });
  switch (cond.tipo) {
    case 'tripulanteTraco': return ligarTripulante(ctx, (p) => cond.tracos.some((t) => p.tracos.includes(t)));
    case 'pilotoTraco': return r(piloto && cond.tracos.some((t) => piloto.tracos.includes(t)));
    case 'idade':
      if (cond.quem === 'piloto') return r(piloto && comparar(idadeEm(piloto, estado.data), cond.op, cond.valor));
      return ligarTripulante(ctx, (p) => comparar(idadeEm(p, estado.data), cond.op, cond.valor));
    case 'recurso': {
      const v = cond.recurso === 'casco' ? (estado.nave ? estado.nave.casco : 0) : estado.recursos[cond.recurso];
      return r(comparar(v, cond.op, cond.valor));
    }
    case 'tamanhoTripulacao': return r(comparar(tripulantesVivos(estado).length, cond.op, cond.valor));
    case 'memoria': return r(cond.negar ? !estado.memorias[cond.chave] : !!estado.memorias[cond.chave]);
    case 'pistas': return r(comparar(estado.mundo.pistas.filter((p) => p.encontrada).length, cond.op, cond.valor));
    case 'peca': return r(estado.nave && Object.values(estado.nave.encaixes).some((e) => e && e.peca === cond.peca && !e.quebrada));
    case 'tripulanteRomance': return ligarTripulante(ctx, (p) => p.estados[estado.pilotoId] === 'romance');
    case 'romance': return r(piloto && Object.values(piloto.estados).some((s) => s === 'romance' || s === 'casados'));
    default: return r(false);
  }
}

// Avalia uma lista de condições em sequência, acumulando as ligações.
export function avaliarTodas(conds, ctx) {
  let ligacoes = ctx.ligacoes;
  for (const c of conds) {
    const res = avaliar(c, { ...ctx, ligacoes });
    if (!res.ok) return { ok: false, ligacoes: ctx.ligacoes };
    ligacoes = res.ligacoes;
  }
  return { ok: true, ligacoes };
}
