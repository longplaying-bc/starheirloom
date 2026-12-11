// Carrega todo o conteúdo do jogo a partir de conteudo/indice.json.
// `lerArquivo(caminho)` recebe caminhos relativos à pasta conteudo/.
import { analisarEvento } from './analisador-evento.js';
import { analisarFicha, analisarNomes } from './analisador-ficha.js';
import { verificarReferencias } from './verificador.js';
import { nomeDoArquivo } from './analisador-evento.js';

const TIPOS = { tracos: 'traco', pecas: 'peca', lugares: 'lugar', inimigos: 'inimigo' };
const NOMES_GRUPO = { eventos: 'evento', tracos: 'traço', pecas: 'peça', lugares: 'lugar', inimigos: 'inimigo' };

export async function carregarConteudo(lerArquivo) {
  const indice = JSON.parse(await lerArquivo('indice.json'));
  const c = { eventos: {}, tracos: {}, pecas: {}, lugares: {}, inimigos: {}, nomes: { pessoas: [], naves: [] }, erros: [], avisos: [], fontes: {} };
  const comErro = new Set();

  const guardar = (grupo, item, arquivo) => {
    if (c[grupo][item.id]) {
      c.erros.push({ arquivo, linha: 1, mensagem: `já existe outro ${NOMES_GRUPO[grupo]} com o nome "${item.id}" (${c[grupo][item.id].arquivo}) — renomeie um dos arquivos` });
      comErro.add(arquivo);
      return;
    }
    item.arquivo = arquivo;
    c[grupo][item.id] = item;
  };

  for (const arquivo of indice.eventos || []) {
    const texto = await lerArquivo(arquivo); c.fontes[arquivo] = texto;
    const { evento, erros } = analisarEvento(texto, arquivo);
    c.erros.push(...erros);
    if (erros.length) comErro.add(arquivo);
    if (evento) guardar('eventos', evento, arquivo);
  }
  for (const [grupo, tipo] of Object.entries(TIPOS)) {
    for (const arquivo of indice[grupo] || []) {
      const texto = await lerArquivo(arquivo); c.fontes[arquivo] = texto;
      const { ficha, erros } = analisarFicha(texto, arquivo, tipo);
      c.erros.push(...erros);
      if (ficha) guardar(grupo, ficha, arquivo);
    }
  }
  for (const arquivo of indice.nomes || []) {
    c.nomes[nomeDoArquivo(arquivo)] = analisarNomes(await lerArquivo(arquivo));
  }

  const { erros, avisos } = verificarReferencias(c);
  c.erros.push(...erros); c.avisos.push(...avisos);
  for (const e of erros) comErro.add(e.arquivo);
  // Eventos com qualquer erro ficam de fora do jogo (o resto funciona).
  for (const [id, ev] of Object.entries(c.eventos)) if (comErro.has(ev.arquivo)) delete c.eventos[id];
  return c;
}
