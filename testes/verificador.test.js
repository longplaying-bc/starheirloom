import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { carregarConteudo } from '../js/conteudo/carregador.js';
import { gerarIndice } from '../ferramentas/gerar-indice.js';
import { arquivosFalsos } from './ajuda.js';

const evento = (corpo) => `# X\nlugar: estação\n${corpo}\n\nT.\n\n* Ok\n  - créditos +1\n`;
const base = { 'lugares/estacao.txt': '# Estação\ntipo: estação\n', 'tracos/apostador.txt': '# Apostador\n' };

test('conteúdo válido carrega sem erros', async () => {
  const c = await carregarConteudo(arquivosFalsos({ ...base, 'eventos/x.txt': evento('condição: tripulante com traço Apostador') }));
  assert.deepEqual(c.erros, []);
  assert.ok(c.eventos.x); assert.ok(c.tracos.apostador); assert.ok(c.lugares.estacao);
});
test('traço com erro de digitação sugere o nome certo', async () => {
  const c = await carregarConteudo(arquivosFalsos({ ...base, 'eventos/x.txt': evento('condição: tripulante com traço Apostadr') }));
  assert.equal(c.erros.length, 1);
  assert.equal(c.erros[0].arquivo, 'eventos/x.txt');
  assert.equal(c.erros[0].linha, 3);
  assert.match(c.erros[0].mensagem, /traço "Apostadr" não existe — você quis dizer "Apostador"\?/);
});
test('evento com erro fica de fora do jogo', async () => {
  const c = await carregarConteudo(arquivosFalsos({ ...base, 'eventos/x.txt': evento('condição: tripulante com traço Apostadr') }));
  assert.equal(c.eventos.x, undefined);
});
test('combate para inimigo inexistente é erro', async () => {
  const c = await carregarConteudo(arquivosFalsos({ ...base, 'eventos/x.txt': '# X\nlugar: estação\n\nT.\n\n* Brigar\n  → combate: fantasma\n' }));
  assert.match(c.erros[0].mensagem, /inimigo "fantasma" não existe/);
});
test('lugar desconhecido é erro', async () => {
  const c = await carregarConteudo(arquivosFalsos({ ...base, 'eventos/x.txt': '# X\nlugar: cassino\n\nT.\n\n* Ok\n  - créditos +1\n' }));
  assert.match(c.erros[0].mensagem, /lugar "cassino" não existe/);
});
test('memória lembrada e nunca consultada é só aviso', async () => {
  const c = await carregarConteudo(arquivosFalsos({ ...base, 'eventos/x.txt': '# X\nlugar: estação\n\nT.\n\n* Ok\n  - lembrar: segredo\n' }));
  assert.deepEqual(c.erros, []);
  assert.match(c.avisos[0].mensagem, /segredo/);
});
test('ids repetidos são erro', async () => {
  const c = await carregarConteudo(arquivosFalsos({ ...base, 'eventos/a/x.txt': evento(''), 'eventos/b/x.txt': evento('') }));
  assert.match(c.erros[0].mensagem, /já existe outro evento com o nome "x"/);
});
test('nomes carregam por arquivo', async () => {
  const c = await carregarConteudo(arquivosFalsos({ 'nomes/pessoas.txt': 'Kara\nBo\n' }));
  assert.deepEqual(c.nomes.pessoas, ['Kara', 'Bo']);
});
test('gerarIndice lista .txt em subpastas', () => {
  const raiz = mkdtempSync(join(tmpdir(), 'herd-'));
  mkdirSync(join(raiz, 'eventos', 'viagem'), { recursive: true }); mkdirSync(join(raiz, 'tracos'));
  writeFileSync(join(raiz, 'eventos', 'viagem', 'a.txt'), ''); writeFileSync(join(raiz, 'tracos', 'b.txt'), ''); writeFileSync(join(raiz, 'tracos', 'leia.md'), '');
  const ind = gerarIndice(raiz);
  assert.deepEqual(ind.eventos, ['eventos/viagem/a.txt']);
  assert.deepEqual(ind.tracos, ['tracos/b.txt']);
  assert.deepEqual(ind.pecas, []);
});
