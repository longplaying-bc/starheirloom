import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startCombat, upgradeCombat, combatTurn, postStatus, tidyPosts, shipShieldMax, enemyTurn } from '../js/rules/combat.js';
import { testState, worldContent, fixedRandom } from './helpers.js';

const enemy = (o) => ({ name: 'Thug', hull: 6, damage: 2, shield: 0, intents: ['shoot'], reward: [], negotiable: false, defeat: { type: 'death' }, interact: null, distance: 1, talk: '', options: [], refs: [], ...o });
const content = { ...worldContent,
  parts: { ...worldContent.parts, rust_shield: { id: 'rust_shield', name: 'Rust Shield', slot: 'shield', effects: [{ field: 'shield', value: 1 }], bonuses: [], price: 1 } },
  enemies: {
    thug: enemy({ id: 'thug', reward: [{ type: 'resource', resource: 'credits', delta: 150 }] }),
    heavy: enemy({ id: 'heavy', name: 'Heavy', damage: 3 }),
    shielded: enemy({ id: 'shielded', name: 'Shielded', shield: 1 }),
    cutter: enemy({ id: 'cutter', name: 'Cutter', distance: 2 }),
    talker: enemy({ id: 'talker', name: 'Talker', negotiable: true }),
    pirate: enemy({ id: 'pirate', name: 'Pirate', damage: 20, defeat: { type: 'prison', captor: 'pirates' } }),
    titan: enemy({ id: 'titan', name: 'Titan', hull: 50, damage: 20 }),
    charger: enemy({ id: 'charger', name: 'Charger', intents: ['charge'] }),
  } };

// The captain and Kara, every attribute 3, no traits, with the Old Cannon (damage 2).
function crewOf(attrs = {}) {
  const st = testState(content);
  for (const id of [st.pilotId, st.crew[0]]) Object.assign(st.characters[id], { traits: [], mood: 5, wounded: false, attributes: { piloting: 3, toughness: 3, tech: 3, charm: 3, ...attrs } });
  st.ship.slots = { weapon1: { part: 'old_cannon', broken: false }, weapon2: null, engine: null, shield: null, utility1: null, utility2: null };
  return st;
}
const cap = (st) => st.pilotId;
const mate = (st) => st.crew[0];
const go = (st, c, posts, { roll = 0, chances = false, repair = 'shield' } = {}) => combatTurn(fixedRandom(roll, chances), st, content, c, { posts, repair });

test('everyone starts on Shoot, except children', () => {
  const st = crewOf();
  assert.deepEqual(startCombat('thug', content, st).posts, { shoot: [cap(st), mate(st)], repair: [], flee: [], interact: [] });
  st.characters[mate(st)].born = { year: st.date.year - 10, month: 1 };
  assert.deepEqual(startCombat('thug', content, st).posts.shoot, [cap(st)]);
});
test('the enemy announces its action', () => {
  assert.deepEqual(startCombat('thug', content, crewOf()).intent, { type: 'shoot', value: 2 });
});
test('shooting: weapon damage, and more with more hands', () => {
  for (const [hands, left] of [[0, 6], [1, 4], [2, 3]]) {
    const st = crewOf(); const c = startCombat('charger', content, st);
    go(st, c, { shoot: [cap(st), mate(st)].slice(0, hands) }, { roll: 1 });
    assert.equal(c.hull, left, `${hands} shooting`);
  }
});
test("a shot wears down the enemy's shield first", () => {
  const st = crewOf(); const c = startCombat('shielded', content, st);
  go(st, c, { shoot: [cap(st)] });
  assert.equal(c.shield, 0);
  assert.equal(c.hull, 5);
});
test('raising the shield stops the announced shot', () => {
  const st = crewOf(); const c = startCombat('heavy', content, st);
  assert.equal(c.shipShield, 0);
  go(st, c, { repair: [cap(st)] });
  assert.equal(c.shipShield, 0);
  assert.equal(st.ship.hull, 7);
});
test('the shield part starts charged and raises the limit', () => {
  const st = crewOf();
  assert.equal(shipShieldMax(st, content), 2);
  st.ship.slots.shield = { part: 'rust_shield', broken: false };
  assert.equal(shipShieldMax(st, content), 3);
  const c = startCombat('charger', content, st);
  assert.equal(c.shipShield, 1);
  go(st, c, { repair: [cap(st), mate(st)] });
  assert.equal(c.shipShield, 3, 'never above the limit');
  assert.equal(postStatus(st, content, c).repair.shield.reason, 'The shield is full.');
});
test('a broken shield part lowers the limit and the shield', () => {
  const st = crewOf(); st.ship.slots = { shield: { part: 'rust_shield', broken: false }, weapon1: null, weapon2: null, engine: null, utility1: null, utility2: null };
  const c = startCombat('charger', content, st); c.shipShield = 3;
  st.ship.slots.shield.broken = true;
  tidyPosts(st, content, c);
  assert.equal(c.shipShield, 2);
  assert.equal(shipShieldMax(st, content), 2);
});
test('patching the hull spends a spare only when it works', () => {
  const st = crewOf(); st.ship.hull = 3; st.resources.spares = 1;
  const c = startCombat('charger', content, st);
  go(st, c, { repair: [cap(st)] }, { repair: 'hull', roll: -1 });
  assert.deepEqual([st.ship.hull, st.resources.spares], [3, 1]);
  go(st, c, { repair: [cap(st)] }, { repair: 'hull' });
  assert.deepEqual([st.ship.hull, st.resources.spares], [5, 0]);
  assert.equal(postStatus(st, content, c).repair.hull.reason, 'No spares.');
  assert.throws(() => go(st, c, { repair: [cap(st)] }, { repair: 'hull' }), /No spares/);
  st.ship.hull = st.ship.hullMax;
  assert.equal(postStatus(st, content, c).repair.hull.reason, 'The hull is whole.');
});
test('with only one repair choice left, it is picked', () => {
  const st = crewOf(); const c = startCombat('charger', content, st); c.repair = 'hull';
  tidyPosts(st, content, c);
  assert.equal(c.repair, 'shield');
});
test('fleeing adds up over the turns', () => {
  const st = crewOf(); const c = startCombat('cutter', content, st); const hull = st.ship.hull;
  assert.equal(go(st, c, { flee: [cap(st)] }).end, null);
  assert.equal(c.distance, 1);
  go(st, c, { flee: [cap(st)] }, { roll: -2 });
  assert.equal(c.distance, 1, 'kept after a failure');
  assert.equal(st.ship.hull, hull - 4);
  assert.equal(go(st, c, { flee: [cap(st)] }).end, 'escaped');
  assert.equal(st.ship.hull, hull - 4, 'gone before the shot');
});
test('a beaten enemy ends the turn at once', () => {
  const st = crewOf(); st.ship.hull = 3; st.resources.spares = 1; const credits = st.resources.credits;
  const c = startCombat('thug', content, st); c.hull = 1;
  const r = go(st, c, { shoot: [cap(st)], repair: [mate(st)] }, { repair: 'hull' });
  assert.equal(r.end, 'victory');
  assert.deepEqual([st.ship.hull, st.resources.spares, st.resources.credits], [3, 1, credits + 150]);
});
test('a charge lasts until the next shot', () => {
  const st = crewOf(); const c = startCombat('thug', content, st); const hull = st.ship.hull;
  c.intent = { type: 'charge', value: 0 };
  const announce = (type) => ({ ...content, enemies: { ...content.enemies, thug: { ...content.enemies.thug, intents: [type] } } });
  enemyTurn(fixedRandom(0), st, announce('repair'), c);
  assert.equal(c.intent.type, 'repair');
  enemyTurn(fixedRandom(0), st, announce('shoot'), c);
  assert.deepEqual(c.intent, { type: 'shoot', value: 4 });
  enemyTurn(fixedRandom(0), st, content, c);
  assert.equal(st.ship.hull, hull - 4);
  assert.equal(c.intent.value, 2);
});
test('getting through to them pauses the turn', () => {
  const st = crewOf({ charm: 5 }); const c = startCombat('talker', content, st); const hull = st.ship.hull;
  const r = go(st, c, { interact: [cap(st)] });
  assert.equal(r.parley, true);
  assert.equal(r.end, null);
  assert.deepEqual(c.parley, { ids: [cap(st)] });
  assert.equal(st.ship.hull, hull);
  assert.equal(postStatus(st, content, startCombat('talker', content, st)).interact.difficulty, 5);
});
test('some enemies cannot be talked to', () => {
  const st = crewOf(); const c = startCombat('thug', content, st);
  assert.equal(postStatus(st, content, c).interact.reason, "The Thug won't talk.");
  assert.throws(() => go(st, c, { interact: [cap(st)] }), /won't talk/);
});
test('bad orders are refused before anything happens', () => {
  const st = crewOf(); const c = startCombat('thug', content, st);
  assert.throws(() => go(st, c, { shoot: [cap(st)], flee: [cap(st)] }), /two posts/);
  assert.throws(() => go(st, c, { shoot: ['nobody'] }), /can't/);
  assert.equal(c.hull, 6);
});
test('a fight saved by the old version goes on', () => {
  const st = crewOf();
  const old = { enemyId: 'thug', name: 'Thug', hull: 2, hullMax: 6, shield: 0, turn: 3, charged: true, intent: { type: 'shoot', value: 4 }, log: ['x'] };
  upgradeCombat(old, st, content); upgradeCombat(old, st, content);
  assert.equal(old.hull, 2);
  assert.equal(old.posts.shoot.length, 2);
  assert.equal(go(st, old, old.posts).end, 'victory');
});
test('defeat destroys the ship and kills those aboard, not those at a stop', () => {
  const st = crewOf(); const m = st.characters[mate(st)]; m.whereabouts = st.location;
  const r = go(st, startCombat('titan', content, st), { shoot: [cap(st)] }, { roll: -2 });
  assert.equal(r.end, 'defeat');
  assert.equal(st.ship, null);
  assert.ok(st.characters[cap(st)].died);
  assert.equal(m.died, null);
});
test('some enemies take the captain', () => {
  const st = crewOf();
  assert.equal(go(st, startCombat('pirate', content, st), {}).end, 'captured');
  assert.equal(st.captivity.captor, 'pirates');
  assert.equal(st.ship.hull, 1);
});
test('only a shot that reaches the hull wounds', () => {
  const st = crewOf(); const c = startCombat('thug', content, st); c.shipShield = 2;
  go(st, c, {}, { chances: true });
  assert.ok(!Object.values(st.characters).some((x) => x.wounded));
  go(st, c, {}, { chances: true });
  assert.ok(Object.values(st.characters).some((x) => x.wounded));
});

test('a full shield never turns Repair into spending spares by itself', () => {
  const st = crewOf(); st.ship.hull = 3; st.resources.spares = 2;
  const c = startCombat('charger', content, st); c.shipShield = 2;
  Object.assign(c, { repair: 'shield', posts: { shoot: [cap(st)], repair: [mate(st)], flee: [], interact: [] } });
  tidyPosts(st, content, c);
  assert.equal(c.repair, 'shield');
  assert.deepEqual(c.posts.repair, []);
});
