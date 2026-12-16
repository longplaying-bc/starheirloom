import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseEvent } from '../js/content/parse-event.js';
import { previewOption } from '../js/rules/events.js';
import { testState, worldContent } from './helpers.js';

const T = (id, name, reactions = []) => ({ id, name, bonuses: [], clashes: [], likes: [], reactions, inheritable: true });
const traits = { ...worldContent.traits,
  gambler: T('gambler', 'Gambler', [{ tag: 'gamble', when: 'chosen', delta: 2 }, { tag: 'gamble', when: 'refused', delta: -2 }]),
  anarchist: T('anarchist', 'Anarchist', [{ tag: 'greed', when: 'chosen', delta: -2 }]),
  peacemaker: T('peacemaker', 'Peacemaker') };
const content = { ...worldContent, traits };
const SRC = `# M
place: station

x

* Walk on
  - everyone with trait Peacemaker mood +1
  success: ok

* Buy the dip
  tags: gamble, greed
  - credits -100
  - fuel +1 to 3
  - time +2 days
  random: up
    - credits +300
  random: down
    - credits +0

* Pay
  [test: Tech 3]
`;

function setup() {
  const st = testState(content);
  const pilot = st.characters[st.pilotId], kara = st.characters[st.crew[0]];
  pilot.name = 'Ana Vorn'; pilot.traits = ['gambler'];
  kara.traits = ['anarchist', 'peacemaker'];
  return { st, pilot, kara };
}

test('preview: what is certain, and who will like or hate it', () => {
  const { event, errors } = parseEvent(SRC.replace('* Pay\n  [test: Tech 3]\n', ''), 'station/m.txt');
  assert.deepEqual(errors, []);
  const { st } = setup();
  const buy = previewOption(st, content, event, {}, 1);
  assert.deepEqual(buy.costs, ['−100 credits', '+1 to 3 fuel', '2 days pass']);
  assert.deepEqual(buy.likes, ['Ana (Gambler)']);
  assert.deepEqual(buy.dislikes, ['Kara (Anarchist)']);
  const walk = previewOption(st, content, event, {}, 0);
  assert.deepEqual(walk.costs, []);
  assert.deepEqual(walk.likes, ['Kara (Peacemaker)']);
  assert.deepEqual(walk.dislikes, ['Ana (Gambler)'], 'walking away from a bet on offer');
  assert.equal(buy.likes.length + buy.dislikes.length + buy.costs.length > 0, true);
  // previewing changes nothing
  assert.equal(st.characters[st.pilotId].mood, 5);
});

test('preview: mixed feelings name only the traits that win', () => {
  const { event } = parseEvent(SRC.replace('* Pay\n  [test: Tech 3]\n', ''), 'station/m.txt');
  const { st, kara } = setup();
  kara.traits = ['peacemaker', 'gambler'];
  const walk = previewOption(st, content, event, {}, 0);
  assert.ok(walk.dislikes.includes('Kara (Gambler)'));
});

test('preview: a relation with the captain counts as liking or not', () => {
  const src = '# R\nplace: station\n\nx\n\n* Pick it\n  - relation {pilot} everyone with trait Peacemaker -1\n  success: ok\n';
  const { event } = parseEvent(src, 'station/r.txt');
  const { st } = setup();
  assert.deepEqual(previewOption(st, content, event, {}, 0).dislikes, ['Kara (Peacemaker)']);
});
