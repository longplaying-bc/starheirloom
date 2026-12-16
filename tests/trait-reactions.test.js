import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseEvent } from '../js/content/parse-event.js';
import { parseSheet } from '../js/content/parse-sheet.js';
import { chooseOption } from '../js/rules/events.js';
import { rollCheck } from '../js/rules/checks.js';
import { doAction, priceOf } from '../js/rules/travel.js';
import { contentWithEvents, testState, worldContent, fixedRandom } from './helpers.js';

const sheet = (text) => parseSheet(text, 't.txt', 'trait');
const gambler = sheet('# Gambler\nwhen chosen: gamble +2\nwhen refused: gamble -2\n\nBets.').sheet;
const gentle = sheet('# Gentle\nwhen chosen: kind +2, cruel -2\n\nNice.').sheet;
const lucky = sheet('# Lucky\nreroll: yes\n\nLucky.').sheet;
const silver = sheet('# Silver Tongue\nbetter prices: 10\n\nTalks.').sheet;
const base = { ...worldContent, traits: { gambler, gentle, lucky, silver_tongue: silver } };

const DICE = `# Dice
place: station

A game.

* Bet
  tags: gamble
  - credits -10
* Walk away
  - credits +0
* Kick the dealer
  tags: cruel
  - credits +0
`;

test('traits parse reactions, reroll and better prices', () => {
  assert.deepEqual(sheet('# G\nwhen chosen: gamble +2\nwhen refused: gamble -2\n\nx').errors, []);
  assert.deepEqual(gambler.reactions, [{ tag: 'gamble', when: 'chosen', delta: 2 }, { tag: 'gamble', when: 'refused', delta: -2 }]);
  assert.deepEqual(gentle.reactions, [{ tag: 'kind', when: 'chosen', delta: 2 }, { tag: 'cruel', when: 'chosen', delta: -2 }]);
  assert.equal(lucky.reroll, true);
  assert.equal(silver.betterPrices, 10);
  assert.match(sheet('# G\nwhen chosen: gamble\n\nx').errors[0].message, /example: gamble \+2/);
});
test('options parse tags', () => {
  const { event, errors } = parseEvent(DICE, 'station/dice.txt');
  assert.deepEqual(errors, []);
  assert.deepEqual(event.options[0].tags, ['gamble']);
  assert.deepEqual(event.options[1].tags, []);
});

// Only Kara has traits: the captain's random ones would muddy the numbers.
const stateOf = (content, opts) => { const st = testState(content, opts); st.characters[st.pilotId].traits = []; return st; };
function play(traits, index) {
  const content = contentWithEvents({ 'station/dice.txt': DICE }, base);
  const st = stateOf(content, { traits, resources: { credits: 100 } });
  const kara = st.characters[st.crew[0]];
  const res = chooseOption(fixedRandom(), st, content, { event: content.events.dice, bindings: {} }, index);
  return { kara, res, pilot: st.characters[st.pilotId] };
}
test('a gambler aboard loves a bet and hates turning one down', () => {
  assert.equal(play(['gambler'], 0).kara.mood, 7);
  const { kara, res } = play(['gambler'], 1);
  assert.equal(kara.mood, 3);
  assert.ok(res.applied.some((l) => /Kara \(Gambler\).*mood [-−]2/.test(l)), res.applied.join(' | '));
});
test('the gentle hate cruelty, and do not mind a choice that is neither', () => {
  assert.equal(play(['gentle'], 2).kara.mood, 3);
  assert.equal(play(['gentle'], 1).kara.mood, 5);
  assert.equal(play([], 0).kara.mood, 5);
});
test('a refused tag only counts when that option was on offer', () => {
  const content = contentWithEvents({ 'station/dice.txt': DICE.replace('  tags: gamble\n', '  tags: gamble\n  if: credits >= 1000\n') }, base);
  const st = stateOf(content, { traits: ['gambler'], resources: { credits: 100 } });
  chooseOption(fixedRandom(), st, content, { event: content.events.dice, bindings: {} }, 1);
  assert.equal(st.characters[st.crew[0]].mood, 5);
});

test('lucky rerolls one failed test a year', () => {
  const content = base;
  const st = stateOf(content, { traits: ['lucky'] });
  const kara = st.crew[0];
  let rolls = [-2, 2];
  const random = { ...fixedRandom(), int: (a, b) => (a === -2 && b === 2 ? rolls.shift() : a) };
  const c1 = rollCheck(random, st, content, { whoId: kara, attribute: 'charm', difficulty: 4, action: 'any' });
  assert.equal(c1.success, true);
  assert.match(c1.rerolledBy, /Kara \(Lucky\)/);
  rolls = [-2, 2];
  const c2 = rollCheck(random, st, content, { whoId: kara, attribute: 'charm', difficulty: 4, action: 'any' });
  assert.equal(c2.success, false);
  st.date.year += 1; rolls = [-2, 2];
  assert.equal(rollCheck(random, st, content, { whoId: kara, attribute: 'charm', difficulty: 4, action: 'any' }).success, true);
});

test('silver tongue aboard: prices 10% better', () => {
  const st = stateOf(base, { traits: ['silver_tongue'], resources: { credits: 1000 } });
  assert.equal(priceOf(st, base, 20, 'buy'), 18);
  assert.equal(priceOf(st, base, 40, 'sell'), 44);
  const plain = stateOf(base, { resources: { credits: 1000 } });
  assert.equal(priceOf(plain, base, 20, 'buy'), 20);
  const before = st.resources.credits;
  doAction(fixedRandom(), st, base, 'trade', { op: 'buy', item: 'fuel' });
  assert.equal(st.resources.credits, before - 18);
});

test('the verifier notes a tag no trait reacts to', async () => {
  const { checkReferences } = await import('../js/content/verifier.js');
  const { event } = parseEvent(DICE.replace('tags: gamble', 'tags: gamlbe'), 'station/dice.txt');
  const { warnings } = checkReferences(base, [{ event, path: 'station/dice.txt' }]);
  assert.ok(warnings.some((w) => /tag "gamlbe".*did you mean "gamble"/.test(w.message)), JSON.stringify(warnings));
});

test('a bonus "on <tag>" counts only in tests of options with that tag', () => {
  const botanist = sheet('# Botanist\nbonus: tech +2 on plants\n\nGreen.').sheet;
  assert.deepEqual(botanist.bonuses, [{ attribute: 'tech', value: 2, action: 'plants' }]);
  const c2 = { ...base, traits: { ...base.traits, botanist } };
  const st = stateOf(c2, { traits: ['botanist'] });
  const kara = st.crew[0];
  const mods = (tags) => rollCheck(fixedRandom(), st, c2, { whoId: kara, attribute: 'tech', difficulty: 3, action: 'any', tags }).modifiers;
  assert.ok(mods(['plants']).some((m) => m.value === 2 && /Botanist/.test(m.source)));
  assert.ok(!mods([]).some((m) => /Botanist/.test(m.source)));
  const PLANT = '# P\nplace: planet\n\nx\n\n* Study the vines  [test: Tech 5]\n  tags: plants\n  success: ok\n  failure: no\n';
  const content = contentWithEvents({ 'planet/p.txt': PLANT }, c2);
  const st2 = stateOf(content, { traits: ['botanist'] });
  const res = chooseOption(fixedRandom(), st2, content, { event: content.events.p, bindings: {} }, 0);
  assert.equal(res.check.whoId, st2.crew[0], 'the botanist is picked for a plant test');
  assert.ok(res.check.modifiers.some((m) => /Botanist/.test(m.source)));
});
