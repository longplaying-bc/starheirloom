import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseSheet } from '../js/content/parse-sheet.js';
import { parseEvent } from '../js/content/parse-event.js';
import { passTime } from '../js/rules/characters.js';
import { chooseOption } from '../js/rules/events.js';
import { travel, destinations, mouths } from '../js/rules/travel.js';
import { rollCheck } from '../js/rules/checks.js';
import { happeningChance, CHANCES } from '../js/rules/happenings.js';
import { setBond } from '../js/rules/relations.js';
import { testState, worldContent, fixedRandom } from './helpers.js';

const sheet = (text) => { const { sheet: s, errors } = parseSheet(text, 't.txt', 'trait'); assert.deepEqual(errors, []); return s; };
const traits = {
  ...worldContent.traits,
  romantic: sheet('# Romantic\nromance: 2\n\nx'),
  jealous: sheet('# Jealous\njealous: yes\n\nx'),
  protective_parent: sheet('# Protective Parent\nprotective: yes\n\nx'),
  navigator: sheet('# Navigator\nnavigator: yes\n\nx'),
  cook: sheet('# Cook\ncook: yes\n\nx'),
};
const content = { ...worldContent, traits };
function setup(crewTraits = []) {
  const st = testState(content, { traits: crewTraits });
  const pilot = st.characters[st.pilotId], kara = st.characters[st.crew[0]];
  pilot.traits = [];
  for (const c of [pilot, kara]) { c.born = { year: st.date.year - 30, month: 1 }; c.mood = 5; }
  const add = (id, extra = {}) => { st.characters[id] = { ...kara, id, name: `${id} X`, traits: [], relations: {}, bonds: {}, mood: 5, wounded: false, parents: [], children: [], ...extra }; st.crew.push(id); return st.characters[id]; };
  return { st, pilot, kara, add };
}

test('Romantic: falls in love twice as easily', () => {
  const { st, pilot, kara } = setup();
  const h = { kind: 'romance', crew: pilot.id, target: kara.id };
  assert.equal(happeningChance(st, content, h), CHANCES.romance);
  kara.traits = ['romantic'];
  assert.equal(happeningChance(st, content, h), CHANCES.romance * 2);
});

test('Jealous: the beloved close to someone else costs mood and relation', () => {
  const { st, pilot, kara, add } = setup();
  pilot.traits = ['jealous'];
  setBond(st, pilot.id, kara.id, 'romance');
  const rival = add('rival');
  kara.relations[rival.id] = 7; rival.relations[kara.id] = 7;
  passTime(fixedRandom(), st, content, 4);
  assert.equal(pilot.relations[rival.id], -1);
  assert.ok(pilot.mood < 5);
});

test('Protective Parent: +1 with a child aboard; a wounded child hurts', () => {
  const { st, pilot, kara, add } = setup();
  pilot.traits = ['protective_parent'];
  const args = { whoId: pilot.id, attribute: 'toughness', difficulty: 3, action: 'any' };
  assert.ok(!rollCheck(fixedRandom(), st, content, args).modifiers.some((m) => /child aboard/.test(m.source)));
  const kid = add('kid', { parents: [pilot.id, kara.id], born: { year: st.date.year - 10, month: 1 } });
  assert.ok(rollCheck(fixedRandom(), st, content, args).modifiers.some((m) => m.value === 1 && /child aboard/.test(m.source)));
  const ev = parseEvent('# X\nplace: asteroids\n\nx\n\n* Ow\n  - {crew} wounded\n', 'asteroids/x.txt').event;
  chooseOption(fixedRandom(), st, content, { event: ev, bindings: { crew: kid.id } }, 0);
  assert.equal(pilot.mood, 2);
});

test('Navigator: sometimes a trip costs 1 fuel less', () => {
  const { st } = setup(['navigator']);
  const d = destinations(st, content)[0];
  const before = st.resources.fuel;
  travel({ ...fixedRandom(), chance: (p) => p > 0.3 && p < 0.4 }, st, content, d.stopId);
  assert.equal(st.resources.fuel, before - d.fuel + 1);
});

test('Cook: the ship eats 1 less a month (never under 1), and moods drift toward 6', () => {
  const { st, pilot, kara } = setup();
  assert.equal(mouths(st, content), 2);
  kara.traits = ['cook'];
  assert.equal(mouths(st, content), 1);
  st.date.month = 2; pilot.mood = 5;
  passTime(fixedRandom(), st, content, 4);
  assert.equal(pilot.mood, 6);
});

test('Noble: always passed on to children, never appears out of nowhere', async () => {
  const { makeChild } = await import('../js/rules/characters.js');
  const noble = sheet('# Noble\nalways inherited: yes\nbirth chance: 0\nrecruits: no\n\nx');
  assert.equal(noble.alwaysInherited, true);
  const c = { ...content, traits: { ...traits, noble } };
  const { st, pilot, kara } = setup();
  pilot.traits = ['noble'];
  const r = { ...fixedRandom(), chance: (p) => p >= 1 };
  assert.ok(makeChild(r, c, pilot, kara, st.date).traits.includes('noble'));
  pilot.traits = [];
  assert.ok(!makeChild({ ...fixedRandom(), chance: (p) => p > 0 }, c, pilot, kara, st.date).traits.includes('noble'));
});
