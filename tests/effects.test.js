import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseEffect } from '../js/content/effects.js';

const cases = [
  ['credits -300', { type: 'resource', resource: 'credits', delta: -300 }],
  ['fuel +2', { type: 'resource', resource: 'fuel', delta: 2 }],
  ['hull -1', { type: 'resource', resource: 'hull', delta: -1 }],
  ['{crew} mood +2', { type: 'stat', who: 'crew', field: 'mood', delta: 2 }],
  ['{pilot} mood -1', { type: 'stat', who: 'pilot', field: 'mood', delta: -1 }],
  ['{crew} charm +1', { type: 'stat', who: 'crew', field: 'charm', delta: 1 }],
  ['{crew} gains trait "Resentful"', { type: 'trait', who: 'crew', trait: 'resentful', gain: true }],
  ['{pilot} loses trait "Battle Scar"', { type: 'trait', who: 'pilot', trait: 'battle_scar', gain: false }],
  ['{crew} wounded', { type: 'wound', who: 'crew' }],
  ['{target} dies', { type: 'die', who: 'target' }],
  ['relation {pilot} {crew} +2', { type: 'relation', a: 'pilot', b: 'crew', delta: 2 }],
  ['romance {pilot} {crew}', { type: 'romance', a: 'pilot', b: 'crew' }],
  ['marry {pilot} {crew}', { type: 'marry', a: 'pilot', b: 'crew' }],
  ['remember: debt_paid', { type: 'memory', key: 'debt_paid', remember: true }],
  ['forget: debt_paid', { type: 'memory', key: 'debt_paid', remember: false }],
  ['clue', { type: 'clue' }],
  ['chronicle: Paid an old debt.', { type: 'chronicle', text: 'Paid an old debt.' }],
  ['recruit', { type: 'recruit' }],
  ['recruit with trait Gambler', { type: 'recruit', trait: 'gambler' }],
  ['gain part Old Cannon', { type: 'gainPart', part: 'old_cannon' }],
  ['break random part', { type: 'breakPart' }],
  ['time +2 months', { type: 'time', weeks: 8 }],
  ['time +3 weeks', { type: 'time', weeks: 3 }],
  ['→ combat: thug', { type: 'goCombat', id: 'thug' }],
  ['-> event: old-debt-2', { type: 'goEvent', id: 'old-debt-2' }],
];
for (const [phrase, expected] of cases) {
  test(`effect: ${phrase}`, () => assert.deepEqual(parseEffect(phrase), expected));
}
test('unknown phrase returns a readable error', () =>
  assert.match(parseEffect('dance a lot').error, /didn't understand/i));
test('chronicle keeps original capitalization', () =>
  assert.equal(parseEffect('Chronicle: Lost an arm at Kessa.').text, 'Lost an arm at Kessa.'));
test('loyalty is gone and the error says what to write instead', () => {
  assert.match(parseEffect('{crew} loyalty +2').error, /loyalty is gone — write relation \{crew\} \{pilot\} \+2/);
  assert.match(parseEffect('{target} loyalty -1').error, /relation \{target\} \{pilot\} -1/);
});
test('relation accepts names without braces', () => {
  assert.deepEqual(parseEffect('relation pilot crew +2'), { type: 'relation', a: 'pilot', b: 'crew', delta: 2 });
  assert.deepEqual(parseEffect('romance crew target'), { type: 'romance', a: 'crew', b: 'target' });
});

test('combat effects only work in an enemy file', () => {
  const inFight = (p) => parseEffect(p, { combat: true });
  assert.deepEqual(inFight('end fight'), { type: 'endFight' });
  assert.deepEqual(inFight('enemy loses turn'), { type: 'enemyLosesTurn' });
  assert.deepEqual(inFight('enemy shield -1'), { type: 'enemyStat', field: 'shield', delta: -1 });
  assert.deepEqual(inFight('shield +2'), { type: 'shipShield', delta: 2 });
  assert.deepEqual(inFight('50% chance: end fight'), { type: 'chance', percent: 50, effect: { type: 'endFight' } });
  assert.match(parseEffect('end fight').error, /only works in an enemy's options/);
  assert.match(parseEffect('50% chance: enemy hull -1').error, /only works in an enemy's options/);
  assert.match(inFight('→ combat: thug').error, /another fight/);
});
