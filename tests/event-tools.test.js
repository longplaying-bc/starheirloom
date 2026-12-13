// Days, random outcomes and "everyone" effects (asked for while editing The Hermit of the Belt).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseEvent } from '../js/content/parse-event.js';
import { parseEffect } from '../js/content/effects.js';
import { chooseOption } from '../js/rules/events.js';
import { relationOf } from '../js/rules/relations.js';
import { contentWithEvents, fixedRandom } from './helpers.js';
import { crewOf, none } from './mutiny-helpers.js';

const RANDOM = '# R\nplace: asteroids\n\nTea.\n\n* Listen\n  - time +2 days\n  random: Fuel talk.\n    - fuel +1\n  random: Ration bars.\n    - supplies +1\n';

test('time in days, everyone mood, relation everyone', () => {
  assert.deepEqual(parseEffect('time +2 days'), { type: 'time', days: 2 });
  assert.deepEqual(parseEffect('time +1 day'), { type: 'time', days: 1 });
  assert.deepEqual(parseEffect('everyone mood +1'), { type: 'everyoneMood', delta: 1 });
  assert.deepEqual(parseEffect('relation everyone +1'), { type: 'relationAll', delta: 1 });
});
test('random outcomes parse', () => {
  const { event, errors } = parseEvent(RANDOM, 'r.txt');
  assert.deepEqual(errors, []);
  assert.deepEqual(event.options[0].random, [
    { text: 'Fuel talk.', effects: [{ type: 'resource', resource: 'fuel', delta: 1 }] },
    { text: 'Ration bars.', effects: [{ type: 'resource', resource: 'supplies', delta: 1 }] }]);
});
test('random cannot be mixed with a test or success/failure', () => {
  const a = parseEvent('# R\nplace: any\n\nT.\n\n* Go  [test: Charm 3]\n  success: a\n  failure: b\n  random: c\n', 'r.txt');
  assert.match(a.errors[0].message, /random: can't be mixed/);
  const b = parseEvent('# R\nplace: any\n\nT.\n\n* Go\n  success: a\n  random: c\n', 'r.txt');
  assert.match(b.errors[0].message, /random: can't be mixed/);
});
test('one random outcome happens, picked fairly', () => {
  const content = { ...contentWithEvents({ 'events/asteroids/r.txt': RANDOM }), traits: none.traits };
  const seen = new Set();
  for (const pick of [(l) => l[0], (l) => l[1]]) {
    const st = crewOf(1, content); st.resources.fuel = 0; st.resources.supplies = 0;
    const r = { ...fixedRandom(0), pick };
    const res = chooseOption(r, st, content, { event: content.events.r, bindings: {} }, 0);
    seen.add(res.text);
    assert.equal(st.resources.fuel + st.resources.supplies, 1);
  }
  assert.deepEqual([...seen].sort(), ['Fuel talk.', 'Ration bars.']);
});
test('two days pass', () => {
  const st = crewOf(1);
  const content = { ...contentWithEvents({ 'events/asteroids/r.txt': RANDOM }), traits: none.traits };
  chooseOption(fixedRandom(0), st, content, { event: content.events.r, bindings: {} }, 0);
  assert.equal(st.date.day, 2);
});
test('everyone aboard cheers up and gets a little closer', () => {
  const st = crewOf(2);
  const content = { ...contentWithEvents({ 'events/asteroids/p.txt': '# P\nplace: asteroids\n\nParty.\n\n* Go\n  - everyone mood +1\n  - relation everyone +1\n' }), traits: none.traits };
  st.characters.a.mood = 10;
  chooseOption(fixedRandom(0), st, content, { event: content.events.p, bindings: {} }, 0);
  assert.equal(st.characters[st.pilotId].mood, 6);
  assert.equal(st.characters.a.mood, 10, 'mood stays within 0..10');
  assert.equal(relationOf(st, 'a', 'b'), 1);
  assert.equal(relationOf(st, 'a', st.pilotId), 1);
});
