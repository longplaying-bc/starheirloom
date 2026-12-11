// Música por contexto (arquivos em audio/<contexto>.mp3). Se faltar, fica em silêncio.
// Navegadores só tocam som depois do primeiro clique, então esperamos por ele.
let atual = null, contextoAtual = null, liberado = false, pendente = null;

export function tocar(contexto) {
  if (contexto === contextoAtual) return;
  if (!liberado) { pendente = contexto; return; }
  contextoAtual = contexto;
  if (atual) { atual.pause(); atual = null; }
  const a = new Audio(`audio/${contexto}.mp3`);
  a.loop = true; a.volume = 0.5;
  a.addEventListener('error', () => {}); // arquivo ausente: silêncio
  a.play().catch(() => {});
  atual = a;
}

if (typeof document !== 'undefined') {
  document.addEventListener('click', () => {
    if (liberado) return;
    liberado = true;
    if (pendente) tocar(pendente);
  }, { once: false });
}
