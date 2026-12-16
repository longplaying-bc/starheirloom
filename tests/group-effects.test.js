import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseEvent } from '../js/content/parse-event.js';
import { parseEffect } from '../js/content/effects.js';
import { parseCondition, evaluate } from '../js/content/conditions.js';
import { startEvent, chooseOption, pickEvent } from '../js/rules/events.js';
import { contentWithEvents, testState, worldContent, fixedRandom } from './helpers.js';

const T = (id, name) => ({ id, name, bonuses: [], clashes: [], likes: [], reactions: [], inheritable: true });
const traits = { ...worldContent.traits, artist: T('artist', 'Artist'), pious: T('pious', 'Pious'), blessed: T('blessed', 'Blessed'), botanist: T('botanist', 'Botanist'), medic: T('medic', 'Medic') };
const base = { ...worldContent, traits };
function setup(content = base) {
  const st = testState(content);
  const pilot = st.characters[st.pilotId], kara = st.characters[st.crew[0]];
  pilot.traits = []; kara.traits = [];
  const add = (id, tr) => { st.characters[id] = { ...kara, id, name: id, traits: tr, relations: {}, bonds: {}, mood: 5, wounded: false }; st.crew.push(id); return st.characters[id]; };
  return { st, pilot, kara, add };
}

test('group effects parse', () => {
  assert.deepEqual(parseEffect('everyone with trait Pious or Blessed mood +2'), { type: 'groupMood', traits: ['pious', 'blessed'], delta: 2 });
  assert.deepEqual(parseEffect('relation {pilot} everyone with trait Botanist -1'), { type: 'groupRelation', who: 'pilot', traits: ['botanist'], delta: -1 });
  assert.deepEqual(parseEffect('heal someone wounded'), { type: 'healOne' });
});
test('everyone with a trait, captain included, gets the mood; others do not', () => {
  const { st, pilot, kara, add } = setup();
  pilot.traits = ['pious']; const b = add('bo', ['blessed']);
  const ev = parseEvent('# X\nplace: asteroids\n\nx\n\n* Pray\n  - everyone with trait Pious or Blessed mood +2\n  - relation {pilot} everyone with trait Blessed +1\n', 'asteroids/x.txt').event;
  chooseOption(fixedRandom(), st, base, { event: ev, bindings: {} }, 0);
  assert.equal(pilot.mood, 7); assert.equal(b.mood, 7); assert.equal(kara.mood, 5);
  assert.equal(b.relations[pilot.id], 1);
});
test('heal someone wounded', () => {
  const { st, kara } = setup();
  kara.wounded = true;
  const ev = parseEvent('# X\nplace: asteroids\n\nx\n\n* Heal\n  - heal someone wounded\n', 'asteroids/x.txt').event;
  const res = chooseOption(fixedRandom(), st, base, { event: ev, bindings: {} }, 0);
  assert.equal(kara.wounded, false);
  assert.ok(res.applied.some((l) => /recovers/.test(l)));
});
test('conditions: someone aboard has / nobody aboard has a trait, someone is wounded, crew is partner', () => {
  const { st, pilot, kara } = setup();
  const ok = (s) => evaluate(parseCondition(s), { state: st, content: base }).ok;
  assert.ok(!ok('someone aboard has trait Botanist'));
  assert.ok(ok('nobody aboard has trait Botanist'));
  pilot.traits = ['botanist'];
  assert.ok(ok('someone aboard has trait Botanist or Medic'));
  assert.ok(!ok('nobody aboard has trait Botanist'));
  assert.ok(!ok('someone is wounded'));
  kara.wounded = true;
  assert.ok(ok('someone is wounded'));
  assert.ok(!ok('crew is partner'));
  pilot.bonds[kara.id] = 'romance';
  assert.ok(ok('crew is partner'));
  pilot.bonds[kara.id] = 'married';
  assert.ok(ok('crew is partner'));
});
test('a random: outcome that asks for a trait names whoever has it', () => {
  const SRC = '# F\nplace: asteroids\n\nA flower.\n\n* Look\n  random: {crew} paints it.\n    if: crew has trait Artist\n    - {crew} mood +3\n';
  const content = contentWithEvents({ 'asteroids/f.txt': SRC }, base);
  const { st, kara, add } = setup(content);
  const art = add('art', ['artist']);
  const picked = startEvent({ ...fixedRandom(), pick: (l) => l.includes(kara) ? kara : l[0] }, st, content, 'f');
  assert.equal(picked.bindings.crew, kara.id);
  const res = chooseOption(fixedRandom(), st, content, picked, 0);
  assert.equal(res.text, 'art paints it.');
  assert.equal(art.mood, 8); assert.equal(kara.mood, 5);
});
test('place: chained events only come through → event:', () => {
  const content = contentWithEvents({ 'asteroids/next.txt': '# Next\nplace: chained\n\nx\n\n* Ok\n  - credits +1\n' }, base);
  const { st } = setup(content);
  for (const ctx of ['asteroids', 'travel', 'chained']) assert.equal(pickEvent(fixedRandom(), st, content, ctx), null);
  assert.ok(startEvent(fixedRandom(), st, content, 'next'));
});

test('help: someone else aboard with the trait adds to the test', async () => {
  const { rollCheck } = await import('../js/rules/checks.js');
  const SRC = '# D\nplace: asteroids\n\nx\n\n* Dig  [test: Tech 3]\n  help: Botanist +1\n  success: ok\n  failure: no\n';
  const { event, errors } = parseEvent(SRC, 'asteroids/d.txt');
  assert.deepEqual(errors, []);
  assert.deepEqual(event.options[0].help, [{ traits: ['botanist'], value: 1 }]);
  const { st, pilot, kara } = setup();
  const args = (who) => ({ whoId: who, attribute: 'tech', difficulty: 3, action: 'any', help: event.options[0].help });
  assert.ok(!rollCheck(fixedRandom(), st, base, args(pilot.id)).modifiers.some((m) => /helps/.test(m.source)));
  kara.traits = ['botanist'];
  assert.ok(rollCheck(fixedRandom(), st, base, args(pilot.id)).modifiers.some((m) => m.value === 1 && /helps/.test(m.source)));
  assert.ok(!rollCheck(fixedRandom(), st, base, args(kara.id)).modifiers.some((m) => /helps/.test(m.source)), 'no helping yourself');
  const res = chooseOption(fixedRandom(), st, base, { event, bindings: {} }, 0, pilot.id);
  assert.ok(res.check.modifiers.some((m) => /helps/.test(m.source)));
});

test('chained events live in events/chained/, and only they do', async () => {
  const { checkReferences } = await import('../js/content/verifier.js');
  const ev = (src, path) => ({ event: parseEvent(src, path).event, path });
  const main = ev('# Main\nplace: asteroids\n\nx\n\n* Go → event: next\n', 'events/asteroids/main.txt');
  const good = ev('# Next\nplace: chained\n\nx\n\n* Ok\n  - credits +1\n', 'events/chained/main/next.txt');
  const misplaced = ev('# Next\nplace: chained\n\nx\n\n* Ok\n  - credits +1\n', 'events/asteroids/next.txt');
  const notChained = ev('# Next\nplace: asteroids\n\nx\n\n* Ok\n  - credits +1\n', 'events/chained/main/next.txt');
  const content = { ...base, events: {} };
  assert.deepEqual(checkReferences(content, [main, good], new Set(['main', 'next'])).errors, []);
  assert.match(checkReferences(content, [main, misplaced], new Set(['main', 'next'])).errors[0].message, /goes in content\/events\/chained/);
  assert.match(checkReferences(content, [main, notChained], new Set(['main', 'next'])).errors[0].message, /need "place: chained"/);
  assert.ok(checkReferences(content, [good], new Set(['next'])).warnings.some((w) => /no event leads here/.test(w.message)));
});
test('everyone without a trait gets the mood; those with it do not', () => {
  assert.deepEqual(parseEffect('everyone without trait Botanist or Medic mood +1'), { type: 'groupMood', traits: ['botanist', 'medic'], without: true, delta: 1 });
  const { st, pilot, kara, add } = setup();
  const b = add('bo', ['botanist']);
  const ev = parseEvent('# X\nplace: asteroids\n\nx\n\n* Cheer\n  - everyone without trait Botanist or Medic mood +1\n', 'asteroids/x.txt').event;
  chooseOption(fixedRandom(), st, base, { event: ev, bindings: {} }, 0);
  assert.equal(pilot.mood, 6); assert.equal(kara.mood, 6); assert.equal(b.mood, 5);
});
test('everyone with a trait on good / bad terms with someone', () => {
  assert.deepEqual(parseEffect('everyone with trait Gambler on good terms with {crew} mood +2'), { type: 'groupMood', traits: ['gambler'], terms: { who: 'crew', good: true }, delta: 2 });
  const T2 = { ...traits, gambler: T('gambler', 'Gambler') };
  const c = { ...base, traits: T2 };
  const { st, kara, add } = setup(c);
  const fan = add('fan', ['gambler']), foe = add('foe', ['gambler']), meh = add('meh', ['gambler']);
  fan.relations = { [kara.id]: 2 }; foe.relations = { [kara.id]: -1 };
  const ev = parseEvent('# X\nplace: asteroids\n\nx\n\n* Bet\n  - everyone with trait Gambler on good terms with {crew} mood +2\n  - everyone with trait Gambler on bad terms with {crew} mood -2\n', 'asteroids/x.txt').event;
  chooseOption(fixedRandom(), st, c, { event: ev, bindings: { crew: kara.id } }, 0);
  assert.equal(fan.mood, 7); assert.equal(foe.mood, 3); assert.equal(meh.mood, 5);
});
