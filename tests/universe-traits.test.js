// The traits of the universe's powers: Unraveler, Tutor, Late Bloomer, Dormant, Loyalist, Fence, Scrapper.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { loadContent } from '../js/content/loader.js';
import { buildIndex, contentRoot } from '../tools/build-index.js';
import { makeChild, passTime } from '../js/rules/characters.js';
import { predictPost, rollCheck } from '../js/rules/checks.js';
import { doAction, sellPrice } from '../js/rules/travel.js';
import { startCombat, combatTurn } from '../js/rules/combat.js';
import { testState, fixedRandom } from './helpers.js';

const content = await loadContent((p) => readFile(join(contentRoot, p), 'utf8'), buildIndex(contentRoot));
const roll = (n) => ({ ...fixedRandom(), int: (min, max) => (min === 1 && max === 4 ? n : min) });
function setup(kara = [], pilotTraits = []) {
  const st = testState(content, { traits: kara });
  const pilot = st.characters[st.pilotId], k = st.characters[st.crew[0]];
  pilot.traits = pilotTraits;
  for (const c of [pilot, k]) { c.born = { year: st.date.year - 30, month: 1 }; c.mood = 5; c.bonds = {}; c.relations = {}; c.wounded = false; c.attributes = { piloting: 3, toughness: 3, tech: 3, charm: 3 }; }
  return { st, pilot, kara: k };
}
const month = (st, random = fixedRandom()) => passTime(random, st, content, 4);
const TRAUMAS = ['nightmares', 'resentful', 'shell_shocked'];

test('Unraveler: half the time the trauma goes, and only once a year', () => {
  for (const n of [1, 2]) {
    const { st, pilot, kara } = setup(['unraveler'], ['nightmares']);
    const said = month(st, roll(n));
    assert.deepEqual(pilot.traits, []);
    assert.deepEqual(kara.traits, ['unraveler']);
    assert.ok(said.some((m) => m.includes('Nightmares')));
    pilot.traits = ['resentful'];
    month(st, roll(n));
    assert.deepEqual(pilot.traits, ['resentful'], 'not again this year');
  }
});
test('Unraveler: or it turns into another trauma, or passes to them', () => {
  const a = setup(['unraveler'], ['nightmares']); month(a.st, roll(3));
  assert.equal(a.pilot.traits.length, 1);
  assert.ok(TRAUMAS.includes(a.pilot.traits[0]) && a.pilot.traits[0] !== 'nightmares');
  const b = setup(['unraveler'], ['nightmares']); month(b.st, roll(4));
  assert.deepEqual(b.pilot.traits, []);
  assert.deepEqual(b.kara.traits, ['unraveler', 'nightmares']);
});
test('Unraveler: leaves other traits and their own trauma alone', () => {
  const { st, pilot, kara } = setup(['unraveler', 'nightmares'], ['bad_leg']);
  month(st, roll(1));
  assert.deepEqual(pilot.traits, ['bad_leg']);
  assert.deepEqual(kara.traits, ['unraveler', 'nightmares']);
});

function withKid(s, months) { // a child who turns 16 in `months` months
  const total = s.st.date.year * 12 + (s.st.date.month - 1) + months - 16 * 12;
  const kid = { ...structuredClone(s.kara), id: 'kid', name: 'Kid', traits: [], parents: [s.pilot.id], children: [], relations: {}, born: { year: Math.floor(total / 12), month: (total % 12) + 1 } };
  s.st.characters.kid = kid; s.st.crew.push('kid'); s.pilot.children.push('kid');
  kid.relations[s.pilot.id] = 8; s.pilot.relations.kid = 8;
  s.st.resources.supplies = 999;
  return kid;
}
const sum = (c) => Object.values(c.attributes).reduce((a, b) => a + b, 0);
test('Tutor: a child taught for a year gains +1 at 16 and drifts from their parents, once', () => {
  const s = setup(['tutor']); const kid = withKid(s, 14);
  for (let i = 0; i < 13; i++) month(s.st);
  assert.equal(sum(kid), 12); assert.equal(kid.relations[s.pilot.id], 8);
  month(s.st);
  assert.equal(sum(kid), 13); assert.equal(kid.relations[s.pilot.id], 6);
  month(s.st);
  assert.equal(sum(kid), 13); assert.equal(s.pilot.relations.kid, 6);
});
test('Tutor: a few months of lessons are not enough, and no tutor means no change', () => {
  for (const [traits, months] of [[['tutor'], 5], [[], 14]]) {
    const s = setup(traits); const kid = withKid(s, months);
    for (let i = 0; i < months + 1; i++) month(s.st);
    assert.equal(sum(kid), 12); assert.equal(kid.relations[s.pilot.id], 8);
  }
});

test('Late Bloomer: -1 up to 25, nothing until 40, +1 after; always inherited', () => {
  for (const [age, value] of [[20, -1], [25, -1], [26, 0], [40, 0], [41, 1]]) {
    const { st, kara } = setup(["late_bloomer"]);
    kara.born = { year: st.date.year - age, month: st.date.month };
    const check = rollCheck(fixedRandom(), st, content, { whoId: kara.id, attribute: 'tech', difficulty: 3 });
    assert.equal(check.modifiers.reduce((n, m) => n + m.value, 0), value, `at ${age}`);
  }
  assert.equal(content.traits.late_bloomer.alwaysInherited, true);
});
test('Dormant: children are born with +1 in two attributes, never over 5, and do not carry it', () => {
  const plain = setup(), gifted = setup(['dormant']);
  const birth = ({ st, kara, pilot }) => makeChild(fixedRandom(), content, kara, pilot, st.date);
  const kid = birth(gifted);
  assert.equal(sum(kid), sum(birth(plain)) + 2);
  assert.ok(Math.max(...Object.values(kid.attributes)) - Math.min(...Object.values(kid.attributes)) <= 1, 'two different attributes');
  assert.ok(!kid.traits.includes('dormant'));
  for (const c of [gifted.kara, gifted.pilot]) c.attributes = { piloting: 5, toughness: 5, tech: 5, charm: 5 };
  const top = makeChild({ ...fixedRandom(), int: (a, b) => b }, content, gifted.kara, gifted.pilot, gifted.st.date);
  assert.ok(Object.values(top.attributes).every((v) => v === 5));
});

test('Loyalist: +1 with someone else on the post, once however many they are', () => {
  const { st, pilot, kara } = setup(['loyalist']);
  st.characters.bo = { ...structuredClone(kara), id: 'bo', name: 'Bo', traits: [] }; st.crew.push('bo');
  const at = (ids) => predictPost(st, content, { ids, attribute: 'tech', difficulty: 3, action: 'repair' }).sum;
  assert.equal(at([kara.id]), 3);
  assert.equal(at([kara.id, pilot.id]), 7);
  assert.equal(at([kara.id, pilot.id, 'bo']), 10);
  assert.equal(at([pilot.id, 'bo']), 6);
});

test('Fence: parts sell for 75% of their price instead of half', () => {
  const part = Object.values(content.parts).find((p) => p.price === 200);
  assert.equal(sellPrice(setup().st, content, part.id), 100);
  const { st } = setup(['fence']);
  assert.equal(sellPrice(st, content, part.id), 150);
  st.ship.hold.push(part.id); st.resources.credits = 0;
  doAction(fixedRandom(), st, content, 'trade', { op: 'sell', item: part.id });
  assert.equal(st.resources.credits, 150);
});

test('Scrapper: a repair at a stop may cost no spare, but there must be one', () => {
  const repair = (traits, chances, spares = 2) => {
    const { st } = setup(traits); st.ship.hull = 1; st.resources.spares = spares;
    const res = doAction(fixedRandom(0, chances), st, content, 'repair', { target: 'hull' });
    return { spares: st.resources.spares, ok: res.ok };
  };
  assert.equal(repair(['scrapper'], true).spares, 2);
  assert.equal(repair(['scrapper'], false).spares, 1);
  assert.equal(repair([], true).spares, 1);
  assert.equal(repair(['scrapper'], true, 0).ok, false);
});
test('Scrapper: the same when they patch the hull in a ship fight', () => {
  for (const [who, spares] of [['kara', 2], ['pilot', 1]]) {
    const s = setup(['scrapper']); s.st.ship.hull = 3; s.st.resources.spares = 2;
    const combat = startCombat('thug', content, s.st);
    combatTurn(fixedRandom(2, true), s.st, content, combat, { posts: { repair: [s[who].id] }, repair: 'hull' });
    assert.equal(s.st.resources.spares, spares, who);
  }
});
