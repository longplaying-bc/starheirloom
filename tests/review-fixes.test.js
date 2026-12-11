// Regression tests for the final review findings of the living relationships branch.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { talk } from '../js/rules/interactions.js';
import { pickEvent, applyEffect } from '../js/rules/events.js';
import { parseCondition, evaluate } from '../js/content/conditions.js';
import { parseEffect } from '../js/content/effects.js';
import { loadContent } from '../js/content/loader.js';
import { contentWithEvents, testState, fixedRandom } from './helpers.js';

const lateNight = contentWithEvents({ 'late-night-talk.txt': readFileSync(new URL('../content/events/interactions/late-night-talk.txt', import.meta.url), 'utf8') });
const set = (st, a, b, v) => { st.characters[a].relations[b] = v; st.characters[b].relations[a] = v; };
function adultChildOfPilot(st) {
  const k = st.crew[0];
  st.characters[k].parents = [st.pilotId];
  st.characters[st.pilotId].children.push(k);
  return k;
}

test('I1: "crew is family" / "crew is not family" parse and check kinship with the captain', () => {
  assert.deepEqual(parseCondition('crew is family'), { type: 'family', negate: false });
  assert.deepEqual(parseCondition('crew is not family'), { type: 'family', negate: true });
  const st = testState(); const k = st.crew[0];
  assert.equal(evaluate(parseCondition('crew is not family'), { state: st, bindings: { crew: k } }).ok, true);
  adultChildOfPilot(st);
  assert.equal(evaluate(parseCondition('crew is not family'), { state: st, bindings: { crew: k } }).ok, false);
  assert.equal(evaluate(parseCondition('crew is family'), { state: st, bindings: { crew: k } }).ok, true);
});
test('I1: Late Night on the Bridge is never offered with your own child', () => {
  const st = testState(lateNight); const k = adultChildOfPilot(st);
  assert.equal(talk(fixedRandom(0, true), st, lateNight, k).event, null);
});
test('I1: Late Night on the Bridge is never offered when the captain is a child', () => {
  const st = testState(lateNight);
  st.characters[st.pilotId].born = { year: st.date.year - 11, month: 1 };
  assert.equal(talk(fixedRandom(0, true), st, lateNight, st.crew[0]).event, null);
});
test('I1: romance and marriage effects refuse relatives and children whatever the event says', () => {
  const st = testState(); const k = adultChildOfPilot(st);
  applyEffect(fixedRandom(0), st, {}, { type: 'romance', a: 'pilot', b: 'crew' }, { crew: k });
  applyEffect(fixedRandom(0), st, {}, { type: 'marry', a: 'pilot', b: 'crew' }, { crew: k });
  assert.equal(st.characters[k].bonds[st.pilotId], undefined);
  const st2 = testState(); const kid = st2.crew[0];
  st2.characters[kid].born = { year: st2.date.year - 12, month: 1 };
  applyEffect(fixedRandom(0), st2, {}, { type: 'romance', a: 'pilot', b: 'crew' }, { crew: kid });
  assert.equal(st2.characters[kid].bonds[st2.pilotId], undefined);
});
test('m1: an option "if:" naming {target} makes the game pick a target who fits', () => {
  const c = contentWithEvents({ 'cards.txt': '# Cards\nplace: crew\n\n{crew} deals.\n\n* Invite {target}\n  if: crew is friends with target\n  - credits +1\n\n* Alone\n  - credits +1\n' });
  const st = testState(c); const k = st.crew[0];
  for (const id of ['bo', 'cy']) { st.characters[id] = { ...st.characters[k], id, name: id, relations: {}, bonds: {}, children: [], parents: [] }; st.crew.push(id); }
  set(st, k, 'cy', 4);
  const picked = pickEvent(fixedRandom(0), st, c, 'crew', { crew: k });
  assert.equal(picked.bindings.target, 'cy');
});
test('m2: old attribute names in stat effects get the new name', () => {
  assert.match(parseEffect('{crew} vigor +1').error, /unknown attribute "vigor" — use toughness/);
  assert.match(parseEffect('{pilot} science -1').error, /use tech/);
});
test('m4: the verifier notes a promise that is made but never kept', async () => {
  const files = { 'events/x.txt': '# X\nplace: station\n\nT.\n\n* Ok\n  - promise: see_home within 3 months\n' };
  const index = { events: ['events/x.txt'], traits: [], parts: [], places: [], enemies: [], names: [] };
  const c = await loadContent(async (p) => files[p], index);
  assert.ok(c.warnings.some((w) => /promise "see_home" is made here but no event ever keeps it/.test(w.message)));
});
test('m5: a child who refuses never gets an adult refusal event', () => {
  const c = contentWithEvents({ 'not-now.txt': '# Not Now\nplace: busy\n\n{crew} is busy.\n\n* Ok\n  - {crew} mood +1\n' });
  const st = testState(c); const k = st.crew[0];
  st.characters[k].born = { year: st.date.year - 6, month: 1 };
  const r = talk(fixedRandom(0, false), st, c, k);
  assert.equal(r.event, null);
  assert.match(r.text, /waves you off/);
});
