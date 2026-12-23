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
  page.setDefaultTimeout(8000);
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

  // A fight: split the crew between the posts.
  const edit = (fn, arg) => page.evaluate(([src, a]) => {
    const st = JSON.parse(localStorage.getItem('heirs.save.v1'));
    new Function('st', 'a', src)(st, a);
    localStorage.setItem('heirs.save.v1', JSON.stringify(st));
  }, [fn, arg]);
  const saved = () => page.evaluate(() => localStorage.getItem('heirs.save.v1'));
  // The shape the old version saved: it must still open.
  await edit(`
    const old = { enemyId: 'thug', name: 'Thug', hull: 40, hullMax: 40, shield: 0, turn: 1, charged: false, intent: { type: 'shoot', value: 1 }, log: [] };
    for (const id of [st.pilotId, 'mate']) Object.assign(st.characters[id], { traits: [], wounded: false, mood: 5, whereabouts: 'ship', attributes: { piloting: 3, toughness: 3, tech: 3, charm: 5 } });
    st.crew = ['mate']; st.queue = []; st.mutiny = null; st.ship.hull = st.ship.hullMax; st.resources.credits = 500;
    st.screen = { type: 'combat', data: { combat: old, last: { lines: ['x'], check: null, action: {} } } };`);
  await page.reload();
  await page.waitForSelector('.posts');
  const chance = (post) => page.textContent(`.post[data-post="${post}"] .chance`);
  assert.equal(await chance('shoot'), '100%', 'both start on Shoot');
  assert.ok(await page.$('.post[data-post="repair"].empty'), 'nobody on Repair');
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/combat-start.png`, fullPage: true });
  const before = await saved();
  await page.click('.crew-post[data-who="mate"] button[data-post="repair"]');
  assert.equal(await chance('shoot'), '60%', 'one left on Shoot');
  assert.equal(await chance('repair'), '60%');
  assert.equal(await page.getAttribute('.crew-post[data-who="mate"] button[data-post="repair"]', 'aria-pressed'), 'true');
  assert.equal(JSON.parse(await saved()).rng, JSON.parse(before).rng, 'choosing posts rolls nothing');
  await page.setViewportSize({ width: 390, height: 400 });
  await page.locator('text=Go!').scrollIntoViewIfNeeded();
  const scrolled = await page.evaluate(() => scrollY);
  await page.click('.crew-post[data-who="mate"] button[data-post="flee"]');
  assert.ok(scrolled > 100 && await page.evaluate(() => scrollY) > 100, 'changing posts keeps the page where it was');
  await page.click('.crew-post[data-who="mate"] button[data-post="repair"]');
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.click('text=Go!');
  await page.waitForSelector('.turn-result');
  assert.equal(JSON.parse(await saved()).screen.data.combat.turn, 2, 'a turn went by');
  if (process.env.SHOTS) {
    await page.screenshot({ path: `${process.env.SHOTS}/combat.png`, fullPage: true });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({ path: `${process.env.SHOTS}/combat-phone.png`, fullPage: true });
  }

  // The interaction screen survives a reload, and choosing goes on with the fight or ends it.
  await edit(`const d = st.screen.data; d.combat.parley = { ids: [st.pilotId] }; st.screen = { type: 'parley', data: { combat: d.combat } };`);
  for (let i = 0; i < 2; i++) { await page.reload(); await page.waitForSelector('.parley .options button'); }
  assert.match(await page.textContent('.parley .options'), /Back to the fight/);
  if (process.env.SHOTS) {
    await page.screenshot({ path: `${process.env.SHOTS}/parley-phone.png`, fullPage: true });
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.screenshot({ path: `${process.env.SHOTS}/parley.png`, fullPage: true });
  }
  await page.click('.parley .options button:not([disabled])');
  await page.waitForSelector('.posts, .combat-end');
  assert.equal(JSON.parse(await saved()).screen.data.combat.parley, null);
  // The Interact row doesn't promise a chance when the people on it have nothing to say.
  await edit(`
    const c = { enemyId: 'pirate_cutter', name: 'Pirate Cutter', hull: 9, hullMax: 9, shield: 0, turn: 1, charged: false, intent: { type: 'charge', value: 0 }, log: [],
      used: [0, 1], posts: { shoot: ['mate'], repair: [], flee: [], interact: [st.pilotId] }, shipShield: 2, repair: 'shield' };
    st.characters.mate.traits = ['ex-smuggler']; st.ship.hull = 4; st.resources.spares = 2;
    st.screen = { type: 'combat', data: { combat: c } };`);
  await page.reload();
  await page.waitForSelector('.posts');
  assert.match(await page.textContent('.post[data-post="interact"]'), /No one there has anything to say/);
  assert.equal(await page.$('.post[data-post="interact"] .chance'), null);
  // With the shield full, sending someone to Repair by hand picks the hull, in plain sight.
  await page.click('.crew-post[data-who="mate"] button[data-post="repair"]');
  assert.match(await page.textContent('.repair-choice button[aria-pressed="true"]'), /1 spare/);

  // A fight on foot, from an event: the bars, who is about to be hit, and the posts.
  const shot = async (name) => { if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${name}.png`, fullPage: true }); };
  await edit(`
    for (const id of [st.pilotId, 'mate']) Object.assign(st.characters[id], { traits: [], wounded: false, attributes: { piloting: 1, toughness: 4, tech: 4, charm: 4 } });
    const next = { type: 'fight', id: 'drunk_miner', with: ['crew', 'pilot'] };
    st.screen = { type: 'event', data: { eventId: 'bar-brawl', bindings: { crew: 'mate' }, result: { index: 1, text: 'He swings.', check: null, applied: [], next, bindings: { crew: 'mate' } } } };`);
  await page.reload();
  await page.click('text=Fight!');
  await page.waitForSelector('.fight .foe');
  assert.match(await page.textContent('.foe .intent'), /Next, hits (Ana|Kara) for 1/);
  assert.match(await page.textContent('.fighter[data-who="mate"]'), /6\/6/);
  assert.equal(await chance('attack'), '100%');
  await page.click('.crew-post[data-who="mate"] button[data-post="help"]');
  assert.equal(await page.$$eval('.help-who button[aria-pressed="true"]', (l) => l.length), 1, 'someone is picked to be helped');
  await page.setViewportSize({ width: 390, height: 400 });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no sideways scrolling');
  await page.locator('text=Go!').scrollIntoViewIfNeeded();
  await page.click('.crew-post[data-who="mate"] button[data-post="flee"]');
  assert.ok(await page.evaluate(() => scrollY) > 100, 'changing posts keeps the page where it was');
  await page.click('.crew-post[data-who="mate"] button[data-post="help"]');
  await page.setViewportSize({ width: 390, height: 844 }); await shot('fight-phone');
  await page.setViewportSize({ width: 1280, height: 720 }); await shot('fight');
  await page.click('text=Go!');
  await page.waitForSelector('.fight .turn-result, .combat-end');
  // (Without the art: the placeholder of a missing picture appears a moment later.)
  const words = () => page.evaluate(() => { const s = document.querySelector('#screen').cloneNode(true); s.querySelectorAll('.scene > :first-child').forEach((a) => a.remove()); return s.textContent; });
  const turn = await words();
  await page.reload(); await page.waitForSelector('.fight, .combat-end');
  assert.equal(await words(), turn, 'the same turn after a reload');
  // Winning tells the event's ending, and only once.
  await edit(`
    const c = st.screen.data.combat; st.resources.credits = 100;
    c.story = { eventId: 'bar-brawl', index: 1, option: 'Let {crew} handle it', bindings: { crew: 'mate' } };
    c.foes[0].life = 1; c.fighters.forEach((f) => { f.life = f.lifeMax; }); c.posts = { attack: [st.pilotId, 'mate'], help: [], flee: [], interact: [] };
    st.screen = { type: 'fight', data: { combat: c } };`);
  await page.reload(); await page.waitForSelector('.fight .foe');
  await page.click('text=Go!'); await page.waitForSelector('.combat-end');
  assert.match(await page.textContent('.combat-end'), /One punch\. The bar applauds/);
  await shot('fight-end');
  const credits = JSON.parse(await saved()).resources.credits; assert.equal(credits, 130);
  await page.reload(); await page.waitForSelector('.combat-end');
  assert.equal(JSON.parse(await saved()).resources.credits, credits, 'the ending is not applied again');
  await page.click('text=Continue'); await page.waitForSelector('.crewline');
  await edit(`st.screen = { type: 'place', data: null };`);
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
