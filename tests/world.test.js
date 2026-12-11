import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateWorld, revealClue, newDynasty, distanceBetween } from '../js/rules/world.js';
import { createRandom } from '../js/core/random.js';
import { save, load } from '../js/core/state.js';
import { memoryStorage, worldContent } from './helpers.js';

test('same seed gives the same world', () => {
  assert.deepEqual(generateWorld(createRandom(4), worldContent), generateWorld(createRandom(4), worldContent));
});
test('15 stops with unique names, all reachable from the start', () => {
  const w = generateWorld(createRandom(11), worldContent);
  const ids = Object.keys(w.stops);
  assert.equal(ids.length, 15);
  assert.equal(new Set(ids.map((id) => w.stops[id].name)).size, 15);
  const seen = new Set([w.startId]); const queue = [w.startId];
  while (queue.length) for (const n of w.stops[queue.shift()].links) if (!seen.has(n)) { seen.add(n); queue.push(n); }
  assert.equal(seen.size, 15);
  for (const id of ids) for (const n of w.stops[id].links) assert.ok(w.stops[n].links.includes(id), 'links are two-way');
});
test('3 clues on distinct stops, none on the treasure or the start', () => {
  for (let seed = 1; seed < 30; seed++) {
    const w = generateWorld(createRandom(seed), worldContent);
    const where = w.clues.map((c) => c.stopId);
    assert.equal(new Set(where).size, 3);
    assert.ok(!where.includes(w.treasure.stopId));
    assert.notEqual(w.treasure.stopId, w.startId);
  }
});
test('finding all clues leaves at most 3 candidate stops, including the treasure', () => {
  for (let seed = 1; seed < 30; seed++) {
    const state = newDynasty(seed, worldContent, 'Vorn');
    const hints = [revealClue(state), revealClue(state), revealClue(state)];
    for (const h of hints) assert.equal(typeof h, 'string');
    const open = Object.values(state.world.stops).filter((s) => !s.ruledOut);
    assert.ok(open.length <= 3, `seed ${seed}: ${open.length} open`);
    assert.ok(open.some((s) => s.id === state.world.treasure.stopId));
  }
});
test('later clues are never ruled out by earlier ones', () => {
  for (let seed = 1; seed < 30; seed++) {
    const state = newDynasty(seed, worldContent, 'Vorn');
    revealClue(state);
    const next = state.world.clues[1];
    assert.equal(state.world.stops[next.stopId].ruledOut, false);
  }
});
test('newDynasty sets up pilot, crew, ship and resources', () => {
  const st = newDynasty(7, worldContent, 'Vorn');
  const pilot = st.characters[st.pilotId];
  assert.match(pilot.name, / Vorn$/);
  assert.equal(st.crew.length, 0);
  assert.deepEqual(st.resources, { credits: 300, fuel: 6, supplies: 10, spares: 3, cargo: 0 });
  assert.deepEqual(st.date, { year: 3100, month: 1, week: 0, day: 0 });
  assert.equal(st.dynasty.name, 'Vorn');
  assert.equal(st.location, st.world.startId);
  assert.equal(Object.values(st.ship.slots).filter(Boolean).length, 2);
  assert.ok(distanceBetween(st.world, st.world.startId, st.world.treasure.stopId) > 0);
});
test('newDynasty survives save and load', () => {
  const st = newDynasty(7, worldContent, 'Vorn'); const s = memoryStorage();
  save(st, s); assert.deepEqual(load(s), st);
});
test('the captain starts alone, with the first name the player chose', () => {
  const st = newDynasty(7, worldContent, 'Vorn', { firstName: '  Ana ' });
  assert.equal(st.characters[st.pilotId].name, 'Ana Vorn');
  assert.deepEqual(st.crew, []);
  assert.equal(Object.keys(st.characters).length, 1);
});
test('a crew mate can still be asked for (tests and the author sandbox)', () => {
  const st = newDynasty(7, worldContent, 'Vorn', { crew: 1 });
  assert.equal(st.crew.length, 1);
});
