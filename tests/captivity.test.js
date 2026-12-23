import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PRISON, imprison, free, prisonWeek } from '../js/rules/captivity.js';
import { aboard, passTime } from '../js/rules/characters.js';
import { parseCondition, evaluate } from '../js/content/conditions.js';
import { parseEffect } from '../js/content/effects.js';
import { rollCheck } from '../js/rules/checks.js';
import { testers, chooseOption } from '../js/rules/events.js';
import { nextHappening } from '../js/rules/happenings.js';
import { contentWithEvents, fixedRandom, worldContent } from './helpers.js';
import { none, set, crewOf } from './mutiny-helpers.js';

const traits = none.traits;
const withEvents = (files) => ({ ...contentWithEvents(files), traits });

test('prison numbers live in one place', () => {
  assert.deepEqual(PRISON, { autoReleaseAfterWeeks: 26, autoReleaseChance: 0.1, shipMovesEveryWeeks: 8, healChance: 0.15 });
});
test('imprisoned and freed parse', () => {
  assert.deepEqual(parseEffect('{pilot} imprisoned by police'), { type: 'imprison', captor: 'police' });
  assert.deepEqual(parseEffect('{pilot} imprisoned by The Hive'), { type: 'imprison', captor: 'the_hive' });
  assert.deepEqual(parseEffect('{pilot} freed'), { type: 'freed' });
  assert.deepEqual(parseCondition('captor is police'), { type: 'captor', captor: 'police', negate: false });
  assert.deepEqual(parseCondition('captor is not mutineers'), { type: 'captor', captor: 'mutineers', negate: true });
  assert.deepEqual(parseCondition('prison weeks >= 10'), { type: 'prisonWeeks', op: '>=', value: 10 });
});
test('the imprisoned captain is not aboard and does not eat', () => {
  const st = crewOf(1);
  st.resources.supplies = 10;
  imprison(st, none, 'police');
  assert.ok(!aboard(st).some((c) => c.id === st.pilotId));
  assert.equal(st.characters[st.pilotId].whereabouts, 'prison');
  prisonWeek(fixedRandom(0, false), st, none); prisonWeek(fixedRandom(0, false), st, none);
  prisonWeek(fixedRandom(0, false), st, none); prisonWeek(fixedRandom(0, false), st, none);
  assert.equal(st.resources.supplies, 9);
});
test('captor conditions', () => {
  const st = crewOf(1);
  const ok = (c) => evaluate(parseCondition(c), { state: st, content: none }).ok;
  assert.ok(!ok('captor is police'));
  imprison(st, none, 'police');
  assert.ok(ok('captor is police'));
  assert.ok(ok('captor is not mutineers'));
  assert.ok(!ok('captor is bandits'));
  assert.ok(!ok('prison weeks >= 1'));
  prisonWeek(fixedRandom(0, false), st, none);
  assert.ok(ok('prison weeks >= 1'));
});
test('with no prison events, a week still passes with a short text', () => {
  const st = crewOf(1);
  imprison(st, none, 'police');
  const res = prisonWeek(fixedRandom(0, false), st, none);
  assert.equal(res.text, 'Another week in the dark.');
  assert.equal(st.captivity.weeks, 1);
});
test('after half a year the captain may walk free on their own', () => {
  const st = crewOf(1);
  imprison(st, none, 'police');
  st.captivity.weeks = PRISON.autoReleaseAfterWeeks - 1;
  const res = prisonWeek(fixedRandom(0, true), st, none);
  assert.equal(res.freed, true);
  assert.equal(st.captivity, null);
  assert.equal(st.characters[st.pilotId].whereabouts, 'ship');
});
test('a prison event can free the captain; mutineers then face a retake', () => {
  const content = withEvents({ 'events/prison/door.txt': '# Door\nplace: prison\n\nThe door is open.\n\n* Run\n  - {pilot} freed\n' });
  const st = crewOf(2, content);
  imprison(st, content, 'police');
  const res = prisonWeek(fixedRandom(0, false), st, content);
  assert.equal(res.event.event.id, 'door');
  chooseOption(fixedRandom(0), st, content, res.event, 0);
  assert.equal(st.captivity, null);
  const st2 = crewOf(2, content); set(st2, 'a', st2.pilotId, -8); set(st2, 'b', st2.pilotId, -8);
  imprison(st2, content, 'mutineers');
  assert.ok(st2.mutiny);
  free(st2);
  assert.equal(st2.mutiny.retakePending, true);
});
test('the mutineers move the ship every 8 weeks if there is fuel', () => {
  const st = crewOf(2); set(st, 'a', st.pilotId, -8); set(st, 'b', st.pilotId, -8);
  st.resources.fuel = 20; st.resources.supplies = 50;
  imprison(st, none, 'mutineers');
  const from = st.location;
  st.captivity.weeks = PRISON.shipMovesEveryWeeks - 1;
  const res = prisonWeek(fixedRandom(0, false), st, none);
  assert.notEqual(st.location, from);
  assert.ok(st.resources.fuel < 20);
  assert.ok(res.messages.some((m) => m.startsWith('The ship is now at')));
  const st2 = crewOf(2); set(st2, 'a', st2.pilotId, -8); set(st2, 'b', st2.pilotId, -8);
  st2.resources.fuel = 0;
  imprison(st2, none, 'mutineers');
  const here = st2.location;
  st2.captivity.weeks = PRISON.shipMovesEveryWeeks - 1;
  prisonWeek(fixedRandom(0, false), st2, none);
  assert.equal(st2.location, here);
});
test('held by others, crew who dislike the captain may leave the waiting ship', () => {
  const st = crewOf(1); set(st, 'a', st.pilotId, -5);
  imprison(st, none, 'police');
  passTime(fixedRandom(0, true), st, none, 4);
  assert.deepEqual(st.crew, []);
  const res = prisonWeek(fixedRandom(0, false), st, none);
  assert.ok(res.messages.some((m) => m.includes('left the ship while you were away')));
});
test('no theft or fight while the captain is imprisoned', () => {
  const st = crewOf(2); set(st, 'a', st.pilotId, -9); set(st, 'a', 'b', -9);
  st.characters.a.traits = ['loyal'];
  imprison(st, none, 'police');
  passTime(fixedRandom(0, true), st, none, 4);
  assert.deepEqual(st.queue, []);
});
test('in prison only the captain tries, or the {crew} the option names', () => {
  const st = crewOf(2);
  imprison(st, none, 'police');
  assert.deepEqual(testers(st, none).map((c) => c.id), [st.pilotId]);
  assert.deepEqual(testers(st, none, 'a').map((c) => c.id), [st.pilotId, 'a']);
});
test('ship parts do not help the imprisoned captain', () => {
  const content = { ...none, parts: { ...worldContent.parts, lucky: { id: 'lucky', name: 'Lucky Dice', slot: 'utility', effects: [], bonuses: [{ attribute: 'charm', action: 'any', value: 1 }], price: 1 } } };
  const st = crewOf(1, content);
  st.ship.slots.utility1 = { part: 'lucky', broken: false };
  const args = { whoId: st.pilotId, attribute: 'charm', difficulty: 3, action: 'any' };
  assert.ok(rollCheck(fixedRandom(0), st, content, args).modifiers.some((m) => m.source.includes('Lucky')));
  imprison(st, content, 'police');
  assert.ok(!rollCheck(fixedRandom(0), st, content, args).modifiers.some((m) => m.source.includes('Lucky')));
});
test('with no mutiny event written, the captain faces it alone', () => {
  for (const [roll, imprisoned] of [[-2, true], [2, false]]) {
    const st = crewOf(2); set(st, 'a', st.pilotId, -8); set(st, 'b', st.pilotId, -8);
    st.characters[st.pilotId].attributes.charm = 2;
    st.queue = [{ kind: 'mutiny' }];
    const res = nextHappening(fixedRandom(roll, false), st, none);
    assert.ok(res.text);
    assert.equal(!!st.captivity, imprisoned);
    if (!imprisoned) assert.deepEqual(st.crew, []);
  }
});
