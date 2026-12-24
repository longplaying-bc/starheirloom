import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseEvent } from '../js/content/parse-event.js';
import { parseEffect } from '../js/content/effects.js';
import { parseSheet } from '../js/content/parse-sheet.js';
import { chooseOption } from '../js/rules/events.js';
import { beginFight, storyOf } from '../js/rules/endings.js';
import { startCombat, combatTurn, enemyTurn } from '../js/rules/combat.js';
import { parleyOptions, chooseParley } from '../js/rules/parley.js';
import { losePart } from '../js/rules/ship.js';
import { testState, worldContent, fixedRandom } from './helpers.js';

function scene(options) {
  const { sheet, errors } = parseSheet(`# Whale\nhull: 20\ndamage: 4\nintents: shoot\n\nBig.\n\n${options}\n`, 'enemies/whale.txt', 'enemy');
  assert.deepEqual(errors, []);
  const content = { ...worldContent, enemies: { whale: sheet } };
  const st = testState(content);
  for (const id of [st.pilotId, ...st.crew]) Object.assign(st.characters[id], { traits: [], mood: 5, attributes: { piloting: 1, toughness: 3, tech: 1, charm: 2 } });
  const c = startCombat('whale', content, st);
  c.parley = { ids: [st.pilotId] };
  return { content, st, c };
}
const SONG = '* Sing [test: Charm 4]\n  success: She leaves.\n    - end fight\n  failure: No.\n    - {pilot} mood -1';

test('an interaction can have a test, shared by the people on Interact', () => {
  const s = scene(SONG);
  assert.equal(parleyOptions(s.st, s.content, s.c, [s.st.pilotId])[0].test.chance, 0.2);
  assert.equal(parleyOptions(s.st, s.content, s.c, [s.st.pilotId, s.st.crew[0]])[0].test.chance, 0.6);
  const won = chooseParley(fixedRandom(2), s.st, s.content, s.c, 0);
  assert.equal(won.end, 'deal'); assert.equal(won.check.success, true); assert.equal(won.text, 'She leaves.');
});
test('failing it is told, and the fight goes on', () => {
  const s = scene(SONG);
  const r = chooseParley(fixedRandom(0), s.st, s.content, s.c, 0);
  assert.equal(r.end, null); assert.equal(r.check.success, false); assert.equal(r.text, 'No.');
  assert.ok(r.lines.length); assert.equal(s.c.turn, 1);
  assert.deepEqual(parleyOptions(s.st, s.content, s.c, [s.st.pilotId]), []);
});
test('"enemy next hit -1" counts for one hit only, and waits while she charges', () => {
  const s = scene('* Ping\n  - enemy next hit -1');
  s.c.intent = { type: 'charge', value: 0 };
  chooseParley(fixedRandom(0), s.st, s.content, s.c, 0);
  assert.deepEqual(s.c.intent, { type: 'shoot', value: 7 }); // charged: 4 × 2 − 1
  enemyTurn(fixedRandom(0), s.st, s.content, s.c);
  assert.deepEqual(s.c.intent, { type: 'shoot', value: 4 });
});
test('"next shot +1" waits for a shot that lands, and is spent on it', () => {
  const s = scene('* Look\n  - next shot +1');
  chooseParley(fixedRandom(0), s.st, s.content, s.c, 0);
  s.st.ship.hull = 8;
  const shoot = (roll) => { const before = s.c.hull; s.st.ship.hull = 8; combatTurn(fixedRandom(roll), s.st, s.content, s.c, { posts: { shoot: [s.st.pilotId] } }); return before - s.c.hull; };
  assert.equal(shoot(-2), 0);
  const boosted = shoot(0);
  assert.equal(boosted - shoot(0), 1);
});
test('"lose part" takes it from the hold first, then from its slot', () => {
  const ship = { hold: ['lance'], slots: { weapon1: { part: 'lance', broken: false } } };
  assert.ok(losePart(ship, 'lance')); assert.deepEqual(ship.hold, []); assert.ok(ship.slots.weapon1);
  assert.ok(losePart(ship, 'lance')); assert.equal(ship.slots.weapon1, null);
  assert.equal(losePart(ship, 'lance'), false);
  assert.deepEqual(parseEffect('lose part Whale Ivory Lance'), { type: 'losePart', part: 'whale_ivory_lance' });
});
test('"→ combat: X, enemy damage -1" weakens the enemy for the whole fight', () => {
  const s = scene('* Wait\n  - enemy loses turn');
  const event = parseEvent('# X\nplace: travel\n\nx\n\n* Go\n  → combat: Whale, enemy damage -1\n', 'travel/x.txt').event;
  const r = chooseOption(fixedRandom(), s.st, s.content, { event, bindings: {} }, 0);
  const { combat } = beginFight(fixedRandom(), s.st, s.content, r.next, storyOf(event, 0, {}));
  assert.equal(combat.intent.value, 3);
  enemyTurn(fixedRandom(0), s.st, s.content, combat);
  assert.equal(combat.intent.value, 3);
});
test('a ship lost on the way to a fight has no fight', () => {
  const s = scene('* Wait\n  - enemy loses turn');
  s.st.ship.hull = 1;
  const event = parseEvent('# X\nplace: travel\n\nx\n\n* Go\n  - hull -2\n  → combat: Whale\n', 'travel/x.txt').event;
  assert.equal(chooseOption(fixedRandom(), s.st, s.content, { event, bindings: {} }, 0).next, null);
});
test('next-hit effects are for ship fights only', () => {
  assert.ok(parseEffect('enemy next hit -1').error);
  assert.ok(parseEffect('next shot +1', { combat: 'foot' }).error);
});
