import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseCondition, evaluate } from '../js/content/conditions.js';
import { newState } from '../js/core/state.js';
import { testCharacter } from './helpers.js';

const cases = [
  ['crew has trait X or Y', { type: 'crewTrait', traits: ['x', 'y'] }],
  ['Crew has trait Ex-Smuggler or Gambler', { type: 'crewTrait', traits: ['ex-smuggler', 'gambler'] }],
  ['pilot has trait Battle Scar', { type: 'pilotTrait', traits: ['battle_scar'] }],
  ['pilot age > 50', { type: 'age', who: 'pilot', op: '>', value: 50 }],
  ['pilot age <= 30', { type: 'age', who: 'pilot', op: '<=', value: 30 }],
  ['credits >= 100', { type: 'resource', resource: 'credits', op: '>=', value: 100 }],
  ['fuel < 2', { type: 'resource', resource: 'fuel', op: '<', value: 2 }],
  ['hull = 1', { type: 'resource', resource: 'hull', op: '=', value: 1 }],
  ['crew size >= 3', { type: 'crewSize', op: '>=', value: 3 }],
  ['remembers debt_paid', { type: 'memory', key: 'debt_paid', negate: false }],
  ['does not remember debt_paid', { type: 'memory', key: 'debt_paid', negate: true }],
  ['clues >= 2', { type: 'clues', op: '>=', value: 2 }],
  ['has part Old Cannon', { type: 'part', part: 'old_cannon' }],
  ['pilot in romance', { type: 'romance' }],
];
for (const [phrase, expected] of cases) {
  test(`condition: ${phrase}`, () => assert.deepEqual(parseCondition(phrase), expected));
}

test('unknown condition returns a readable error', () =>
  assert.match(parseCondition('the moon is blue').error, /didn't understand/i));

function stateWith({ crew = [], pilot = testCharacter({ id: 'pilot' }) } = {}) {
  const st = newState(1);
  st.pilotId = pilot.id; st.characters[pilot.id] = pilot;
  for (const c of crew) { st.characters[c.id] = c; st.crew.push(c.id); }
  return st;
}

test('crew has trait binds whoever has it', () => {
  const state = stateWith({ crew: [testCharacter({ id: 'a' }), testCharacter({ id: 'k', traits: ['gambler'] })] });
  const r = evaluate(parseCondition('crew has trait Ex-Smuggler or Gambler'), { state, bindings: {} });
  assert.deepEqual(r, { ok: true, bindings: { crew: 'k' } });
});
test('crew has trait fails when nobody has it', () => {
  const state = stateWith({ crew: [testCharacter({ id: 'a' })] });
  assert.equal(evaluate(parseCondition('crew has trait Gambler'), { state, bindings: {} }).ok, false);
});
test('crew has trait respects an existing binding', () => {
  const state = stateWith({ crew: [testCharacter({ id: 'a', traits: ['gambler'] }), testCharacter({ id: 'b', traits: ['gambler'] })] });
  const r = evaluate(parseCondition('crew has trait Gambler'), { state, bindings: { crew: 'b' } });
  assert.deepEqual(r.bindings, { crew: 'b' });
});
test('dead crew do not count', () => {
  const state = stateWith({ crew: [testCharacter({ id: 'k', traits: ['gambler'], died: { year: 1, month: 1, cause: 'x' } })] });
  assert.equal(evaluate(parseCondition('crew has trait Gambler'), { state, bindings: {} }).ok, false);
});
test('does not remember X is true without the memory', () =>
  assert.equal(evaluate(parseCondition('does not remember debt_paid'), { state: newState(1), bindings: {} }).ok, true));
test('pilot age compares against the current date', () => {
  const state = stateWith({ pilot: testCharacter({ id: 'p', born: { year: 3040, month: 1 } }) });
  assert.equal(evaluate(parseCondition('pilot age > 50'), { state, bindings: {} }).ok, true);
});
test('resource comparison', () => {
  const state = newState(1); state.resources.credits = 150;
  assert.equal(evaluate(parseCondition('credits >= 100'), { state, bindings: {} }).ok, true);
  assert.equal(evaluate(parseCondition('credits > 150'), { state, bindings: {} }).ok, false);
});
test('clues count found clues', () => {
  const state = newState(1); state.world.clues = [{ found: true }, { found: false }];
  assert.equal(evaluate(parseCondition('clues >= 1'), { state, bindings: {} }).ok, true);
});

test('lover and spouse conditions bind the partner', () => {
  assert.deepEqual(parseCondition('crew is lover'), { type: 'partner', bond: 'romance' });
  assert.deepEqual(parseCondition('crew is spouse'), { type: 'partner', bond: 'married' });
  assert.deepEqual(parseCondition('pilot not in romance'), { type: 'romance', negate: true });
  const pilot = testCharacter({ id: 'p', bonds: { k: 'romance' } });
  const state = stateWith({ pilot, crew: [testCharacter({ id: 'a' }), testCharacter({ id: 'k', bonds: { p: 'romance' } })] });
  assert.deepEqual(evaluate(parseCondition('crew is lover'), { state, bindings: {} }), { ok: true, bindings: { crew: 'k' } });
  assert.equal(evaluate(parseCondition('crew is spouse'), { state, bindings: {} }).ok, false);
  assert.equal(evaluate(parseCondition('pilot not in romance'), { state, bindings: {} }).ok, false);
});
test('crew is loyal binds someone with a loyal trait', () => {
  assert.deepEqual(parseCondition('crew is loyal'), { type: 'loyal' });
  const content = { traits: { loyal: { id: 'loyal', loyal: true }, gambler: { id: 'gambler' } } };
  const st = newState(1);
  const pilot = testCharacter({ id: 'p' }), bo = testCharacter({ id: 'bo', traits: ['gambler'] }), kara = testCharacter({ id: 'kara', traits: ['loyal'] });
  Object.assign(st.characters, { p: pilot, bo, kara }); st.pilotId = 'p'; st.crew = ['bo', 'kara'];
  assert.deepEqual(evaluate({ type: 'loyal' }, { state: st, content }), { ok: true, bindings: { crew: 'kara' } });
  assert.equal(evaluate({ type: 'loyal' }, { state: st, content, bindings: { crew: 'bo' } }).ok, false);
});
