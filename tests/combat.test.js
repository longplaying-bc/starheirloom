import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startCombat, combatActions, combatTurn } from '../js/rules/combat.js';
import { testState, worldContent, fixedRandom } from './helpers.js';

const content = { ...worldContent,
  enemies: {
    thug: { id: 'thug', name: 'Thug', hull: 3, damage: 2, shield: 0, intents: ['shoot'], reward: [{ type: 'resource', resource: 'credits', delta: 150 }], negotiable: false },
    titan: { id: 'titan', name: 'Titan', hull: 50, damage: 20, shield: 0, intents: ['shoot'], reward: [], negotiable: true },
  } };

test('enemy intent is visible before the player acts', () => {
  const c = startCombat('thug', content);
  assert.deepEqual(c.intent, { type: 'shoot', value: 2 });
  assert.equal(c.hull, 3);
});
test('victory at enemy hull 0 applies the reward', () => {
  const st = testState(content); const credits = st.resources.credits;
  const c = startCombat('thug', content); c.hull = 1;
  st.characters[st.pilotId].attributes.toughness = 5;
  const r = combatTurn(fixedRandom(0), st, content, c, { action: 'shoot', whoId: st.pilotId });
  assert.equal(r.end, 'victory');
  assert.equal(st.resources.credits, credits + 150);
});
test('the enemy acts after the player and damages the hull', () => {
  const st = testState(content); const hull = st.ship.hull;
  const c = startCombat('thug', content);
  st.characters[st.pilotId].attributes.toughness = 1;
  const r = combatTurn(fixedRandom(-2), st, content, c, { action: 'shoot', whoId: st.pilotId });
  assert.equal(r.end, null);
  assert.equal(st.ship.hull, hull - 2);
  assert.equal(c.turn, 1);
});
test('defeat destroys the ship and kills those aboard, not those at a stop', () => {
  const st = testState(content);
  const mate = st.characters[st.crew[0]]; mate.whereabouts = st.location;
  st.ship.hull = 1;
  st.characters[st.pilotId].attributes.toughness = 1;
  const r = combatTurn(fixedRandom(-2), st, content, startCombat('titan', content), { action: 'shoot', whoId: st.pilotId });
  assert.equal(r.end, 'defeat');
  assert.equal(st.ship, null);
  assert.ok(st.characters[st.pilotId].died);
  assert.equal(mate.died, null);
});
test('a hit past the shield can wound someone', () => {
  const st = testState(content);
  st.characters[st.pilotId].attributes.toughness = 1;
  combatTurn(fixedRandom(-2, true), st, content, startCombat('thug', content), { action: 'shoot', whoId: st.pilotId });
  assert.ok(Object.values(st.characters).some((c) => c.wounded));
});
test('negotiate is unavailable with a readable reason', () => {
  const st = testState(content);
  const n = combatActions(st, content, startCombat('thug', content)).find((a) => a.id === 'negotiate');
  assert.equal(n.available, false);
  assert.match(n.reason, /won't talk/);
});
test('fleeing successfully ends the fight', () => {
  const st = testState(content);
  st.characters[st.pilotId].attributes.piloting = 5;
  const r = combatTurn(fixedRandom(0), st, content, startCombat('thug', content), { action: 'flee', whoId: st.pilotId });
  assert.equal(r.end, 'escaped');
});
