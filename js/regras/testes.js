// Testes de perícia: atributo + traços + peças + sorte (-2 a +2) contra a dificuldade.
// Todos os modificadores ficam visíveis para o jogador (o "efeito Balatro").
import { pecasInstaladas } from './nave.js';

function modificadores(estado, conteudo, { quemId, atributo, acao }) {
  const p = estado.personagens[quemId];
  const mods = [];
  const vale = (b) => b.atributo === atributo && (b.acao === 'qualquer' || b.acao === acao);
  for (const t of p.tracos) {
    const f = conteudo.tracos[t];
    if (!f) continue;
    for (const b of f.bonus) if (vale(b)) mods.push({ fonte: `${p.nome} (${f.nome})`, valor: b.valor });
  }
  for (const { ficha } of pecasInstaladas(estado.nave, conteudo)) {
    for (const b of ficha.bonus) if (vale(b)) mods.push({ fonte: ficha.nome, valor: b.valor });
  }
  if (p.ferido) mods.push({ fonte: `${p.nome} (ferido)`, valor: -2 });
  if (estado.memorias.regencia && quemId === estado.pilotoId) mods.push({ fonte: `${p.nome} (jovem demais)`, valor: -1 });
  return mods;
}

export function preverChance(estado, conteudo, params) {
  const p = estado.personagens[params.quemId];
  const mods = modificadores(estado, conteudo, params);
  const base = p.atributos[params.atributo] + mods.reduce((s, m) => s + m.valor, 0);
  let bons = 0;
  for (let r = -2; r <= 2; r++) if (base + r >= params.dificuldade) bons++;
  return { chance: bons / 5, base, modificadores: mods };
}

export function fazerTeste(rng, estado, conteudo, params) {
  const { chance, base, modificadores: mods } = preverChance(estado, conteudo, params);
  const rolagem = rng.inteiro(-2, 2);
  const total = base + rolagem;
  return { sucesso: total >= params.dificuldade, total, rolagem, chance, modificadores: mods,
    atributo: params.atributo, dificuldade: params.dificuldade, quemId: params.quemId };
}
