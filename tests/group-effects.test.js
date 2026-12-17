import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseEvent } from '../js/content/parse-event.js';
import { parseEffect } from '../js/content/effects.js';
import { parseCondition, evaluate } from '../js/content/conditions.js';
import { startEvent, chooseOption, pickEvent } from '../js/rules/events.js';
import { contentWithEvents, testState, worldContent, fixedRandom } from './helpers.js';
import { createRandom } from '../js/core/random.js';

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

test('help: anyone aboard with the trait, the tester included, adds to the test', async () => {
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
  assert.ok(rollCheck(fixedRandom(), st, base, args(kara.id)).modifiers.some((m) => m.value === 1 && /Botanist/.test(m.source)), 'the tester counts too');
  assert.equal(rollCheck(fixedRandom(), st, base, args(kara.id)).modifiers.filter((m) => /Botanist/.test(m.source)).length, 1, 'only once');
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

test('a resource can change by a rolled amount', () => {
  assert.deepEqual(parseEffect('fuel +1 to 3'), { type: 'resource', resource: 'fuel', delta: 1, upTo: 3 });
  const { st } = setup();
  const before = st.resources.fuel;
  const ev = parseEvent('# X\nplace: asteroids\n\nx\n\n* Fill up\n  - fuel +1 to 3\n', 'asteroids/x.txt').event;
  const r = { ...fixedRandom(), int: (a, b) => b };
  chooseOption(r, st, base, { event: ev, bindings: {} }, 0);
  assert.equal(st.resources.fuel, before + 3);
});
test('recruit with details: age, attribute, trait, gender, relation with everyone, mood', () => {
  assert.deepEqual(parseEffect('recruit a man, age 26-50, tech 4, trait "Bad Leg", relation everyone +3, mood 2'),
    { type: 'recruit', gender: 'man', age: [26, 50], attributes: { tech: 4 }, traits: ['bad_leg'], relation: 3, mood: 2 });
  assert.deepEqual(parseEffect('recruit with trait Gambler'), { type: 'recruit', trait: 'gambler' });
  assert.ok(parseEffect('recruit, height 3').error);
  const T2 = { ...traits, 'bad_leg': { ...T('bad_leg', 'Bad Leg'), inheritable: false } };
  const c = { ...base, traits: T2 };
  const { st, pilot, kara } = setup(c);
  const ev = parseEvent('# X\nplace: asteroids\n\nx\n\n* Hire\n  - recruit a man, age 26-50, tech 4, trait "Bad Leg", relation everyone +3, mood 2\n', 'asteroids/x.txt').event;
  chooseOption(fixedRandom(), st, c, { event: ev, bindings: {} }, 0);
  const n = st.characters[st.crew[st.crew.length - 1]];
  assert.notEqual(n.id, kara.id);
  assert.equal(n.attributes.tech, 4); assert.ok(n.traits.includes('bad_leg')); assert.equal(n.gender, 'man');
  assert.equal(st.date.year - n.born.year >= 25, true);
  assert.equal(n.mood, 2); assert.equal(n.relations[pilot.id], 3); assert.equal(kara.relations[n.id], 3);
});
test('an option that names {crew}: whoever tries it becomes {crew}, among those who fit its if:', async () => {
  const { namedTesters } = await import('../js/rules/events.js');
  const T2 = { ...traits, gunner: T('gunner', 'Gunner') };
  const c = { ...base, traits: T2 };
  const { st, pilot, kara, add } = setup(c);
  const g = add('gun', ['gunner']);
  const ev = parseEvent('# X\nplace: asteroids\n\nx\n\n* {crew} shoots  [test: Toughness 2]\n  if: crew has trait Gunner\n  success: ok\n    - {crew} mood +1\n  failure: no\n    - {crew} mood +1\n\n* {crew} pushes  [test: Toughness 2]\n  - {crew} wounded\n  success: ok\n  failure: no\n', 'asteroids/x.txt').event;
  const b = { crew: kara.id, crewRandom: true };
  assert.deepEqual(namedTesters(ev, st, b, c, 0).map((p) => p.id), [g.id]);
  pilot.traits = ['gunner'];
  assert.deepEqual(namedTesters(ev, st, b, c, 0).map((p) => p.id).sort(), [pilot.id, g.id].sort());
  assert.equal(namedTesters(ev, st, b, c, 1).length, 3);
  const res = chooseOption(fixedRandom(), st, c, { event: ev, bindings: b }, 1, pilot.id);
  assert.equal(pilot.wounded, true); assert.equal(kara.wounded, false); assert.equal(res.bindings.crew, pilot.id);
  const fixed = { crew: kara.id };
  assert.deepEqual(namedTesters(ev, st, fixed, c, 1).map((p) => p.id), [kara.id], 'a chosen {crew} (an interaction) stays');
});
test('crew is (not) the captain; everyone with a trait and a child aboard', () => {
  assert.deepEqual(parseCondition('crew is not the captain'), { type: 'crewIsCaptain', negate: true });
  const { st, pilot, kara, add } = setup();
  assert.equal(evaluate(parseCondition('crew is not the captain'), { state: st, bindings: { crew: kara.id }, content: base }).ok, true);
  assert.equal(evaluate(parseCondition('crew is the captain'), { state: st, bindings: { crew: pilot.id }, content: base }).ok, true);
  assert.deepEqual(parseEffect('everyone with trait Medic and a child aboard mood -1'), { type: 'groupMood', traits: ['medic'], childAboard: true, delta: -1 });
  pilot.traits = ['medic']; kara.traits = ['medic'];
  add('kid', ['artist']).parents = [kara.id];
  const ev = parseEvent('# X\nplace: asteroids\n\nx\n\n* Boom\n  - everyone with trait Medic and a child aboard mood -1\n', 'asteroids/x.txt').event;
  chooseOption(fixedRandom(), st, base, { event: ev, bindings: {} }, 0);
  assert.equal(kara.mood, 4); assert.equal(pilot.mood, 5);
});
test('show: N — at most N trait options, each from a different person, plus the ones for everyone', async () => {
  const { startEvent, visibleOptions, optionBindings } = await import('../js/rules/events.js');
  const T2 = { ...traits, economist: T('economist', 'Economist'), academic: T('academic', 'Academic') };
  const SRC = '# W\nplace: chained\nshow: 2\n\nx\n\n'
    + '* {crew} says A\n  if: crew has trait Economist\n  if: crew is not the captain\n  success: ok\n\n'
    + '* {crew} says B\n  if: crew has trait Economist or Academic\n  if: crew is not the captain\n  success: ok\n\n'
    + '* {crew} says C\n  if: crew has trait Academic\n  if: crew is not the captain\n  success: ok\n\n'
    + '* None of that\n  success: ok\n';
  const { event, errors } = parseEvent(SRC, 'chained/x/w.txt');
  assert.deepEqual(errors, []); assert.equal(event.showMax, 2);
  const c = { ...base, traits: T2, events: { ...base.events, w: { ...event, id: 'w' } } };
  const { st, pilot, kara, add } = setup(c);
  pilot.traits = ['economist', 'academic']; kara.traits = ['economist'];
  for (let seed = 0; seed < 20; seed++) {
    const r = { ...fixedRandom(), shuffle: (l) => { const a = [...l]; for (let i = 0; i < seed % 4; i++) a.push(a.shift()); return a; } };
    const ev = startEvent(r, st, c, 'w', {});
    const shown = visibleOptions(ev.event, st, ev.bindings, c);
    assert.ok(shown.includes(3), 'the option for everyone is always there');
    const people = shown.filter((i) => i < 3).map((i) => optionBindings(ev.event, st, ev.bindings, c, i).crew);
    assert.equal(people.length, 1, 'only Kara can speak (the captain does not), so just one of her options');
    assert.deepEqual(people, [kara.id]);
  }
  const a = add('aca', ['academic']);
  const ev = startEvent(fixedRandom(), st, c, 'w', {});
  const shown = visibleOptions(ev.event, st, ev.bindings, c).filter((i) => i < 3);
  assert.equal(shown.length, 2);
  assert.deepEqual(new Set(shown.map((i) => optionBindings(ev.event, st, ev.bindings, c, i).crew)), new Set([kara.id, a.id]));
});
test('someone in the crew has a trait: the captain does not count', () => {
  const { st, pilot, kara } = setup();
  const cond = parseCondition('someone in the crew has trait Medic');
  pilot.traits = ['medic'];
  assert.equal(evaluate(cond, { state: st, bindings: {}, content: base }).ok, false);
  kara.traits = ['medic'];
  assert.equal(evaluate(cond, { state: st, bindings: {}, content: base }).ok, true);
});
test('relation with everyone without a trait', () => {
  assert.deepEqual(parseEffect('relation {pilot} everyone without trait Gambler or Reckless -2'), { type: 'groupRelation', who: 'pilot', traits: ['gambler', 'reckless'], without: true, delta: -2 });
});
test('"N% chance:" applies the effect only now and then', async () => {
  const { parseEffect } = await import('../js/content/effects.js');
  assert.deepEqual(parseEffect('10% chance: {pilot} gains trait "Ruthless"'), { type: 'chance', percent: 10, effect: { type: 'trait', who: 'pilot', trait: 'ruthless', gain: true } });
  assert.ok(parseEffect('0% chance: everyone mood +1').error);
  assert.ok(parseEffect('10% chance: fly to the moon').error);
  const T2 = { ...traits, ruthless: T('ruthless', 'Ruthless') };
  const content = { ...base, traits: T2 };
  const ev = parseEvent('# X\nplace: asteroids\n\nx\n\n* Leave\n  - 10% chance: {pilot} gains trait "Ruthless"\n', 'asteroids/x.txt').event;
  let got = 0;
  for (let seed = 1; seed <= 1000; seed++) {
    const { st, pilot } = setup(content);
    chooseOption(createRandom(seed), st, content, { event: ev, bindings: {} }, 0);
    if (pilot.traits.includes('ruthless')) got++;
  }
  assert.ok(got > 60 && got < 140, String(got));
});
