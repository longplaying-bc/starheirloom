import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseSheet, parseNames } from '../js/content/parse-sheet.js';

test('trait sheet', () => {
  const src = '# Gunner\nbonus: toughness +1 on shoot\nbonus: tech -1\nclashes: Coward\nlikes: Reckless, Gambler\ninheritable: no\nbirth chance: 5\n\nNever misses twice.\n';
  const { sheet, errors } = parseSheet(src, 'traits/gunner.txt', 'trait');
  assert.deepEqual(errors, []);
  assert.deepEqual(sheet, {
    id: 'gunner', name: 'Gunner', description: 'Never misses twice.',
    bonuses: [{ attribute: 'toughness', value: 1, action: 'shoot' }, { attribute: 'tech', value: -1, action: 'any' }],
    clashes: ['coward'], likes: ['reckless', 'gambler'], inheritable: false, birthChance: 5, loyal: false, reactions: [], reroll: false, betterPrices: 0, moodFloor: 0, moodTarget: null, eats: 1, leader: false, medic: false, sickly: 0, lifespan: 0, fertility: 1, superstitious: false, recruits: null, interest: 0, shipBonuses: [], instigator: false, romance: 1, jealous: false, protective: false, navigator: false, cook: false, alwaysInherited: false, recruits: null,
  });
});
test('trait defaults', () => {
  const { sheet } = parseSheet('# Gambler\n', 'traits/gambler.txt', 'trait');
  assert.equal(sheet.inheritable, true);
  assert.equal(sheet.birthChance, 5);
});
test('part sheet', () => {
  const src = '# Unstable Reactor\nslot: utility\neffect: engine +1\nbonus: tech +2 on repair\nrisk: 15% internal damage on repair\nprice: 200\n\nHums. Sometimes screams.\n';
  const { sheet, errors } = parseSheet(src, 'parts/unstable-reactor.txt', 'part');
  assert.deepEqual(errors, []);
  assert.deepEqual(sheet, {
    id: 'unstable_reactor', name: 'Unstable Reactor', description: 'Hums. Sometimes screams.', slot: 'utility',
    effects: [{ field: 'engine', value: 1 }], bonuses: [{ attribute: 'tech', value: 2, action: 'repair' }],
    risk: { chance: 0.15, result: 'internal damage', when: 'repair' }, price: 200, escapePod: false,
  });
});
test('weapon damage effect', () => {
  const { sheet } = parseSheet('# Old Cannon\nslot: weapon\neffect: damage 3\nprice: 120\n', 'parts/old-cannon.txt', 'part');
  assert.deepEqual(sheet.effects, [{ field: 'damage', value: 3 }]);
});
test('unknown slot is an error', () => {
  const { errors } = parseSheet('# X\nslot: hat\n', 'parts/x.txt', 'part');
  assert.equal(errors[0].message, 'unknown slot: hat (use weapon, engine, shield or utility)');
});
test('place sheet', () => {
  const src = '# Station\ntype: station\nactions: trade, repair, recruit, rest, explore\nnames: Kessa Port, Glass Ring\n\nA ring of steel.\n';
  const { sheet, errors } = parseSheet(src, 'places/station.txt', 'place');
  assert.deepEqual(errors, []);
  assert.deepEqual(sheet, { id: 'station', name: 'Station', description: 'A ring of steel.', type: 'station',
    actions: ['trade', 'repair', 'recruit', 'rest', 'explore'], names: ['Kessa Port', 'Glass Ring'] });
});
test('unknown action is an error', () => {
  const { errors } = parseSheet('# S\ntype: station\nactions: trade, dance\nnames: A\n', 'places/s.txt', 'place');
  assert.match(errors[0].message, /unknown action: dance/);
});
test('enemy sheet', () => {
  const src = '# Thug\nhull: 6\ndamage: 2\nshield: 0\nintents: shoot, shoot, charge\nreward: credits +150\nnegotiable: yes\n\nA hired gun.\n';
  const { sheet, errors } = parseSheet(src, 'enemies/thug.txt', 'enemy');
  assert.deepEqual(errors, []);
  assert.deepEqual(sheet, { id: 'thug', name: 'Thug', description: 'A hired gun.', hull: 6, damage: 2, shield: 0,
    intents: ['shoot', 'shoot', 'charge'], reward: [{ type: 'resource', resource: 'credits', delta: 150 }], negotiable: true, defeat: { type: 'death' } });
});
test('unknown intent is an error', () => {
  const { errors } = parseSheet('# T\nhull: 3\nintents: shoot, sing\n', 'enemies/t.txt', 'enemy');
  assert.match(errors[0].message, /unknown intent: sing/);
});
test('names list', () => assert.deepEqual(parseNames('Ada\n\n// c\nBo Rhee\n'), ['Ada', 'Bo Rhee']));
test('a trait bonus with science suggests tech', () => {
  const { errors } = parseSheet('# Nerd\nbonus: science +1\n', 'n.txt', 'trait');
  assert.match(errors[0].message, /use tech/);
});
