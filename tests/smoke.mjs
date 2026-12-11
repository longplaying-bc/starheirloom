// Browser smoke test (local only): node tests/smoke.mjs
// Starts the local server, opens the game in headless Chromium and checks the basics.
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { startServer } from '../tools/server.js';

const { chromium } = createRequire(import.meta.url)('playwright');
const server = await startServer(0);
const base = `http://localhost:${server.address().port}/`;
const browser = await chromium.launch();
const errors = [];
try {
  const page = await browser.newPage();
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('404')) errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));

  await page.goto(base);
  await page.fill('input[type=text]', 'Smoke');
  await page.click('text=Begin');
  await page.waitForSelector('.scene h2');
  const stop = await page.textContent('.scene h2');
  assert.ok(stop.length > 0, 'a stop name is shown');
  const placeholder = await page.textContent('.placeholder');
  assert.match(placeholder, /art\/places\/.+\.png/, 'missing art shows the expected path');

  await page.reload();
  await page.waitForSelector('.scene h2');
  assert.equal(await page.textContent('.scene h2'), stop, 'the game resumes after a reload');

  await page.goto(base + '?author');
  await page.waitForSelector('.event-list li');
  const count = await page.$$eval('.event-list li', (l) => l.length);
  assert.ok(count >= 1, 'author screen lists events');
  await page.click('.event-list li button');
  await page.click('text=Run this event');
  await page.waitForSelector('.options');
  assert.ok(await page.$('.sandbox-banner'), 'author play is marked as a sandbox');

  await page.goto(base);
  await page.waitForSelector('.scene h2');
  assert.equal(await page.textContent('.scene h2'), stop, 'author mode did not touch the real save');

  assert.deepEqual(errors, [], 'no console errors');
  console.log(`Smoke test passed (${count} events listed).`);
} finally {
  await browser.close();
  server.close();
}
