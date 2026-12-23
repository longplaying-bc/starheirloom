// The balance goals of the ship combat design (docs/superpowers/specs/2026-12-23-combate-de-naves-design.md, 8).
// If one fails after you change an enemy or a part, run: node tools/simulate-combat.js
// (Whether fights end at all is in balance-starter and balance-better, so they can run side by side.)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { simulate, loadGame } from '../tools/simulate-combat.js';

const content = await loadGame();
const run = (o) => simulate({ content, fights: 400, ...o });
const pc = (x) => `${Math.round(x * 100)}%`;

test('a captain alone can beat or escape a Thug', () => {
  const best = Math.max(...['smart', 'sensible', 'flee'].map((policy) => { const r = run({ enemyId: 'thug', policy }); return r.win + r.escape; }));
  assert.ok(best >= 0.7, pc(best));
});
test('answering what the enemy announces beats only shooting', () => {
  for (const enemyId of ['pirate_cutter', 'collector_frigate']) {
    const smart = run({ enemyId, crew: 3 }), shoot = run({ enemyId, crew: 3, policy: 'shoot' });
    assert.ok(smart.win > shoot.win || (smart.win === shoot.win && smart.hullLost < shoot.hullLost), `${enemyId}: ${pc(smart.win)} vs ${pc(shoot.win)}`);
  }
});
test('a full crew does not outrun a fast enemy at once', () => {
  const r = run({ enemyId: 'pirate_cutter', crew: 3, policy: 'flee' });
  assert.ok(r.firstTurnEscape < 0.5, pc(r.firstTurnEscape));
});
test('most fights with a starting ship last 3 to 6 turns', () => {
  const all = Object.keys(content.enemies).flatMap((enemyId) => [2, 3].map((crew) => run({ enemyId, crew }).medium));
  const mean = all.reduce((a, b) => a + b, 0) / all.length;
  assert.ok(mean > 0.5, `${pc(mean)}: ${all.map(pc).join(' ')}`);
});
