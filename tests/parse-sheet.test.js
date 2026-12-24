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
    clashes: ['coward'], likes: ['reckless', 'gambler'], neverWith: [], inheritable: false, birthChance: 5, loyal: false, reactions: [], reroll: false, betterPrices: 0, moodFloor: 0, moodTarget: null, eats: 1, leader: false, medic: false, sickly: 0, lifespan: 0, fertility: 1, superstitious: false, recruits: null, interest: 0, shipBonuses: [], instigator: false, romance: 1, jealous: false, protective: false, navigator: false, cook: false, alwaysInherited: false, lateBloomer: false, giftedChildren: 0, tutor: false, unravels: false, trauma: false, numb: 0, sellPrice: 0, saveSpare: 0, recruits: null,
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
    intents: ['shoot', 'shoot', 'charge'], reward: [{ type: 'resource', resource: 'credits', delta: 150 }], negotiable: true, defeat: { type: 'death' },
    interact: null, distance: 1, talk: '', options: [], refs: [] });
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

const THUG = `# Thug
hull: 4
damage: 1
intents: shoot, charge, shoot
reward: credits +80
interact: 3
distance: 1
defeat: prison by thugs

A hired gun in a borrowed skiff.

talk: "Talk fast."

* Offer him a bribe
  result: He counts it twice and leaves.
  - credits -100
  - end fight

* Insult his ship
  - enemy loses turn

* Ask who sent him
  if: crew has trait Gambler
  random: He laughs and tells you everything.
    - remember: thug_talked
  random: Wrong question.
    - enemy damage +1
`;
test('an enemy with interactions', () => {
  const { sheet, errors } = parseSheet(THUG, 'enemies/thug.txt', 'enemy');
  assert.deepEqual(errors, []);
  assert.equal(sheet.interact, 3);
  assert.equal(sheet.distance, 1);
  assert.equal(sheet.talk, '"Talk fast."');
  assert.equal(sheet.description, 'A hired gun in a borrowed skiff.');
  assert.deepEqual(sheet.options.map((o) => o.text), ['Offer him a bribe', 'Insult his ship', 'Ask who sent him']);
  assert.equal(sheet.options[0].success.text, 'He counts it twice and leaves.');
  assert.deepEqual(sheet.options[0].success.effects.concat(sheet.options[0].effects), [{ type: 'resource', resource: 'credits', delta: -100 }, { type: 'endFight' }]);
  assert.deepEqual(sheet.options[2].random[1].effects, [{ type: 'enemyStat', field: 'damage', delta: 1 }]);
  assert.deepEqual(sheet.refs.map((r) => [r.kind, r.id]), [['trait', 'gambler'], ['memoryWrite', 'thug_talked']]);
});
test("what an enemy's options can't have", () => {
  const head = '# Thug\nhull: 4\n\nA gun.\n\n';
  for (const [body, message, line] of [
    ['* Bluff [test: Charm 4]\n  - end fight', /success:/, 6],
    ['* Bluff [test: Charm 4]\n  result: Yes.', /not result/, 7],
    ['* Bluff\n  success: Yes.', /success/, 7],
    ['* Bluff\n  failure: No.', /failure/, 7],
    ['* Bluff\n  help: Gunner +1\n  - end fight', /help/, 7],
    ['* Bluff\n  - end fight\n  → combat: Thug', /another fight/, 8],
    ['* Ask {target} to sing\n  - end fight', /\{target\}/, 6],
    ['* Bluff\n  - {target} mood +1', /\{target\}/, 6],
    ['* Bluff\n  random: Yes.\n  result: No.', /mixed/, 8],
    ['* Bluff', /doesn't say what happens/, 6],
  ]) {
    const { errors } = parseSheet(head + body + '\n', 'enemies/thug.txt', 'enemy');
    assert.ok(errors.some((e) => message.test(e.message) && e.line === line), `${body}: ${JSON.stringify(errors)}`);
  }
  assert.deepEqual(parseSheet(head + '* Ask {target}\n  if: target has trait Gunner\n  - end fight\n', 'x.txt', 'enemy').errors, []);
});
test('"on negotiate" means interact', () => {
  const { sheet } = parseSheet('# Polite\nbonus: charm +1 on negotiate\n', 't.txt', 'trait');
  assert.equal(sheet.bonuses[0].action, 'interact');
  assert.equal(parseSheet('# R\nslot: utility\nrisk: 10% sparks on negotiate\n', 'p.txt', 'part').sheet.risk.when, 'interact');
});

test('the enemy examples in the guides are valid', async () => {
  const { readFile } = await import('node:fs/promises');
  for (const file of ['docs/guia-do-autor.md', '.claude/skills/write-event/format.md']) {
    const text = await readFile(new URL(`../${file}`, import.meta.url), 'utf8');
    const example = text.match(/```\n(# Thug\n[\s\S]*?)```/)[1].replace(/ +←.*$/gm, '').replace(/^ {20,}.*\n/gm, '');
    const { sheet, errors } = parseSheet(example, 'enemies/thug.txt', 'enemy');
    assert.deepEqual(errors, [], file);
    assert.ok(sheet.options.length >= 3 && sheet.talk && sheet.interact === 3, file);
  }
});

test('interact and distance need a whole number of at least 1', () => {
  for (const line of ['distance: 0', 'distance:', 'distance: 1.5', 'interact:', 'interact: -1']) {
    const { errors } = parseSheet(`# T\nhull: 3\n${line}\n`, 'enemies/t.txt', 'enemy');
    assert.match(errors[0]?.message ?? 'no error', /whole number, 1 or more/, line);
    assert.equal(errors[0].line, 3);
  }
});

const HANDS = `# Dockhands
person: Big Moe, life 6, damage 2
person: Sal, life 3, damage 1
moves: hit, wind up, hit
interact: 3
distance: 1

Three shifts without sleep and one bottle between them.

talk: "You want to say something? Say it."

* Buy the bottle's replacement
  result: Moe weighs the offer, then the bottle.
  - credits -30
  - end fight
`;
const foe = (text, file = 'foes/dockhands.txt') => parseSheet(text, file, 'foe');
test('reads a foe', () => {
  const { sheet, errors } = foe(HANDS);
  assert.deepEqual(errors, []);
  assert.deepEqual(sheet.people, [{ name: 'Big Moe', life: 6, damage: 2 }, { name: 'Sal', life: 3, damage: 1 }]);
  assert.deepEqual(sheet.moves, ['hit', 'wind_up', 'hit']);
  assert.equal(sheet.interact, 3);
  assert.equal(sheet.talk, '"You want to say something? Say it."');
  assert.equal(sheet.options[0].effects.length, 2);
  assert.equal(sheet.description, 'Three shifts without sleep and one bottle between them.');
  assert.deepEqual(foe('# T\nperson: {leader}, life 5, damage 1\n').sheet.moves, ['hit']);
});
test("a foe's mistakes point at their line", () => {
  const first = (t, f) => { const e = foe(t, f).errors[0]; return e && [e.line, e.message]; };
  assert.match(first('# T\n\nA.\n')[1], /person:/);
  assert.equal(first('# Mutineers\n\n* Talk\n  - end fight\n', 'foes/mutineers.txt'), undefined);
  assert.equal(first('# Mutineers\nperson: A, life 3, damage 1\n', 'foes/mutineers.txt')[0], 2);
  const four = '# T\n' + 'person: A, life 3, damage 1\n'.repeat(4);
  assert.equal(first(four)[0], 5); assert.match(first(four)[1], /at most 3/);
  assert.equal(first('# T\nperson: A, life 0, damage 1\n')[0], 2);
  assert.match(first('# T\nperson: A\n')[1], /example: person:/);
  assert.match(first('# T\nperson: A, life 3, damage 1\nmoves: hit, dance\n')[1], /hit, wind up, recover/);
  assert.equal(first('# T\nperson: A, life 3, damage 1\n\n* Zap\n  - shield +1\n')[0], 5);
  assert.match(first('# T\nperson: A, life 3, damage 1\n\n* Zap\n  - end fight\n  victory: Yay.\n')[1], /doesn't work/);
});
test('traits can help on foot', () => {
  const { sheet } = parseSheet('# B\nbonus: toughness +1 on attack\nbonus: tech +1 on help\n', 'traits/b.txt', 'trait');
  assert.deepEqual(sheet.bonuses.map((b) => b.action), ['attack', 'help']);
});
test('the foe and event examples in the guides are valid', async () => {
  const { readFile } = await import('node:fs/promises');
  const { parseEvent } = await import('../js/content/parse-event.js');
  for (const file of ['docs/guia-do-autor.md', '.claude/skills/write-event/format.md']) {
    const text = await readFile(new URL(`../${file}`, import.meta.url), 'utf8');
    const example = (title) => text.match(new RegExp('```\\n(# ' + title + '\\n[\\s\\S]*?)```'))[1];
    const f = parseSheet(example('Dockhands'), 'foes/dockhands.txt', 'foe'), e = parseEvent(example('The Wrong Table'), 'x.txt');
    assert.deepEqual([...f.errors, ...e.errors], [], file);
    assert.equal(f.sheet.people.length, 2); assert.equal(Object.keys(e.event.options[0].endings).length, 4);
  }
});
