// The balance goals of fights on foot (docs/superpowers/specs/2026-12-23-combate-a-pe-design.md, 10).
// If one fails after you change a foe, run: node tools/simulate-fight.js
// (How long fights last is in balance-foot-length, so both can run side by side.)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { simulateFight, loadGame } from '../tools/simulate-fight.js';

const content = await loadGame();
const run = (foe, crew, policy = 'smart', o = {}) => simulateFight({ content, foe, crew, policy, fights: 1000, ...o });
const pc = (x) => `${(x * 100).toFixed(1)}%`;

test('anyone has a fair chance against the Drunk Miner', () => { const r = run('drunk_miner', 1); assert.ok(r.win >= 0.55 && r.win <= 0.8, pc(r.win)); });
test('two against two mutineers is an even fight', () => { const r = run('mutineers', 2); assert.ok(r.win >= 0.4 && r.win <= 0.65, pc(r.win)); });
test('covering each other beats only attacking', () => {
  for (const foe of ['mutineers', 'old_mutineer']) { const a = run(foe, 2, 'attack').win, b = run(foe, 2).win; assert.ok(b >= a + 0.05, `${foe}: ${pc(b)} vs ${pc(a)}`); }
});
test('someone alone usually gets away', () => { for (const foe of Object.keys(content.foes)) { const r = run(foe, 1, 'flee'); assert.ok(r.escape > 0.5, `${foe}: ${pc(r.escape)}`); } });
