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

// Posts: several people, one roll.
const P = await import('../js/rules/checks.js');
function pairState(a, b, extra = {}) {
  const st = stateWithKaraGunner({ traits: [], attributes: { piloting: 3, toughness: a, tech: 3, charm: 3 } });
  st.characters.bo = testCharacter({ id: 'bo', name: 'Bo', attributes: { piloting: 3, toughness: b, tech: 3, charm: 3 }, ...extra });
  st.crew = ['bo'];
  return st;
}
const shoot = (ids, difficulty = 3) => ({ ids, attribute: 'toughness', difficulty, action: 'shoot' });

test('two people on a post add up', () => {
  const st = pairState(4, 2);
  const both = P.predictPost(st, content, shoot(['bo', 'kara'], 4));
  assert.equal(both.sum, 6);
  assert.equal(both.chance, 1);
  assert.equal(both.extraChance, 0.4);
  assert.deepEqual(both.people.map((p) => [p.id, p.value]), [['kara', 4], ['bo', 2]]);
  assert.equal(P.predictPost(st, content, shoot(['kara'], 4)).chance, 0.6);
});
test('a part counts once per post', () => {
  const st = pairState(4, 2);
  const p = P.predictPost(st, content, { ids: ['kara', 'bo'], attribute: 'tech', difficulty: 3, action: 'repair' });
  assert.equal(p.sum, 8);
  assert.deepEqual(p.modifiers, [{ source: 'Unstable Reactor (part)', value: 2 }]);
});
test('a bonus for the whole ship counts once per post', () => {
  const c = { ...content, traits: { ...content.traits, strategist: { id: 'strategist', name: 'Strategist', bonuses: [], shipBonuses: [{ attribute: 'toughness', value: 1, action: 'shoot' }] } } };
  assert.equal(P.predictPost(pairState(4, 2, { traits: ['strategist'] }), c, shoot(['kara', 'bo'])).sum, 7);
});
test("a person's own trait counts for them", () => {
  assert.equal(P.predictPost(pairState(4, 2, { traits: ['gunner'] }), content, shoot(['kara', 'bo'])).sum, 7);
});
test('nobody drags the post down', () => {
  const p = P.predictPost(pairState(4, 1, { wounded: true }), content, shoot(['kara', 'bo']));
  assert.equal(p.sum, 4);
  assert.equal(p.people[1].value, 0);
});
test('a lone wounded captain still has one chance in five', () => {
  const st = pairState(1, 1); st.characters.kara.wounded = true;
  assert.equal(P.predictPost(st, content, shoot(['kara'])).chance, 0.2);
  const r = P.rollPost(fixedRandom(2), st, content, shoot(['kara']));
  assert.equal(r.success, true);
  assert.equal(r.extra, 0);
  assert.equal(P.rollPost(fixedRandom(1), st, content, shoot(['kara'])).success, false);
});
test('every 3 points above the difficulty give +1', () => {
  const st = pairState(4, 2);
  assert.equal(P.rollPost(fixedRandom(0), st, content, shoot(['kara', 'bo'])).extra, 1);
  assert.equal(P.rollPost(fixedRandom(-2), st, content, shoot(['kara', 'bo'])).extra, 0);
});
test('luck rerolls once per post', () => {
  const c = { ...content, traits: { ...content.traits, lucky: { id: 'lucky', name: 'Lucky', bonuses: [], reroll: true } } };
  const st = pairState(1, 1, { traits: ['lucky'] }); st.characters.kara.traits = ['lucky'];
  const r = P.rollPost(fixedRandom(-1), st, c, shoot(['kara', 'bo'], 5));
  assert.match(r.rerolledBy, /Lucky/);
  assert.equal(['kara', 'bo'].filter((id) => st.characters[id].rerolledYear !== undefined).length, 1);
});
