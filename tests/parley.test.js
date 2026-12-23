import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startCombat, combatTurn, postStatus, tidyPosts } from '../js/rules/combat.js';
import { parleyOptions, chooseParley, talkBlock, talkLine } from '../js/rules/parley.js';
import { parseSheet } from '../js/content/parse-sheet.js';
import { testState, worldContent, fixedRandom } from './helpers.js';

const HEAD = '# Thug\nhull: 6\ndamage: 2\nintents: shoot\nreward: credits +150\ndefeat: death\n';
function thug(options, head = '') {
  const { sheet, errors } = parseSheet(`${HEAD}${head}\nA gun.\n\n${options}\n`, 'enemies/thug.txt', 'enemy');
  assert.deepEqual(errors, []);
  return sheet;
}
const trait = (id, name, extra = {}) => ({ id, name, bonuses: [], clashes: [], likes: [], reactions: [], ...extra });
// The captain talks (Charm 3); Kara is an Artist with Charm 1.
function scene(options, { head, credits = 200 } = {}) {
  const content = { ...worldContent, enemies: { thug: thug(options, head) },
    traits: { ...worldContent.traits, artist: trait('artist', 'Artist'), polite: trait('polite', 'Polite', { bonuses: [{ attribute: 'charm', value: 1, action: 'interact' }] }) } };
  const st = testState(content, { traits: ['artist'], resources: { credits, spares: 0 } });
  const cap = st.pilotId, mate = st.crew[0];
  Object.assign(st.characters[cap], { traits: [], attributes: { piloting: 3, toughness: 3, tech: 3, charm: 3 } });
  st.characters[mate].attributes = { piloting: 3, toughness: 3, tech: 3, charm: 1 };
  const c = startCombat('thug', content, st);
  const talk = (ids = [cap]) => { c.parley = { ids }; };
  const choose = (index, chances = false) => chooseParley(fixedRandom(0, chances), st, content, c, index);
  return { content, st, c, cap, mate, talk, choose, list: (ids = [cap]) => parleyOptions(st, content, c, ids) };
}
const BRIBE = '* Offer him a bribe\n  result: {crew} pays. He leaves.\n  - credits -100\n  - end fight';

test('the bribe ends the fight', () => {
  const s = scene(BRIBE); s.talk(); const hull = s.st.ship.hull;
  assert.deepEqual(s.list()[0].costs, ['−100 credits', 'the fight ends']);
  const r = s.choose(0);
  assert.equal(r.end, 'deal');
  assert.match(r.text, /pays\. He leaves\./);
  assert.ok(!r.text.includes('{crew}'));
  assert.equal(s.st.resources.credits, 100);
  assert.equal(s.st.ship.hull, hull);
  assert.equal(s.c.parley, null);
});
test("you can't promise what you don't have", () => {
  const s = scene(BRIBE, { credits: 50 }); s.talk();
  assert.equal(s.list()[0].open, false);
  assert.equal(s.list()[0].reason, "You don't have 100 credits.");
  assert.throws(() => s.choose(0), /don't have 100 credits/);
  assert.equal(s.st.resources.credits, 50);
});
test('several costs of the same thing add up', () => {
  const s = scene('* Pay twice\n  - credits -60\n  - credits -60\n  - end fight', { credits: 100 });
  assert.equal(s.list()[0].reason, "You don't have 120 credits.");
});
test('an enemy that loses its turn keeps its charge', () => {
  const s = scene('* Insult his ship\n  - enemy loses turn'); s.talk(); const hull = s.st.ship.hull;
  s.c.charged = true;
  assert.deepEqual(s.list()[0].costs, ['they lose this turn']);
  const r = s.choose(0);
  assert.equal(r.end, null);
  assert.equal(s.st.ship.hull, hull);
  assert.deepEqual(s.c.intent, { type: 'shoot', value: 4 });
  assert.equal(s.c.turn, 1);
  assert.equal(s.c.loseTurn, false);
});
test('enemy damage changes what it announced, for the rest of the fight', () => {
  const s = scene('* Mock\n  - enemy damage +1\n\n* Soothe\n  - enemy damage -9'); s.talk(); const hull = s.st.ship.hull;
  s.choose(0);
  assert.equal(s.st.ship.hull, hull - 3);
  assert.equal(s.c.intent.value, 3);
  s.talk(); s.choose(1);
  assert.equal(s.st.ship.hull, hull - 3);
  assert.equal(s.c.intent.value, 0);
});
test('shields can change too', () => {
  const s = scene('* Jam\n  - enemy shield -3\n  - shield +9'); s.talk();
  s.choose(0);
  assert.equal(s.c.shield, 0);
  assert.equal(s.c.shipShield, 0, 'raised to the limit (2), then hit for 2');
  assert.equal(s.st.ship.hull, s.st.ship.hullMax);
});
test('talking them into the void is a victory', () => {
  const s = scene('* Overload\n  - enemy hull -9'); s.talk(); const credits = s.st.resources.credits;
  const r = s.choose(0);
  assert.equal(r.end, 'victory');
  assert.equal(s.st.resources.credits, credits + 150);
});
test('the right person has to be on Interact', () => {
  const s = scene('* {crew} sings\n  if: crew has trait Artist\n  result: {crew} sings.\n  - end fight\n\n* Wave\n  result: {crew} waves.\n  - enemy loses turn');
  assert.deepEqual(s.list([s.cap]).map((o) => o.index), [1]);
  const both = s.list([s.cap, s.mate]);
  assert.deepEqual(both.map((o) => [o.index, o.crew]), [[0, s.mate], [1, s.cap]]);
  assert.equal(both[0].text, 'Kara sings');
  s.talk([s.cap, s.mate]);
  assert.equal(s.choose(0).text, 'Kara sings.');
});
test('with the wrong person talking, nobody rolls and the enemy acts', () => {
  const s = scene('* {crew} sings\n  if: crew has trait Artist\n  - end fight'); const hull = s.st.ship.hull;
  assert.equal(postStatus(s.st, s.content, s.c).interact.open, true);
  const r = combatTurn(fixedRandom(2), s.st, s.content, s.c, { posts: { interact: [s.cap] } });
  assert.equal(r.parley, false);
  assert.deepEqual(r.results[0].lines, ['No one there has anything to say.']);
  assert.equal(s.st.ship.hull, hull - 2);
});
test('each interaction works once', () => {
  const s = scene('* Wave\n  - enemy loses turn'); s.talk(); s.choose(0);
  assert.deepEqual(s.list(), []);
  assert.equal(postStatus(s.st, s.content, s.c).interact.reason, 'There is nothing left to say.');
  s.talk(); assert.throws(() => s.choose(0));
});
test('back to the fight uses nothing', () => {
  const s = scene(BRIBE); s.talk(); const hull = s.st.ship.hull;
  const r = s.choose(null);
  assert.equal(r.end, null);
  assert.equal(s.st.ship.hull, hull - 2);
  assert.equal(s.list().length, 1);
  assert.equal(s.c.parley, null);
});
test('random outcomes stay a surprise', () => {
  const s = scene('* Ask\n  random: He laughs.\n    - end fight'); s.talk();
  assert.equal(s.list()[0].surprise, true);
  assert.deepEqual(s.list()[0].costs, []);
  assert.equal(s.choose(0).end, 'deal');
});
test('a combat effect can happen by chance', () => {
  const make = () => { const s = scene('* Plead\n  - 50% chance: end fight'); s.talk(); return s; };
  assert.equal(make().choose(0, true).end, 'deal');
  assert.equal(make().choose(0, false).end, null);
  assert.equal(make().list()[0].surprise, true);
});
test('someone who leaves is off the posts', () => {
  const s = scene('* Trade\n  if: crew has trait Artist\n  - {crew} leaves\n  - enemy loses turn'); s.talk([s.mate]);
  s.c.posts.shoot = [s.cap, s.mate];
  s.choose(0); tidyPosts(s.st, s.content, s.c);
  assert.deepEqual(s.c.posts.shoot, [s.cap]);
});
test('the captain dying or being taken ends the fight', () => {
  for (const effect of ['{pilot} dies', '{pilot} imprisoned by police', 'hull -99']) {
    const s = scene(`* Surrender\n  - ${effect}`); s.talk();
    assert.equal(s.choose(0).end, 'over', effect);
  }
});
test('a truce when nobody wrote options', () => {
  const s = scene('', { head: 'negotiable: yes\n' }); s.talk();
  assert.equal(postStatus(s.st, s.content, s.c).interact.difficulty, 5);
  assert.equal(s.list()[0].text, 'Negotiate a truce');
  assert.equal(s.choose(0).end, 'deal');
  const no = scene('');
  assert.equal(postStatus(no.st, no.content, no.c).interact.open, false);
  no.st.characters[no.mate].traits = ['polite'];
  assert.equal(postStatus(no.st, no.content, no.c).interact.open, true);
});
test('difficulty: the file, or 4 with written options', () => {
  const of = (s) => postStatus(s.st, s.content, s.c).interact.difficulty;
  assert.equal(of(scene(BRIBE)), 4);
  assert.equal(of(scene(BRIBE, { head: 'interact: 2\n' })), 2);
});
test('an interaction can lead to an event', () => {
  const s = scene('* Follow him\n  → event: his-lair'); s.talk();
  const r = s.choose(0);
  assert.equal(r.end, 'deal');
  assert.deepEqual(r.next, { type: 'event', id: 'his-lair' });
  assert.equal(r.bindings.crew, s.cap);
});

// Found in review.
const SONG = '* {crew} sings\n  if: crew has trait Artist\n  - end fight\n\n* Pay\n  - credits -100\n  - end fight';
test('the Interact post knows when nobody on it has something to say', () => {
  const s = scene('* {crew} sings\n  if: crew has trait Artist\n  - end fight');
  assert.equal(talkBlock(s.st, s.content, s.c, [s.cap]), 'No one there has anything to say.');
  assert.equal(talkBlock(s.st, s.content, s.c, [s.cap, s.mate]), null);
});
test('Interact is closed when nothing left can be paid for', () => {
  const s = scene(BRIBE, { credits: 50 });
  assert.equal(postStatus(s.st, s.content, s.c).interact.open, false);
  assert.equal(postStatus(s.st, s.content, s.c).interact.reason, "You don't have 100 credits.");
  const mixed = scene(SONG, { credits: 50 });
  assert.equal(postStatus(mixed.st, mixed.content, mixed.c).interact.open, true);
  assert.equal(talkBlock(mixed.st, mixed.content, mixed.c, [mixed.cap]), "You don't have 100 credits.");
  const r = combatTurn(fixedRandom(2), mixed.st, mixed.content, mixed.c, { posts: { interact: [mixed.cap] } });
  assert.equal(r.parley, false);
});
test('a shield part broken by an interaction lowers the shield before the shot', () => {
  const s = scene('* Overload\n  - break random part');
  s.content.parts = { ...s.content.parts, ward: { id: 'ward', name: 'Ward', slot: 'shield', effects: [{ field: 'shield', value: 2 }], bonuses: [] } };
  s.st.ship.slots = { weapon1: null, weapon2: null, engine: null, shield: { part: 'ward', broken: false }, utility1: null, utility2: null };
  s.c.shipShield = 4; s.c.damageBonus = 1; s.c.intent = { type: 'shoot', value: 3 }; s.talk();
  s.choose(0);
  assert.equal(s.st.ship.hull, s.st.ship.hullMax - 1);
});
test('losing the ship ends the fight even with an escape pod', () => {
  const s = scene('* Ram it\n  - hull -99');
  s.content.parts = { ...s.content.parts, pod: { id: 'pod', name: 'Escape Pod', slot: 'utility', effects: [], bonuses: [], escapePod: true } };
  s.st.ship.slots.utility2 = { part: 'pod', broken: false }; s.talk();
  const r = s.choose(0);
  assert.ok(s.st.ship, 'the pod gave the captain a small ship');
  assert.equal(r.end, 'over');
  assert.deepEqual(r.lines, []);
});
test('an interaction already used is not refused again', () => {
  const s = scene('* {crew} sings\n  if: crew has trait Artist\n  tags: beauty\n  - enemy loses turn\n\n* Flash the lights\n  - enemy loses turn');
  s.content.traits.artist.reactions = [{ tag: 'beauty', when: 'refused', delta: -2 }];
  const mood = s.st.characters[s.mate].mood;
  s.talk([s.mate]); s.choose(0); s.talk([s.mate]);
  assert.deepEqual(s.list([s.mate])[0].dislikes, []);
  s.choose(1);
  assert.equal(s.st.characters[s.mate].mood, mood);
});

test('what they say can use names', () => {
  const s = scene(`talk: "{pilot}? And {crew}!"\n\n${BRIBE}`); s.talk([s.mate]);
  s.st.characters[s.cap].name = 'Ada Vorn'; s.st.characters[s.cap].nickname = '';
  assert.equal(talkLine(s.st, s.content, s.c), '"Ada? And Kara!"');
});
