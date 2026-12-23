// Findings of the review of fights on foot.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startFight, aboutFoe } from '../js/rules/foot.js';
import { eligible } from '../js/rules/events.js';
import { createRandom } from '../js/core/random.js';
import { loadGame } from '../tools/simulate-fight.js';
import { crewOf, add, set } from './mutiny-helpers.js';
import { fixedRandom } from './helpers.js';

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
