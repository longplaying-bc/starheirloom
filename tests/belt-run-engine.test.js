import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseEvent } from '../js/content/parse-event.js';
import { parseEffect } from '../js/content/effects.js';
import { startEvent, chooseOption, visibleOptions, namedTesters } from '../js/rules/events.js';
import { createRandom } from '../js/core/random.js';
import { testState, worldContent, fixedRandom } from './helpers.js';

const T = (id, name) => ({ id, name, bonuses: [], clashes: [], likes: [], reactions: [], inheritable: true });
const traits = { ...worldContent.traits, hothead: T('hothead', 'Hothead'), ace: T('ace', 'Ace'), famous: T('famous', 'Famous'), jealous: T('jealous', 'Jealous'), pious: T('pious', 'Pious'), artist: T('artist', 'Artist') };
const base = { ...worldContent, traits };
const ev = (src, file = 'asteroids/x.txt') => parseEvent(src, file).event;
function setup() {
  const st = testState(base);
  const pilot = st.characters[st.pilotId], kara = st.characters[st.crew[0]];
  pilot.traits = []; kara.traits = [];
  const add = (id, tr, age = 30) => { st.characters[id] = { ...kara, id, name: id, traits: tr, relations: {}, bonds: {}, mood: 5, wounded: false, born: { year: st.date.year - age, month: 1 } }; st.crew.push(id); return st.characters[id]; };
  return { st, pilot, kara, add };
}
const withEvents = (...events) => ({ ...base, events: Object.fromEntries(events.map((e) => [e.id, e])) });

test('new effect forms parse', () => {
  assert.deepEqual(parseEffect('hull -2 to -1'), { type: 'resource', resource: 'hull', delta: -2, upTo: -1 });
  assert.deepEqual(parseEffect('relation {crew} everyone +1'), { type: 'groupRelation', who: 'crew', traits: [], without: true, delta: 1 });
  assert.equal(parseEffect('every adult without trait Pious mood +1').adults, true);
  assert.ok(parseEffect('every adult wounded').error);
  assert.deepEqual(parseEffect('everyone with traits Ace and Jealous mood -2'), { type: 'groupMood', traits: ['ace', 'jealous'], allTraits: true, delta: -2 });
  assert.deepEqual(parseEffect('{crew} gets a nickname: "Champ", "Comet"'), { type: 'nickname', who: 'crew', choices: ['Champ', 'Comet'], ifNone: true });
  assert.deepEqual(parseEffect('{crew} gains trait "Ace" or "Famous"').traits, ['ace', 'famous']);
});
test('a hull range rolls between the two numbers', () => {
  const seen = new Set();
  for (let seed = 1; seed < 40; seed++) {
    const { st } = setup(); const before = st.ship.hull;
    chooseOption(createRandom(seed), st, base, { event: ev('# X\nplace: asteroids\n\nx\n\n* Go\n  - hull -2 to -1\n'), bindings: {} }, 0);
    seen.add(before - st.ship.hull);
  }
  assert.deepEqual([...seen].sort(), [1, 2]);
});
test('"every adult" leaves the children out; "Ace and Jealous" needs both', () => {
  const { st, pilot, kara, add } = setup();
  const kid = add('kid', [], 8); kara.traits = ['ace', 'jealous']; const bo = add('bo', ['ace']);
  chooseOption(fixedRandom(), st, base, { event: ev('# X\nplace: asteroids\n\nx\n\n* Go\n  - every adult without trait Pious mood +1\n  - everyone with traits Ace and Jealous mood -3\n'), bindings: {} }, 0);
  assert.equal(kid.mood, 5); assert.equal(pilot.mood, 6); assert.equal(bo.mood, 6); assert.equal(kara.mood, 3);
});
test('"gets a nickname" only names someone without one; "gains trait A or B" picks one they lack', () => {
  const { st, kara } = setup();
  kara.traits = ['ace'];
  chooseOption(fixedRandom(), st, base, { event: ev('# X\nplace: asteroids\n\nx\n\n* Go\n  - {crew} gets a nickname: "Champ"\n  - {crew} gains trait "Ace" or "Famous"\n'), bindings: { crew: kara.id } }, 0);
  assert.equal(kara.nickname, 'Champ'); assert.ok(kara.traits.includes('famous'));
  chooseOption(fixedRandom(), st, base, { event: ev('# X\nplace: asteroids\n\nx\n\n* Go\n  - {crew} gets a nickname: "Comet"\n'), bindings: { crew: kara.id } }, 0);
  assert.equal(kara.nickname, 'Champ');
});
test('an outcome with "if: target has trait" names that person as {target}, never {crew}', () => {
  const { st, kara, add } = setup();
  const hot = add('hot', ['hothead']);
  const e = ev('# X\nplace: chained\nsame crew: yes\n\nx\n\n* Go\n  random: {target} yells at {crew}.\n    if: target has trait Hothead\n    - {target} mood -2\n', 'chained/x/x.txt');
  const picked = startEvent(fixedRandom(), st, withEvents(e), 'x', { crew: kara.id, crewRandom: true });
  const res = chooseOption(fixedRandom(), st, base, picked, 0);
  assert.equal(res.text, `hot yells at ${kara.name.split(' ')[0]}.`);
  assert.equal(hot.mood, 3);
  assert.equal(res.bindings.crew, kara.id);
});
test('"same crew: yes" keeps the racer: nobody else can step up', () => {
  const { st, kara, add } = setup();
  add('bo', []);
  const e = ev('# X\nplace: chained\nsame crew: yes\n\nx\n\n* {crew} flies  [test: Piloting 3]\n  success: ok\n  failure: no\n', 'chained/x/x.txt');
  const picked = startEvent(fixedRandom(), st, withEvents(e), 'x', { crew: kara.id, crewRandom: true });
  assert.deepEqual(namedTesters(picked.event, st, picked.bindings, base, 0).map((c) => c.id), [kara.id]);
});
test('a captain alone can take an option "{crew} takes the helm" and becomes {crew}', () => {
  const { st } = setup();
  st.crew = [];
  const e = ev('# X\nplace: asteroids\n\nRace!\n\n* {crew} takes the helm  [test: Piloting 1]\n  success: {crew} wins. → event: y\n  failure: no\n');
  const y = ev('# Y\nplace: chained\nsame crew: yes\n\n{crew} again.\n\n* Ok\n  success: done\n', 'chained/x/y.txt');
  const picked = startEvent(fixedRandom(), st, withEvents(e, y), 'x');
  assert.ok(picked, 'the event can happen with nobody else aboard');
  const res = chooseOption(fixedRandom(2), st, base, picked, 0);
  assert.equal(res.bindings.crew, st.pilotId);
});
test('a child with the trait is never the {crew} of a trait option', () => {
  const { st, add } = setup();
  add('kid', ['artist'], 8);
  const e = ev('# X\nplace: asteroids\n\nx\n\n* {crew} draws\n  if: crew has trait Artist\n  success: ok\n\n* Leave\n  success: ok\n');
  const picked = startEvent(fixedRandom(), st, withEvents(e), 'x');
  assert.deepEqual(visibleOptions(picked.event, st, picked.bindings, base), [1]);
});
test('"show: 2" also picks options about a {target}, each with a different person, never {crew}', () => {
  for (let seed = 1; seed <= 30; seed++) {
    const { st, kara, add } = setup();
    add('a', ['hothead']); add('b', ['ace']); add('c', []);
    const e = ev('# X\nplace: chained\nsame crew: yes\nshow: 2\n\nx\n\n* {target} yells\n  if: target has trait Hothead\n  success: ok\n\n* {target} flies\n  if: target has trait Ace\n  success: ok\n\n* {target} listens\n  if: target age >= 16\n  success: ok\n', 'chained/x/x.txt');
    const picked = startEvent(createRandom(seed), st, withEvents(e), 'x', { crew: kara.id });
    const opts = visibleOptions(picked.event, st, picked.bindings, base);
    assert.equal(opts.length, 2);
    const who = Object.values(picked.bindings.optionTarget);
    assert.equal(new Set(who).size, 2); assert.ok(!who.includes(kara.id));
  }
});
test('with "show:", an event whose {crew} has nobody to talk to still opens, with no {target} options', () => {
  const { st, kara } = setup();
  const e = ev('# X\nplace: chained\nsame crew: yes\nshow: 2\n\nx\n\n* {target} listens\n  if: target age >= 16\n  success: ok\n', 'chained/x/x.txt');
  const picked = startEvent(fixedRandom(), st, withEvents(e), 'x', { crew: kara.id });
  assert.ok(picked);
  assert.deepEqual(visibleOptions(picked.event, st, picked.bindings, base), []);
});
test('"does not have part X" is the opposite of "has part X"', async () => {
  const { parseCondition, evaluate } = await import('../js/content/conditions.js');
  const { st } = setup();
  const no = parseCondition('does not have part Pulse Lance'), yes = parseCondition('has part Pulse Lance');
  assert.equal(evaluate(no, { state: st }).ok, true); assert.equal(evaluate(yes, { state: st }).ok, false);
  st.ship.hold.push('pulse_lance');
  assert.equal(evaluate(no, { state: st }).ok, false); assert.equal(evaluate(yes, { state: st }).ok, true);
});
