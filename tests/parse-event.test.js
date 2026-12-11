import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseEvent } from '../js/content/parse-event.js';
import { fixture } from './helpers.js';

test('parses Old Debt', () => {
  const { event, errors } = parseEvent(fixture('old-debt.txt'), 'old-debt.txt');
  assert.deepEqual(errors, []);
  assert.equal(event.id, 'old-debt');
  assert.equal(event.title, 'Old Debt');
  assert.deepEqual(event.place, ['station']);
  assert.deepEqual(event.conditions, [{ type: 'crewTrait', traits: ['ex-smuggler', 'gambler'] }]);
  assert.equal(event.weight, 10);
  assert.equal(event.unique, false);
  assert.equal(event.text, 'A man with a bionic eye blocks the ramp.\n"{crew}, long time no see. You still owe me 300 credits."');
  assert.equal(event.options.length, 3);
  assert.equal(event.options[0].text, 'Pay the debt');
  assert.equal(event.options[0].effects.length, 3);
  assert.deepEqual(event.options[1].test, { attribute: 'charm', difficulty: 4 });
  assert.equal(event.options[1].text, 'Pretend not to know him');
  assert.deepEqual(event.options[1].success, { text: 'He hesitates, then walks off grumbling.', effects: [] });
  assert.deepEqual(event.options[1].failure, { text: 'He draws a gun.', effects: [{ type: 'goCombat', id: 'thug' }] });
  assert.equal(event.options[2].text, 'Let {crew} handle it alone');
});

test('empty option reports its line', () => {
  const { errors } = parseEvent('# X\nplace: station\n\nText.\n\n* Run\n', 'x.txt');
  assert.deepEqual(errors[0], { file: 'x.txt', line: 6, message: 'option "Run" doesn\'t say what happens' });
});

test('missing title is an error', () => {
  const { event, errors } = parseEvent('place: station\n\nText.\n', 'x.txt');
  assert.equal(event, null);
  assert.equal(errors[0].message, 'missing title (a line starting with #)');
});

test('a test without success and failure is an error', () => {
  const { errors } = parseEvent('# X\nplace: any\n\nT.\n\n* Try  [test: Charm 3]\n  success: yay\n', 'x.txt');
  assert.equal(errors[0].message, "an option with a test needs both 'success:' and 'failure:'");
});

test('unknown header is an error', () => {
  const { errors } = parseEvent('# X\nplcae: station\n\nT.\n\n* Ok\n  - credits +1\n', 'x.txt');
  assert.deepEqual(errors[0], { file: 'x.txt', line: 2, message: 'unknown header: plcae' });
});

test('mixed tabs and spaces parse the same as spaces', () => {
  const tabbed = fixture('old-debt.txt').replace(/^  /gm, '\t');
  assert.deepEqual(parseEvent(tabbed, 'old-debt.txt'), parseEvent(fixture('old-debt.txt'), 'old-debt.txt'));
});

test('an unreadable effect is an error but the rest still parses', () => {
  const { event, errors } = parseEvent('# X\nplace: any\n\nT.\n\n* Ok\n  - credits +1\n  - dance wildly\n', 'x.txt');
  assert.notEqual(event, null);
  assert.equal(errors.length, 1);
  assert.equal(errors[0].line, 8);
});

test('headers: several places, weight, unique, if', () => {
  const { event, errors } = parseEvent('# X\nplace: station, planet\nweight: 3\nunique: yes\n\nT.\n\n* Ok\n  if: credits >= 10\n  - credits -10\n', 'x.txt');
  assert.deepEqual(errors, []);
  assert.deepEqual(event.place, ['station', 'planet']);
  assert.equal(event.weight, 3);
  assert.equal(event.unique, true);
  assert.deepEqual(event.options[0].showIf, [{ type: 'resource', resource: 'credits', op: '>=', value: 10 }]);
});

test('effects nested under success belong to success', () => {
  const src = '# X\nplace: any\n\nT.\n\n* Try  [test: Toughness 3]\n  - time +1 weeks\n  success: Won.\n    - credits +50\n  failure: Lost.\n    - {pilot} wounded\n';
  const { event, errors } = parseEvent(src, 'x.txt');
  assert.deepEqual(errors, []);
  assert.deepEqual(event.options[0].success.effects, [{ type: 'resource', resource: 'credits', delta: 50 }]);
  assert.deepEqual(event.options[0].failure.effects, [{ type: 'wound', who: 'pilot' }]);
  assert.deepEqual(event.options[0].effects, [{ type: 'time', weeks: 1 }]);
});

test('comments are ignored', () => {
  const { errors } = parseEvent('// draft\n# X\nplace: any\n\nT.\n\n* Ok\n  // note\n  - credits +1\n', 'x.txt');
  assert.deepEqual(errors, []);
});

test('unknown attribute in a test is an error', () => {
  const { errors } = parseEvent('# X\nplace: any\n\nT.\n\n* Try  [test: Luck 3]\n  success: a\n  failure: b\n', 'x.txt');
  assert.match(errors[0].message, /unknown attribute "Luck"/);
});

test('review I1: an effect at the same indent as success:/failure: is an error', () => {
  const src = '# X\nplace: any\n\nT.\n\n* Bluff [test: Charm 4]\n  success: He leaves.\n  - remember: x\n  failure: He shoots.\n  - credits -50\n';
  const { errors } = parseEvent(src, 'x.txt');
  assert.equal(errors.length, 2);
  assert.equal(errors[0].line, 8);
  assert.match(errors[0].message, /indent it under success:\/failure:/);
});
test('review I2: a malformed test tag is an error', () => {
  for (const tag of ['[test: charm]', '[test charm 5]']) {
    const { errors } = parseEvent(`# X\nplace: any\n\nT.\n\n* Try ${tag}\n  success: a\n  failure: b\n`, 'x.txt');
    assert.match(errors[0]?.message ?? '', /write it like \[test: Charm 4\]/, tag);
  }
});
test('old attribute names are refused with the new name', () => {
  const { errors } = parseEvent('# T\n\nx\n\n* Hit him [test: Combat 3]\n  success: ok\n  failure: no\n', 't.txt');
  assert.match(errors[0].message, /unknown attribute "Combat" — use toughness/);
});
