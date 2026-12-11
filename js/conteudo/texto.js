// Normalização para comparar frases: minúsculas, sem acentos, espaços únicos.
export function normal(frase) {
  return String(frase).normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase().replace(/\s+/g, ' ').trim();
}
