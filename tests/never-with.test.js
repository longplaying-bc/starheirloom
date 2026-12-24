// "never with: Frail" in Bulky: nobody ever has both.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { loadContent } from '../js/content/loader.js';
import { buildIndex, contentRoot } from '../tools/build-index.js';
import { parseEffect } from '../js/content/effects.js';
import { createCharacter, makeChild } from '../js/rules/characters.js';
import { applyEffect } from '../js/rules/events.js';
import { compatible } from '../js/rules/trait-powers.js';
import { createRandom } from '../js/core/random.js';
import { testState, fixedRandom } from './helpers.js';

const all = await loadContent((p) => readFile(join(contentRoot, p), 'utf8'), buildIndex(contentRoot));
const { bulky, frail, lucky } = all.traits;
const both = (c) => c.traits.includes('bulky') && c.traits.includes('frail');

test('recruits never come with both', () => {
  const few = { ...all, traits: { bulky, frail, lucky } };
  const st = testState(all);
  for (let seed = 1; seed < 60; seed++) assert.ok(!both(createCharacter(createRandom(seed), few, { age: 30 }, st.date)));
});
test('a child of a Bulky and a Frail parent takes after one of them, either one', () => {
  const st = testState(all, { traits: ['frail'] });
  const pilot = st.characters[st.pilotId], kara = st.characters[st.crew[0]]; pilot.traits = ['bulky'];
  const seen = new Set();
  for (let seed = 1; seed < 200; seed++) {
    const always = { ...createRandom(seed), chance: () => true }; // inherits everything it can
    const few = { ...all, traits: { bulky, frail } };
    const kid = makeChild(always, few, pilot, kara, st.date);
    assert.equal(kid.traits.length, 1); seen.add(kid.traits[0]);
  }
  assert.deepEqual([...seen].sort(), ['bulky', 'frail']);
});
test('gaining one in an event takes the place of the other, whichever says it', () => {
  for (const [had, name, id] of [['frail', 'Bulky', 'bulky'], ['bulky', 'Frail', 'frail']]) {
    const st = testState(all, { traits: ['lucky', had] }); const kara = st.characters[st.crew[0]];
    const line = applyEffect(fixedRandom(), st, all, parseEffect(`{crew} gains trait "${name}"`), { crew: kara.id });
    assert.deepEqual(kara.traits, ['lucky', id]);
    assert.match(line, new RegExp(`gains ${name} and loses`));
  }
});
test('the pairs that can never be in one person', () => {
  for (const [a, b] of [['bulky', 'frail'], ['glutton', 'light_eater'], ['cheerful', 'melancholic'], ['gentle', 'ruthless']]) {
    assert.deepEqual(compatible(all, [a, 'lucky', b]), [a, 'lucky']);
    assert.deepEqual(compatible(all, [b, 'lucky', a]), [b, 'lucky']);
  }
});
