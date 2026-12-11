// Divide um texto em linhas com número e indentação. Tab = 2 espaços.
// Linhas que começam com // são comentários e são ignoradas.
export function paraLinhas(texto) {
  return String(texto).replace(/\r\n?/g, '\n').split('\n').map((bruta, i) => {
    const expandida = bruta.replace(/\t/g, '  ');
    const conteudo = expandida.trim();
    return { numero: i + 1, indent: expandida.length - expandida.trimStart().length, conteudo };
  }).filter((l) => !l.conteudo.startsWith('//'));
}

// Separa "texto → efeito" (ou "->") em duas partes.
export function separarSeta(s) {
  const m = s.match(/^(.*?)\s*((?:→|->).*)$/);
  return m ? [m[1].trim(), m[2].trim()] : [s.trim(), null];
}
