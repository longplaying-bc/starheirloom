// Servidor local simples: node ferramentas/servidor.js  → http://localhost:8080
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { escreverIndice } from './gerar-indice.js';

const raiz = fileURLToPath(new URL('..', import.meta.url));
const tipos = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.md': 'text/plain; charset=utf-8',
  '.png': 'image/png', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg' };

export function criarServidor() {
  return http.createServer(async (req, res) => {
    let caminho = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (caminho.endsWith('/')) caminho += 'index.html';
    if (caminho === '/conteudo/indice.json') escreverIndice(); // sempre atualizado
    const arquivo = normalize(join(raiz, caminho));
    if (!arquivo.startsWith(raiz)) { res.writeHead(403).end(); return; }
    try {
      const dados = await readFile(arquivo);
      res.writeHead(200, { 'content-type': tipos[extname(arquivo)] || 'application/octet-stream', 'cache-control': 'no-store' });
      res.end(dados);
    } catch { res.writeHead(404).end('não encontrado'); }
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  escreverIndice();
  const porta = Number(process.env.PORTA || 8080);
  criarServidor().listen(porta, () => console.log(`Jogo em http://localhost:${porta}`));
}
