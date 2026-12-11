import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadContent } from '../js/content/loader.js';
import { createCharacter } from '../js/rules/characters.js';
import { newDynasty } from '../js/rules/world.js';
import { fillText } from '../js/rules/events.js';
import { parseCondition, evaluate } from '../js/content/conditions.js';
import { parseEvent } from '../js/content/parse-event.js';
import { migrateState } from '../js/core/state.js';
import { createRandom } from '../js/core/random.js';
import { testState, worldContent } from './helpers.js';

const names = { men: ['Bram'], women: ['Kara'], neutral: ['Wren'], people: ['Bram', 'Kara', 'Wren'], ships: ['Mule'] };
const content = { ...worldContent, names };

test('names are read from men, women and neutral files', async () => {
  const files = { 'names/men.txt': 'Bram\n', 'names/women.txt': 'Kara\n', 'names/neutral.txt': 'Wren\n', 'names/ships.txt': 'Mule\n' };
  const index = { events: [], traits: [], parts: [], places: [], enemies: [], names: Object.keys(files) };
  const c = await loadContent(async (p) => files[p], index);
  assert.deepEqual(c.names, names);
});
test('every new person has a gender and a name that fits it', () => {
  for (let seed = 1; seed < 40; seed++) {
    const c = createCharacter(createRandom(seed), content, { age: 30 }, { year: 3100, month: 1 });
    assert.ok(['man', 'woman', 'nonbinary'].includes(c.gender));
    const ok = { man: ['Bram', 'Wren'], woman: ['Kara', 'Wren'], nonbinary: ['Wren'] }[c.gender];
    assert.ok(ok.includes(c.name), `${c.gender} named ${c.name}`);
  }
  assert.equal(createCharacter(createRandom(1), content, { age: 30, gender: 'woman' }, { year: 3100, month: 1 }).gender, 'woman');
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
});
