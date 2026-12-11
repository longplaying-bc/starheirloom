import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rollHappenings, rollDesertion, nextHappening, screenAfter, CHANCES } from '../js/rules/happenings.js';
import { kill, passTime } from '../js/rules/characters.js';
import { travel, destinations } from '../js/rules/travel.js';
import { relationOf } from '../js/rules/relations.js';
import { parseEffect } from '../js/content/effects.js';
import { chooseOption } from '../js/rules/events.js';
import { contentWithEvents, testState, fixedRandom, worldContent } from './helpers.js';

const traits = { ...worldContent.traits, loyal: { id: 'loyal', name: 'Loyal', bonuses: [], clashes: [], likes: [], loyal: true, inheritable: true, birthChance: 8 } };
const none = { ...contentWithEvents({}), traits };
const set = (st, a, b, v) => { st.characters[a].relations[b] = v; st.characters[b].relations[a] = v; };
function add(st, id, extra = {}) {
  st.characters[id] = { ...st.characters[st.crew[0]], id, name: `${id[0].toUpperCase()}${id.slice(1)} Vale`, traits: [], relations: {}, bonds: {}, children: [], parents: [], ...extra };
  st.crew.push(id);
  return st.characters[id];
}
const yes = () => fixedRandom(0, true);
const no = () => fixedRandom(0, false);

test('chances match the design', () => {
  assert.deepEqual(CHANCES, { theft: 0.05, fight: 0.08, romance: 0.05, desertion: 0.15 });
});
test('a crew member who hates the captain may steal; a Loyal one never does', () => {
  const st = testState(none); const k = st.crew[0];
  set(st, k, st.pilotId, -7);
  rollHappenings(no(), st, none);
  assert.deepEqual(st.queue, []);
  rollHappenings(yes(), st, none);
  assert.deepEqual(st.queue, [{ kind: 'theft', crew: k }]);
  const st2 = testState(none); const k2 = st2.crew[0];
  set(st2, k2, st2.pilotId, -9); st2.characters[k2].traits = ['loyal'];
  rollHappenings(yes(), st2, none);
  assert.deepEqual(st2.queue, []);
});
test('minors never take part, even if they hate the captain', () => {
  const st = testState(none); const k = st.crew[0];
  st.characters[k].born = { year: st.date.year - 12, month: 1 };
  set(st, k, st.pilotId, -10);
  rollHappenings(yes(), st, none); rollDesertion(yes(), st, none);
  assert.deepEqual(st.queue, []);
});
test("the captain's own adult child can desert when they dislike the captain", () => {
  const st = testState(none);
  const kid = add(st, 'kid', { parents: [st.pilotId], born: { year: st.date.year - 20, month: 1 } });
  st.characters[st.pilotId].children.push('kid');
  set(st, 'kid', st.pilotId, -4);
  rollDesertion(yes(), st, none);
  assert.deepEqual(st.queue, [{ kind: 'desertion', crew: kid.id }]);
});
test('two crew who hate each other may fight', () => {
  const st = testState(none); const k = st.crew[0]; add(st, 'bo');
  set(st, k, 'bo', -8);
  rollHappenings(yes(), st, none);
  assert.deepEqual(st.queue, [{ kind: 'fight', crew: k, target: 'bo' }]);
});
test('close crew may fall in love, but not relatives or people with a living partner', () => {
  const st = testState(none); const k = st.crew[0]; add(st, 'bo');
  set(st, k, 'bo', 6);
  rollHappenings(yes(), st, none);
  assert.deepEqual(st.queue, [{ kind: 'romance', crew: k, target: 'bo' }]);
  st.queue = []; st.characters.bo.parents = [k];
  rollHappenings(yes(), st, none);
  assert.deepEqual(st.queue, []);
  st.characters.bo.parents = []; st.characters.bo.bonds[st.pilotId] = 'married';
  rollHappenings(yes(), st, none);
  assert.deepEqual(st.queue, []);
});
test('at most one monthly happening is queued per month', () => {
  const st = testState(none); const k = st.crew[0]; add(st, 'bo');
  set(st, k, st.pilotId, -8); set(st, 'bo', st.pilotId, -8); set(st, k, 'bo', -8);
  rollHappenings(yes(), st, none);
  assert.equal(st.queue.length, 1);
});
test('desertion is rolled on arrival, not monthly', () => {
  const st = testState(none); const k = st.crew[0];
  set(st, k, st.pilotId, -4);
  rollHappenings(yes(), st, none);
  assert.deepEqual(st.queue, []);
  st.resources.fuel = 20; st.resources.supplies = 50;
  travel(yes(), st, none, destinations(st, none)[0].stopId);
  assert.ok(st.queue.some((h) => h.kind === 'desertion' && h.crew === k));
});
test('{crew} leaves: parsed, and the person stays behind at this stop', () => {
  assert.deepEqual(parseEffect('{crew} leaves'), { type: 'leave', who: 'crew' });
  const st = testState(none); const k = st.crew[0];
  const c = contentWithEvents({ 'go.txt': '# Go\nplace: desertion\n\n{crew} packs.\n\n* Let them go\n  - {crew} leaves\n' });
  chooseOption(no(), st, c, { event: c.events.go, bindings: { crew: k } }, 0);
  assert.equal(st.characters[k].whereabouts, st.location);
  assert.ok(!st.crew.includes(k));
  assert.ok(st.lifeLog.some((l) => /^Kara .* left the crew at /.test(l.text) || /^Kara left the crew at /.test(l.text)));
});
test('each fallback does what it says', () => {
  const st = testState(none, { resources: { credits: 401 } }); const k = st.crew[0]; add(st, 'bo');
  set(st, k, st.pilotId, -8); set(st, k, 'bo', -8);
  st.queue = [{ kind: 'theft', crew: k }];
  assert.match(nextHappening(no(), st, none).text, /^A quarter of the credits is gone\. Kara won't meet your eyes\.$/);
  assert.equal(st.resources.credits, 301);
  assert.equal(relationOf(st, k, st.pilotId), -9);
  assert.equal(st.memories.theft.about, k);
  st.queue = [{ kind: 'fight', crew: k, target: 'bo' }];
  assert.match(nextHappening(no(), st, none).text, /^Kara and Bo come to blows in the galley\. Both need patching up\.$/);
  assert.ok(st.characters[k].wounded && st.characters.bo.wounded);
  assert.equal(relationOf(st, k, 'bo'), -9);
  set(st, k, 'bo', 7);
  st.queue = [{ kind: 'romance', crew: k, target: 'bo' }];
  assert.match(nextHappening(no(), st, none).text, /^Kara and Bo have stopped pretending\. Everyone noticed weeks ago\.$/);
  assert.equal(st.characters[k].bonds.bo, 'romance');
  set(st, k, st.pilotId, -4);
  st.queue = [{ kind: 'desertion', crew: k }];
  const stop = st.world.stops[st.location].name;
  assert.equal(nextHappening(no(), st, none).text, `Kara is gone at dawn, kit and all. They stay behind at ${stop}.`);
  assert.ok(!st.crew.includes(k));
  assert.ok(st.lifeLog.some((l) => l.text.endsWith(`deserted at ${stop}.`)));
});
test('a written event is used when one fits, with crew and target bound', () => {
  const c = { ...contentWithEvents({ 'brawl.txt': '# Brawl\nplace: fight\n\n{crew} swings at {target}.\n\n* Watch\n  - {crew} wounded\n' }), traits };
  const st = testState(c); const k = st.crew[0]; add(st, 'bo'); set(st, k, 'bo', -8);
  st.queue = [{ kind: 'fight', crew: k, target: 'bo' }];
  const r = nextHappening(no(), st, c);
  assert.equal(r.event.id, 'brawl');
  assert.deepEqual(r.bindings, { crew: k, target: 'bo' });
  assert.equal(st.characters[k].wounded, false); // nothing applied until the player chooses
});
test('a stale happening is dropped and the next one shows', () => {
  const st = testState(none); const k = st.crew[0]; add(st, 'bo');
  set(st, k, st.pilotId, -8); set(st, k, 'bo', 7);
  st.queue = [{ kind: 'theft', crew: 'bo' }, { kind: 'romance', crew: k, target: 'bo' }];
  kill(st, k, 'died');
  st.queue.unshift({ kind: 'theft', crew: k });
  assert.equal(nextHappening(no(), st, none), null);
  assert.deepEqual(st.queue, []);
});
test('screenAfter: end-of-life beats a queued happening; place with a queue becomes happening', () => {
  const st = testState(none);
  assert.equal(screenAfter(st, 'place'), 'place');
  st.queue = [{ kind: 'theft', crew: st.crew[0] }];
  assert.equal(screenAfter(st, 'place'), 'happening');
  assert.equal(screenAfter(st, 'crew'), 'crew');
  kill(st, st.pilotId, 'died');
  assert.equal(screenAfter(st, 'place'), 'end-of-life');
  assert.equal(screenAfter(st, 'title'), 'title');
});
test('happenings are occasional: hostile crew over 10 years', async () => {
  const { createRandom } = await import('../js/core/random.js');
  const st = testState(none); const k = st.crew[0]; add(st, 'bo');
  set(st, k, st.pilotId, -8); set(st, k, 'bo', -8);
  const r = createRandom(7);
  let n = 0;
  for (let m = 0; m < 120; m++) {
    passTime(r, st, none, 4);
    while (st.queue.length) { if (nextHappening(r, st, none)) n++; }
    st.characters[k].wounded = false; st.characters.bo.wounded = false;
  }
  assert.ok(n >= 3 && n <= 40, `got ${n}`);
});
