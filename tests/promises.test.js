import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chooseOption } from '../js/rules/events.js';
import { passTime } from '../js/rules/characters.js';
import { relationOf } from '../js/rules/relations.js';
import { parseCondition, evaluate } from '../js/content/conditions.js';
import { parseEffect } from '../js/content/effects.js';
import { contentWithEvents, testState, fixedRandom } from './helpers.js';

const content = contentWithEvents({
  'home.txt': '# Home\nplace: crew\n\n{crew} misses home.\n\n* "I\'ll take you there."\n  - promise: see_homeworld within 6 months\n',
  'kept.txt': '# Kept\nplace: planet\ncondition: promised see_homeworld\n\n{crew} breathes the air of home.\n\n* Watch\n  - keep promise: see_homeworld\n',
});
const run = (st, id, crew) => chooseOption(fixedRandom(0), st, content, { event: content.events[id], bindings: { crew } }, 0);

test('promise phrases parse', () => {
  assert.deepEqual(parseEffect('promise: see_homeworld within 6 months'), { type: 'promise', key: 'see_homeworld', months: 6 });
  assert.deepEqual(parseEffect('keep promise: see homeworld'), { type: 'keepPromise', key: 'see_homeworld' });
  assert.deepEqual(parseCondition('promised see_homeworld'), { type: 'promised', key: 'see_homeworld' });
  assert.deepEqual(parseCondition('crew broke promise see_homeworld'), { type: 'brokePromise', key: 'see_homeworld' });
});
test('a promise is stored on {crew} with its due month', () => {
  const st = testState(content); const k = st.crew[0];
  run(st, 'home', k);
  assert.deepEqual(st.characters[k].promises.see_homeworld, { due: { year: 3100, month: 7 } });
});
test('keeping a promise: +3 relation, +2 mood, promise gone', () => {
  const st = testState(content); const k = st.crew[0];
  run(st, 'home', k); run(st, 'kept', k);
  assert.equal(relationOf(st, k, st.pilotId), 3);
  assert.equal(st.characters[k].mood, 7);
  assert.deepEqual(st.characters[k].promises, {});
});
test('a promise past its month breaks: −3 relation, −2 mood, chronicle, remembered on the person', () => {
  const st = testState(content); const k = st.crew[0];
  run(st, 'home', k);
  passTime(fixedRandom(0), st, content, 6 * 4);
  assert.equal(relationOf(st, k, st.pilotId), 0);
  passTime(fixedRandom(0), st, content, 4);
  assert.equal(relationOf(st, k, st.pilotId), -3);
  assert.equal(st.characters[k].mood, 3);
  assert.ok(st.lifeLog.some((l) => l.text === 'Broke a promise to Kara.'));
  assert.deepEqual(st.characters[k].promises, {});
  assert.equal(evaluate(parseCondition('crew broke promise see_homeworld'), { state: st, bindings: { crew: k } }).ok, true);
});
test('promised X binds the person who holds that promise', () => {
  const st = testState(content); const k = st.crew[0];
  const cond = parseCondition('promised see_homeworld');
  assert.equal(evaluate(cond, { state: st, bindings: {} }).ok, false);
  run(st, 'home', k);
  assert.deepEqual(evaluate(cond, { state: st, bindings: {} }), { ok: true, bindings: { crew: k } });
});
test('a promise held by someone who left is dropped without a chronicle line', () => {
  const st = testState(content); const k = st.crew[0];
  run(st, 'home', k);
  st.characters[k].whereabouts = st.location; st.crew = [];
  passTime(fixedRandom(0), st, content, 8 * 4);
  assert.deepEqual(st.characters[k].promises, {});
  assert.ok(!st.lifeLog.some((l) => /Broke a promise/.test(l.text)));
});
