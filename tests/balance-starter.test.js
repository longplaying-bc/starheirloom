// Played sensibly, a ship fight never drags on (goals in balance.test.js), with the "starter" kit.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { simulate, loadGame } from '../tools/simulate-combat.js';

const content = await loadGame();
for (const enemyId of Object.keys(content.enemies)) test(`played sensibly, a fight with ${enemyId} ends (starter)`, () => {
  for (const crew of [1, 2, 3, 4, 5]) {
    const r = simulate({ content, fights: 400, enemyId, kit: 'starter', crew, policy: 'sensible' });
    assert.ok(r.long < 0.01, `crew ${crew}: ${Math.round(r.long * 100)}% over 15 turns`);
  }
});
