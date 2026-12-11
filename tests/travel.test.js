import { test } from 'node:test';
import assert from 'node:assert/strict';
import { destinations, travel, placeActions, doAction, inTrouble, defaultRescue } from '../js/rules/travel.js';
import { createRandom } from '../js/core/random.js';
import { testState, worldContent, fixedRandom } from './helpers.js';

const contentWithoutDesperate = worldContent;

test('destinations are the linked stops with fuel and months', () => {
  const st = testState();
  const d = destinations(st, worldContent);
  assert.deepEqual(d.map((x) => x.stopId).sort(), [...st.world.stops[st.location].links].sort());
  for (const x of d) { assert.ok(x.fuel >= 1); assert.equal(x.months, x.fuel); }
});
test('travel advances time and consumes fuel and supplies', () => {
  const st = testState();
  const d = destinations(st, worldContent)[0];
  const before = { ...st.resources }, date = { ...st.date };
  travel(fixedRandom(0), st, worldContent, d.stopId);
  assert.equal(st.location, d.stopId);
  assert.equal(st.resources.fuel, before.fuel - d.fuel);
  assert.equal(st.resources.supplies, Math.max(0, before.supplies - d.months * 2));
  assert.equal((st.date.year - date.year) * 12 + st.date.month - date.month, d.months);
  assert.equal(st.world.stops[d.stopId].visited, true);
});
test('travel without enough fuel is refused', () => {
  const st = testState(worldContent, { resources: { fuel: 0 } });
  assert.throws(() => travel(createRandom(1), st, worldContent, destinations(st, worldContent)[0].stopId), /fuel/);
});
test('investigate appears only where a clue waits', () => {
  const st = testState();
  assert.ok(!placeActions(st, worldContent).includes('investigate'));
  st.location = st.world.clues[0].stopId;
  assert.ok(placeActions(st, worldContent).includes('investigate'));
});
test('investigating without clue events reveals the clue here', () => {
  const st = testState();
  st.location = st.world.clues[1].stopId;
  const r = doAction(createRandom(1), st, worldContent, 'investigate');
  assert.equal(st.world.clues[1].found, true);
  assert.match(r.text, /Clue 1 of 3/);
});
test('each place action costs a week', () => {
  const st = testState();
  doAction(createRandom(1), st, worldContent, 'rest');
  assert.equal(st.date.week, 1);
});
test('repair spends a spare for 2 hull', () => {
  const st = testState(); st.ship.hull = 4;
  doAction(createRandom(1), st, worldContent, 'repair', { target: 'hull' });
  assert.equal(st.ship.hull, 6); assert.equal(st.resources.spares, 2);
});
test('buying fuel costs credits', () => {
  const st = testState();
  doAction(createRandom(1), st, worldContent, 'trade', { op: 'buy', item: 'fuel' });
  assert.equal(st.resources.fuel, 7); assert.equal(st.resources.credits, 280);
});
test('recruiting adds a candidate to the crew for 100 credits', () => {
  const st = testState();
  const offer = doAction(createRandom(1), st, worldContent, 'recruit');
  assert.equal(offer.candidates.length, 2);
  doAction(createRandom(1), st, worldContent, 'recruit', { index: 0 });
  assert.equal(st.crew.length, 2); assert.equal(st.resources.credits, 200);
});
test('out of fuel with no desperate event, the default rescue saves the player', () => {
  const st = testState(worldContent, { resources: { fuel: 0, supplies: 0, credits: 100 } });
  assert.equal(inTrouble(st, contentWithoutDesperate), true);
  defaultRescue(st);
  assert.equal(inTrouble(st, contentWithoutDesperate), false);
  assert.equal(st.resources.credits, 50);
  assert.ok(st.lifeLog.some((l) => /towed/.test(l.text)));
});
test('the treasure can be claimed after all clues', () => {
  const st = testState();
  for (const c of st.world.clues) c.found = true;
  st.location = st.world.treasure.stopId;
  assert.ok(placeActions(st, worldContent).includes('investigate'));
  const r = doAction(createRandom(1), st, worldContent, 'investigate');
  assert.equal(r.treasure, true);
  assert.equal(st.dynasty.treasureFound, true);
});
