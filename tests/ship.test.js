import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shipStats, breakPart, repairHull, installPart, newShip } from '../js/rules/ship.js';
import { fixedRandom, testContent } from './helpers.js';

const parts = {
  old_cannon: { id: 'old_cannon', name: 'Old Cannon', slot: 'weapon', effects: [{ field: 'damage', value: 2 }], bonuses: [], risk: null, price: 100 },
  bunks: { id: 'bunks', name: 'Bunks', slot: 'utility', effects: [{ field: 'berths', value: 2 }], bonuses: [], risk: null, price: 50 },
};
const content = testContent({ parts });

test('base stats plus parts', () => {
  const ship = newShip('Mule', 8);
  ship.slots.weapon1 = { part: 'old_cannon', broken: false };
  ship.slots.utility1 = { part: 'bunks', broken: false };
  assert.deepEqual(shipStats(ship, content), { damage: 3, shield: 0, engine: 1, berths: 5, cargo: 10 });
});
test('broken parts do not count in shipStats', () => {
  const ship = newShip('Mule', 8);
  ship.slots.weapon1 = { part: 'old_cannon', broken: true };
  assert.equal(shipStats(ship, content).damage, 1);
});
test('breakPart breaks a working part and names it', () => {
  const ship = newShip('Mule', 8);
  ship.slots.weapon1 = { part: 'old_cannon', broken: false };
  assert.equal(breakPart(fixedRandom(), ship, content), 'Old Cannon');
  assert.equal(ship.slots.weapon1.broken, true);
  assert.equal(breakPart(fixedRandom(), ship, content), null);
});
test('repairHull does not exceed max', () => {
  const ship = newShip('Mule', 8); ship.hull = 7;
  repairHull(ship, 5);
  assert.equal(ship.hull, 8);
});
test('installPart moves the old part to the hold', () => {
  const ship = newShip('Mule', 8);
  ship.slots.weapon1 = { part: 'old_cannon', broken: false };
  ship.hold.push('old_cannon');
  installPart(ship, content, 'old_cannon', 'weapon1');
  assert.deepEqual(ship.hold, ['old_cannon']);
  assert.throws(() => installPart(ship, content, 'bunks', 'weapon2'), /doesn't fit/);
});

import { partRisks } from '../js/rules/ship.js';
test('a risky part can hurt the hull on its action', () => {
  const c = testContent({ parts: { reactor: { id: 'reactor', name: 'Unstable Reactor', slot: 'utility', effects: [], bonuses: [], risk: { chance: 0.15, result: 'internal damage', when: 'repair' } } } });
  const ship = newShip('Mule', 8); ship.slots.utility1 = { part: 'reactor', broken: false };
  assert.deepEqual(partRisks(fixedRandom(0, true), ship, c, 'repair'), ['Unstable Reactor: internal damage (−1 hull)']);
  assert.equal(ship.hull, 7);
  assert.deepEqual(partRisks(fixedRandom(0, true), ship, c, 'shoot'), []);
});
