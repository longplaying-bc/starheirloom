import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseSheet } from '../js/content/parse-sheet.js';
import { parseCondition, evaluate } from '../js/content/conditions.js';
import { passTime } from '../js/rules/characters.js';
import { fertilityOf, childChance } from '../js/rules/family.js';
import { startCombat, combatTurn } from '../js/rules/combat.js';
import { rollCheck } from '../js/rules/checks.js';
import { mutinyChance } from '../js/rules/mutiny.js';
import { testState, worldContent, fixedRandom } from './helpers.js';

const content = worldContent;
function couple(bond) {
  const st = testState(content);
  const a = st.characters[st.pilotId], b = st.characters[st.crew[0]];
  a.traits = []; b.traits = [];
  a.born = { year: st.date.year - 25, month: 1 }; b.born = { year: st.date.year - 27, month: 1 };
  if (bond) { a.bonds[b.id] = bond; b.bonds[a.id] = bond; }
  return { st, a, b };
}

// ---- children ----
test('fertility by age: full when young, fading after 35, gone at 50', () => {
  const { st, a } = couple();
  const at = (age) => { a.born = { year: st.date.year - age, month: 1 }; return fertilityOf(st, content, a); };
  assert.equal(at(14), 0);
  assert.equal(at(17), 0);
  assert.equal(at(18), 1);
  assert.equal(at(25), 1);
  assert.ok(at(40) > 0 && at(40) < 1);
  assert.equal(at(50), 0);
});
test('lovers can have children too, less often than married couples', () => {
  const married = couple('married'), lovers = couple('romance'), none = couple(null);
  assert.ok(childChance(married.st, content, married.a, married.b) > childChance(lovers.st, content, lovers.a, lovers.b));
  assert.ok(childChance(lovers.st, content, lovers.a, lovers.b) > 0);
  assert.equal(childChance(none.st, content, none.a, none.b), 0);
});
test('a lovers\' child is born and named in the chronicle', () => {
  const { st, a, b } = couple('romance');
  passTime({ ...fixedRandom(), chance: () => true }, st, content, 4);
  const kids = Object.values(st.characters).filter((c) => c.parents.includes(a.id) && c.parents.includes(b.id));
  assert.equal(kids.length, 1);
});
test('a couple waits at least a year between children', () => {
  const { st, a, b } = couple('married');
  passTime({ ...fixedRandom(), chance: () => true }, st, content, 4 * 6);
  const kids = Object.values(st.characters).filter((c) => c.parents.includes(a.id));
  assert.equal(kids.length, 1);
  assert.equal(childChance(st, content, a, b), 0);
});

// ---- defeat ----
test('enemies say what defeat means: prison by someone, or death', () => {
  const thug = parseSheet('# Thug\nhull: 4\ndefeat: prison by thugs\n\nx', 'e.txt', 'enemy');
  assert.deepEqual(thug.errors, []);
  assert.deepEqual(thug.sheet.defeat, { type: 'prison', captor: 'thugs' });
  assert.deepEqual(parseSheet('# Leech\nhull: 4\n\nx', 'e.txt', 'enemy').sheet.defeat, { type: 'death' });
  assert.match(parseSheet('# X\ndefeat: nap\n\nx', 'e.txt', 'enemy').errors[0].message, /prison by/);
});
test('losing to an enemy that takes prisoners: the captain is taken, the ship limps on', () => {
  const sheet = parseSheet('# Thug\nhull: 9\ndamage: 9\nintents: shoot\ndefeat: prison by thugs\n\nx', 'e.txt', 'enemy').sheet;
  const c2 = { ...content, enemies: { thug: sheet } };
  const st = testState(c2, { resources: { credits: 100 } });
  st.ship.hull = 1;
  const combat = startCombat('thug', c2, st);
  const res = combatTurn(fixedRandom(-2), st, c2, combat, { posts: { shoot: [st.pilotId] } });
  assert.equal(res.end, 'captured');
  assert.equal(st.captivity.captor, 'thugs');
  assert.ok(st.ship, 'the ship is not destroyed');
  assert.equal(st.ship.hull, 1);
  assert.equal(st.resources.credits, 50);
  assert.ok(!st.characters[st.pilotId].died);
});

// ---- mood ----
test('every 3 months mood drifts back toward 5, or toward a trait\'s own mood', () => {
  const { st, a, b } = couple();
  st.date.month = 1; st.date.week = 0;
  a.mood = 9; b.mood = 1;
  passTime(fixedRandom(), st, content, 4);
  assert.equal(a.mood, 9, 'not yet: month 2');
  passTime(fixedRandom(), st, content, 4);
  assert.equal(a.mood, 8); assert.equal(b.mood, 2);
  const mel = parseSheet('# Melancholic\nmood drifts to: 2\n\nx', 't.txt', 'trait').sheet;
  assert.equal(mel.moodTarget, 2);
  const c2 = { ...content, traits: { ...content.traits, melancholic: mel } };
  b.traits = ['melancholic']; b.mood = 5;
  passTime(fixedRandom(), st, c2, 12);
  assert.equal(b.mood, 4);
});
test('mood conditions: someone\'s mood, and the ship\'s mood', () => {
  const { st, a, b } = couple();
  b.mood = 2; a.mood = 8;
  assert.ok(evaluate(parseCondition('crew mood <= 3'), { state: st, bindings: {}, content }).ok);
  assert.ok(!evaluate(parseCondition('pilot mood <= 3'), { state: st, bindings: {}, content }).ok);
  assert.ok(evaluate(parseCondition('ship mood >= 5'), { state: st, bindings: {}, content }).ok);
});
test('low spirits make tests harder, high spirits easier', () => {
  const { st, a } = couple();
  a.mood = 1;
  assert.ok(rollCheck(fixedRandom(), st, content, { whoId: a.id, attribute: 'charm', difficulty: 3, action: 'any' }).modifiers.some((m) => m.value === -1 && /low spirits/.test(m.source)));
  a.mood = 10;
  assert.ok(rollCheck(fixedRandom(), st, content, { whoId: a.id, attribute: 'charm', difficulty: 3, action: 'any' }).modifiers.some((m) => m.value === 1 && /high spirits/.test(m.source)));
});
test('the miserable count as unhappy for mutinies, even without hating the captain', () => {
  const st = testState(content);
  st.characters[st.pilotId].traits = [];
  for (const id of st.crew) { st.characters[id].traits = []; st.characters[id].born = { year: st.date.year - 30, month: 1 }; }
  assert.equal(mutinyChance(st, content), 0);
  // two miserable adults aboard
  const extra = { ...st.characters[st.crew[0]], id: 'x2', name: 'Bo' };
  st.characters.x2 = extra; st.crew.push('x2');
  for (const id of st.crew) st.characters[id].mood = 1;
  assert.ok(mutinyChance(st, content) > 0);
});

test('no romance with anyone under 18, whatever an event says', async () => {
  const { parseEvent } = await import('../js/content/parse-event.js');
  const { chooseOption } = await import('../js/rules/events.js');
  const { st, a, b } = couple();
  b.born = { year: st.date.year - 17, month: 1 };
  const ev = parseEvent('# L\nplace: station\n\nx\n\n* Kiss\n  - romance {pilot} {crew}\n', 'station/l.txt').event;
  chooseOption(fixedRandom(), st, content, { event: ev, bindings: { crew: b.id } }, 0);
  assert.equal(a.bonds[b.id], undefined);
});
