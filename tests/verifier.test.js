import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadContent } from '../js/content/loader.js';
import { buildIndex } from '../tools/build-index.js';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

// Builds an in-memory content folder: { 'traits/gambler.txt': '...' }
function fakeFiles(files) {
  const index = { events: [], traits: [], parts: [], places: [], enemies: [], foes: [], names: [] };
  for (const path of Object.keys(files)) index[path.split('/')[0]].push(path);
  const readFile = async (path) => files[path];
  return [readFile, index];
}
const OK_EVENT = (cond = '', body = '  - credits +1') => `# X\nplace: station\n${cond}\nT.\n\n* Ok\n${body}\n`;

test('a misspelled trait suggests the right name', async () => {
  const c = await loadContent(...fakeFiles({
    'traits/gambler.txt': '# Gambler\n',
    'events/x.txt': OK_EVENT('condition: crew has trait Gamblr\n') }));
  assert.equal(c.errors.length, 1);
  assert.equal(c.errors[0].file, 'events/x.txt');
  assert.equal(c.errors[0].line, 3);
  assert.match(c.errors[0].message, /trait "gamblr" doesn't exist — did you mean "Gambler"\?/i);
});
test('an event with errors is left out of the game', async () => {
  const c = await loadContent(...fakeFiles({ 'events/x.txt': OK_EVENT('condition: crew has trait Nope\n') }));
  assert.equal(c.events.x, undefined);
});
test('a correct event is loaded', async () => {
  const c = await loadContent(...fakeFiles({ 'events/x.txt': OK_EVENT() }));
  assert.deepEqual(c.errors, []);
  assert.ok(c.events.x);
});
test('combat against a missing enemy is an error', async () => {
  const c = await loadContent(...fakeFiles({ 'events/x.txt': OK_EVENT('', '  - → combat: ghost') }));
  assert.match(c.errors[0].message, /enemy "ghost" doesn't exist/);
});
test('jump to a missing event is an error', async () => {
  const c = await loadContent(...fakeFiles({ 'events/x.txt': OK_EVENT('', '  - → event: nowhere') }));
  assert.match(c.errors[0].message, /event "nowhere" doesn't exist/);
});
test('gain part that does not exist is an error', async () => {
  const c = await loadContent(...fakeFiles({ 'events/x.txt': OK_EVENT('', '  - gain part Laser') }));
  assert.match(c.errors[0].message, /part "laser" doesn't exist/);
});
test('a memory checked but never remembered is a warning', async () => {
  const c = await loadContent(...fakeFiles({ 'events/x.txt': OK_EVENT('condition: remembers ghost_debt\n') }));
  assert.deepEqual(c.errors, []);
  assert.match(c.warnings[0].message, /ghost_debt/);
});
test('sheets and names are loaded', async () => {
  const c = await loadContent(...fakeFiles({
    'traits/gambler.txt': '# Gambler\n', 'parts/cannon.txt': '# Old Cannon\nslot: weapon\neffect: damage 2\n',
    'places/station.txt': '# Station\nactions: trade\nnames: A, B\n', 'enemies/thug.txt': '# Thug\nhull: 5\n',
    'names/people.txt': 'Ada\nBo\n', 'names/ships.txt': 'Mule\n' }));
  assert.deepEqual(c.errors, []);
  assert.ok(c.traits.gambler && c.parts.old_cannon && c.places.station && c.enemies.thug);
  assert.deepEqual(c.names, { men: [], women: [], neutral: ['Ada', 'Bo'], people: ['Ada', 'Bo'], ships: ['Mule'], surnames: [], nicknames: [] });
});
test('a trait in a sheet clash list that does not exist is an error', async () => {
  const c = await loadContent(...fakeFiles({ 'traits/a.txt': '# A\nclashes: Cowerd\n', 'traits/coward.txt': '# Coward\n' }));
  assert.match(c.errors[0].message, /did you mean "Coward"/);
});
test('buildIndex lists .txt files by folder', () => {
  const root = mkdtempSync(join(tmpdir(), 'heirs-'));
  mkdirSync(join(root, 'events', 'travel'), { recursive: true });
  mkdirSync(join(root, 'traits'));
  writeFileSync(join(root, 'events', 'travel', 'a.txt'), '# A');
  writeFileSync(join(root, 'traits', 'b.txt'), '# B');
  writeFileSync(join(root, 'traits', 'notes.md'), 'x');
  const idx = buildIndex(root);
  assert.deepEqual(idx.events, ['events/travel/a.txt']);
  assert.deepEqual(idx.traits, ['traits/b.txt']);
  assert.deepEqual(idx.parts, []);
});

test('review M1: two events with the same file name are an error', async () => {
  const c = await loadContent(...fakeFiles({ 'events/station/ambush.txt': OK_EVENT(), 'events/travel/ambush.txt': OK_EVENT() }));
  assert.match(c.errors[0].message, /another event file is also called "ambush"/);
});
test('review M4: {crew} in an enemy reward is an error', async () => {
  const c = await loadContent(...fakeFiles({ 'enemies/thug.txt': '# Thug\nreward: credits +5, relation {pilot} {crew} +1\n' }));
  assert.match(c.errors[0].message, /rewards can't use \{crew\}/);
});
test('verifier warns when a promise is kept or checked but never made', async () => {
  const c = await loadContent(...fakeFiles({ 'events/x.txt': OK_EVENT('condition: promised see_homeworld\n', '  - keep promise: see_homeworld') }));
  assert.deepEqual(c.errors, []);
  assert.ok(c.warnings.some((w) => /promise "see_homeworld" is kept or checked here but no event ever makes it/.test(w.message)));
});

const EV = (place, extra, body) => `# X\nplace: ${place}\n${extra}\nT.\n\n* Ok\n${body}\n`;
test('imprisoned by someone with no prison events for them is a note', async () => {
  const c = await loadContent(...fakeFiles({
    'events/a.txt': EV('station', '', '  - {pilot} imprisoned by bandits'),
    'events/p.txt': EV('prison', 'condition: captor is police\n', '  - {pilot} freed') }));
  assert.deepEqual(c.errors, []);
  assert.ok(c.warnings.some((w) => w.file === 'events/a.txt' && /no prison events for bandits yet/.test(w.message)));
  const ok = await loadContent(...fakeFiles({
    'events/a.txt': EV('station', '', '  - {pilot} imprisoned by police'),
    'events/p.txt': EV('prison', 'condition: captor is police\n', '  - {pilot} freed') }));
  assert.ok(!ok.warnings.some((w) => /no prison events/.test(w.message)));
});
test('a mutiny option that never ends the mutiny is a note', async () => {
  const c = await loadContent(...fakeFiles({
    'events/m.txt': `# M\nplace: mutiny\n\nT.\n\n* Talk  [test: Charm 3]\n  success: Fine.\n    - forgive mutineers\n  failure: Bad.\n    - relation crew pilot -1\n\n* Fight\n  - mutineers die\n` }));
  const notes = c.warnings.filter((w) => /doesn't end the mutiny/.test(w.message));
  assert.equal(notes.length, 1);
  assert.equal(notes[0].line, 6);
});
test('freed outside a prison event is a note', async () => {
  const c = await loadContent(...fakeFiles({ 'events/a.txt': EV('station', '', '  - {pilot} freed') }));
  assert.ok(c.warnings.some((w) => /only works in prison events/.test(w.message)));
});

test("names in an enemy's options are checked", async () => {
  const c = await loadContent(...fakeFiles({
    'traits/gambler.txt': '# Gambler\n',
    'events/thug.txt': OK_EVENT('condition: remembers thug_talked\n'),
    'events/chained/thug/later.txt': '# Later\nplace: chained\n\nT.\n\n* Ok\n  - credits +1\n',
    'enemies/thug.txt': '# Thug\nhull: 4\n\nA gun.\n\n* Talk\n  if: crew has trait Gamblr\n  - remember: thug_talked\n  → event: later\n' }));
  assert.deepEqual(c.errors.map((e) => [e.file, e.line]), [['enemies/thug.txt', 7]]);
  assert.match(c.errors[0].message, /did you mean "Gambler"/);
  assert.ok(c.events.thug, 'an event with the same name is not disabled');
  assert.deepEqual(c.warnings, []);
});

const FOE = '# Dockhands\nperson: Moe, life 5, damage 2\n';
const fight = (place, option) => `# X\nplace: ${place}\n\nT.\n\n${option}\n`;
test('fights name foes that exist', async () => {
  const c = await loadContent(...fakeFiles({ 'foes/dockhands.txt': FOE, 'events/x.txt': fight('station', '* A\n  - → fight: Dockhand\n  victory: A.\n  defeat: B.') }));
  assert.equal(c.errors[0].line, 7);
  assert.match(c.errors[0].message, /"dockhand" doesn't exist.*did you mean "Dockhands"/);
});
test('a fight on foot should say how it ends; a ship fight may stay silent', async () => {
  const c = await loadContent(...fakeFiles({ 'foes/dockhands.txt': FOE, 'enemies/thug.txt': '# Thug\nhull: 5\n',
    'events/x.txt': fight('station', '* A\n  - → fight: Dockhands\n  victory: A.'), 'events/y.txt': fight('station', '* A\n  - → combat: Thug') }));
  assert.deepEqual(c.errors, []);
  assert.deepEqual(c.warnings.map((w) => [w.file, w.line]), [['events/x.txt', 6]]);
  assert.match(c.warnings[0].message, /defeat:/);
});
test('mutineers can be fought without a file, but only in a mutiny', async () => {
  const both = '* A\n  - → fight: mutineers\n  victory: A.\n    - mutineers leave\n  defeat: B.\n    - {pilot} dies';
  const c = await loadContent(...fakeFiles({ 'events/x.txt': fight('station', both), 'events/y.txt': fight('mutiny', both) }));
  assert.deepEqual(c.errors, []);
  assert.deepEqual(c.warnings.map((w) => w.file), ['events/x.txt']);
  assert.match(c.warnings[0].message, /mutiny or retake/);
});
test('a mutiny fight whose endings leave the mutiny open is a note', async () => {
  const c = await loadContent(...fakeFiles({ 'events/y.txt': fight('mutiny', '* A\n  - → fight: mutineers\n  victory: A.\n    - mutineers leave\n  defeat: B.') }));
  assert.match(c.warnings[0].message, /doesn't end the mutiny/);
});
test("names in a foe's options and in endings are checked", async () => {
  const c = await loadContent(...fakeFiles({ 'foes/dockhands.txt': `${FOE}\n* Talk\n  if: crew has trait Gamblr\n  - end fight\n`, 'traits/gambler.txt': '# Gambler\n',
    'events/x.txt': fight('station', '* A\n  - → fight: Dockhands\n  victory: A.\n    - {crew} gains trait "Gamblr"\n  defeat: B.') }));
  assert.deepEqual(c.errors.map((e) => [e.file, e.line]), [['events/x.txt', 9], ['foes/dockhands.txt', 5]]);
});
