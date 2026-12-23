// The events about the powers of the universe (docs/universo.md): what one power remembers, another feels.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { loadContent } from '../js/content/loader.js';
import { buildIndex, contentRoot } from '../tools/build-index.js';
import { createRandom } from '../js/core/random.js';
import { eligible, visibleOptions, chooseOption } from '../js/rules/events.js';
import { possibleHeirs } from '../js/rules/inheritance.js';
import { testState } from './helpers.js';

const content = await loadContent((p) => readFile(join(contentRoot, p), 'utf8'), buildIndex(contentRoot));
const state = (resources) => { const st = testState(content, { resources }); for (const c of Object.values(st.characters)) c.traits = []; return st; };
const pick = (st, id, context) => {
  const event = content.events[id];
  const bindings = eligible(createRandom(1), st, content, event, context);
  return bindings && { event, bindings };
};
const options = (st, picked) => visibleOptions(picked.event, st, picked.bindings, content).map((i) => picked.event.options[i].text);
const choose = (st, picked, start) => chooseOption(createRandom(1), st, content, picked, picked.event.options.findIndex((o) => o.text.startsWith(start)));
const memory = (st, key) => { st.memories[key] = { since: { ...st.date } }; };
function withChild(st) {
  const pilot = st.characters[st.pilotId];
  st.characters.kid = { ...structuredClone(st.characters[st.crew[0]]), id: 'kid', name: 'Kid', born: { year: st.date.year - 8, month: 1 }, parents: [pilot.id], children: [], relations: {}, bonds: {} };
  pilot.children.push('kid'); st.crew.push('kid');
  return st;
}

test('the Loom only comes when there is a child of the family aboard, and speaks of that child', () => {
  assert.equal(pick(state(), 'the-loose-thread', 'planet'), null);
  assert.equal(pick(withChild(state()), 'the-loose-thread', 'planet').bindings.crew, 'kid');
});
test('a child given to the Loom leaves the ship, but can still be the heir', () => {
  const st = withChild(state());
  choose(st, pick(st, 'the-loose-thread', 'planet'), 'Let {crew} go');
  assert.ok(!st.crew.includes('kid'));
  assert.ok(st.memories.child_given_to_the_loom);
  assert.ok(possibleHeirs(st).some((h) => h.id === 'kid'));
});
test('a captain with nothing can still get past the Tithe', () => {
  const st = state({ credits: 0, supplies: 0 });
  assert.equal(options(st, pick(st, 'the-tithe', 'station')).length, 2);
  memory(st, 'tithe_dodged');
  assert.equal(options(st, pick(st, 'the-tithe', 'station')).length, 2);
});
test('a dodged Tithe costs more next time, and paying settles it', () => {
  const st = state({ credits: 500 });
  memory(st, 'tithe_dodged');
  const picked = pick(st, 'the-tithe', 'station');
  assert.ok(!options(st, picked).includes('Pay the Tithe in credits'));
  choose(st, picked, 'Pay the Tithe, plus');
  assert.equal(st.resources.credits, 300);
  assert.ok(!st.memories.tithe_dodged);
});
test('running from the Assessor leads to the Tithe Cutter', () => {
  const st = state();
  const res = choose(st, pick(st, 'the-tithe', 'station'), 'Kick the table');
  assert.equal(res.next?.type, 'combat');
  assert.ok(content.enemies[res.next.id]);
});
for (const [key, option] of [['halden_favor', 'Remind them'], ['house_ally', 'Show the seal']]) {
  test(`${key} pays one Tithe, once`, () => {
    const st = state({ credits: 200 });
    assert.ok(!options(st, pick(st, 'the-tithe', 'station')).some((t) => t.startsWith(option)));
    memory(st, key);
    choose(st, pick(st, 'the-tithe', 'station'), option);
    assert.equal(st.resources.credits, 200);
    assert.ok(!options(st, pick(st, 'the-tithe', 'station')).some((t) => t.startsWith(option)));
  });
}
test('Halden offers no more work to someone who betrayed it', () => {
  const st = state();
  choose(st, pick(st, 'a-small-favor', 'station'), 'Take the contract straight');
  assert.equal(pick(st, 'a-small-favor', 'station'), null);
});
