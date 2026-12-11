// Gerador de números aleatórios com semente (mulberry32).
// O estado é um único inteiro, para caber no save.

export function restaurarAleatorio(estadoInicial) {
  let s = estadoInicial >>> 0;
  const rng = {
    proximo() {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    inteiro(min, max) { return min + Math.floor(rng.proximo() * (max - min + 1)); },
    escolher(lista) { return lista.length ? lista[Math.floor(rng.proximo() * lista.length)] : undefined; },
    embaralhar(lista) {
      const c = [...lista];
      for (let i = c.length - 1; i > 0; i--) { const j = Math.floor(rng.proximo() * (i + 1)); [c[i], c[j]] = [c[j], c[i]]; }
      return c;
    },
    chance(p) { return rng.proximo() < p; },
    estado() { return s; },
  };
  return rng;
}

export function criarAleatorio(semente) { return restaurarAleatorio(semente); }
