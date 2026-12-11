import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rollCheck, predictChance } from '../js/rules/checks.js';
import { newShip } from '../js/rules/ship.js';
import { newState } from '../js/core/state.js';
import { fixedRandom, testCharacter, testContent } from './helpers.js';

const content = testContent({
  traits: { gunner: { id: 'gunner', name: 'Gunner', bonuses: [{ attribute: 'toughness', value: 1, action: 'shoot' }], clashes: [], likes: [] } },
  parts: { reactor: { id: 'reactor', name: 'Unstable Reactor', slot: 'utility', effects: [], bonuses: [{ attribute: 'tech', value: 2, action: 'repair' }] } },
});
function stateWithKaraGunner(extra = {}) {
  const st = newState(1);
  st.pilotId = 'kara';
  st.characters.kara = testCharacter({ id: 'kara', name: 'Kara', traits: ['gunner'], ...extra });
  st.ship = newShip('Mule', 8);
  st.ship.slots.utility1 = { part: 'reactor', broken: false };
  return st;
}

test('modifiers are named', () => {
  const r = rollCheck(fixedRandom(0), stateWithKaraGunner(), content, { whoId: 'kara', attribute: 'toughness', difficulty: 4, action: 'shoot' });
  assert.deepEqual(r.modifiers, [{ source: 'Kara (Gunner)', value: 1 }]);
  assert.equal(r.total, 4);
  assert.equal(r.success, true);
});
test('trait bonus does not apply to other actions', () => {
  const r = rollCheck(fixedRandom(0), stateWithKaraGunner(), content, { whoId: 'kara', attribute: 'toughness', difficulty: 4, action: 'flee' });
  assert.deepEqual(r.modifiers, []);
  assert.equal(r.success, false);
});
test('part bonuses apply to whoever acts', () => {
  const r = rollCheck(fixedRandom(0), stateWithKaraGunner(), content, { whoId: 'kara', attribute: 'tech', difficulty: 5, action: 'repair' });
  assert.deepEqual(r.modifiers, [{ source: 'Unstable Reactor (part)', value: 2 }]);
});
test('wounded is -2', () => {
  const r = rollCheck(fixedRandom(0), stateWithKaraGunner({ wounded: true }), content, { whoId: 'kara', attribute: 'charm', difficulty: 1, action: 'any' });
  assert.deepEqual(r.modifiers, [{ source: 'Kara (wounded)', value: -2 }]);
});
test('chance of 3 vs 4 is 40%', () => {
  assert.equal(predictChance(stateWithKaraGunner(), content, { whoId: 'kara', attribute: 'charm', difficulty: 4, action: 'any' }), 0.4);
});
