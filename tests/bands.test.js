import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bandOf, inBand, BAND_SYMBOL } from '../js/rules/bands.js';

test('bands by value', () => {
  assert.deepEqual([-10, -7, -6, -3, -2, 2, 3, 5, 6, 7, 8, 10].map(bandOf),
    ['hates', 'hates', 'dislikes', 'dislikes', 'neutral', 'neutral', 'friends', 'friends', 'close', 'close', 'devoted', 'devoted']);
});
test('positive bands mean at least, negative at most, neutral exact', () => {
  assert.ok(inBand(9, 'friends')); assert.ok(!inBand(2, 'friends'));
  assert.ok(inBand(-8, 'dislikes')); assert.ok(!inBand(-2, 'dislikes'));
  assert.ok(inBand(0, 'neutral')); assert.ok(!inBand(3, 'neutral'));
  assert.ok(inBand(8, 'devoted')); assert.ok(!inBand(7, 'devoted'));
  assert.ok(inBand(-7, 'hates')); assert.ok(!inBand(-6, 'hates'));
});
test('each band has a symbol', () => {
  assert.deepEqual(BAND_SYMBOL, { devoted: '♥', close: '♥', friends: '☺', neutral: '·', dislikes: '☹', hates: '✖' });
});
