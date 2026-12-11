// Normaliza nomes de traços, peças, memórias etc. para comparação:
// minúsculas, sem acentos, espaços viram "_".
export function chave(texto) {
  return String(texto).normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase().trim().replace(/["“”]/g, '').replace(/[\s_-]+/g, '_');
}
