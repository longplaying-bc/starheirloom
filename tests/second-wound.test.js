// Whoever is already wounded and gets hurt again dies, whatever hurt them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { wound, kill } from '../js/rules/characters.js';
import { chooseOption, previewOption, applyEffect } from '../js/rules/events.js';
import { startCombat, combatTurn } from '../js/rules/combat.js';
import { nextHappening, screenAfter } from '../js/rules/happenings.js';
import { imprison, prisonWeek, PRISON } from '../js/rules/captivity.js';
import { travel, destinations, spendDays } from '../js/rules/travel.js';
import { parseSheet } from '../js/content/parse-sheet.js';
import { parseEvent } from '../js/content/parse-event.js';
import { testState, testCharacter, worldContent, fixedRandom } from './helpers.js';

const protective = parseSheet('# Protective Parent\nprotective: yes\n\nx', 'traits/protective-parent.txt', 'trait').sheet;
const pod = { id: 'escape_pod', name: 'Escape Pod', slot: 'utility', effects: [], bonuses: [], price: 150, escapePod: true };
const enemy = (o) => ({ id: 'thug', name: 'Thug', hull: 9, damage: 2, shield: 0, intents: ['shoot'], reward: [], negotiable: false, ...o });
const content = { ...worldContent, traits: { ...worldContent.traits, protective_parent: protective }, parts: { ...worldContent.parts, escape_pod: pod },
  enemies: { thug: enemy(), boarder: enemy({ id: 'boarder', name: 'Boarder', intents: ['board'] }), jailer: enemy({ id: 'jailer', name: 'Jailer', damage: 99, defeat: { type: 'prison', captor: 'pirates' } }), titan: enemy({ id: 'titan', name: 'Titan', damage: 99 }) } };

function setup() {
  const st = testState(content);
  const pilot = st.characters[st.pilotId], kara = st.characters[st.crew[0]];
  pilot.traits = []; kara.nickname = null;
  const add = (id, extra = {}) => { st.characters[id] = testCharacter({ id, name: id, ...extra }); st.crew.push(id); return st.characters[id]; };
  return { st, pilot, kara, add };
}
const event = (body) => parseEvent(`# Brawl\nplace: asteroids\n\nx\n\n${body}`, 'asteroids/brawl.txt').event;
const shoot = (st, id) => combatTurn(fixedRandom(-2, true), st, content, startCombat(id, content), { action: 'shoot', whoId: st.pilotId });

test('the first wound hurts, the second kills', () => {
  const { st, kara } = setup();
  assert.deepEqual(wound(st, content, kara, 'was hurt'), { died: false, lines: [] });
  assert.ok(kara.wounded && !kara.died);
  const r = wound(st, content, kara, 'was hurt');
  assert.equal(r.died, true);
  assert.deepEqual(r.lines, ['Kara was already wounded, and dies.']);
  assert.equal(kara.died.cause, 'was hurt');
});
test('someone who healed in between survives', () => {
  const { st, kara } = setup();
  wound(st, content, kara, 'x'); kara.wounded = false; wound(st, content, kara, 'x');
  assert.ok(!kara.died);
});
test('an event kills a wounded person, the captain too', () => {
  const { st, pilot, kara } = setup();
  pilot.wounded = kara.wounded = true;
  const r = chooseOption(fixedRandom(), st, content, { event: event('* Ow\n  - {crew} wounded\n  - {pilot} wounded\n  - relation {pilot} {crew} +1\n'), bindings: { crew: kara.id } }, 0);
  assert.equal(kara.died.cause, 'died of wounds (Brawl)');
  assert.ok(pilot.died);
  assert.ok(r.applied.includes('Kara was already wounded, and dies'));
  assert.ok(!r.applied.some((l) => /relation/.test(l)), 'the dead make no new friends');
  assert.equal(screenAfter(st, 'place'), 'end-of-life');
});
test('the preview says when a sure wound is deadly', () => {
  const { st, kara } = setup();
  const costs = (body) => previewOption(st, content, event(body), { crew: kara.id }, 0).costs;
  assert.deepEqual(costs('* Ow\n  - {crew} wounded\n'), ['Kara is wounded']);
  assert.deepEqual(costs('* Ow\n  - {crew} wounded\n  - {crew} wounded\n'), ['Kara is wounded', 'Kara dies']);
  kara.wounded = true;
  assert.deepEqual(costs('* Ow\n  - {crew} wounded\n'), ['Kara dies']);
});
test('shots and boarders kill the wounded; a dead captain ends the fight', () => {
  for (const id of ['thug', 'boarder']) {
    const { st, pilot } = setup();
    assert.equal(shoot(st, id).end, null);
    assert.ok(pilot.wounded && !pilot.died);
    const r = shoot(st, id);
    assert.equal(r.end, 'killed');
    assert.equal(pilot.died.cause, `was killed fighting a ${content.enemies[id].name}`);
    assert.ok(r.lines.some((l) => /already wounded, and dies/.test(l)));
  }
});
test('a wounded crew member killed in a fight does not end it', () => {
  const { st, kara } = setup();
  kara.wounded = true;
  const random = { ...fixedRandom(-2, true), pick: (l) => l.find((x) => x === kara) ?? l[0] };
  const r = combatTurn(random, st, content, startCombat('boarder', content), { action: 'shoot', whoId: st.pilotId });
  assert.ok(kara.died);
  assert.equal(r.end, null);
});
test('the escape pod saves even a wounded captain', () => {
  const { st, pilot } = setup();
  pilot.wounded = true;
  st.ship.slots.utility1 = { part: 'escape_pod', broken: false };
  shoot(st, 'titan');
  assert.ok(!pilot.died);
  assert.ok(st.ship);
});
test('the pod does nothing for a captain already dead', () => {
  const { st, pilot } = setup();
  st.ship.slots.utility1 = { part: 'escape_pod', broken: false };
  kill(st, pilot.id, 'x', content);
  applyEffect(fixedRandom(), st, content, { type: 'resource', resource: 'hull', delta: -99 }, {});
  assert.equal(st.ship, null);
});
test('a captain killed by the shot that cripples the ship is not taken prisoner', () => {
  const { st, pilot } = setup();
  pilot.wounded = true;
  assert.equal(shoot(st, 'jailer').end, 'killed');
  assert.ok(pilot.died && !st.captivity);
});
test('hunger kills the wounded, at a stop and on the way', () => {
  const a = setup(); a.st.resources.supplies = 0; a.pilot.wounded = true;
  const { messages } = travel(fixedRandom(), a.st, content, destinations(a.st, content).find((d) => d.affordable).stopId);
  assert.equal(a.pilot.died.cause, 'starved');
  assert.ok(messages.includes('Supplies ran out. Test was already wounded, and dies.'.replace('Test', a.pilot.name.split(' ')[0])));
  const b = setup(); b.st.resources.supplies = 0;
  spendDays(fixedRandom(), b.st, content, 28);
  assert.ok(b.pilot.wounded && !b.pilot.died);
  spendDays(fixedRandom(), b.st, content, 28);
  assert.ok(b.pilot.died);
});
test('a brawl with no written event kills whoever was already wounded', () => {
  const { st, kara, add } = setup(); const bo = add('Bo');
  kara.relations.Bo = bo.relations[kara.id] = -8; kara.wounded = true;
  st.queue = [{ kind: 'fight', crew: kara.id, target: 'Bo' }];
  const { text } = nextHappening(fixedRandom(), st, content);
  assert.equal(text, 'Kara and Bo come to blows in the galley. Kara was already wounded, and dies.');
  assert.ok(bo.wounded && !bo.died);
});
test('Protective Parent: −3 for a wounded child, −5 for a dead one, and the trait goes with the last child', () => {
  const { st, pilot, add } = setup();
  pilot.traits = ['protective_parent']; pilot.mood = 10;
  const kid = (id, x) => add(id, { parents: [pilot.id], ...x });
  const ann = kid('Ann'), ben = kid('Ben', { whereabouts: 'elsewhere' });
  wound(st, content, ann, 'x'); assert.equal(pilot.mood, 7);
  wound(st, content, ann, 'x'); assert.equal(pilot.mood, 2);
  assert.deepEqual(pilot.traits, ['protective_parent'], 'Ben is still alive somewhere');
  const lines = kill(st, ben.id, 'died of old age', content);
  assert.deepEqual(pilot.traits, []);
  assert.match(lines[0], /no children left/);
});
test('Protective Parent without children keeps the trait when a stranger dies', () => {
  const { st, pilot, kara } = setup();
  pilot.traits = ['protective_parent'];
  kill(st, kara.id, 'x', content);
  assert.deepEqual(pilot.traits, ['protective_parent']);
});

test('a wounded captain may heal in prison, week by week, before that week\'s event', () => {
  const week = (p, wounded) => {
    const { st, pilot } = setup();
    imprison(st, content, 'police'); pilot.wounded = wounded;
    const r = prisonWeek({ ...fixedRandom(), chance: (x) => x === p }, st, content);
    return { pilot, healed: r.messages.some((m) => /wounds? (has|have) closed/.test(m)) };
  };
  const yes = week(PRISON.healChance, true);
  assert.ok(!yes.pilot.wounded && yes.healed);
  const no = week(-1, true);
  assert.ok(no.pilot.wounded && !no.healed);
  assert.ok(!week(PRISON.healChance, false).healed, 'nothing to say when unhurt');
});
