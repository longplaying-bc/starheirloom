import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newState, save, load, exportSave, importSave, pruneReferences, migrateState } from '../js/core/state.js';
import { newDynasty } from '../js/rules/world.js';
import { testState, worldContent } from './helpers.js';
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

test('review C1: renamed shop parts and recruit traits are cleaned', () => {
  const st = newState(1);
  st.world.stops = { s0: { id: 's0', stock: ['gone', 'cannon'], recruits: [testCharacter({ traits: ['gone_trait', 'gunner'] })] } };
  pruneReferences(st, testContent({ parts: { cannon: {} }, traits: { gunner: {} } }));
  assert.deepEqual(st.world.stops.s0.stock, ['cannon']);
  assert.deepEqual(st.world.stops.s0.recruits[0].traits, ['gunner']);
});
test('review C1: a saved combat against a deleted enemy falls back to the place screen', () => {
  const st = newState(1);
  st.screen = { type: 'combat', data: { combat: { enemyId: 'ghost' } } };
  pruneReferences(st, testContent());
  assert.equal(st.screen.type, 'place');
});
test('review C1: a saved event result whose option was removed falls back to the place screen', () => {
  const st = newState(1);
  st.screen = { type: 'event', data: { eventId: 'x', result: { index: 5 } } };
  pruneReferences(st, testContent({ events: { x: { options: [{}] } } }));
  assert.equal(st.screen.type, 'place');
});
test('review C1: a saved event that still exists is kept', () => {
  const st = newState(1);
  st.screen = { type: 'event', data: { eventId: 'x', result: { index: 0 } } };
  pruneReferences(st, testContent({ events: { x: { options: [{}] } } }));
  assert.equal(st.screen.type, 'event');
});
test('migrateState merges six attributes into four, keeping the best', () => {
  const st = testState();
  const p = st.characters[st.pilotId];
  p.attributes = { piloting: 2, combat: 1, vigor: 4, tech: 3, science: 5, charm: 2 };
  migrateState(st);
  assert.deepEqual(p.attributes, { piloting: 2, toughness: 4, tech: 5, charm: 2 });
  migrateState(st);
  assert.deepEqual(p.attributes, { piloting: 2, toughness: 4, tech: 5, charm: 2 });
});
test('migrateState turns loyalty into relation with the captain and deletes it', () => {
  const st = testState();
  const pilot = st.pilotId, kara = st.crew[0];
  st.characters[pilot].loyalty = 10;
  st.characters[kara].loyalty = 9;
  st.characters.bo = { ...st.characters[kara], id: 'bo', loyalty: 2, relations: { [pilot]: 3 } };
  st.characters[pilot].relations.bo = 3;
  st.crew.push('bo');
  migrateState(st);
  assert.equal(st.characters[kara].relations[pilot], 4);
  assert.equal(st.characters[pilot].relations[kara], 4);
  assert.equal(st.characters.bo.relations[pilot], 3);
  assert.ok(Object.values(st.characters).every((c) => !('loyalty' in c)));
});

test('a saved interaction with a deleted enemy returns to the stop', () => {
  const st = newDynasty(3, worldContent, 'Vorn');
  st.screen = { type: 'parley', data: { combat: { enemyId: 'gone' } } };
  pruneReferences(st, worldContent);
  assert.equal(st.screen.type, 'place');
});
test('a saved fight on foot survives unless its foe is gone', () => {
  for (const type of ['fight', 'parley']) for (const [enemyId, stays] of [['moe', true], ['gone', false], ['mutineers', true]]) {
    const content = { ...worldContent, foes: { moe: {} } }; const st = testState(content);
    st.screen = { type, data: { combat: { foot: true, enemyId } } }; pruneReferences(st, content);
    assert.equal(st.screen.type, stays ? type : 'place', `${type} ${enemyId}`);
  }
});
