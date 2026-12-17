import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseEvent } from '../js/content/parse-event.js';
import { parseEffect } from '../js/content/effects.js';
import { parseCondition, evaluate } from '../js/content/conditions.js';
import { chooseOption, fillText } from '../js/rules/events.js';
import { createCharacter } from '../js/rules/characters.js';
import { newDynasty } from '../js/rules/world.js';
import { callName, fullName } from '../js/rules/naming.js';
import { createRandom } from '../js/core/random.js';
import { testState, worldContent, fixedRandom } from './helpers.js';

const ev = (body) => parseEvent(`# X\nplace: asteroids\n\n{crew} looks up.\n\n${body}`, 'asteroids/x.txt').event;

test('people go by their nickname; the full name shows it between first and family name', () => {
  assert.equal(callName({ name: 'Ana Silva' }), 'Ana');
  assert.equal(fullName({ name: 'Ana Silva' }), 'Ana Silva');
  const c = { name: 'Ana Silva', nickname: 'Sparks' };
  assert.equal(callName(c), 'Sparks');
  assert.equal(fullName(c), 'Ana "Sparks" Silva');
});
test('nickname effects and conditions parse', () => {
  assert.deepEqual(parseEffect('{crew} nicknamed "Sparks"'), { type: 'nickname', who: 'crew', nickname: 'Sparks' });
  assert.deepEqual(parseEffect('{pilot} is nicknamed "Old Man"'), { type: 'nickname', who: 'pilot', nickname: 'Old Man' });
  assert.deepEqual(parseEffect('{crew} loses nickname'), { type: 'nickname', who: 'crew', nickname: '' });
  assert.deepEqual(parseCondition('crew has a nickname'), { type: 'nickname', who: 'crew', negate: false });
  assert.deepEqual(parseCondition('crew has no nickname'), { type: 'nickname', who: 'crew', negate: true });
  assert.equal(parseEffect('recruit a woman, nicknamed "Doc"').nickname, 'Doc');
});
test('an event gives a nickname; texts then use it', () => {
  const st = testState(worldContent);
  const kara = st.characters[st.crew[0]];
  const e = ev('* Name her\n  - {crew} nicknamed "Sparks"\n');
  const res = chooseOption(fixedRandom(), st, worldContent, { event: e, bindings: { crew: kara.id } }, 0);
  assert.equal(kara.nickname, 'Sparks');
  assert.ok(res.applied.some((l) => l.includes('is now called "Sparks"')), res.applied.join(' | '));
  assert.equal(fillText('{crew} smiles.', st, { crew: kara.id }), 'Sparks smiles.');
  assert.ok(st.lifeLog.some((l) => l.text.includes('is now known as "Sparks"')));
  chooseOption(fixedRandom(), st, worldContent, { event: ev('* Drop it\n  - {crew} loses nickname\n'), bindings: { crew: kara.id } }, 0);
  assert.equal(kara.nickname, undefined);
});
test('who has a nickname can be asked for', () => {
  const st = testState(worldContent);
  const kara = st.characters[st.crew[0]];
  assert.equal(evaluate(parseCondition('crew has a nickname'), { state: st, content: worldContent, bindings: { crew: kara.id } }).ok, false);
  kara.nickname = 'Moose';
  assert.ok(evaluate(parseCondition('crew has a nickname'), { state: st, content: worldContent, bindings: { crew: kara.id } }).ok);
  assert.equal(evaluate(parseCondition('crew has no nickname'), { state: st, content: worldContent, bindings: { crew: kara.id } }).ok, false);
});
test('about one stranger in four comes with a nickname; the captain starts without one', () => {
  const content = { ...worldContent, names: { ...worldContent.names, nicknames: ['Moose'], surnames: ['Vale'] } };
  let n = 0;
  for (let seed = 1; seed <= 400; seed++) if (createCharacter(createRandom(seed), content, { age: 30 }, { year: 3100, month: 1 }).nickname === 'Moose') n++;
  assert.ok(n > 60 && n < 140, String(n));
  for (let seed = 1; seed <= 40; seed++) { const d = newDynasty(seed, content, 'Vorn'); assert.equal(d.characters[d.pilotId].nickname, undefined); }
});
