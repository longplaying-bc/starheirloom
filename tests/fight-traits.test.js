// What traits do in a fight on foot, beyond their bonuses.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startFight, footTurn, foesTurn } from '../js/rules/foot.js';
import { chooseParley } from '../js/rules/parley.js';
import { parseSheet } from '../js/content/parse-sheet.js';
import { loadGame } from '../tools/simulate-fight.js';
import { testState, fixedRandom } from './helpers.js';

const game = await loadGame();
const foe = (o) => ({ id: 'two', name: 'Two', people: [{ name: 'Moe', life: 8, damage: 1 }, { name: 'Sal', life: 8, damage: 2 }], moves: ['hit'], negotiable: true, interact: null, distance: 5, talk: '', options: [], refs: [], ...o });
const content = { ...game, foes: { two: foe(), one: foe({ people: [{ name: 'Moe', life: 8, damage: 1 }] }) } };
// The captain and Kara, every attribute 3; `traits` are Kara's.
function scene(traits = [], id = 'two') {
  const st = testState(content); const cap = st.pilotId, mate = st.crew[0];
  for (const p of [cap, mate]) Object.assign(st.characters[p], { traits: [], mood: 5, wounded: false, nickname: '', attributes: { piloting: 3, toughness: 3, tech: 3, charm: 3 } });
  st.characters[mate].traits = traits;
  const c = startFight(fixedRandom(), st, content, { id, with: null, bindings: {} });
  const go = (posts, { roll = 0, ...o } = {}) => footTurn(fixedRandom(roll), st, content, c, { posts, ...o });
  return { st, c, go, cap, mate, me: c.fighters[1], him: c.fighters[0] };
}
const aim = (c, id) => { for (const f of c.foes) f.intent.target = id; };

test('the lines a trait can have for fights on foot', () => {
  const { sheet, errors } = parseSheet('# T\nanger: 2\npatch up: 1\nguard: 1\ncommand: 1\nattack mood: -1\nfinish off: 1\ndiscord: yes\nlife: -1\nloot: 20\ntruce mood: 1\n', 'traits/t.txt', 'trait');
  assert.deepEqual(errors, []);
  assert.deepEqual(sheet.fight, { anger: 2, patchUp: 1, guard: 1, command: 1, attackMood: -1, finishOff: 1, discord: 1, life: -1, loot: 20, truceMood: 1 });
  assert.equal(parseSheet('# T\nloot: many\n', 'traits/t.txt', 'trait').errors[0].line, 2);
});
test('Hothead: +2 on Attack after being hit, until the end of the fight', () => {
  const s = scene(['hothead']); s.him.life = s.me.life = 30; const sum = () => s.go({ attack: [s.mate] }).results[0].check.sum;
  aim(s.c, s.cap); assert.equal(sum(), 4); aim(s.c, s.mate); assert.equal(sum(), 4); aim(s.c, s.cap); assert.equal(sum(), 6);
  const r = s.go({ attack: [s.mate] }); assert.ok(r.results[0].check.people[0].modifiers.some((m) => /Hothead, angry/.test(m.source) && m.value === 2));
  assert.equal(s.go({ help: [s.mate] }, { help: 'guard', helped: s.mate }).results[0].check.sum, 3);
});
test('Hothead: a blow that was stopped makes nobody angry', () => {
  const s = scene(['hothead', 'strategist']); aim(s.c, s.mate); s.go({ help: [s.mate] }, { help: 'guard', helped: s.mate });
  aim(s.c, s.cap); assert.equal(s.go({ attack: [s.mate] }).results[0].check.sum, 4);
});
test('Medic: patching up gives 1 more', () => { const s = scene(['medic']); s.him.life = 1; aim(s.c, s.mate); s.go({ help: [s.mate] }, { help: 'patch', helped: s.cap }); assert.equal(s.him.life, 4); });
test('Strategist: guarding stops one more blow', () => { const s = scene(['strategist']); aim(s.c, s.cap); s.go({ help: [s.mate] }, { help: 'guard', helped: s.cap }); assert.equal(s.him.life, 5); });
test('Natural Leader: +1 to everyone else on the same post', () => {
  const s = scene(['natural_leader']); s.him.life = s.me.life = 30; s.c.foes[0].life = 30;
  assert.equal(s.go({ attack: [s.cap, s.mate] }).results[0].check.sum, 7); assert.equal(s.go({ attack: [s.mate] }).results[0].check.sum, 3); assert.equal(s.go({ attack: [s.cap], flee: [s.mate] }).results[0].check.sum, 3);
});
test('Coward: attacking costs 1 mood, once a fight; running is still easier', () => {
  const s = scene(['coward']); const mood = () => s.st.characters[s.mate].mood; aim(s.c, s.cap);
  assert.equal(s.go({ flee: [s.mate] }).results[0].check.sum, 5); assert.equal(mood(), 5);
  s.go({ attack: [s.mate] }); assert.equal(mood(), 4); s.go({ attack: [s.mate] }); assert.equal(mood(), 4);
});
test('Ruthless: 1 more damage to whoever has half their life or less', () => {
  const s = scene(['ruthless']); const hit = (life) => { s.c.foes[0].life = life; s.him.life = s.me.life = 5; s.go({ attack: [s.mate] }, { target: 0 }); return life - s.c.foes[0].life; };
  assert.equal(hit(5), 2); assert.equal(hit(4), 3);
});
test('Instigator: getting through makes one foe hit another', () => {
  const s = scene(['instigator']); const r = s.go({ interact: [s.mate] }, { roll: 2 });
  assert.equal(r.parley, true); assert.equal(s.c.foes[0].life + s.c.foes[1].life, 15); assert.match(r.results[0].lines.join(' '), /Instigator/);
  const alone = scene(['instigator'], 'one'); alone.go({ interact: [alone.mate] }, { roll: 2 }); assert.equal(alone.c.foes[0].life, 8);
  const dull = scene([]); dull.go({ interact: [dull.mate] }, { roll: 2 }); assert.equal(dull.c.foes[0].life, 8);
});
test('Frail: 1 life less', () => { assert.equal(scene(['frail']).me.lifeMax, 4); assert.equal(scene(['iron_gut']).me.lifeMax, 5); });
test('Klepto and Sticky Fingers: credits after a win, if still standing', () => {
  const won = (traits, life = 5) => { const s = scene(traits, 'one'); s.me.life = life; s.c.foes[0].life = 1; const before = s.st.resources.credits; assert.equal(s.go({ attack: [s.cap] }).end, 'victory'); return s.st.resources.credits - before; };
  assert.equal(won(['klepto']), 20); assert.equal(won(['sticky_fingers']), 20); assert.equal(won(['klepto'], 0), 0); assert.equal(won([]), 0);
});
test('Peacemaker: a truce lifts everyone, a win does not', () => {
  const s = scene(['peacemaker'], 'one'); s.c.parley = { ids: [s.mate] }; assert.equal(chooseParley(fixedRandom(), s.st, content, s.c, 0).end, 'deal');
  assert.deepEqual([s.cap, s.mate].map((id) => s.st.characters[id].mood), [6, 6]);
  const w = scene(['peacemaker'], 'one'); w.c.foes[0].life = 1; w.go({ attack: [w.cap] }); assert.equal(w.st.characters[w.cap].mood, 5);
});
test('Bulky: 1 more life on foot, and children can inherit it', () => {
  assert.equal(scene(['bulky']).me.lifeMax, scene([]).me.lifeMax + 1);
  assert.equal(content.traits.bulky.inheritable, true);
});
