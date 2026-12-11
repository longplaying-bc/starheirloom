import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newState, save, load, exportSave, importSave, pruneReferences } from '../js/core/state.js';
import { memoryStorage, testCharacter, testContent } from './helpers.js';

test('save then load returns the same state', () => {
  const s = memoryStorage(); const st = newState(5);
  save(st, s); assert.deepEqual(load(s), st);
});
test('load without a save returns null', () => assert.equal(load(memoryStorage()), null));
test('export then import round-trips', () => {
  const st = newState(9);
  assert.deepEqual(importSave(exportSave(st), testContent()), st);
});
test('importing garbage throws a readable error', () =>
  assert.throws(() => importSave('garbage', testContent()), /invalid save/i));
test('trait removed from content is dropped with a warning', () => {
  const st = newState(1);
  st.characters.p1 = testCharacter({ id: 'p1', traits: ['gunner', 'deleted_trait'] });
  const warnings = pruneReferences(st, testContent({ traits: { gunner: {} } }));
  assert.deepEqual(st.characters.p1.traits, ['gunner']);
  assert.match(warnings[0], /deleted_trait/);
});
test('part removed from content is dropped from slots and hold', () => {
  const st = newState(1);
  st.ship = { name: 'X', hull: 8, hullMax: 8, slots: { weapon1: { part: 'gone', broken: false }, weapon2: null, engine: null, shield: null, utility1: null, utility2: null }, hold: ['gone', 'cannon'], history: [] };
  pruneReferences(st, testContent({ parts: { cannon: {} } }));
  assert.equal(st.ship.slots.weapon1, null);
  assert.deepEqual(st.ship.hold, ['cannon']);
});
