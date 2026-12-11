// Verificador de conteúdo: node ferramentas/verificar.js
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gerarIndice, PASTA_CONTEUDO } from './gerar-indice.js';
import { carregarConteudo } from '../js/conteudo/carregador.js';

export async function verificar(raiz = PASTA_CONTEUDO) {
  const indice = gerarIndice(raiz);
  return carregarConteudo(async (c) => (c === 'indice.json' ? JSON.stringify(indice) : readFile(join(raiz, c), 'utf8')));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const c = await verificar(process.argv[2] || PASTA_CONTEUDO);
  for (const a of c.avisos) console.log(`aviso  ${a.arquivo}:${a.linha} — ${a.mensagem}`);
  for (const e of c.erros) console.log(`ERRO   ${e.arquivo}:${e.linha} — ${e.mensagem}`);
  const n = (g) => Object.keys(c[g]).length;
  if (c.erros.length) {
    console.log(`\n${c.erros.length} problema(s) encontrado(s).`);
    process.exit(1);
  }
  console.log(`\nTudo certo! ${n('eventos')} eventos, ${n('tracos')} traços, ${n('pecas')} peças, ${n('lugares')} lugares, ${n('inimigos')} inimigos.`);
}
