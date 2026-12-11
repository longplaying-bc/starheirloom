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

// ---- Task 2: the mutiny language ----
import { parseCondition, evaluate } from '../js/content/conditions.js';
import { parseEffect } from '../js/content/effects.js';
import { rollCheck } from '../js/rules/checks.js';
import { testers, chooseOption, eligible } from '../js/rules/events.js';

function midMutiny() {
  const st = crewOf(3);
  set(st, 'a', st.pilotId, -8); set(st, 'b', st.pilotId, -1); set(st, 'c', st.pilotId, 5);
  st.mutiny = { leaderId: 'a', mutineers: ['a', 'b'], loyal: ['c'], neutral: [], retakePending: false };
  return st;
}

test('mutiny conditions and effects parse', () => {
  assert.deepEqual(parseCondition('mutineers outnumber loyal'), { type: 'outnumber', who: 'mutineers' });
  assert.deepEqual(parseCondition('loyal outnumber mutineers'), { type: 'outnumber', who: 'loyal' });
  assert.deepEqual(parseCondition('crew is a mutineer'), { type: 'mutineer', who: 'crew', negate: false });
  assert.deepEqual(parseCondition('target is not a mutineer'), { type: 'mutineer', who: 'target', negate: true });
  assert.deepEqual(parseCondition('mutineers >= 3'), { type: 'mutineers', op: '>=', value: 3 });
  assert.ok(parseCondition('mutineers outnumber').error);
  assert.deepEqual(parseEffect('mutineers leave'), { type: 'mutineersLeave' });
  assert.deepEqual(parseEffect('mutineers die'), { type: 'mutineersDie' });
  assert.deepEqual(parseEffect('forgive mutineers'), { type: 'forgiveMutineers' });
});
test('mutiny conditions read the living sides', () => {
  const st = midMutiny();
  const ev = (c, b = {}) => evaluate(parseCondition(c), { state: st, bindings: b, content: none });
  assert.ok(ev('mutineers outnumber loyal').ok);
  assert.equal(ev('crew is a mutineer').bindings.crew, 'a');
  assert.ok(!ev('crew is a mutineer', { crew: 'c' }).ok);
  assert.ok(!ev('mutineers >= 3').ok);
  kill(st, 'b', 'test');
  assert.ok(!ev('mutineers outnumber loyal').ok);
  st.mutiny = null;
  assert.ok(!ev('loyal outnumber mutineers').ok);
});
test('tests during a mutiny count the loyal and the mutineers', () => {
  const st = midMutiny();
  const mods = rollCheck(fixedRandom(0), st, none, { whoId: st.pilotId, attribute: 'charm', difficulty: 3, action: 'any' }).modifiers;
  assert.deepEqual(mods.filter((m) => /Loyal|Mutineers/.test(m.source)), [{ source: 'Loyal crew', value: 1 }, { source: 'Mutineers', value: -1 }]);
  st.captivity = { captor: 'mutineers' };
  assert.ok(!rollCheck(fixedRandom(0), st, none, { whoId: st.pilotId, attribute: 'charm', difficulty: 3, action: 'any' }).modifiers.some((m) => /Loyal|Mutineers/.test(m.source)));
});
test('during a mutiny only the captain and the loyal may try', () => {
  const st = midMutiny();
  assert.deepEqual(testers(st, none).map((c) => c.id).sort(), [st.pilotId, 'c'].sort());
});
test('mutiny outcomes', () => {
  let st = midMutiny();
  chooseOneEffect(st, 'forgive mutineers');
  assert.equal(st.characters.a.relations[st.pilotId], -2);
  assert.equal(st.characters.b.relations[st.pilotId], -1);
  assert.equal(st.mutiny, null); assert.ok(st.memories.mutiny);
  st = midMutiny(); chooseOneEffect(st, 'mutineers leave');
  assert.deepEqual(st.crew, ['c']);
  st = midMutiny(); chooseOneEffect(st, 'mutineers die');
  assert.ok(st.characters.a.died && st.characters.b.died);
});
function chooseOneEffect(st, effect) {
  const content = { ...contentWithEvents({ 'events/mutiny/x.txt': `# X\nplace: mutiny\n\nHi.\n\n* Go\n  - ${effect}\n` }), traits };
  chooseOption(fixedRandom(0), st, content, { event: content.events.x, bindings: { crew: 'a' } }, 0);
  return content;
}
test('a mutiny event with no outcome still ends the mutiny', () => {
  const st = midMutiny();
  chooseOneEffect(st, 'relation crew pilot +1');
  assert.equal(st.mutiny, null);
});
test('{target} in a mutiny event is one of the loyal', () => {
  const st = midMutiny();
  const content = { ...contentWithEvents({ 'events/mutiny/t.txt': '# T\nplace: mutiny\n\n{target} stands by you.\n\n* Go\n  - relation target pilot +1\n' }), traits };
  assert.equal(eligible(fixedRandom(0), st, content, content.events.t, 'mutiny', { crew: 'a' }).target, 'c');
  st.mutiny.loyal = [];
  assert.equal(eligible(fixedRandom(0), st, content, content.events.t, 'mutiny', { crew: 'a' }), null);
});
