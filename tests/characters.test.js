import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCharacter, makeChild, passTime, ageOf } from '../js/rules/characters.js';
import { adjustRelation, relationOf } from '../js/rules/relations.js';
import { createRandom } from '../js/core/random.js';
import { newState } from '../js/core/state.js';
import { testCharacter, testContent, fixedRandom } from './helpers.js';

const traits = {
  reckless: { id: 'reckless', name: 'Reckless', bonuses: [], clashes: ['coward'], likes: [], inheritable: true, birthChance: 10 },
  coward: { id: 'coward', name: 'Coward', bonuses: [], clashes: [], likes: [], inheritable: true, birthChance: 10 },
  cursed: { id: 'cursed', name: 'Cursed', bonuses: [], clashes: [], likes: [], inheritable: false, birthChance: 0 },
};
const content = testContent({ traits });

function stateWith(...people) {
  const st = newState(1);
  st.pilotId = people[0].id;
  for (const p of people) { st.characters[p.id] = p; if (p.id !== st.pilotId) st.crew.push(p.id); }
  return st;
}

test('createCharacter has the requested age, attributes 1–5 and 2–3 traits', () => {
  const r = createRandom(3);
  const c = createCharacter(r, content, { age: 22 }, { year: 3100, month: 1 });
  assert.equal(ageOf(c, { year: 3100, month: 1 }), 22);
  for (const v of Object.values(c.attributes)) assert.ok(v >= 1 && v <= 5);
  assert.ok(c.traits.length >= 2 && c.traits.length <= 3);
  assert.ok(['Ada', 'Bo', 'Cy', 'Dee'].includes(c.name.split(' ')[0]));
});
test('createCharacter with given traits keeps them', () => {
  const c = createCharacter(createRandom(1), content, { age: 30, traits: ['coward'] }, { year: 3100, month: 1 });
  assert.deepEqual(c.traits, ['coward']);
});
test('children only inherit inheritable traits', () => {
  const r = createRandom(9);
  const a = testCharacter({ id: 'a', traits: ['cursed', 'reckless'] }), b = testCharacter({ id: 'b', traits: ['cursed'] });
  let sawReckless = false;
  for (let i = 0; i < 200; i++) {
    const kid = makeChild(r, content, a, b, { year: 3100, month: 1 });
    assert.ok(!kid.traits.includes('cursed'));
    if (kid.traits.includes('reckless')) sawReckless = true;
    assert.deepEqual(kid.parents, ['a', 'b']);
    for (const v of Object.values(kid.attributes)) assert.ok(v >= 1 && v <= 5);
  }
  assert.ok(sawReckless);
});
test('nobody dies of old age before 50', () => {
  const st = stateWith(testCharacter({ id: 'p', born: { year: 3070, month: 1 } }));
  passTime(createRandom(5), st, content, 4 * 12 * 19); // 19 years: from 30 to 49
  assert.equal(st.characters.p.died, null);
});
test('old people eventually die and it is logged', () => {
  const st = stateWith(testCharacter({ id: 'p', born: { year: 3010, month: 1 } }));
  passTime(createRandom(5), st, content, 4 * 12 * 40);
  assert.notEqual(st.characters.p.died, null);
  assert.ok(st.lifeLog.some((l) => l.kind === 'death'));
});
test('time passes in weeks and months', () => {
  const st = stateWith(testCharacter({ id: 'p' }));
  passTime(createRandom(1), st, content, 6);
  assert.deepEqual(st.date, { year: 3100, month: 2, week: 2, day: 0 });
});
test('clashing traits sour relations over time', () => {
  const st = stateWith(testCharacter({ id: 'p', traits: ['reckless'] }), testCharacter({ id: 'k', traits: ['coward'] }));
  passTime(fixedRandom(0), st, content, 12);
  assert.equal(relationOf(st, 'p', 'k'), -3);
});
test('married couple aboard can have a child', () => {
  const a = testCharacter({ id: 'a', born: { year: 3075, month: 1 }, bonds: { b: 'married' } });
  const b = testCharacter({ id: 'b', born: { year: 3075, month: 1 }, bonds: { a: 'married' } });
  const st = stateWith(a, b);
  passTime(fixedRandom(0, true), st, content, 4);
  assert.equal(a.children.length, 1);
  const kid = st.characters[a.children[0]];
  assert.deepEqual(kid.parents.sort(), ['a', 'b']);
  assert.ok(st.crew.includes(kid.id));
  assert.ok(st.lifeLog.some((l) => l.kind === 'birth'));
});
test('relations are symmetric and clamped', () => {
  const st = stateWith(testCharacter({ id: 'p' }), testCharacter({ id: 'k' }));
  adjustRelation(st, 'p', 'k', 25);
  assert.equal(relationOf(st, 'k', 'p'), 10);
});

test('new adults never start with traits that are earned in life (inheritable: no)', () => {
  const r = createRandom(4);
  for (let i = 0; i < 200; i++) {
    const c = createCharacter(r, content, { age: 30 }, { year: 3100, month: 1 });
    assert.ok(!c.traits.includes('cursed'));
  }
});
test('birth chance is the real chance a newborn gets that trait fresh', () => {
  const many = { ...Object.fromEntries(Array.from({ length: 10 }, (_, i) => [`t${i}`, { id: `t${i}`, name: `T${i}`, bonuses: [], clashes: [], likes: [], inheritable: true, birthChance: 0 }])),
    rare: { id: 'rare', name: 'Rare', bonuses: [], clashes: [], likes: [], inheritable: true, birthChance: 40 } };
  const c2 = testContent({ traits: many });
  const r = createRandom(11);
  const a = testCharacter({ id: 'a', traits: [] }), b = testCharacter({ id: 'b', traits: [] });
  let got = 0;
  for (let i = 0; i < 1000; i++) if (makeChild(r, c2, a, b, { year: 3100, month: 1 }).traits.includes('rare')) got++;
  assert.ok(got > 330 && got < 470, `got ${got}/1000`);
});

test('a trait can be kept from children but still come with recruits (recruits: yes)', () => {
  const t = { ...traits, drifter: { id: 'drifter', name: 'Drifter', bonuses: [], clashes: [], likes: [], inheritable: false, recruits: true, birthChance: 0 } };
  const c2 = testContent({ traits: t });
  const r = createRandom(6);
  let seen = false;
  for (let i = 0; i < 200; i++) {
    const c = createCharacter(r, c2, { age: 30 }, { year: 3100, month: 1 });
    assert.ok(!c.traits.includes('cursed'));
    if (c.traits.includes('drifter')) seen = true;
  }
  assert.ok(seen);
  const a = testCharacter({ id: 'a', traits: ['drifter'] }), b = testCharacter({ id: 'b', traits: ['drifter'] });
  for (let i = 0; i < 100; i++) assert.ok(!makeChild(r, c2, a, b, { year: 3100, month: 1 }).traits.includes('drifter'));
});
