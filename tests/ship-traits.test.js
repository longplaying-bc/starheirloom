// What traits do in a ship fight, beyond their bonuses.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startCombat, upgradeCombat, combatTurn, postStatus, tidyPosts } from '../js/rules/combat.js';
import { startFight, footTurn } from '../js/rules/foot.js';
import { parseSheet } from '../js/content/parse-sheet.js';
import { loadGame } from '../tools/simulate-combat.js';
import { testState, fixedRandom } from './helpers.js';

const game = await loadGame();
const far = { id: 'far', name: 'Far', hull: 50, damage: 0, shield: 0, intents: ['charge'], reward: [], negotiable: false, defeat: { type: 'death' }, interact: null, distance: 9, talk: '', options: [], refs: [] };
const content = { ...game, enemies: { far } };
// The captain and Kara, every attribute 3; `traits` are Kara's.
function scene(traits = []) {
  const st = testState(content), cap = st.pilotId, mate = st.crew[0];
  for (const p of [cap, mate]) Object.assign(st.characters[p], { traits: [], mood: 5, wounded: false, attributes: { piloting: 3, toughness: 3, tech: 3, charm: 3 } });
  st.characters[mate].traits = traits;
  st.ship.slots = { weapon1: { part: 'old_cannon', broken: false }, weapon2: null, engine: null, shield: null, utility1: null, utility2: null };
  Object.assign(st.ship, { hull: 2, hullMax: 20 }); st.resources.spares = 3;
  const c = startCombat('far', content, st);
  const go = (posts, { roll = 0, repair = 'shield' } = {}) => combatTurn(fixedRandom(roll), st, content, c, { posts, repair });
  return { st, c, go, cap, mate };
}

test('the lines a trait can have for ship fights', () => {
  const { sheet, errors } = parseSheet('# T\nquick shield: 1\nfree patch: yes\nhead start: 1\nplot escape: 2\n', 'traits/t.txt', 'trait');
  assert.deepEqual(errors, []); assert.deepEqual(sheet.fight, { quickShield: 1, freePatch: 1, headStart: 1, plotEscape: 2 });
});
test('Tinkerer: the first shield raised is 1 stronger, once a fight', () => {
  const s = scene(['tinkerer']); s.st.ship.slots.shield = { part: 'rust_shield', broken: false };
  const raise = (who = s.mate) => { s.c.shipShield = 0; const r = s.go({ repair: [who] }); return [s.c.shipShield, r.results[0].lines[0]]; };
  assert.equal(raise(s.cap)[0], 2, 'someone else does not use it up');
  const [n, line] = raise(); assert.equal(n, 3); assert.match(line, /Tinkerer/); assert.equal(raise()[0], 2);
});
test('Tinkerer: not used up by a miss, nor when the shield had no room for it', () => {
  const s = scene(['tinkerer']); s.st.ship.slots.shield = { part: 'rust_shield', broken: false };
  s.c.shipShield = 0; s.st.characters[s.mate].attributes.tech = 0; s.go({ repair: [s.mate] }, { roll: -2 }); s.st.characters[s.mate].attributes.tech = 3;
  s.c.shipShield = 1; s.go({ repair: [s.mate] }); s.c.shipShield = 0; s.go({ repair: [s.mate] }); assert.equal(s.c.shipShield, 3);
});
test('Obsessive: the first patch on the hull costs no spare', () => {
  const s = scene(['obsessive']);
  assert.match(s.go({ repair: [s.mate] }, { repair: 'hull' }).results[0].lines[0], /Obsessive/); assert.equal(s.st.resources.spares, 3);
  s.go({ repair: [s.mate] }, { repair: 'hull' }); assert.equal(s.st.resources.spares, 2);
  const o = scene(['obsessive']); o.go({ repair: [o.cap] }, { repair: 'hull' }); assert.equal(o.st.resources.spares, 2);
});
test('Obsessive: can patch with no spares at all, but only them', () => {
  const s = scene(['obsessive']); s.st.resources.spares = 0;
  assert.equal(postStatus(s.st, content, s.c).repair.hull.open, true);
  const r = s.go({ repair: [s.cap] }, { repair: 'hull' }); assert.equal(r.results[0].check, null); assert.match(r.results[0].lines[0], /No spares/); assert.equal(s.st.ship.hull, 2); assert.equal(s.st.resources.spares, 0);
  s.go({ repair: [s.mate] }, { repair: 'hull' }); assert.equal(s.st.ship.hull, 4); assert.equal(s.st.resources.spares, 0);
  assert.equal(postStatus(s.st, content, s.c).repair.hull.open, false); tidyPosts(s.st, content, s.c); assert.equal(s.c.repair, 'shield');
});
test('Daredevil Pilot: the first escape that works opens 1 more distance', () => {
  const s = scene(['daredevil_pilot']); const run = () => { const d = s.c.distance; s.go({ flee: [s.mate] }, { roll: -1 }); return s.c.distance - d; };
  assert.equal(run(), 2); assert.equal(run(), 1);
});
test('Navigator: +2 to flee in a ship, not on foot', () => {
  const s = scene(['navigator']); assert.equal(s.go({ flee: [s.mate] }).results[0].check.sum, 5); assert.equal(s.go({ shoot: [s.mate] }).results[0].check.sum, 3);
  const g = { ...content, foes: { moe: { id: 'moe', name: 'Moe', people: [{ name: 'Moe', life: 9, damage: 1 }], moves: ['hit'], distance: 5, options: [] } } };
  const f = startFight(fixedRandom(), s.st, g, { id: 'moe', with: null, bindings: {} });
  assert.equal(footTurn(fixedRandom(), s.st, g, f, { posts: { flee: [s.mate] } }).results[0].check.sum, 3);
});
test('Natural Leader: +1 to everyone else on the same post, in a ship too', () => {
  const s = scene(['natural_leader']); assert.equal(s.go({ shoot: [s.cap, s.mate] }).results[0].check.sum, 7); assert.equal(s.go({ shoot: [s.mate] }).results[0].check.sum, 3);
});
test('Gunner: the first shot that hits does 1 more damage, once a fight', () => {
  const s = scene(['gunner']); const shoot = (who, o) => { const h = s.c.hull; const r = s.go({ shoot: [who] }, o); return [h - s.c.hull, r.results[0].lines[0]]; };
  const plain = shoot(s.cap)[0];
  s.st.characters[s.mate].attributes.toughness = 0; assert.equal(shoot(s.mate, { roll: -2 })[0], 0, 'a miss does not use it up'); s.st.characters[s.mate].attributes.toughness = 3;
  const [hit, line] = shoot(s.mate); assert.equal(hit, plain + 1); assert.match(line, /Gunner/); assert.equal(shoot(s.mate)[0], plain);
});
test('enemies no longer board: a saved fight about to be boarded gets a shot instead', () => {
  assert.match(parseSheet('# E\nintents: shoot, board\n', 'enemies/e.txt', 'enemy').errors[0].message, /unknown intent: board/);
  assert.ok(Object.values(game.enemies).every((e) => !e.intents.includes('board')));
  const s = scene(); s.c.intent = { type: 'board', value: 1 }; upgradeCombat(s.c, s.st, content);
  assert.deepEqual(s.c.intent, { type: 'shoot', value: 0 });
});
