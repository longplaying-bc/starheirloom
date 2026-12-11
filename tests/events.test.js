import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pickEvent, fillText, visibleOptions, chooseOption } from '../js/rules/events.js';
import { createRandom } from '../js/core/random.js';
import { contentWithEvents, testState, fixture, fixedRandom, worldContent } from './helpers.js';

const ex = { ...worldContent.traits, 'ex-smuggler': { id: 'ex-smuggler', name: 'Ex-Smuggler', bonuses: [], clashes: [], likes: [] },
  resentful: { id: 'resentful', name: 'Resentful', bonuses: [], clashes: [], likes: [] } };
const content = contentWithEvents({ 'old-debt.txt': fixture('old-debt.txt') }, { ...worldContent, traits: ex });

test('Old Debt only appears with an Ex-Smuggler or Gambler aboard', () => {
  assert.equal(pickEvent(createRandom(1), testState(content), content, 'station'), null);
  const picked = pickEvent(createRandom(1), testState(content, { traits: ['gambler'] }), content, 'station');
  assert.equal(picked.event.id, 'old-debt');
});
test('Old Debt does not appear on a planet', () => {
  assert.equal(pickEvent(createRandom(1), testState(content, { traits: ['gambler'] }), content, 'planet'), null);
});
test('{crew} becomes the name of whoever met the condition', () => {
  const st = testState(content, { traits: ['gambler'] });
  const { event, bindings } = pickEvent(createRandom(1), st, content, 'station');
  assert.equal(st.characters[bindings.crew].name, 'Kara');
  assert.match(fillText(event.text, st, bindings), /^A man.*\n"Kara, long time/);
});
test('paying the debt removes 300 credits and stores the memory', () => {
  const st = testState(content, { traits: ['gambler'], resources: { credits: 400 } });
  const picked = pickEvent(createRandom(1), st, content, 'station');
  const r = chooseOption(createRandom(1), st, content, picked, 0);
  assert.equal(st.resources.credits, 100);
  assert.ok(r.applied.includes('−300 credits'));
  assert.ok(r.applied.some((a) => /^Kara & \w+: relation \+2$/.test(a)));
  assert.ok('debt_paid' in st.memories);
  assert.equal(r.next, null);
});
test('failing the test leads to combat with the thug', () => {
  const st = testState(content, { traits: ['gambler'] });
  st.characters[st.pilotId].attributes.charm = 1;
  const picked = pickEvent(createRandom(1), st, content, 'station');
  const r = chooseOption(fixedRandom(-2), st, content, picked, 1, st.pilotId);
  assert.equal(r.check.success, false);
  assert.equal(r.text, 'He draws a gun.');
  assert.deepEqual(r.next, { type: 'combat', id: 'thug' });
});
test('gaining a trait applies to the bound crew member', () => {
  const st = testState(content, { traits: ['gambler'] });
  const picked = pickEvent(createRandom(1), st, content, 'station');
  chooseOption(createRandom(1), st, content, picked, 2);
  assert.ok(st.characters[picked.bindings.crew].traits.includes('resentful'));
});
test('options with if: are hidden when false', () => {
  const c = contentWithEvents({ 'x.txt': '# X\nplace: station\n\nT.\n\n* Rich\n  if: credits >= 1000\n  - credits -1\n\n* Poor\n  - credits +1\n' });
  const st = testState(c);
  const picked = pickEvent(createRandom(1), st, c, 'station');
  assert.deepEqual(visibleOptions(picked.event, st, picked.bindings), [1]);
});
test('unique events are not repeated', () => {
  const c = contentWithEvents({ 'x.txt': '# X\nplace: station\nunique: yes\n\nT.\n\n* Ok\n  - credits +1\n' });
  const st = testState(c);
  assert.ok(pickEvent(createRandom(1), st, c, 'station'));
  assert.equal(pickEvent(createRandom(1), st, c, 'station'), null);
});
test('an event needing {crew} is skipped when nobody is aboard', () => {
  const c = contentWithEvents({ 'x.txt': '# X\nplace: station\n\n{crew} waves.\n\n* Ok\n  - {crew} mood +1\n' });
  const st = testState(c); st.crew = [];
  assert.equal(pickEvent(createRandom(1), st, c, 'station'), null);
});
test('chronicle and death go to the life log', () => {
  const c = contentWithEvents({ 'x.txt': '# Duel\nplace: station\n\nT.\n\n* Fight\n  - {crew} dies\n  - chronicle: Lost a friend in a duel.\n' });
  const st = testState(c);
  const picked = pickEvent(createRandom(1), st, c, 'station');
  chooseOption(createRandom(1), st, c, picked, 0);
  assert.ok(st.characters[picked.bindings.crew].died);
  assert.deepEqual(st.lifeLog.map((l) => l.kind), ['death', 'chronicle']);
});
test('a clue effect reveals a clue', () => {
  const c = contentWithEvents({ 'x.txt': '# Map\nplace: clue\n\nT.\n\n* Take it\n  - clue\n' });
  const st = testState(c);
  const picked = pickEvent(createRandom(1), st, c, 'clue');
  const r = chooseOption(createRandom(1), st, c, picked, 0);
  assert.equal(st.world.clues.filter((x) => x.found).length, 1);
  assert.match(r.applied.join(' '), /Clue 1 of 3/);
});
const crewTalk = contentWithEvents({
  'cards.txt': '# Cards\nplace: crew\ncondition: crew has trait Gambler\n\n{crew} deals.\n\n* Play\n  - relation pilot crew +1\n',
  'anywhere.txt': '# Anywhere\nplace: any\n\nSomething.\n\n* Ok\n  - credits +1\n',
});
test('pickEvent with an initial crew only offers events that fit that person', () => {
  const st = testState(crewTalk, { traits: ['gambler'] });
  const kara = st.crew[0];
  assert.equal(pickEvent(createRandom(1), st, crewTalk, 'crew', { crew: kara }).event.id, 'cards');
  st.characters[kara].traits = [];
  assert.equal(pickEvent(createRandom(1), st, crewTalk, 'crew', { crew: kara }), null);
});
test('place: any never appears for the new contexts', () => {
  const st = testState(crewTalk);
  for (const ctx of ['crew', 'busy', 'theft', 'desertion', 'fight', 'romance']) assert.equal(pickEvent(createRandom(1), st, crewTalk, ctx, { crew: st.crew[0] }), null, ctx);
});
