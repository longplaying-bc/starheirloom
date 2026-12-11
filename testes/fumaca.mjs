// Teste de fumaça no navegador (local): node testes/fumaca.mjs
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
// Usa o Playwright instalado globalmente (não é dependência do jogo).
const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch { playwright = require(`${execSync('npm root -g').toString().trim()}/playwright`); }
const { chromium } = playwright;
import assert from 'node:assert/strict';
import { criarServidor } from '../ferramentas/servidor.js';
import { escreverIndice } from '../ferramentas/gerar-indice.js';

escreverIndice();
const servidor = criarServidor();
await new Promise((ok) => servidor.listen(0, ok));
const base = `http://localhost:${servidor.address().port}`;
const navegador = await chromium.launch();
const erros = [];
try {
  const pagina = await navegador.newPage();
  pagina.on('pageerror', (e) => erros.push(e.message));
  pagina.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) erros.push(m.text()); });
  pagina.on('dialog', (d) => d.accept());

  await pagina.goto(base + '/');
  await pagina.fill('input[type=text]', 'Vorn');
  await pagina.click('text=Começar');
  const nomeParada = await pagina.textContent('.lugar h2');
  assert.ok(nomeParada && nomeParada.length > 1, 'deveria mostrar o nome da parada');
  assert.ok(await pagina.locator('.placeholder', { hasText: 'arte/lugares/' }).count() >= 1, 'arte ausente deveria virar placeholder');

  // Joga um pouco: explora e resolve o que aparecer.
  for (let i = 0; i < 6; i++) {
    if (await pagina.locator('.lugar').count()) await pagina.click('.acoes button >> nth=0');
    if (await pagina.locator('.evento .opcao button').count()) await pagina.click('.evento .opcao button >> nth=0');
    if (await pagina.locator('button:has-text("Continuar")').count()) await pagina.click('button:has-text("Continuar")');
    if (await pagina.locator('.combate .opcao button:not([disabled])').count()) await pagina.click('.combate .opcao button:not([disabled]) >> nth=0');
    if (await pagina.locator('.barra button:has-text("Lugar")').count()) await pagina.click('.barra button:has-text("Lugar")');
  }
  // Viaja pelo mapa.
  await pagina.click('.barra button:has-text("Mapa")');
  await pagina.click('.tela-mapa .acoes button:not([disabled]) >> nth=0');
  const telaAntes = await pagina.evaluate(() => JSON.parse(localStorage.getItem('herdeiros.save.v1')).telaAtual.tipo);
  await pagina.reload();
  await pagina.waitForSelector('main > *');
  const telaDepois = await pagina.evaluate(() => JSON.parse(localStorage.getItem('herdeiros.save.v1')).telaAtual.tipo);
  assert.equal(telaDepois, telaAntes, 'recarregar deveria voltar para a mesma tela');

  // Outras telas abrem sem erro.
  if (await pagina.locator('.barra').count()) {
    for (const t of ['Nave', 'Tripulação', 'Dinastia']) { await pagina.click(`.barra button:has-text("${t}")`); await pagina.waitForSelector('main section'); }
  }

  // Modo autor.
  await pagina.goto(base + '/?autor');
  await pagina.waitForSelector('.autor');
  assert.ok(await pagina.locator('.autor .evento-item').count() >= 1, 'modo autor deveria listar eventos');
  await pagina.click('.autor .evento-item button >> nth=0');
  await pagina.waitForSelector('.evento');
  assert.ok(await pagina.locator('.evento .opcao').count() >= 1, 'testar evento deveria abrir a tela de evento');

  assert.deepEqual(erros, []);
  console.log('Fumaça: tudo certo.');
} finally {
  await navegador.close();
  servidor.close();
}
