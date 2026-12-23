// Fights between people: life, posts, and foes who say whom they'll hit.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startFight, footTurn, foesTurn, footStatus, tidyFight, standing, describeMove } from '../js/rules/foot.js';
import { predictPost } from '../js/rules/checks.js';
import { startMutiny } from '../js/rules/mutiny.js';
import { createRandom } from '../js/core/random.js';
import { testState, testCharacter, worldContent, fixedRandom } from './helpers.js';

const foe = (o) => ({ id: 'x', name: 'Hands', people: [{ name: 'Moe', life: 6, damage: 2 }, { name: 'Sal', life: 3, damage: 1 }], moves: ['hit'], negotiable: false, interact: null, distance: 1, talk: '', options: [], refs: [], ...o });
const content = { ...worldContent,
  traits: { ...worldContent.traits, gunner: { id: 'gunner', name: 'Gunner', bonuses: [{ attribute: 'toughness', value: 1, action: 'shoot' }], clashes: [], likes: [] } },
  parts: { ...worldContent.parts, visor: { id: 'visor', name: 'Visor', slot: 'utility', effects: [], bonuses: [{ attribute: 'toughness', value: 2, action: 'any' }] } },
  foes: { hands: foe(), miner: foe({ people: [{ name: 'The miner', life: 6, damage: 2 }] }), winder: foe({ people: [{ name: 'W', life: 6, damage: 1 }], moves: ['wind_up', 'hit'] }),
    healer: foe({ people: [{ name: 'H', life: 5, damage: 1 }], moves: ['recover', 'hit'] }), fast: foe({ distance: 2 }), mutineers: foe({ id: 'mutineers', people: [] }) } };
// The captain, Kara and Bo: every attribute 3 (life 5).
function crewOf(n = 2, attrs = {}) {
  const st = testState(content);
  while (st.crew.length < n - 1) { const c = testCharacter({ id: `m${st.crew.length}`, name: `Bo${st.crew.length}` }); st.characters[c.id] = c; st.crew.push(c.id); }
  st.crew.length = n - 1;
  for (const id of [st.pilotId, ...st.crew]) Object.assign(st.characters[id], { traits: [], mood: 5, wounded: false, nickname: '', attributes: { piloting: 3, toughness: 3, tech: 3, charm: 3, ...attrs } });
  return st;
}
const start = (st, id = 'hands', who = null, bindings = {}) => startFight(fixedRandom(), st, content, { id, with: who, bindings });
const go = (st, c, posts, { roll = 0, ...o } = {}) => footTurn(fixedRandom(roll), st, content, c, { posts, target: c.target, help: c.help, helped: c.helped, ...o });
const lifeOf = (c, id) => c.fighters.find((f) => f.id === id).life;

test('life is 2 + Toughness, halved for the wounded', () => {
  const life = (toughness, wounded) => { const st = crewOf(1, { toughness }); st.characters[st.pilotId].wounded = wounded; const f = start(st).fighters[0]; return [f.life, f.lifeMax]; };
  assert.deepEqual(life(4, false), [6, 6]); assert.deepEqual(life(4, true), [3, 6]);
  assert.deepEqual(life(1, true), [2, 3]); assert.deepEqual(life(3, true), [3, 5]);
});
test('the event says who fights; otherwise every adult who can', () => {
  const st = crewOf(3); const [a, b] = st.crew; const ids = (c) => c.fighters.map((f) => f.id);
  assert.deepEqual(ids(start(st, 'hands', ['crew'], { crew: a })), [a]);
  assert.deepEqual(ids(start(st, 'hands', ['target', 'pilot'], { target: b })), [st.pilotId, b]);
  assert.deepEqual(ids(start(st)), [st.pilotId, a, b]);
  st.characters[a].born = { year: st.date.year - 10, month: 1 };
  assert.deepEqual(ids(start(st, 'hands', ['crew'], { crew: a })), [st.pilotId, b]);
  st.captivity = { captor: 'police', weeks: 1 };
  assert.deepEqual(ids(start(st)), [st.pilotId]);
});
test('everyone starts on Attack, and each foe announces its first move', () => {
  const st = crewOf(); const c = start(st);
  assert.deepEqual(c.posts.attack, [st.pilotId, st.crew[0]]);
  assert.deepEqual(c.foes.map((f) => f.intent), [{ type: 'hit', value: 2, target: st.pilotId }, { type: 'hit', value: 1, target: st.pilotId }]);
  assert.equal(describeMove(st, start(st, 'winder').foes[0]), 'winds up: the next hit doubles');
  assert.match(describeMove(st, c.foes[0]), /^hits .+ for 2$/);
});
test('attack hurts only the chosen foe, and more with more hands', () => {
  const st = crewOf(); let c = start(st);
  go(st, c, { attack: [st.pilotId] }); assert.deepEqual(c.foes.map((f) => f.life), [4, 3]);
  c = start(st); go(st, c, { attack: [st.pilotId, st.crew[0]] }, { roll: 1, target: 1 });
  assert.deepEqual(c.foes.map((f) => f.life), [6, 0]);
});
test('a miss does nothing', () => { const st = crewOf(); const c = start(st); go(st, c, { attack: [st.pilotId] }, { roll: -2 }); assert.equal(c.foes[0].life, 6); });
test('a foe who falls no longer hits, and the target moves on', () => {
  const st = crewOf(); const c = start(st); c.foes[0].life = 1;
  go(st, c, { attack: [st.pilotId] });
  assert.equal(lifeOf(c, st.pilotId), 4, 'only Sal hit');
  tidyFight(st, content, c); assert.equal(c.target, 1);
  c.foes[1].life = 1; assert.equal(go(st, c, { attack: [st.pilotId] }).end, 'victory');
});
test('at 0 a person falls, wounded but alive, and leaves the posts', () => {
  const st = crewOf(); const c = start(st); c.fighters[0].life = 2;
  const r = go(st, c, { flee: [], attack: [st.pilotId, st.crew[0]] }, { roll: -2, target: 1 });
  assert.equal(r.end, null); assert.equal(lifeOf(c, st.pilotId), 0); assert.equal(st.characters[st.pilotId].wounded, true);
  assert.ok(c.foes.every((f) => f.intent.target === st.crew[0]));
  tidyFight(st, content, c); assert.deepEqual(c.posts.attack, [st.crew[0]]);
  c.fighters[1].life = 1; const last = go(st, c, {});
  assert.equal(last.end, 'defeat'); assert.ok(!st.characters[st.pilotId].died && !st.characters[st.crew[0]].died);
});
test('guard stops one blow this turn, two with a strong result', () => {
  const st = crewOf(); let c = start(st);
  go(st, c, { help: [st.crew[0]] }, { help: 'guard', helped: st.pilotId }); assert.equal(lifeOf(c, st.pilotId), 4);
  go(st, c, {}); assert.equal(lifeOf(c, st.pilotId), 1, 'gone the next turn');
  c = start(st); go(st, c, { help: [st.crew[0], st.pilotId] }, { roll: 1, help: 'guard', helped: st.pilotId }); assert.equal(lifeOf(c, st.pilotId), 5);
});
test('patch gives life back, up to the maximum, only to those standing', () => {
  const st = crewOf(); const c = start(st, 'healer');
  assert.equal(footStatus(st, content, c).help.patch.open, false);
  c.fighters[0].life = 4; c.foes[0].intent.target = st.crew[0]; go(st, c, { help: [st.crew[0]] }, { help: 'patch', helped: st.pilotId }); assert.equal(lifeOf(c, st.pilotId), 5);
  c.fighters[0].life = 0; c.fighters[1].life = 2;
  assert.throws(() => go(st, c, { help: [st.crew[0]] }, { help: 'patch', helped: st.pilotId }), /can't be helped/);
});
test('wind up doubles only the next hit', () => {
  const st = crewOf(1); const c = start(st, 'winder'); const hit = (type) => { c.foes[0].move = type; };
  go(st, c, {}); assert.equal(lifeOf(c, st.pilotId), 5); assert.equal(c.foes[0].charged, true);
  foesTurn({ ...fixedRandom(), pick: (l) => l.at(-1) }, st, content, c); // winds up again, then announces a hit
  assert.deepEqual(c.foes[0].intent, { type: 'hit', value: 2, target: st.pilotId });
  foesTurn({ ...fixedRandom(), pick: (l) => l.at(-1) }, st, content, c);
  assert.equal(lifeOf(c, st.pilotId), 3); assert.equal(c.foes[0].intent.value, 1);
});
test('recover heals a hurt foe by 2; a whole one hits instead', () => {
  const st = crewOf(1); const c = start(st, 'healer');
  assert.equal(c.foes[0].intent.type, 'hit');
  c.foes[0].life = 2; go(st, c, {}); assert.equal(c.foes[0].intent.type, 'recover');
  go(st, c, {}); assert.equal(c.foes[0].life, 4);
});
test('a blow aimed at someone who already fell is lost', () => {
  const st = crewOf(); const c = start(st); c.fighters[0].life = 1;
  const r = go(st, c, {}); assert.equal(lifeOf(c, st.crew[0]), 5); assert.equal(r.end, null);
});
test('fleeing takes everyone, before the blows', () => {
  const st = crewOf(); let c = start(st); const r = go(st, c, { flee: [st.crew[0]] });
  assert.equal(r.end, 'escaped'); assert.equal(lifeOf(c, st.pilotId), 5);
  c = start(st, 'fast'); assert.equal(go(st, c, { flee: [st.crew[0]] }).end, null); assert.equal(c.distance, 1);
});
function rebels(n, tough = {}) {
  const st = crewOf(n + 2); st.crew.slice(1).forEach((id, i) => { Object.assign(st.characters[id], { relations: { [st.pilotId]: -5 + (i ? 1 : 0) }, mood: 1 }); st.characters[id].attributes.toughness = tough[i] ?? 3; });
  st.characters[st.crew[0]].relations[st.pilotId] = 5; startMutiny(st, content); assert.equal(st.mutiny.mutineers.length, n); return st;
}
test('mutineers: the leader, then the two toughest; the others stay out', () => {
  const st = rebels(4, { 0: 1, 1: 2, 2: 5, 3: 4 }); const [, lead, weak, a, b] = st.crew; const c = start(st, 'mutineers');
  assert.deepEqual(c.fighters.map((f) => f.id), [st.pilotId, st.crew[0]]);
  assert.deepEqual(c.foes.map((f) => [f.id, f.lifeMax, f.damage]), [[lead, 3, 2], [a, 7, 3], [b, 6, 3]]);
  assert.equal(c.outside, 1); assert.ok(!c.foes.some((f) => f.id === weak));
  c.foes[0].life = 1; go(st, c, { attack: [st.pilotId] }); assert.equal(st.characters[lead].wounded, true);
});
test('nobody to fight, no fight', () => { assert.equal(start(crewOf(), 'mutineers'), null); });
test("neither the ship's parts nor the sides of the mutiny count on foot", () => {
  const st = rebels(2); st.ship.slots.utility1 = { part: 'visor', broken: false }; st.characters[st.pilotId].traits = ['gunner'];
  const args = { ids: [st.pilotId], attribute: 'toughness', difficulty: 3, action: 'attack' };
  assert.equal(predictPost(st, content, { ...args, foot: true }).sum, 3);
  assert.ok(predictPost(st, content, args).modifiers.length >= 2);
  const c = start(st, 'mutineers'); const r = go(st, c, { attack: [st.pilotId] }); assert.equal(r.results[0].check.sum, 3);
});
test('orders that make no sense are refused before anything happens', () => {
  const st = crewOf(); const c = start(st); c.fighters[0].life = 0; const before = JSON.stringify(c.foes);
  assert.throws(() => go(st, c, { attack: [st.pilotId] }), /can't take a post/);
  assert.throws(() => go(st, c, { attack: [st.crew[0]], flee: [st.crew[0]] }), /two posts/);
  assert.throws(() => go(st, c, { interact: [st.crew[0]] }), /won't talk/);
  assert.equal(JSON.stringify(c.foes), before); assert.deepEqual(standing(st, c).fighters.map((f) => f.id), [st.crew[0]]);
});
test('who gets help: by default whoever is in most danger', () => {
  const st = crewOf(); const c = start(st); c.foes[0].intent.target = st.crew[0]; c.helped = null;
  tidyFight(st, content, c); assert.equal(c.helped, st.crew[0]);
  c.help = 'patch'; tidyFight(st, content, c); assert.equal(c.help, 'guard', 'nobody needs patching');
});
test('a lone wounded captain with no gifts always gets to an end', () => {
  for (let seed = 1; seed <= 200; seed++) {
    const st = crewOf(1, { piloting: 1, toughness: 1, tech: 1, charm: 1 }); st.characters[st.pilotId].wounded = true;
    const random = createRandom(seed); const c = startFight(random, st, content, { id: 'healer', with: null, bindings: {} }); let end = null, turns = 0;
    while (!end && turns++ < 60) { tidyFight(st, content, c); end = footTurn(random, st, content, c, { posts: { attack: [st.pilotId] } }).end; }
    assert.ok(end, `seed ${seed}`);
  }
});
test('"The miner" is "the miner" in the middle of a sentence', () => {
  const st = crewOf(1); const c = start(st, 'miner'); const r = go(st, c, { attack: [st.pilotId] });
  assert.match(r.results[0].lines[0], / hit the miner for 2/); assert.match(r.lines[0], /^The miner hits /);
});
