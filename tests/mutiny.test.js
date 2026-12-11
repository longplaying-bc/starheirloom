import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MUTINY, mutinySides, mutinyChance, activeSides, endMutiny } from '../js/rules/mutiny.js';
import { rollHappenings, nextHappening } from '../js/rules/happenings.js';
import { kill } from '../js/rules/characters.js';
import { contentWithEvents, testState, fixedRandom, worldContent } from './helpers.js';

const traits = { ...worldContent.traits, loyal: { id: 'loyal', name: 'Loyal', bonuses: [], clashes: [], likes: [], loyal: true, inheritable: true, birthChance: 8 } };
export const none = { ...contentWithEvents({}), traits };
export const set = (st, a, b, v) => { st.characters[a].relations[b] = v; st.characters[b].relations[a] = v; };
export function add(st, id, extra = {}) {
  st.characters[id] = { ...st.characters[st.crew[0]], id, name: `${id[0].toUpperCase()}${id.slice(1)} Vale`, traits: [], relations: {}, bonds: {}, children: [], parents: [], ...extra };
  st.crew.push(id);
  return st.characters[id];
}
// Captain plus crew a, b, c (Kara is renamed "a").
export function crewOf(n, content = none) {
  const st = testState(content);
  const first = st.crew[0];
  st.characters.a = { ...st.characters[first], id: 'a', name: 'A Vale' };
  delete st.characters[first];
  st.crew = ['a'];
  for (let i = 1; i < n; i++) add(st, 'abcdefgh'[i]);
  return st;
}

test('mutiny numbers live in one place', () => {
  assert.deepEqual(MUTINY, { perDislike: 0.01, perHate: 0.03, max: 0.12, minPeople: 2, minShare: 0.5, cooldownMonths: 12 });
});
test('no mutiny with one unhappy person', () => {
  const st = crewOf(3); set(st, 'a', st.pilotId, -8);
  assert.equal(mutinyChance(st, none), 0);
});
test('chance grows with how many and how much', () => {
  const st = crewOf(2); set(st, 'a', st.pilotId, -4); set(st, 'b', st.pilotId, -4);
  assert.equal(mutinyChance(st, none), 0.02);
  const st3 = crewOf(3); for (const id of ['a', 'b', 'c']) set(st3, id, st3.pilotId, -8);
  assert.ok(Math.abs(mutinyChance(st3, none) - 0.09) < 1e-9);
  const st5 = crewOf(5); for (const id of ['a', 'b', 'c', 'd', 'e']) set(st5, id, st5.pilotId, -8);
  assert.equal(mutinyChance(st5, none), 0.12);
});
test('the unhappy must be at least half the adults', () => {
  const st = crewOf(5); set(st, 'a', st.pilotId, -4); set(st, 'b', st.pilotId, -4);
  for (const id of ['c', 'd', 'e']) set(st, id, st.pilotId, 5);
  assert.equal(mutinyChance(st, none), 0);
});
test('a loyal trait never counts', () => {
  const st = crewOf(2); set(st, 'a', st.pilotId, -8); set(st, 'b', st.pilotId, -8);
  st.characters.b.traits = ['loyal'];
  assert.equal(mutinyChance(st, none), 0);
});
test('friends of a mutineer join, unless they are friends with the captain', () => {
  const st = crewOf(4); set(st, 'a', st.pilotId, -8); set(st, 'b', st.pilotId, -8);
  set(st, 'c', 'a', 6); set(st, 'd', 'a', 6); set(st, 'd', st.pilotId, 4);
  const s = mutinySides(st, none);
  assert.ok(s.mutineers.includes('c'));
  assert.ok(s.loyal.includes('d'));
});
test('family that did not mutiny counts as loyal; children are on no side', () => {
  const st = crewOf(3); set(st, 'a', st.pilotId, -8); set(st, 'b', st.pilotId, -8);
  const kid = st.characters.c; kid.parents = [st.pilotId]; st.characters[st.pilotId].children.push('c');
  assert.ok(mutinySides(st, none).loyal.includes('c'));
  kid.born = { year: st.date.year - 10, month: 1 };
  const s = mutinySides(st, none);
  assert.ok(!s.loyal.includes('c') && !s.mutineers.includes('c'));
});
test('the leader is whoever hates the captain most', () => {
  const st = crewOf(2); set(st, 'a', st.pilotId, -7); set(st, 'b', st.pilotId, -9);
  assert.equal(mutinySides(st, none).leaderId, 'b');
});
test('no new mutiny for 12 months after one', () => {
  const st = crewOf(2); set(st, 'a', st.pilotId, -8); set(st, 'b', st.pilotId, -8);
  st.memories.mutiny = { since: { year: st.date.year - 1, month: st.date.month + 1 } };
  assert.equal(mutinyChance(st, none), 0);
  st.memories.mutiny = { since: { year: st.date.year - 1, month: st.date.month } };
  assert.ok(mutinyChance(st, none) > 0);
});
test('the monthly roll queues a mutiny, but not during one or in captivity', () => {
  const st = crewOf(2); set(st, 'a', st.pilotId, -4); set(st, 'b', st.pilotId, -4);
  rollHappenings(fixedRandom(0, true), st, none);
  assert.ok(st.queue.some((h) => h.kind === 'mutiny'));
  for (const field of ['mutiny', 'captivity']) {
    const s2 = crewOf(2); set(s2, 'a', s2.pilotId, -4); set(s2, 'b', s2.pilotId, -4);
    s2[field] = { captor: 'police', mutineers: [], loyal: [] };
    rollHappenings(fixedRandom(0, true), s2, none);
    assert.deepEqual(s2.queue, []);
  }
});
test('a mutiny starts with the sides stored and {crew} as the leader', () => {
  const ev = contentWithEvents({ 'events/mutiny/m.txt': '# M\nplace: mutiny\n\n{crew} rises.\n\n* Ok\n  - relation crew pilot +1\n' });
  const content = { ...ev, traits };
  const st = crewOf(2, content); set(st, 'a', st.pilotId, -7); set(st, 'b', st.pilotId, -9);
  st.queue = [{ kind: 'mutiny' }];
  const res = nextHappening(fixedRandom(0, true), st, content);
  assert.equal(res.event.id, 'm');
  assert.equal(res.bindings.crew, 'b');
  assert.deepEqual(st.mutiny.mutineers.sort(), ['a', 'b']);
});
test('active sides only count the living aboard; endMutiny remembers it', () => {
  const st = crewOf(3);
  st.mutiny = { leaderId: 'a', mutineers: ['a', 'b'], loyal: ['c'], neutral: [], retakePending: false };
  kill(st, 'b', 'test');
  assert.deepEqual(activeSides(st), { mutineers: ['a'], loyal: ['c'] });
  endMutiny(st);
  assert.equal(st.mutiny, null);
  assert.ok(st.memories.mutiny);
});
