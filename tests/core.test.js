import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRandom, restoreRandom } from '../js/core/random.js';
import { key } from '../js/core/key.js';

test('same seed, same sequence', () => {
  const a = createRandom(42), b = createRandom(42);
  assert.deepEqual([a.next(), a.next()], [b.next(), b.next()]);
});
test('restore continues where it stopped', () => {
  const a = createRandom(7); a.next();
  const b = restoreRandom(a.state());
  assert.equal(a.next(), b.next());
});
test('int is inclusive and in range', () => {
  const a = createRandom(1);
  const seen = new Set();
  for (let i = 0; i < 500; i++) { const n = a.int(1, 3); assert.ok(n >= 1 && n <= 3); seen.add(n); }
  assert.equal(seen.size, 3);
});
test('shuffle returns a new list with the same items', () => {
  const a = createRandom(3); const list = [1, 2, 3, 4];
  const s = a.shuffle(list);
  assert.notEqual(s, list); assert.deepEqual([...s].sort(), list);
});
test('key normalizes', () => {
  assert.equal(key('Ex-Smuggler'), 'ex-smuggler');
  assert.equal(key('  Battle Scar '), 'battle_scar');
  assert.equal(key('Café'), 'cafe');
});
test('dayOfMonth counts 7 days a week, from day 1', async () => {
  const { dayOfMonth } = await import('../js/core/time.js');
  assert.equal(dayOfMonth({ year: 3100, month: 1, week: 0, day: 0 }), 1);
  assert.equal(dayOfMonth({ year: 3100, month: 1, week: 2, day: 3 }), 18);
  assert.equal(dayOfMonth({ year: 3100, month: 1, week: 3, day: 6 }), 28);
  assert.equal(dayOfMonth({ year: 3100, month: 1, week: 1 }), 8);
});
