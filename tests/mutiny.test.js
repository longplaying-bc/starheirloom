import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MUTINY, mutinySides, mutinyChance, activeSides, endMutiny } from '../js/rules/mutiny.js';
import { rollHappenings, nextHappening } from '../js/rules/happenings.js';
import { kill } from '../js/rules/characters.js';
import { contentWithEvents, testState, fixedRandom, worldContent } from './helpers.js';

import { none, set, add, crewOf } from './mutiny-helpers.js';
const traits = none.traits;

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
    s2[field] = { captor: 'police', mutineers: [], loyal: [], news: [] };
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

// ---- Task 4: retake, the precarious ship, death in captivity ----
import { loseShip, retakeFallback, startRetake } from '../js/rules/mutiny.js';
import { imprison } from '../js/rules/captivity.js';
import { possibleHeirs, passInheritance } from '../js/rules/inheritance.js';
import { parseEffect as pe } from '../js/content/effects.js';

// Captain, mutineer a, neutral b, loyal c, and a 10-year-old child d.
function withFamily() {
  const st = crewOf(4);
  set(st, 'a', st.pilotId, -8); set(st, 'b', st.pilotId, 0); set(st, 'c', st.pilotId, 5);
  const kid = st.characters.d; kid.parents = [st.pilotId]; kid.born = { year: st.date.year - 10, month: 1 };
  st.characters[st.pilotId].children.push('d');
  st.mutiny = { leaderId: 'a', mutineers: ['a'], loyal: ['c'], neutral: ['b'], retakePending: true };
  return st;
}

test('retake effects parse', () => {
  assert.deepEqual(pe('retake ship'), { type: 'retakeShip' });
  assert.deepEqual(pe('lose ship'), { type: 'loseShip' });
});
test('losing the ship: a small one, the loyal and the family come along', () => {
  const st = withFamily();
  st.resources.credits = 500; st.resources.fuel = 9;
  const old = st.ship.name;
  loseShip(fixedRandom(0), st, none);
  assert.equal(st.ship.hull, 5);
  assert.equal(st.resources.fuel, 2); assert.equal(st.resources.supplies, 4); assert.equal(st.resources.credits, 0);
  assert.deepEqual(st.crew.sort(), ['c', 'd']);
  assert.equal(st.mutiny, null);
  assert.ok(st.lifeLog.some((l) => l.text.includes(`Lost the ${old}`)));
});
test('a retake event with no verdict throws the mutineers off', () => {
  const st = withFamily();
  const content = { ...contentWithEvents({ 'events/retake/r.txt': '# R\nplace: retake\n\nNow.\n\n* Go\n  - retake ship\n' }), traits };
  st.mutiny.retakePending = false; st.mutiny.phase = 'retake';
  chooseOption(fixedRandom(0), st, content, { event: content.events.r, bindings: { crew: 'a' } }, 0);
  assert.ok(!st.crew.includes('a'));
  assert.equal(st.mutiny, null);
});
test('with no retake event, a Toughness test decides', () => {
  let st = withFamily();
  retakeFallback(fixedRandom(2), st, none);
  assert.ok(!st.crew.includes('a')); assert.equal(st.ship.hull, st.ship.hullMax);
  st = withFamily(); st.characters[st.pilotId].attributes.toughness = 1;
  const old = st.ship.name;
  retakeFallback(fixedRandom(-2), st, none);
  assert.ok(!st.crew.includes('a')); assert.ok(st.lifeLog.some((l) => l.text.includes(`Lost the ${old}`)));
});
test('the captain dies held by mutineers: the heir gets the small ship', () => {
  const st = withFamily();
  st.mutiny.retakePending = false;
  const grown = st.characters.b; grown.parents = [st.pilotId]; st.characters[st.pilotId].children.push('b');
  st.mutiny.mutineers.push('b'); st.mutiny.neutral = [];
  imprison(st, none, 'mutineers');
  kill(st, st.pilotId, 'died in the hold');
  assert.ok(!possibleHeirs(st).some((h) => h.id === 'b'));
  passInheritance(fixedRandom(0), st, none, 'c');
  assert.equal(st.ship.hull, 5);
  assert.deepEqual(st.crew, ['d']);
  assert.equal(st.mutiny, null); assert.equal(st.captivity, null);
});
test('the captain dies held by police: the waiting ship passes on as usual', () => {
  const st = crewOf(1); set(st, 'a', st.pilotId, 5);
  const ship = st.ship;
  imprison(st, none, 'police');
  kill(st, st.pilotId, 'died in a cell');
  passInheritance(fixedRandom(0), st, none, 'a');
  assert.equal(st.ship, ship);
  assert.equal(st.captivity, null);
  assert.equal(st.characters.a.whereabouts, 'ship');
});
test('ship names that start with "The" are not doubled', () => {
  const st = withFamily();
  st.ship.name = 'The Long Way Round';
  loseShip(fixedRandom(0), st, none);
  assert.ok(st.lifeLog.some((l) => l.text.startsWith('Lost The Long Way Round to a mutiny')));
});

// ---- Final review fixes ----
const ev1 = (place, body) => ({ ...contentWithEvents({ [`events/${place}/z.txt`]: `# Z\nplace: ${place}\n\nNow.\n\n${body}\n` }), traits });
test('review: a retake that throws the captain back in the hold keeps the mutiny', () => {
  const st = withFamily();
  const content = ev1('retake', '* Go\n  - {pilot} imprisoned by mutineers');
  st.mutiny.retakePending = false; st.mutiny.phase = 'retake';
  chooseOption(fixedRandom(0), st, content, { event: content.events.z, bindings: { crew: 'a' } }, 0);
  assert.ok(st.crew.includes('a'));
  assert.ok(st.mutiny && st.captivity);
});
test('review: a retake that kills the captain leaves the ship to the mutineers', () => {
  const st = withFamily();
  const content = ev1('retake', '* Go\n  - {pilot} dies');
  st.mutiny.retakePending = false; st.mutiny.phase = 'retake';
  chooseOption(fixedRandom(0), st, content, { event: content.events.z, bindings: { crew: 'a' } }, 0);
  passInheritance(fixedRandom(0), st, none, 'c');
  assert.equal(st.ship.hull, 5); assert.ok(!st.crew.includes('a'));
});
test('review: a captain killed in the mutiny leaves the heir in the small ship', () => {
  const st = withFamily();
  st.mutiny.retakePending = false;
  const content = ev1('mutiny', '* Go\n  - {pilot} dies');
  chooseOption(fixedRandom(0), st, content, { event: content.events.z, bindings: { crew: 'a' } }, 0);
  passInheritance(fixedRandom(0), st, none, 'c');
  assert.equal(st.ship.hull, 5); assert.ok(!st.crew.includes('a'));
});
test('review: a mutiny event with no option to show is never picked', () => {
  const st = midMutiny();
  const content = ev1('mutiny', '* Go\n  if: credits >= 99999\n  - mutineers leave');
  st.queue = [{ kind: 'mutiny' }]; st.mutiny = null;
  set(st, 'b', st.pilotId, -8);
  const res = nextHappening(fixedRandom(0, false), st, content);
  assert.ok(res.text && !res.event, 'the fallback runs instead');
});
test('review: a jump to another event keeps the mutiny going until that one ends', () => {
  const st = midMutiny();
  const content = { ...contentWithEvents({
    'events/mutiny/z.txt': '# Z\nplace: mutiny\n\nNow.\n\n* Go\n  - → event: after\n',
    'events/mutiny/after.txt': '# After\nplace: station\n\nThen.\n\n* Out\n  - mutineers leave\n' }), traits };
  const res = chooseOption(fixedRandom(0), st, content, { event: content.events.z, bindings: { crew: 'a' } }, 0);
  assert.equal(res.next.type, 'event');
  assert.ok(st.mutiny);
  chooseOption(fixedRandom(0), st, content, { event: content.events.after, bindings: { crew: 'a' } }, 0);
  assert.deepEqual(st.crew, ['c']);
  assert.equal(st.mutiny, null);
});
test('review: the retake picks a living leader', () => {
  const st = withFamily();
  const content = ev1('retake', '* Go\n  - retake ship');
  st.mutiny.mutineers.push('b'); set(st, 'b', st.pilotId, -9);
  kill(st, 'a', 'old age');
  const res = startRetake(fixedRandom(0), st, content);
  assert.equal(res.event.bindings.crew, 'b');
});

// ---- Remembering how a mutiny ended (for revenge later) ----
import { fillText } from '../js/rules/events.js';
import { parseEvent } from '../js/content/parse-event.js';
test('each ending of a mutiny is remembered, with the leader', () => {
  const cases = [['mutineers leave', 'mutineers_expelled'], ['mutineers die', 'mutineers_executed'], ['forgive mutineers', 'mutineers_forgiven'], ['lose ship', 'ship_lost_to_mutiny'], ['{pilot} imprisoned by mutineers', 'imprisoned_by_mutineers']];
  for (const [effect, memory] of cases) {
    const st = midMutiny();
    chooseOneEffect(st, effect);
    assert.equal(st.memories[memory]?.about, 'a', `${effect} → ${memory}`);
    for (const [, other] of cases) if (other !== memory) assert.ok(!st.memories[other], `${effect} should not set ${other}`);
  }
});
test('mutineers are marked for good, and the leader can be named later', () => {
  const st = midMutiny();
  chooseOneEffect(st, 'forgive mutineers');
  assert.ok(st.characters.a.wasMutineer && st.characters.b.wasMutineer && !st.characters.c.wasMutineer);
  const ev = (c, b = {}) => evaluate(parseCondition(c), { state: st, bindings: b, content: none });
  assert.deepEqual(parseCondition('crew was a mutineer'), { type: 'wasMutineer', who: 'crew', negate: false });
  assert.deepEqual(parseCondition('crew is the mutiny leader'), { type: 'mutinyLeader', who: 'crew' });
  assert.ok(ev('crew was a mutineer').ok);
  assert.ok(!ev('crew was a mutineer', { crew: 'c' }).ok);
  assert.equal(ev('crew is the mutiny leader').bindings.crew, 'a');
  st.characters.a.gender = 'woman';
  assert.equal(fillText('{leader} is back. {leader:He} wants {leader:his} share.', st, {}), 'A is back. She wants her share.');
  assert.deepEqual(parseEvent('# R\nplace: station\n\n{leader:he} waits.\n\n* Ok\n  - credits +1\n', 'r.txt').errors, []);
});
test('{leader} with no mutiny yet reads "someone"', () => {
  const st = crewOf(1);
  assert.equal(fillText('{leader} waits.', st, {}), 'someone waits.');
});
test('a new mutiny replaces the memories of the last one', () => {
  const st = midMutiny();
  chooseOneEffect(st, 'mutineers leave');
  assert.ok(st.memories.mutineers_expelled);
  st.memories.mutiny.since.year -= 2;
  set(st, 'c', st.pilotId, -8); add(st, 'd'); set(st, 'd', st.pilotId, -8);
  st.queue = [{ kind: 'mutiny' }];
  nextHappening(fixedRandom(2, false), st, none);
  assert.ok(!st.memories.mutineers_expelled || st.memories.mutineers_expelled.about !== 'a');
});
