import { test } from 'node:test';
import assert from 'node:assert/strict';
import { previewOption } from '../js/rules/events.js';
import { testState, contentWithEvents } from './helpers.js';

test('an option that surely starts a fight on foot says who will be in it', () => {
  const content = contentWithEvents({ 'x.txt': '# X\nplace: station\n\nT.\n\n* A\n  - → fight: Moe, with {crew} and {pilot}\n\n* B\n  - → fight: Moe, with {crew}\n\n* C  [test: Charm 3]\n  success: Ok.\n  failure: No. → fight: Moe\n' });
  const st = testState(content); st.characters[st.pilotId].name = 'Ana Vorn'; st.characters[st.pilotId].nickname = '';
  const costs = (i) => previewOption(st, content, content.events.x, { crew: st.crew[0] }, i).costs;
  assert.deepEqual(costs(0), ['a fight: Ana and Kara']); assert.deepEqual(costs(1), ['a fight: Kara']); assert.deepEqual(costs(2), []);
});
