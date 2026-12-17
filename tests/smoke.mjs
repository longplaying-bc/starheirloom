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
  await page.fill('input[aria-label="First name"]', 'Ana');
  await page.selectOption('select[aria-label="Captain"]', 'man');
  await page.fill('input[aria-label="Family name"]', 'Smoke');
  await page.click('text=Begin');
  await page.waitForSelector('.scene h2');
  assert.match(await page.textContent('.crewline'), /Ana \(captain\)$/, 'the captain has the chosen name and starts alone');
  assert.match(await page.textContent('.status'), /month 1, day 1/, 'the day of the month is shown');

  // The departure screen shows a map with the reachable stops.
  await page.click('text=Depart');
  await page.waitForSelector('svg.starmap');
  const reachable = await page.$$eval('svg.starmap .reachable', (l) => l.length);
  const listed = await page.$$eval('.destinations li', (l) => l.length);
  assert.equal(reachable, listed, 'every destination is marked on the map');
  assert.ok(await page.$('svg.starmap .here'), 'the map marks where you are');
  await page.click('text=Stay');
  await page.waitForSelector('.scene h2');

  // Give the captain a crew mate (the game starts alone) for the next checks.
  await page.evaluate(() => {
    const st = JSON.parse(localStorage.getItem('heirs.save.v1'));
    const p = st.characters[st.pilotId];
    st.characters.mate = { ...p, id: 'mate', name: 'Kara Doe', traits: ['silver_tongue'], relations: {}, bonds: {}, children: [], parents: [] };
    st.crew = ['mate'];
    localStorage.setItem('heirs.save.v1', JSON.stringify(st));
  });
  await page.reload();
  await page.waitForSelector('.crewline');

  // Traits show only their name; the numbers are in the hover text.
  await page.click('nav >> text=Crew');
  await page.waitForSelector('.traits li');
  assert.match(await page.textContent('.person h3'), /Ana Smoke \(he\/him\)/, 'the captain shows the chosen pronouns');
  const traitText = await page.$$eval('.traits li', (l) => l.map((x) => x.textContent).join(' | '));
  assert.ok(!/[+−-]\d/.test(traitText), `trait bonuses are hidden: ${traitText}`);
  assert.match(await page.locator('.person').nth(1).locator('.traits li').first().getAttribute('title'), /prices 10% better/, 'trait powers show on hover');
  assert.ok(await page.$('table.relations'), 'the crew screen shows a table of relations with numbers');
  await page.click('text=Back');
  await page.waitForSelector('.scene h2');
  const stop = await page.textContent('.scene h2');
  assert.ok(stop.length > 0, 'a stop name is shown');
  const placeholder = await page.textContent('.placeholder');
  assert.match(placeholder, /art\/places\/.+\.png/, 'missing art shows the expected path');

  await page.reload();
  await page.waitForSelector('.scene h2');
  assert.equal(await page.textContent('.scene h2'), stop, 'the game resumes after a reload');

  // Talking to the crew: a button per crew member, with the relation band.
  const talkBtn = '.crewline button.talk';
  assert.match(await page.textContent(talkBtn), /[♥☺·☹✖]/, 'crew buttons show the relation band');
  await page.click(talkBtn);
  await page.waitForSelector('.scene h2');
  if (await page.$('.options')) {
    await page.click('.options button');
    await page.click('button.primary');
  }
  await page.waitForSelector(talkBtn);
  assert.match(await page.textContent(talkBtn), /talked/, 'a crew member talked to is marked');
  assert.ok(await page.$eval(talkBtn, (b) => b.disabled), 'and cannot be talked to again here');

  // A queued happening shows before the stop.
  await page.evaluate(() => {
    const st = JSON.parse(localStorage.getItem('heirs.save.v1'));
    const mate = st.crew[0];
    st.characters[mate].relations[st.pilotId] = -8; st.characters[st.pilotId].relations[mate] = -8;
    st.characters[mate].traits = [];
    st.queue = [{ kind: 'theft', crew: mate }];
    st.screen = { type: 'place', data: null };
    localStorage.setItem('heirs.save.v1', JSON.stringify(st));
  });
  await page.reload();
  await page.waitForSelector('.happening, .options');
  assert.match(await page.textContent('#screen'), /credits/i, 'the theft (written event or fallback) is shown');
  if (await page.$('.options')) await page.click('.options button');
  await page.click('button.primary');
  await page.waitForSelector('.crewline');

  // Prison: a week only passes on a click, never on a redraw.
  await page.evaluate(() => {
    const st = JSON.parse(localStorage.getItem('heirs.save.v1'));
    st.captivity = { captor: 'police', since: { ...st.date }, weeks: 0, stopId: st.location, news: [] };
    st.characters[st.pilotId].whereabouts = 'prison';
    st.screen = { type: 'place', data: null };
    localStorage.setItem('heirs.save.v1', JSON.stringify(st));
  });
  await page.reload();
  await page.waitForSelector('text=Another week');
  assert.match(await page.textContent('.status'), /Imprisoned by police · week 0/, 'the prison banner is shown');
  await page.reload();
  await page.waitForSelector('text=Another week');
  assert.match(await page.textContent('.status'), /week 0/, 'a reload does not pass a week');
  await page.click('text=Another week');
  await page.waitForSelector('text=week 1');
  await page.evaluate(() => {
    const st = JSON.parse(localStorage.getItem('heirs.save.v1'));
    st.captivity = null; st.characters[st.pilotId].whereabouts = 'ship';
    st.screen = { type: 'place', data: null };
    localStorage.setItem('heirs.save.v1', JSON.stringify(st));
  });
  await page.reload();
  await page.waitForSelector('.crewline');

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
