import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseEvent } from '../js/content/parse-event.js';
import { startEvent, chooseOption } from '../js/rules/events.js';
import { createRandom } from '../js/core/random.js';
import { testState, worldContent } from './helpers.js';

const T = (id, name) => ({ id, name, bonuses: [], clashes: [], likes: [], reactions: [], inheritable: true });
const base = { ...worldContent, traits: { ...worldContent.traits, hothead: T('hothead', 'Hothead'), butterfingers: T('butterfingers', 'Butterfingers') } };
const ev = (src, file = 'travel/x.txt') => parseEvent(src, file).event;
function setup() {
  const st = testState(base);
  const pilot = st.characters[st.pilotId], kara = st.characters[st.crew[0]];
  pilot.traits = []; kara.traits = []; kara.relations = {};
  const add = (id, tr, age = 30) => { st.characters[id] = { ...kara, id, name: id, nickname: null, traits: tr, relations: {}, bonds: {}, mood: 5, wounded: false, born: { year: st.date.year - age, month: 1 } }; st.crew.push(id); return st.characters[id]; };
  const hate = (a, b) => { a.relations[b.id] = -5; };
  return { st, pilot, kara, add, hate };
}
const withEvents = (...events) => ({ ...base, events: Object.fromEntries(events.map((e) => [e.id, e])) });
const run = (seed, st, src) => {
  const e = ev(src);
  const picked = startEvent(createRandom(seed), st, withEvents(e), 'x');
  return picked && chooseOption(createRandom(seed), st, base, picked, 0);
};

test('an outcome with "if: target age < 16" picks a child as {target}', () => {
  for (let seed = 1; seed < 20; seed++) {
    const { st, add } = setup();
    add('kid', [], 8); add('bo', []);
    const res = run(seed, st, '# X\nplace: travel\n\nx\n\n* Go\n  random: {target} did it.\n    if: target age < 16\n');
    assert.equal(res.text, 'kid did it.');
  }
});
test('"if: crew dislikes target" finds a pair who dislike each other, moving {crew} if needed', () => {
  for (let seed = 1; seed < 30; seed++) {
    const { st, add, hate } = setup();
    const a = add('ana', []); const b = add('bo', ['hothead']); add('cy', []);
    hate(a, b);
    const res = run(seed, st, '# X\nplace: travel\n\nHi {crew}.\n\n* Go\n  random: {crew} fought {target}.\n    if: target has trait Hothead\n    if: crew dislikes target\n');
    assert.equal(res.text, 'ana fought bo.');
  }
});
test('"if: crew has trait X" with "crew dislikes target": the one with the trait starts the fight', () => {
  for (let seed = 1; seed < 30; seed++) {
    const { st, add, hate } = setup();
    const a = add('ana', ['hothead']); const b = add('bo', []); add('cy', []);
    hate(a, b);
    const res = run(seed, st, '# X\nplace: travel\n\nHi {crew}.\n\n* Go\n  random: {crew} fought {target}.\n    if: crew has trait Hothead\n    if: crew dislikes target\n  random: Nobody.\n    if: crew age < 0\n');
    assert.equal(res.text, 'ana fought bo.');
  }
});
test('nobody fits: the outcome is never drawn', () => {
  for (let seed = 1; seed < 20; seed++) {
    const { st, add } = setup();
    add('ana', ['hothead']); add('bo', []);
    const res = run(seed, st, '# X\nplace: travel\n\nHi {crew}.\n\n* Go\n  random: {crew} fought {target}.\n    if: target has trait Hothead\n    if: crew dislikes target\n  random: Nobody.\n');
    assert.equal(res.text, 'Nobody.');
  }
});
