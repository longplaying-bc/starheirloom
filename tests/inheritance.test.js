import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lifeOver, writeChronicle, possibleHeirs, passInheritance, endDynasty } from '../js/rules/inheritance.js';
import { kill, log, makeChild } from '../js/rules/characters.js';
import { rollCheck } from '../js/rules/checks.js';
import { adjustRelation } from '../js/rules/relations.js';
import { createRandom } from '../js/core/random.js';
import { testState, worldContent, fixedRandom } from './helpers.js';

function deadPilot(st, cause = 'died of old age') { kill(st, st.pilotId, cause); return st; }

test('lifeOver when the pilot dies', () => {
  const st = testState();
  assert.equal(lifeOver(st), false);
  assert.equal(lifeOver(deadPilot(st)), true);
});
test('the chronicle names the pilot, age, events and cause of death', () => {
  const st = testState();
  log(st, 'Paid an old debt to a man with a bionic eye.', 'chronicle');
  deadPilot(st, 'died fleeing an ion storm');
  const text = writeChronicle(st);
  const p = st.characters[st.pilotId];
  assert.match(text, new RegExp(`^${p.name}, \\d+ years old\\.`));
  assert.match(text, /Paid an old debt/);
  assert.match(text, /Died fleeing an ion storm, 3 clues from the treasure\./);
});
test('childless pilot with dead crew has no heir and the dynasty ends', () => {
  const st = testState();
  kill(st, st.crew[0], 'died'); deadPilot(st);
  assert.deepEqual(possibleHeirs(st), []);
  endDynasty(st, 'no_heir');
  assert.equal(st.dynasty.ended, true);
  assert.match(st.dynasty.chronicles.at(-1).text, /line of Vorn ends/);
});
test('crew who are at least friends with the captain can inherit', () => {
  const st = testState(); const mate = st.crew[0];
  adjustRelation(st, mate, st.pilotId, 3); deadPilot(st);
  assert.deepEqual(possibleHeirs(st), [{ id: mate, kind: 'crew', minor: false }]);
  adjustRelation(st, mate, st.pilotId, -1);
  assert.deepEqual(possibleHeirs(st), []);
});
test('an 8-year-old child is a minor heir', () => {
  const st = testState();
  const pilot = st.characters[st.pilotId], mate = st.characters[st.crew[0]];
  const kid = makeChild(createRandom(1), worldContent, pilot, mate, { year: st.date.year - 8, month: st.date.month });
  st.characters[kid.id] = kid; st.crew.push(kid.id); pilot.children.push(kid.id);
  deadPilot(st);
  assert.deepEqual(possibleHeirs(st).find((h) => h.id === kid.id), { id: kid.id, kind: 'child', minor: true });
});
test('inheritance keeps clues and memories, passes 25% of credits and half the cargo', () => {
  const st = testState(); st.resources.credits = 301; st.resources.cargo = 5;
  st.world.clues[0].found = true; st.memories.debt_paid = { since: { year: 3100, month: 1 } };
  const heir = st.crew[0];
  deadPilot(st);
  passInheritance(createRandom(1), st, worldContent, heir);
  assert.equal(st.pilotId, heir);
  assert.ok(!st.crew.includes(heir));
  assert.equal(st.resources.credits, 75);
  assert.equal(st.resources.cargo, 2);
  assert.equal(st.world.clues[0].found, true);
  assert.ok(st.memories.debt_paid);
  assert.equal(st.dynasty.generation, 2);
  assert.equal(st.dynasty.chronicles.length, 1);
  assert.deepEqual(st.lifeLog, []);
});
test('a destroyed ship is replaced by a battered one', () => {
  const st = testState(); const heir = st.crew[0];
  st.characters[heir].whereabouts = st.location;
  st.ship = null; deadPilot(st);
  passInheritance(createRandom(1), st, worldContent, heir);
  assert.equal(st.ship.hull, 5); assert.equal(st.ship.hullMax, 8);
  assert.equal(Object.values(st.ship.slots).filter(Boolean).length, 1);
  assert.equal(st.characters[heir].whereabouts, 'ship');
});
const loyalContent = { ...worldContent, traits: { ...worldContent.traits, loyal: { id: 'loyal', name: 'Loyal', bonuses: [], clashes: [], likes: [], loyal: true, inheritable: true, birthChance: 8 } } };
function addPerson(st, id, traits = []) {
  st.characters[id] = { ...st.characters[st.crew[0]], id, name: id, traits, relations: {}, bonds: {}, children: [], parents: [] };
  st.crew.push(id);
  return st.characters[id];
}
test('crew who dislike the new captain leave, unless they are Loyal', () => {
  const st = testState();
  const heirId = st.crew[0];
  const grump = addPerson(st, 'grump'); const stoic = addPerson(st, 'stoic', ['loyal']);
  adjustRelation(st, 'grump', heirId, -3); adjustRelation(st, 'stoic', heirId, -3);
  deadPilot(st);
  passInheritance(createRandom(1), st, loyalContent, heirId);
  assert.ok(!st.crew.includes('grump'));
  assert.equal(grump.whereabouts, st.location);
  assert.ok(st.crew.includes('stoic'));
  assert.equal(stoic.whereabouts, 'ship');
});
test('the regent of a minor heir is the adult who likes the heir most', () => {
  const st = testState();
  const pilot = st.characters[st.pilotId], mate = st.characters[st.crew[0]];
  const kid = makeChild(createRandom(1), worldContent, pilot, mate, { year: st.date.year - 8, month: st.date.month });
  st.characters[kid.id] = kid; st.crew.push(kid.id); pilot.children.push(kid.id);
  addPerson(st, 'aunt');
  adjustRelation(st, mate.id, kid.id, -10); adjustRelation(st, mate.id, kid.id, 8); adjustRelation(st, 'aunt', kid.id, 6);
  assert.equal(st.characters[mate.id].relations[kid.id], -2);
  deadPilot(st);
  passInheritance(createRandom(1), st, worldContent, kid.id);
  assert.equal(st.memories.regency.about, 'aunt');
});
test('a minor pilot gets -1 on checks', () => {
  const st = testState();
  const p = st.characters[st.pilotId]; p.born = { year: st.date.year - 12, month: 1 };
  const r = rollCheck(fixedRandom(0), st, worldContent, { whoId: p.id, attribute: 'charm', difficulty: 1, action: 'any' });
  assert.ok(r.modifiers.some((m) => m.source === `${p.name.split(' ')[0]} (young)` && m.value === -1));
});
test('when the line ends, the last pilot still gets a chronicle', () => {
  const st = testState();
  kill(st, st.crew[0], 'died'); deadPilot(st, 'died in a bar fight');
  endDynasty(st, 'no_heir');
  assert.equal(st.dynasty.chronicles.length, 2);
  assert.match(st.dynasty.chronicles[0].text, /Died in a bar fight/);
});
