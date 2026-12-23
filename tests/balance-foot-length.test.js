// How long fights on foot last (goals in balance-foot.test.js).
// If one fails after you change a foe, run: node tools/simulate-fight.js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { simulateFight, loadGame } from '../tools/simulate-fight.js';

const content = await loadGame();
const run = (foe, crew, policy = 'smart', o = {}) => simulateFight({ content, foe, crew, policy, fights: 1000, ...o });
const pc = (x) => `${(x * 100).toFixed(1)}%`;
const CREW = { drunk_miner: [1], debt_collector: [2], the_rival: [1, 2, 3], old_mutineer: [2, 3, 4], mutineers: [2, 3] };

test('fights last 2 to 6 turns, and never drag on', () => {
  for (const [foe, crews] of Object.entries(CREW)) for (const crew of crews) {
    const r = run(foe, crew);
    assert.ok(r.turns >= 2 && r.turns <= 6, `${foe}, ${crew}: ${r.turns} turns`);
    assert.ok(r.long < 0.01, `${foe}, ${crew}: ${pc(r.long)} over 15 turns`);
  }
});
