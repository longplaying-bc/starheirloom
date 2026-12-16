import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseEvent } from '../js/content/parse-event.js';
import { parseCondition, evaluate } from '../js/content/conditions.js';
import { startEvent, visibleOptions, chooseOption, optionBindings } from '../js/rules/events.js';
import { contentWithEvents, testState, worldContent, fixedRandom } from './helpers.js';

const traits = {
  ...worldContent.traits,
  drunk: { id: 'drunk', name: 'Drunk', bonuses: [], clashes: [], likes: [], reactions: [], inheritable: false },
  klepto: { id: 'klepto', name: 'Klepto', bonuses: [], clashes: [], likes: [], reactions: [], inheritable: false },
  melancholic: { id: 'melancholic', name: 'Melancholic', bonuses: [], clashes: [], likes: [], reactions: [], inheritable: true },
};
const TEA = `# Tea
place: asteroids

Tea.

* Talk to {crew}
  - credits +0
* {crew} spikes the tea
  if: crew has trait Drunk
  - credits +1
* {crew} pockets a ration
  if: crew has trait Klepto
  - supplies +1
`;
function setup() {
  const content = contentWithEvents({ 'asteroids/tea.txt': TEA }, { ...worldContent, traits });
  const st = testState(content);
  st.characters[st.pilotId].traits = [];
  const kara = st.characters[st.crew[0]];
  kara.traits = [];
  const add = (id, name, tr) => { st.characters[id] = { ...kara, id, name, traits: tr, relations: {}, bonds: {} }; st.crew.push(id); return st.characters[id]; };
  return { content, st, kara, add };
}

test('an option that asks for a trait brings in whoever aboard has it', () => {
  const { content, st, kara, add } = setup();
  const bo = add('bo', 'Bo', ['drunk']);
  const cy = add('cy', 'Cy', ['klepto']);
  const picked = startEvent({ ...fixedRandom(), pick: () => kara }, st, content, 'tea');
  assert.equal(picked.bindings.crew, kara.id);
  assert.deepEqual(visibleOptions(picked.event, st, picked.bindings, content), [0, 1, 2]);
  assert.equal(optionBindings(picked.event, st, picked.bindings, content, 1).crew, bo.id);
  assert.equal(optionBindings(picked.event, st, picked.bindings, content, 2).crew, cy.id);
  const res = chooseOption(fixedRandom(), st, content, picked, 1);
  assert.equal(res.bindings.crew, bo.id);
});
test('no one with the trait aboard: the option is hidden', () => {
  const { content, st, kara } = setup();
  const picked = startEvent({ ...fixedRandom(), pick: () => kara }, st, content, 'tea');
  assert.deepEqual(visibleOptions(picked.event, st, picked.bindings, content), [0]);
});
test('a {crew} given by the place (the one clicked) is never swapped', () => {
  const { content, st, kara, add } = setup();
  add('bo', 'Bo', ['drunk']);
  const picked = startEvent(fixedRandom(), st, content, 'tea', { crew: kara.id });
  assert.deepEqual(visibleOptions(picked.event, st, picked.bindings, content), [0]);
});
test('"does not have trait"', () => {
  const { st, content } = setup();
  const pilot = st.characters[st.pilotId];
  const c = parseCondition('pilot does not have trait Melancholic');
  assert.equal(c.error, undefined);
  assert.ok(evaluate(c, { state: st, content }).ok);
  pilot.traits = ['melancholic'];
  assert.ok(!evaluate(c, { state: st, content }).ok);
});
test('random: outcomes can have an if:, and only fitting ones are drawn', () => {
  const SAD = '# S\nplace: asteroids\n\nx\n\n* Listen\n  random: Sad.\n    if: pilot does not have trait Melancholic\n    - {pilot} mood -1\n  random: Sad, but you understand.\n    if: pilot has trait Melancholic\n';
  const { event, errors } = parseEvent(SAD, 'asteroids/s.txt');
  assert.deepEqual(errors, []);
  assert.equal(event.options[0].random[0].showIf.length, 1);
  const { st, content } = setup();
  const pilot = st.characters[st.pilotId];
  pilot.traits = ['melancholic']; pilot.mood = 5;
  const res = chooseOption(fixedRandom(), st, content, { event, bindings: {} }, 0);
  assert.equal(res.text, 'Sad, but you understand.');
  assert.equal(pilot.mood, 5);
});

test('the captain counts too: a Drunk captain gets the option, even sailing alone', () => {
  const { content, st, kara } = setup();
  const pilot = st.characters[st.pilotId];
  pilot.traits = ['drunk'];
  const picked = startEvent({ ...fixedRandom(), pick: () => kara }, st, content, 'tea');
  assert.equal(optionBindings(picked.event, st, picked.bindings, content, 1).crew, pilot.id);
  assert.deepEqual(visibleOptions(picked.event, st, picked.bindings, content), [0, 1]);
  // alone: no crew aboard at all; the event still happens, with only the options that fit
  const SOLO = '# Solo\nplace: asteroids\n\nTea.\n\n* Drink it\n  - credits +0\n* {crew} spikes the tea\n  if: crew has trait Drunk\n  - credits +1\n';
  const c2 = contentWithEvents({ 'asteroids/solo.txt': SOLO }, { ...worldContent, traits });
  st.crew = [];
  const solo = startEvent(fixedRandom(), st, c2, 'solo');
  assert.ok(solo, 'the event can happen to a captain alone');
  assert.deepEqual(visibleOptions(solo.event, st, solo.bindings, c2), [0, 1]);
  assert.equal(chooseOption(fixedRandom(), st, c2, solo, 1).bindings.crew, pilot.id);
});
