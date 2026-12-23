// Findings of the review of fights on foot.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startFight, aboutFoe } from '../js/rules/foot.js';
import { eligible, startEvent } from '../js/rules/events.js';
import { createRandom } from '../js/core/random.js';
import { parseEffect } from '../js/content/effects.js';
import { loadContent } from '../js/content/loader.js';
import { loadGame } from '../tools/simulate-fight.js';
import { crewOf, add, set } from './mutiny-helpers.js';
import { contentWithEvents, fixedRandom } from './helpers.js';

const content = await loadGame();
test("names work in a foe's description", () => {
  const st = crewOf(1); st.memories.mutiny = { about: 'a' };
  const combat = startFight(fixedRandom(), st, content, { id: 'old_mutineer', with: null, bindings: {} });
  assert.match(aboutFoe(st, content, combat), /than A does\.$/);
});
test("in a mutiny, a condition never picks a child or a mutineer as {target}", () => {
  const st = crewOf(4), cap = st.pilotId;
  Object.assign(st.characters.b, { born: { ...st.date, year: st.date.year - 6 } });
  for (const id of ['b', 'c', 'd']) set(st, cap, id, 8);
  st.mutiny = { leaderId: 'a', mutineers: ['a', 'c'], loyal: ['b', 'd'], neutral: [], retakePending: false };
  const event = content.events['knives-in-the-galley'], seen = new Set();
  for (let i = 0; i < 60; i++) seen.add(eligible(createRandom(i), st, content, event, 'mutiny', { crew: 'a' })?.target);
  assert.deepEqual([...seen], ['d']);
  st.mutiny.loyal = ['b'];
  assert.equal(eligible(createRandom(1), st, content, event, 'mutiny', { crew: 'a' }), null, 'nobody fits, so the event waits');
});

test('a mutiny closes when the event after its fight has nobody for it', () => {
  const c = { ...contentWithEvents({ 'party.txt': '# Party\nplace: chained\n\n{target} dances.\n\n* Ok\n  - credits +1\n' }), traits: content.traits };
  const st = crewOf(1); st.mutiny = { leaderId: 'a', mutineers: ['a'], loyal: [], neutral: [], retakePending: false };
  assert.equal(startEvent(fixedRandom(), st, c, 'party', {}), null); assert.equal(st.mutiny, null);
  const ok = crewOf(2); ok.mutiny = { leaderId: 'a', mutineers: ['a'], loyal: ['b'], neutral: [], retakePending: false };
  assert.ok(startEvent(fixedRandom(), ok, c, 'party', {})); assert.ok(ok.mutiny, 'the event that did start takes it from there');
});
test('nobody fights on both sides', () => {
  const st = crewOf(1); st.mutiny = { leaderId: 'a', mutineers: ['a'], loyal: [], neutral: [], retakePending: false }; st.captivity = { captor: 'mutineers' };
  for (const roles of [null, ['crew'], ['crew', 'pilot']]) {
    const c = startFight(fixedRandom(), st, content, { id: 'mutineers', with: roles, bindings: { crew: 'a' } });
    assert.deepEqual(c.fighters.map((f) => f.id), [st.pilotId]); assert.deepEqual(c.foes.map((f) => f.id), ['a']);
  }
});
test("a jump can't be left to a % chance", () => {
  for (const jump of ['→ fight: Drunk Miner', '→ combat: Thug', '-> event: party']) assert.match(parseEffect(`50% chance: ${jump}`).error ?? '', /random:/);
  assert.equal(parseEffect('50% chance: credits +1').error, undefined);
});
test('the verifier says that {crew} leads the mutineers', async () => {
  const warn = async (who) => {
    const files = { 'foes/mutineers.txt': '# Mutineers\nmoves: hit\n', 'events/x.txt': `# X\nplace: mutiny\n\nT.\n\n* Fight\n  - → fight: mutineers${who}\n  victory: W.\n  defeat: L.\n` };
    const c = await loadContent(async (p) => files[p], { events: ['events/x.txt'], foes: ['foes/mutineers.txt'], traits: [], parts: [], places: [], enemies: [], names: [] });
    assert.deepEqual(c.errors, []); return c.warnings.filter((w) => /leads the mutiny/.test(w.message)).length;
  };
  assert.equal(await warn(', with {crew} and {pilot}'), 1); assert.equal(await warn(', with {target} and {pilot}'), 0); assert.equal(await warn(''), 0);
});
