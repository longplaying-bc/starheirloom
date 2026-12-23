// How a fight ends is written in the event that started it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chooseOption } from '../js/rules/events.js';
import { startCombat } from '../js/rules/combat.js';
import { startMutiny } from '../js/rules/mutiny.js';
import { storyOf, beginFight, concludeFight } from '../js/rules/endings.js';
import { testState, worldContent, contentWithEvents, fixedRandom } from './helpers.js';

const thug = { id: 'thug', name: 'Thug', hull: 4, damage: 1, shield: 0, intents: ['shoot'], reward: [], negotiable: false, defeat: { type: 'death' }, interact: null, distance: 1, talk: '', options: [], refs: [] };
const base = { ...worldContent, enemies: { thug } };
const ALL = `* Fight for it
  - → combat: Thug
  victory: {crew} takes the spike.
    - clue
    - credits +50
  defeat: She laughs.
    - credits -10
  escape: You run.
  truce: You share.
    - {crew} mood +1`;
function scene(option = ALL, place = 'station') {
  const content = contentWithEvents({ 'the-rival.txt': `# The Rival\nplace: ${place}\n\nT.\n\n${option}\n\n* No\n  - credits +1\n` }, base);
  const st = testState(content, { resources: { credits: 100 } });
  const event = content.events['the-rival'];
  const choose = () => chooseOption(fixedRandom(), st, content, { event, bindings: { crew: st.crew[0] } }, 0);
  const begin = (r) => beginFight(fixedRandom(), st, content, r.next, storyOf(event, 0, r.bindings));
  const end = (combat, how, told) => concludeFight(fixedRandom(), st, content, combat, how, told);
  return { content, st, event, choose, begin, end, clues: () => st.world.clues.filter((c) => c.found).length, credits: () => st.resources.credits };
}

test('the rival drops the spike only if you win', () => {
  const s = scene(); const r = s.choose();
  assert.deepEqual(r.next, { type: 'combat', id: 'thug' });
  assert.equal(s.clues(), 0);
  const { combat } = s.begin(r);
  s.end(combat, 'escaped');
  assert.equal(s.clues(), 0);
  const t = scene(); const c = t.begin(t.choose()).combat;
  const e = t.end(c, 'victory');
  assert.equal(e.text, 'Kara takes the spike.');
  assert.equal(t.clues(), 1);
  assert.equal(t.credits(), 150);
  assert.equal(e.applied.length, 2);
});
test('each way a fight ends has its ending', () => {
  for (const [how, text, credits] of [['escaped', 'You run.', 100], ['deal', 'You share.', 100], ['defeat', 'She laughs.', 90], ['captured', 'She laughs.', 90], ['over', '', 100]]) {
    const s = scene(); const e = s.end(s.begin(s.choose()).combat, how);
    assert.equal(e.text, text, how); assert.equal(s.credits(), credits, how);
  }
});
test('an ending happens only once', () => {
  const s = scene(); const { combat } = s.begin(s.choose());
  s.end(combat, 'victory'); const again = s.end(combat, 'victory');
  assert.equal(s.credits(), 150); assert.equal(again.text, '');
});
test('no ending written, or a fight saved before endings existed', () => {
  const s = scene('* Fight\n  - → combat: Thug');
  assert.deepEqual(s.end(s.begin(s.choose()).combat, 'victory'), { text: '', applied: [], next: null, bindings: { crew: s.st.crew[0] } });
  assert.deepEqual(s.end(startCombat('thug', s.content, s.st), 'victory'), { text: '', applied: [], next: null, bindings: {} });
});
test('the event changed or vanished while the fight was saved', () => {
  const s = scene(); const { combat } = s.begin(s.choose());
  const saved = JSON.parse(JSON.stringify(combat));
  s.event.options.reverse();
  assert.equal(s.end(saved, 'victory').text, '');
  assert.equal(s.credits(), 100);
  const t = scene(); const c = t.begin(t.choose()).combat; delete t.content.events['the-rival'];
  assert.equal(t.end(c, 'victory').text, '');
});
test('a dead captain gets no ending', () => {
  const s = scene(); const { combat } = s.begin(s.choose());
  s.st.characters[s.st.pilotId].died = { year: 3100, month: 1, cause: 'x' };
  assert.equal(s.end(combat, 'defeat').text, ''); assert.equal(s.credits(), 100);
});
test("an interaction's event comes before the ending's", () => {
  const s = scene('* Fight\n  - → combat: Thug\n  truce: Fine. → event: the-rival'); const { combat } = s.begin(s.choose());
  const mine = { type: 'event', id: 'other' };
  assert.deepEqual(s.end(JSON.parse(JSON.stringify(combat)), 'deal', { next: mine, bindings: { crew: 'z' } }).next, mine);
  assert.deepEqual(s.end(combat, 'deal').next, { type: 'event', id: 'the-rival' });
});

const mutiny = (option, phase) => {
  const s = scene(option, 'mutiny'); const mate = s.st.characters[s.st.crew[0]];
  mate.relations[s.st.pilotId] = -5; mate.mood = 1;
  startMutiny(s.st, s.content); if (phase) s.st.mutiny.phase = phase;
  assert.deepEqual(s.st.mutiny.mutineers, [mate.id]);
  return s;
};
test('a mutiny waits for its fight, then closes', () => {
  const s = mutiny('* Fight\n  - → combat: Thug\n  victory: Done.');
  const r = s.choose(); assert.ok(s.st.mutiny, 'still going on');
  const { combat } = s.begin(r); assert.ok(s.st.mutiny);
  s.end(combat, 'victory');
  assert.equal(s.st.mutiny, null); assert.equal(s.st.crew.length, 1);
});
test('after a retake with a silent ending the mutineers are thrown off', () => {
  const s = mutiny('* Fight\n  - → combat: Thug', 'retake'); const e = s.end(s.begin(s.choose()).combat, 'victory');
  assert.equal(s.st.mutiny, null); assert.equal(s.st.crew.length, 0);
  assert.deepEqual(e.applied, ['The mutineers are thrown off the ship']);
});
test('an ending that opens another event leaves the mutiny to it', () => {
  const s = mutiny('* Fight\n  - → combat: Thug\n  victory: On. → event: the-rival');
  s.end(s.begin(s.choose()).combat, 'victory'); assert.ok(s.st.mutiny);
});
test("a fight that can't start doesn't leave a mutiny hanging", () => {
  for (const spoil of [(s) => { s.st.ship = null; }, (s) => { delete s.content.enemies.thug; }]) {
    const s = mutiny('* Fight\n  - → combat: Thug\n  victory: Done.'); s.content.enemies = { ...s.content.enemies };
    const r = s.choose(); spoil(s); const b = s.begin(r);
    assert.equal(b.combat, undefined); assert.equal(b.ending.text, ''); assert.equal(s.st.mutiny, null);
  }
});
test("the ending's {crew} is the event's, not whoever talked", () => {
  const s = scene(); const { combat } = s.begin(s.choose());
  const e = s.end(combat, 'victory', { bindings: { crew: s.st.pilotId } });
  assert.equal(e.text, 'Kara takes the spike.');
});
test('an event starts a fight on foot, and wins it if nobody is there', () => {
  const s = scene('* Fight\n  - → fight: Moe, with {crew}\n  victory: Won.\n    - credits +5\n  defeat: Lost.');
  s.content.foes = { moe: { id: 'moe', name: 'Moe', people: [{ name: 'Moe', life: 3, damage: 1 }], moves: ['hit'], distance: 1, options: [] } };
  const { combat } = s.begin(s.choose());
  assert.equal(combat.foot, true); assert.deepEqual(combat.fighters.map((f) => f.id), [s.st.crew[0]]);
  assert.equal(s.end(combat, 'victory').text, 'Won.');
  const t = scene('* Fight\n  - → fight: mutineers\n  victory: Nobody there.\n  defeat: Lost.');
  assert.equal(t.begin(t.choose()).ending.text, 'Nobody there.');
  const u = scene('* Fight\n  - → fight: Gone\n  victory: Won.\n  defeat: Lost.');
  assert.equal(u.begin(u.choose()).ending.text, '');
});
