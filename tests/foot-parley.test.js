// Talking your way through a fight on foot.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startFight, footTurn, tidyFight, footStatus } from '../js/rules/foot.js';
import { parleyOptions, chooseParley, talkLine } from '../js/rules/parley.js';
import { startMutiny } from '../js/rules/mutiny.js';
import { parseSheet } from '../js/content/parse-sheet.js';
import { testState, testCharacter, worldContent, fixedRandom } from './helpers.js';

const TWO = 'person: Moe, life 6, damage 2\nperson: {leader}, life 3, damage 1\n';
function scene(options, { file = 'dockhands', people = TWO, crew = 2 } = {}) {
  const { sheet, errors } = parseSheet(`# ${file}\n${people}\nA.\n\n${options}\n`, `foes/${file}.txt`, 'foe'); assert.deepEqual(errors, []);
  const content = { ...worldContent, foes: { [file]: sheet } };
  const st = testState(content);
  while (st.crew.length < crew - 1) { const c = testCharacter({ id: `z${st.crew.length}`, name: `Bo${st.crew.length}` }); st.characters[c.id] = c; st.crew.push(c.id); }
  for (const id of [st.pilotId, ...st.crew]) Object.assign(st.characters[id], { traits: [], mood: 5, wounded: false, attributes: { piloting: 3, toughness: 3, tech: 3, charm: 3 } });
  const start = (roles = null) => startFight(fixedRandom(), st, content, { id: file, with: roles, bindings: { leader: st.crew[0], crew: st.crew[0] } });
  const pick = (c, i, ids = c.fighters.map((f) => f.id)) => { c.parley = { ids }; return chooseParley(fixedRandom(), st, content, c, i); };
  return { st, content, start, pick, cap: st.pilotId, mate: st.crew[0] };
}
test('getting through opens the options, and the fight waits', () => {
  const s = scene('* Pay\n  - credits -30\n  - end fight'); const c = s.start();
  const r = footTurn(fixedRandom(1), s.st, s.content, c, { posts: { interact: [s.cap] } });
  assert.equal(r.parley, true); assert.equal(c.fighters[0].life, 5);
  assert.deepEqual(parleyOptions(s.st, s.content, c, c.parley.ids)[0].costs, ['−30 credits', 'the fight ends']);
  assert.equal(s.pick(c, 0).end, 'deal'); assert.equal(c.fighters[0].life, 5);
});
test('back to the fight: the foes act', () => { const s = scene('* Pay\n  - end fight'); const c = s.start(); const r = s.pick(c, null); assert.equal(r.end, null); assert.equal(c.fighters[0].life, 2); });
test('enemy loses turn: nobody hits', () => { const s = scene('* Shout\n  - enemy loses turn'); const c = s.start(); s.pick(c, 0); assert.equal(c.fighters[0].life, 5); s.pick(c, null); assert.equal(c.fighters[0].life, 2); });
test('enemy damage changes every announced hit, never below 0', () => {
  const s = scene('* Beg\n  - enemy damage -1\n  - enemy loses turn'); const c = s.start(); s.pick(c, 0); assert.deepEqual(c.foes.map((f) => f.intent.value), [1, 0]);
});
test('enemy life hits the first one standing; the last one down is a victory', () => {
  const s = scene('* Kick\n  - enemy life -2\n\n* Again\n  - enemy life -9'); const c = s.start(); s.pick(c, 0); assert.deepEqual(c.foes.map((f) => f.life), [4, 3]);
  c.foes[0].life = 0; assert.equal(s.pick(c, 1).end, 'victory');
});
test('someone who leaves in the middle of it is out of the fight', () => {
  const s = scene('* {crew} walks out\n  - {crew} leaves'); const c = s.start(['crew', 'pilot']); for (const f of c.foes) f.intent.target = s.mate;
  const r = s.pick(c, 0, [s.mate]); assert.equal(r.end, null); assert.equal(c.fighters[0].life, 5);
  tidyFight(s.st, s.content, c); assert.deepEqual(c.posts.attack, [s.cap]); assert.ok(c.foes.every((f) => f.intent.target === s.cap));
});
test('if the last one standing leaves, the fight is lost', () => {
  const s = scene('* {crew} walks out\n  - {crew} leaves'); assert.equal(s.pick(s.start(['crew']), 0, [s.mate]).end, 'defeat');
});
test('the captain dies: it is over', () => { const s = scene('* Die\n  - {pilot} dies'); assert.equal(s.pick(s.start(), 0).end, 'over'); });
test('the captain is taken away: it is over', () => { const s = scene('* Yield\n  - {pilot} imprisoned by police'); assert.equal(s.pick(s.start(), 0).end, 'over'); });
test('someone who fell takes no part in the talking', () => {
  const s = scene('* {crew} sings\n  - end fight'); const c = s.start(); c.fighters[0].life = 0; tidyFight(s.st, s.content, c);
  assert.equal(parleyOptions(s.st, s.content, c, c.fighters.filter((f) => f.life).map((f) => f.id))[0].crew, s.mate);
});
test('names in what they say and in who they are', () => {
  const s = scene('* A\n  - end fight'); s.content.foes.dockhands.talk = '"{pilot}!"'; s.st.memories.mutiny = { about: s.mate }; const c = s.start(); c.parley = { ids: [s.cap] };
  assert.match(c.foes[1].name, /^Kara/); assert.ok(!talkLine(s.st, s.content, c).includes('{'));
});
function rebellion(options) {
  const s = scene(options, { file: 'mutineers', people: '', crew: 3 });
  s.st.characters[s.mate].relations[s.cap] = -5; s.st.characters[s.mate].mood = 1; s.st.characters[s.st.crew[1]].relations[s.cap] = 5;
  startMutiny(s.st, s.content); return { ...s, c: startFight(fixedRandom(), s.st, s.content, { id: 'mutineers', with: null, bindings: {} }) };
}
test('mutineers who leave or are forgiven end the fight', () => {
  for (const effect of ['mutineers leave', 'forgive mutineers']) {
    const s = rebellion(`* Enough\n  - ${effect}`); const r = s.pick(s.c, 0, [s.cap]);
    assert.equal(r.end, 'deal', effect); assert.equal(s.st.mutiny, null);
  }
});
test('an interaction in the middle does not close the mutiny', () => { const s = rebellion('* Shout\n  - enemy loses turn'); assert.equal(s.pick(s.c, 0, [s.cap]).end, null); assert.ok(s.st.mutiny); });
test('mutineers can be talked to even without a file', () => { const s = rebellion('* A\n  - end fight'); s.content.foes = {}; assert.equal(footStatus(s.st, s.content, s.c).interact.open, true); assert.equal(s.pick(s.c, 0, [s.cap]).end, 'deal'); });
test("losing the ship doesn't end a fight on foot", () => { const s = scene('* A\n  - enemy loses turn'); s.st.ship = null; assert.equal(s.pick(s.start(), 0).end, null); });
