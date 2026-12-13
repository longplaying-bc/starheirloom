import { test } from 'node:test';
import assert from 'node:assert/strict';
import { destroyShip, applyEffect } from '../js/rules/events.js';
import { parseSheet } from '../js/content/parse-sheet.js';
import { imprison } from '../js/rules/captivity.js';
import { fixedRandom, worldContent } from './helpers.js';
import { crewOf, none } from './mutiny-helpers.js';

const pod = { id: 'escape_pod', name: 'Escape Pod', slot: 'utility', effects: [], bonuses: [], risk: null, price: 150, escapePod: true };
const content = { ...none, parts: { ...worldContent.parts, escape_pod: pod } };
const withPod = () => { const st = crewOf(2, content); st.ship.slots.utility1 = { part: 'escape_pod', broken: false }; st.resources.credits = 300; return st; };

test('a part can be an escape pod', () => {
  const { sheet, errors } = parseSheet('# Escape Pod\nslot: utility\nescape pod: yes\nprice: 150\n\nA tin can with a parachute.', 'parts/escape-pod.txt', 'part');
  assert.deepEqual(errors, []);
  assert.equal(sheet.escapePod, true);
});
test('without a pod, everyone aboard goes down with the ship', () => {
  const st = crewOf(2, content);
  destroyShip(st, 'went down with the ship', fixedRandom(0), content);
  assert.ok(st.characters[st.pilotId].died);
  assert.equal(st.ship, null);
});
test('with a working pod, the captain alone survives in a battered little ship', () => {
  const st = withPod();
  const old = st.ship;
  const line = destroyShip(st, 'went down with the ship', fixedRandom(0), content);
  const pilot = st.characters[st.pilotId];
  assert.ok(!pilot.died);
  assert.ok(pilot.wounded);
  assert.ok(st.characters.a.died && st.characters.b.died);
  assert.notEqual(st.ship, old);
  assert.equal(st.ship.hull, 5);
  assert.ok(!Object.values(st.ship.slots).some((s) => s?.part === 'escape_pod'), 'the pod is used up');
  assert.deepEqual([st.resources.fuel, st.resources.supplies, st.resources.credits], [2, 4, 0]);
  assert.match(line, /escape pod/i);
  assert.ok(st.lifeLog.some((l) => /escape pod/i.test(l.text)));
});
test('a broken pod does not fire', () => {
  const st = withPod();
  st.ship.slots.utility1.broken = true;
  destroyShip(st, 'went down with the ship', fixedRandom(0), content);
  assert.ok(st.characters[st.pilotId].died);
});
test('a pod in the hold does not fire', () => {
  const st = crewOf(1, content); st.ship.hold.push('escape_pod');
  destroyShip(st, 'went down with the ship', fixedRandom(0), content);
  assert.ok(st.characters[st.pilotId].died);
});
test('hull 0 from an event fires the pod', () => {
  const st = withPod();
  const line = applyEffect(fixedRandom(0), st, content, { type: 'resource', resource: 'hull', delta: -99 }, {});
  assert.ok(!st.characters[st.pilotId].died);
  assert.match(line, /escape pod/i);
});
test('an imprisoned captain is not aboard: the pod does not matter, the captain lives', () => {
  const st = withPod();
  imprison(st, content, 'police');
  destroyShip(st, 'went down with the ship', fixedRandom(0), content);
  assert.ok(!st.characters[st.pilotId].died);
  assert.equal(st.ship, null);
});

import { fillText } from '../js/rules/events.js';
import { parseEvent } from '../js/content/parse-event.js';
import { relationOf } from '../js/rules/relations.js';
test('the escape is remembered, and so is who was left behind', () => {
  const st = withPod();
  st.characters.a.relations[st.pilotId] = 2; st.characters[st.pilotId].relations.a = 2;
  st.characters.b.relations[st.pilotId] = 7; st.characters[st.pilotId].relations.b = 7;
  st.characters.b.gender = 'woman';
  destroyShip(st, 'went down with the ship', fixedRandom(0), content);
  assert.ok(st.memories.escaped_in_pod);
  assert.equal(st.memories.left_crew_behind.about, 'b', 'the one closest to the captain');
  assert.deepEqual(st.memories.left_crew_behind.lost.sort(), ['a', 'b']);
  assert.equal(fillText('{lost} whispers. {lost:He} is cold.', st, {}), 'B whispers. She is cold.');
  assert.deepEqual(parseEvent('# G\nplace: travel\ncondition: remembers left_crew_behind\n\n{lost:he} waits.\n\n* Ok\n  - forget: left_crew_behind\n', 'g.txt').errors, []);
});
test('escaping alone with nobody else aboard leaves no one behind', () => {
  const st = crewOf(1, content); st.ship.slots.utility1 = { part: 'escape_pod', broken: false };
  st.crew = []; 
  destroyShip(st, 'went down with the ship', fixedRandom(0), content);
  assert.ok(st.memories.escaped_in_pod);
  assert.ok(!st.memories.left_crew_behind);
  assert.equal(fillText('{lost}', st, {}), 'someone');
});
