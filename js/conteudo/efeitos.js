// Efeitos de eventos: frase em português → objeto.
import { chave } from '../nucleo/chave.js';
import { normal } from './texto.js';

const QUEM = '\\{(tripulante|piloto|alvo)\\}';
const CAMPOS = '(lealdade|humor|pilotagem|combate|tecnica|labia|ciencia|vigor)';

const REGRAS = [
  [/^(creditos|combustivel|suprimentos|reposicao|carga|casco) ([+-]\d+)$/, (m) => ({ tipo: 'recurso', recurso: m[1], delta: Number(m[2]) })],
  [new RegExp(`^${QUEM} ${CAMPOS} ([+-]\\d+)$`), (m) => ({ tipo: 'atributo', quem: m[1], campo: m[2], delta: Number(m[3]) })],
  [new RegExp(`^${QUEM} (ganha|perde) traco (.+)$`), (m) => ({ tipo: 'traco', quem: m[1], traco: chave(m[3]), ganhar: m[2] === 'ganha' })],
  [new RegExp(`^${QUEM} (fica )?ferid[oa]$`), (m) => ({ tipo: 'ferir', quem: m[1] })],
  [new RegExp(`^${QUEM} morre$`), (m) => ({ tipo: 'morrer', quem: m[1] })],
  [new RegExp(`^relacao ${QUEM} ${QUEM} ([+-]\\d+)$`), (m) => ({ tipo: 'relacao', a: m[1], b: m[2], delta: Number(m[3]) })],
  [new RegExp(`^(romance|casamento) ${QUEM} ${QUEM}$`), (m) => ({ tipo: m[1], a: m[2], b: m[3] })],
  [/^(lembrar|esquecer): ?(.+)$/, (m) => ({ tipo: 'memoria', chave: chave(m[2]), lembrar: m[1] === 'lembrar' })],
  [/^pista$/, () => ({ tipo: 'pista' })],
  [/^recrutar$/, () => ({ tipo: 'recrutar' })],
  [/^recrutar com traco (.+)$/, (m) => ({ tipo: 'recrutar', traco: chave(m[1]) })],
  [/^ganhar peca (.+)$/, (m) => ({ tipo: 'ganharPeca', peca: chave(m[1]) })],
  [/^quebrar peca aleatoria$/, () => ({ tipo: 'quebrarPeca' })],
  [/^tempo \+(\d+) (mes|meses|semana|semanas)$/, (m) => ({ tipo: 'tempo', semanas: Number(m[1]) * (m[2].startsWith('mes') ? 4 : 1) })],
  [/^(?:→|->) ?(combate|evento): ?(.+)$/, (m) => ({ tipo: m[1] === 'combate' ? 'irCombate' : 'irEvento', id: chave(m[2]) })],
];

export function lerEfeito(frase) {
  const cronica = String(frase).trim().match(/^cr[oô]nica:\s*(.+)$/i);
  if (cronica) return { tipo: 'cronica', texto: cronica[1].trim() };
  const n = normal(frase);
  for (const [re, criar] of REGRAS) { const m = n.match(re); if (m) return criar(m); }
  return { erro: `Não entendi o efeito "${frase}".` };
}
