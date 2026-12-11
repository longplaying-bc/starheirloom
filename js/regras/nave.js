// A nave: valores somando peças, quebra, reparo e troca de peças.
export const ENCAIXES_NAVE = ['arma1', 'arma2', 'motor', 'escudo', 'util1', 'util2'];
const CAMPO = { dano: 'dano', escudo: 'escudo', motor: 'motor', vagas: 'vagas', carga: 'carga', casco: 'cascoMax', combustivel: 'combustivelMax' };

export function pecasInstaladas(nave, conteudo) {
  if (!nave) return [];
  return Object.entries(nave.encaixes).filter(([, e]) => e && !e.quebrada && conteudo.pecas[e.peca])
    .map(([encaixe, e]) => ({ encaixe, ficha: conteudo.pecas[e.peca] }));
}

export function valorNave(nave, conteudo) {
  const v = { dano: 0, escudo: nave.escudo, motor: nave.motor, vagas: nave.vagas, carga: nave.cargaMax, cascoMax: nave.cascoMax, combustivelMax: nave.combustivelMax };
  for (const { ficha } of pecasInstaladas(nave, conteudo)) for (const ef of ficha.efeitos) v[CAMPO[ef.campo]] += ef.valor;
  return v;
}

export function quebrarPeca(rng, nave, conteudo) {
  const inteiras = Object.values(nave.encaixes).filter((e) => e && !e.quebrada);
  if (!inteiras.length) return null;
  const alvo = rng.escolher(inteiras);
  alvo.quebrada = true;
  return conteudo.pecas[alvo.peca]?.nome || alvo.peca;
}

export function reparar(nave, quantidade, conteudo) {
  nave.casco = Math.min(valorNave(nave, conteudo).cascoMax, nave.casco + quantidade);
}

export function consertarPeca(nave, encaixe) {
  if (nave.encaixes[encaixe]) nave.encaixes[encaixe].quebrada = false;
}

export function pecasQuebradas(nave) {
  return Object.entries(nave.encaixes).filter(([, e]) => e && e.quebrada).map(([encaixe]) => encaixe);
}

export function encaixesPara(ficha) {
  return ENCAIXES_NAVE.filter((e) => e.replace(/\d$/, '') === ficha.encaixe);
}

export function instalarPeca(nave, conteudo, pecaId, encaixe) {
  const ficha = conteudo.pecas[pecaId];
  if (!ficha || !encaixesPara(ficha).includes(encaixe)) throw new Error(`A peça "${ficha?.nome || pecaId}" não encaixa em "${encaixe}".`);
  const i = nave.porao.indexOf(pecaId);
  if (i >= 0) nave.porao.splice(i, 1);
  const antiga = nave.encaixes[encaixe];
  if (antiga) nave.porao.push(antiga.peca);
  nave.encaixes[encaixe] = { peca: pecaId, quebrada: false };
}
