import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseSheet } from '../js/content/parse-sheet.js';
import { parseEvent } from '../js/content/parse-event.js';
import { passTime } from '../js/rules/characters.js';
import { chooseOption } from '../js/rules/events.js';
import { doAction, mouths } from '../js/rules/travel.js';
import { testState, worldContent, fixedRandom } from './helpers.js';

const sheet = (text) => { const { sheet: s, errors } = parseSheet(text, 't.txt', 'trait'); assert.deepEqual(errors, []); return s; };
const traits = {
  cheerful: sheet('# Cheerful\nmood floor: 3\n\nx'),
  melancholic: sheet('# Melancholic\nmood drifts to: 2\n\nx'),
  glutton: sheet('# Glutton\neats: 2\n\nx'),
  light_eater: sheet('# Light Eater\neats: 0.5\n\nx'),
  natural_leader: sheet('# Natural Leader\nleader: yes\n\nx'),
  medic: sheet('# Medic\nmedic: yes\n\nx'),
  sickly: sheet('# Sickly\nsickly: 100\n\nx'),
  frail: sheet('# Frail\nlifespan: -10\n\nx'),
  fertile: sheet('# Fertile\nfertility: 3\n\nx'),
  superstitious: sheet('# Superstitious\nsuperstitious: yes\n\nx'),
};
const content = { ...worldContent, traits };
// The captain gets no random traits, so only Kara's matter.
function ship(kara = []) {
  const st = testState(content, { traits: kara });
  st.characters[st.pilotId].traits = [];
  return { st, kara: st.characters[st.crew[0]], pilot: st.characters[st.pilotId] };
}
const month = (st, random = fixedRandom()) => passTime(random, st, content, 4);

test('trait power lines parse', () => {
  assert.equal(traits.cheerful.moodFloor, 3);
  assert.equal(traits.melancholic.moodTarget, 2);
  assert.equal(traits.light_eater.eats, 0.5);
  assert.equal(traits.natural_leader.leader, true);
  assert.equal(traits.frail.lifespan, -10);
  assert.equal(traits.fertile.fertility, 3);
});
test('cheerful: mood never drops below the floor', () => {
  const { st, kara } = ship(['cheerful']);
  const ev = parseEvent('# Sad\nplace: station\n\nx\n\n* Ouch\n  - {crew} mood -5\n', 'station/sad.txt').event;
  kara.mood = 4;
  chooseOption(fixedRandom(), st, content, { event: ev, bindings: { crew: kara.id } }, 0);
  assert.equal(kara.mood, 3);
});
test('melancholic: mood sinks toward 2', () => {
  const { st, kara } = ship(['melancholic']);
  passTime(fixedRandom(), st, content, 12); // mood drifts every 3 months
  assert.equal(kara.mood, 4);
});
test('gluttons eat double, light eaters half', () => {
  assert.equal(mouths(ship(['glutton']).st, content), 3);
  assert.equal(mouths(ship(['light_eater']).st, content), 1.5);
});
test('a natural leader brings people a little closer every month', () => {
  const { st, kara, pilot } = ship(['natural_leader']);
  month(st);
  assert.equal(kara.relations[pilot.id] ?? 0, 1);
});
test('a medic aboard: rest always heals', () => {
  const { st, kara } = ship(['medic']);
  kara.wounded = true;
  doAction(fixedRandom(0, false), st, content, 'rest');
  assert.equal(kara.wounded, false);
});
test('sickly people fall ill on their own', () => {
  const { st, kara } = ship(['sickly']);
  month(st, { ...fixedRandom(), chance: (p) => p >= 1 });
  assert.equal(kara.wounded, true);
});
test('frail people face old age ten years early', () => {
  const { st, kara } = ship(['frail']);
  kara.born = { year: st.date.year - 45, month: st.date.month };
  const seen = [];
  month(st, { ...fixedRandom(), chance: (p) => { seen.push(p); return false; } });
  assert.ok(seen.some((p) => Math.abs(p - 5 * 0.0015) < 1e-9), JSON.stringify(seen));
});
test('fertile couples have children more often', async () => {
  const { childChance } = await import('../js/rules/family.js');
  const { st, kara, pilot } = ship(['fertile']);
  for (const [a, b] of [[kara, pilot], [pilot, kara]]) { a.bonds[b.id] = 'married'; a.born = { year: st.date.year - 25, month: 1 }; }
  const fertile = childChance(st, content, kara, pilot);
  kara.traits = [];
  assert.ok(Math.abs(fertile - 3 * childChance(st, content, kara, pilot)) < 1e-9);
});
test('the superstitious cheer when someone else passes a test, and fret when it fails', () => {
  const ev = parseEvent('# T\nplace: station\n\nx\n\n* Try  [test: Charm 1]\n  success: ok\n  failure: no\n', 'station/t.txt').event;
  const { st, kara, pilot } = ship(['superstitious']);
  chooseOption(fixedRandom(2), st, content, { event: ev, bindings: {} }, 0, pilot.id);
  assert.equal(kara.mood, 6);
  const hard = parseEvent('# T\nplace: station\n\nx\n\n* Try  [test: Charm 20]\n  success: ok\n  failure: no\n', 'station/t.txt').event;
  chooseOption(fixedRandom(-2), st, content, { event: hard, bindings: {} }, 0, pilot.id);
  assert.equal(kara.mood, 5);
});
