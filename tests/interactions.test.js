import { test } from 'node:test';
import assert from 'node:assert/strict';
import { availability, canTalk, talk } from '../js/rules/interactions.js';
import { destinations, travel } from '../js/rules/travel.js';
import { createRandom } from '../js/core/random.js';
import { contentWithEvents, testState, fixedRandom } from './helpers.js';

const none = contentWithEvents({});
const busy = contentWithEvents({ 'not-now.txt': '# Not Now\nplace: busy\n\n{crew} is elbow-deep in the reactor.\n\n* Leave them be\n  - {crew} mood +1\n' });
const adultOnly = contentWithEvents({ 'meal.txt': '# Meal\nplace: crew\n\nYou eat with {crew}.\n\n* Talk\n  - relation pilot crew +1\n' });
const withKid = contentWithEvents({
  'meal.txt': '# Meal\nplace: crew\n\nYou eat with {crew}.\n\n* Talk\n  - relation pilot crew +1\n',
  'stars.txt': '# Stars\nplace: crew\ncondition: crew age < 16\n\n{crew} points at a star.\n\n* Name it\n  - relation pilot crew +1\n',
});
const set = (st, a, b, v) => { st.characters[a].relations[b] = v; st.characters[b].relations[a] = v; };

test('availability follows relation and mood, clamped', () => {
  const st = testState(none); const k = st.crew[0];
  assert.equal(availability(st, k), 0.6);
  set(st, k, st.pilotId, 10); st.characters[k].mood = 10;
  assert.equal(availability(st, k), 0.95);
  set(st, k, st.pilotId, -10); st.characters[k].mood = 0;
  assert.equal(availability(st, k), 0.15);
  set(st, k, st.pilotId, 5); st.characters[k].mood = 5;
  assert.ok(Math.abs(availability(st, k) - 0.8) < 1e-9);
});
test('the captain cannot be talked to; crew can, once per stop, again after arriving elsewhere', () => {
  const st = testState(none); const k = st.crew[0];
  assert.equal(canTalk(st, st.pilotId), false);
  assert.equal(canTalk(st, k), true);
  talk(fixedRandom(0, true), st, none, k);
  assert.equal(canTalk(st, k), false);
  st.resources.fuel = 20;
  travel(createRandom(1), st, none, destinations(st, none)[0].stopId);
  assert.equal(canTalk(st, k), true);
});
test('a talk costs 2 days, refused or not', () => {
  const st = testState(none); const k = st.crew[0];
  talk(fixedRandom(0, false), st, none, k);
  assert.equal(st.date.day, 2);
  st.talked = []; st.date.day = 6;
  talk(fixedRandom(0, true), st, none, k);
  assert.deepEqual([st.date.week, st.date.day], [1, 1]);
});
test('refusal shows a busy event for that person, or the fallback line', () => {
  const st = testState(busy); const k = st.crew[0];
  const r = talk(fixedRandom(0, false), st, busy, k);
  assert.equal(r.accepted, false);
  assert.equal(r.event.event.id, 'not-now');
  assert.equal(r.event.bindings.crew, k);
  const st2 = testState(none);
  assert.match(talk(fixedRandom(0, false), st2, none, st2.crew[0]).text, /^Kara waves you off\. Not now\.$/);
});
test('accepted talk picks a place: crew event bound to the clicked person', () => {
  const st = testState(adultOnly); const k = st.crew[0];
  const r = talk(fixedRandom(0, true), st, adultOnly, k);
  assert.equal(r.accepted, true);
  assert.equal(r.event.event.id, 'meal');
  assert.equal(r.event.bindings.crew, k);
});
test('accepted talk with nothing written gives the quiet fallback', () => {
  const st = testState(none);
  const r = talk(fixedRandom(0, true), st, none, st.crew[0]);
  assert.equal(r.event, null);
  assert.match(r.text, /^You and Kara talk for a while\./);
});
test('a child never gets an interaction that does not ask for crew age', () => {
  const st = testState(adultOnly); const k = st.crew[0];
  st.characters[k].born = { year: st.date.year - 12, month: 1 };
  const r = talk(fixedRandom(0, true), st, adultOnly, k);
  assert.equal(r.event, null);
  const st2 = testState(withKid); const kid = st2.crew[0];
  st2.characters[kid].born = { year: st2.date.year - 12, month: 1 };
  assert.equal(talk(fixedRandom(0, true), st2, withKid, kid).event.event.id, 'stars');
});
test('a talk that crosses the month eats supplies and runs the month once', () => {
  const st = testState(none, { resources: { supplies: 10 } });
  st.date = { year: 3100, month: 1, week: 3, day: 6 };
  talk(fixedRandom(0, true), st, none, st.crew[0]);
  assert.deepEqual(st.date, { year: 3100, month: 2, week: 0, day: 1 });
  assert.equal(st.resources.supplies, 8);
});
