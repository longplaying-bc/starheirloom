// Relações entre personagens: um número de -10 (ódio) a 10 (laço forte), simétrico.
export function relacao(estado, a, b) {
  return estado.personagens[a]?.relacoes[b] ?? 0;
}

export function ajustarRelacao(estado, a, b, delta) {
  if (a === b) return;
  const pa = estado.personagens[a], pb = estado.personagens[b];
  if (!pa || !pb) return;
  const novo = Math.max(-10, Math.min(10, relacao(estado, a, b) + delta));
  pa.relacoes[b] = novo; pb.relacoes[a] = novo;
}

export function definirEstado(estado, a, b, tipo) {
  const pa = estado.personagens[a], pb = estado.personagens[b];
  if (!pa || !pb || a === b) return;
  pa.estados[b] = tipo; pb.estados[a] = tipo;
}

export function descreverRelacao(valor) {
  if (valor >= 7) return 'inseparáveis';
  if (valor >= 3) return 'amigos';
  if (valor > -3) return 'neutros';
  if (valor > -7) return 'tensos';
  return 'inimigos';
}
