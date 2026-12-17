import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadContent } from '../js/content/loader.js';
import { createCharacter, makeChild } from '../js/rules/characters.js';
import { newDynasty } from '../js/rules/world.js';
import { fillText } from '../js/rules/events.js';
import { parseCondition, evaluate } from '../js/content/conditions.js';
import { parseEvent } from '../js/content/parse-event.js';
import { migrateState } from '../js/core/state.js';
import { createRandom } from '../js/core/random.js';
import { testState, worldContent } from './helpers.js';

const names = { men: ['Bram'], women: ['Kara'], neutral: ['Wren'], people: ['Bram', 'Kara', 'Wren'], ships: ['Mule'], surnames: ['Vale'], nicknames: [] };
const content = { ...worldContent, names };

test('names are read from men, women and neutral files', async () => {
  const files = { 'names/men.txt': 'Bram\n', 'names/women.txt': 'Kara\n', 'names/neutral.txt': 'Wren\n', 'names/ships.txt': 'Mule\n', 'names/surnames.txt': 'Vale\n' };
  const index = { events: [], traits: [], parts: [], places: [], enemies: [], names: Object.keys(files) };
  const c = await loadContent(async (p) => files[p], index);
  assert.deepEqual(c.names, names);
});
test('people are men or women, half and half; names come from their own list', () => {
  const count = { man: 0, woman: 0, neutralName: 0 };
  for (let seed = 1; seed < 400; seed++) {
    const c = createCharacter(createRandom(seed), content, { age: 30 }, { year: 3100, month: 1 });
    count[c.gender]++;
    assert.equal(c.name.split(' ')[1], 'Vale', 'strangers have a family name');
    const first = c.name.split(' ')[0];
    if (first === 'Wren') { count.neutralName++; continue; }
    assert.equal(first, c.gender === 'man' ? 'Bram' : 'Kara', `${c.gender} named ${c.name}`);
  }
  assert.equal(count.man + count.woman, 399);
  // about one in four men and women get a neutral name
  assert.ok(count.neutralName > 60 && count.neutralName < 140, JSON.stringify(count));
  assert.ok(count.man > 150 && count.woman > 150, JSON.stringify(count));
  assert.equal(createCharacter(createRandom(1), content, { age: 30, gender: 'woman' }, { year: 3100, month: 1 }).gender, 'woman');
});
test('neutral names are kept for later (nonbinary people, e.g. aliens)', () => {
  assert.equal(createCharacter(createRandom(1), content, { age: 30, gender: 'nonbinary' }, { year: 3100, month: 1 }).name, 'Wren Vale');
});
test('the player chooses the captain\'s gender', () => {
  const st = newDynasty(7, content, 'Vorn', { gender: 'woman' });
  assert.equal(st.characters[st.pilotId].gender, 'woman');
  assert.match(st.characters[st.pilotId].name, /^(Kara|Wren) Vorn$/);
});
test('pronouns in text follow each person\'s gender', () => {
  const st = testState();
  const k = st.crew[0];
  const line = '{crew:He} said {crew:he} {crew:is} done; give {crew:him} {crew:his} share. {crew:He} {crew:was} tired and {crew:has} gone.';
  st.characters[k].gender = 'woman';
  assert.equal(fillText(line, st, { crew: k }), 'She said she is done; give her her share. She was tired and has gone.');
  st.characters[k].gender = 'man';
  assert.equal(fillText(line, st, { crew: k }), 'He said he is done; give him his share. He was tired and has gone.');
  st.characters[k].gender = 'nonbinary';
  assert.equal(fillText(line, st, { crew: k }), 'They said they are done; give them their share. They were tired and have gone.');
  st.characters[st.pilotId].gender = 'man';
  assert.equal(fillText('{pilot:his}', st, {}), 'his');
});
test('gender conditions', () => {
  assert.deepEqual(parseCondition('crew is a woman'), { type: 'gender', who: 'crew', gender: 'woman', negate: false });
  assert.deepEqual(parseCondition('pilot is not a man'), { type: 'gender', who: 'pilot', gender: 'man', negate: true });
  assert.deepEqual(parseCondition('target is nonbinary'), { type: 'gender', who: 'target', gender: 'nonbinary', negate: false });
  const st = testState(); const k = st.crew[0];
  st.characters[k].gender = 'woman';
  assert.deepEqual(evaluate(parseCondition('crew is a woman'), { state: st, bindings: {} }), { ok: true, bindings: { crew: k } });
  assert.equal(evaluate(parseCondition('crew is a man'), { state: st, bindings: {} }).ok, false);
});
test('a mistyped pronoun is an error that shows the right forms', () => {
  const { errors } = parseEvent('# X\nplace: any\n\n{crew:hes} here.\n\n* Ok\n  - credits +1\n', 'x.txt');
  assert.match(errors[0].message, /\{crew:hes\}.*\{crew:he\}, \{crew:him\}, \{crew:his\}/);
});
test('old saves get a gender from the name lists', () => {
  const st = testState();
  const p = st.characters[st.pilotId], k = st.characters[st.crew[0]];
  delete p.gender; delete k.gender;
  p.name = 'Bram Vorn'; k.name = 'Kara';
  migrateState(st, content);
  assert.equal(p.gender, 'man');
  assert.equal(k.gender, 'woman');
  const other = st.characters[st.crew[0]];
  delete other.gender; other.name = 'Zzz';
  migrateState(st, content);
  assert.ok(['man', 'woman'].includes(other.gender), 'an unknown name becomes a man or a woman, never nonbinary');
});

test('a child carries the dynasty name when a parent does, whoever is listed first', () => {
  const date = { year: 3100, month: 1 };
  const recruit = createCharacter(createRandom(3), content, { age: 30, gender: 'woman' }, date);
  const heir = { ...createCharacter(createRandom(4), content, { age: 30, gender: 'man' }, date), name: 'Bram Vorn' };
  assert.equal(makeChild(createRandom(5), content, recruit, heir, date, 'Vorn').name.split(' ')[1], 'Vorn');
  assert.equal(makeChild(createRandom(5), content, recruit, heir, date).name.split(' ')[1], 'Vale');
});
