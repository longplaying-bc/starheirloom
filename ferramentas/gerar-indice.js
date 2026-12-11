// Gera conteudo/indice.json: a lista de arquivos de conteúdo.
// O navegador não consegue listar pastas, por isso o índice existe.
import { readdirSync, statSync, writeFileSync, existsSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

export const PASTAS = ['eventos', 'tracos', 'pecas', 'lugares', 'inimigos', 'nomes'];

function listar(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).sort().flatMap((n) => {
    const c = join(dir, n);
    if (statSync(c).isDirectory()) return listar(c);
    return n.toLowerCase().endsWith('.txt') ? [c] : [];
  });
}

export function gerarIndice(raiz) {
  const indice = {};
  for (const p of PASTAS) indice[p] = listar(join(raiz, p)).map((c) => relative(raiz, c).split('\\').join('/'));
  return indice;
}

export const PASTA_CONTEUDO = fileURLToPath(new URL('../conteudo/', import.meta.url));

export function escreverIndice(raiz = PASTA_CONTEUDO) {
  const indice = gerarIndice(raiz);
  writeFileSync(join(raiz, 'indice.json'), JSON.stringify(indice, null, 1));
  return indice;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const ind = escreverIndice();
  console.log(`Índice gerado: ${Object.values(ind).flat().length} arquivo(s).`);
}
