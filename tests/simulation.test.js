// Plays many dynasties with random choices to make sure nothing crashes or gets stuck.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { loadContent } from '../js/content/loader.js';
import { buildIndex, contentRoot } from '../tools/build-index.js';
import { createRandom } from '../js/core/random.js';
import { newDynasty } from '../js/rules/world.js';
import { visibleOptions, chooseOption, startEvent, pickEvent, testers } from '../js/rules/events.js';
import { startCombat, combatTurn, postStatus, POSTS } from '../js/rules/combat.js';
import { parleyOptions, chooseParley } from '../js/rules/parley.js';
import { destinations, travel, placeActions, doAction, inTrouble, defaultRescue } from '../js/rules/travel.js';
import { lifeOver, possibleHeirs, passInheritance, endDynasty } from '../js/rules/inheritance.js';
import { aboard } from '../js/rules/characters.js';
import { nextHappening } from '../js/rules/happenings.js';
import { prisonWeek } from '../js/rules/captivity.js';
import { startRetake } from '../js/rules/mutiny.js';

const content = await loadContent((p) => readFile(join(contentRoot, p), 'utf8'), buildIndex(contentRoot));

function playEvent(r, st, picked, depth = 0) {
  if (!picked || depth > 5 || lifeOver(st)) return;
  const opts = visibleOptions(picked.event, st, picked.bindings, content);
  if (!opts.length) return;
  const res = chooseOption(r, st, content, picked, r.pick(opts));
  if (res.next?.type === 'combat' && st.ship) fight(r, st, res.next.id);
  if (res.next?.type === 'event') playEvent(r, st, startEvent(r, st, content, res.next.id, res.bindings ?? picked.bindings), depth + 1);
}

function fight(r, st, enemyId) {
  const c = startCombat(enemyId, content, st);
  for (let i = 0; i < 60 && st.ship && !lifeOver(st); i++) {
    const status = postStatus(st, content, c);
    const posts = { shoot: [], repair: [], flee: [], interact: [] };
    for (const who of testers(st, content)) posts[r.pick(POSTS.filter((p) => status[p].open))].push(who.id);
    const repair = ['shield', 'hull'].filter((k) => status.repair[k].open);
    const res = combatTurn(r, st, content, c, { posts, repair: repair.length ? r.pick(repair) : 'shield' });
    if (res.end) return res.end;
    if (res.parley) {
      const open = parleyOptions(st, content, c, c.parley.ids).filter((o) => o.open).map((o) => o.index);
      const said = chooseParley(r, st, content, c, r.pick([...open, null]));
      if (said.next) playEvent(r, st, startEvent(r, st, content, said.next.id, said.bindings), 1);
      if (said.end) return said.end;
    }
  }
  return null;
}

const stats = { prisonWeeks: 0, retakes: 0, mutinies: 0 };

function step(r, st) {
  if (lifeOver(st)) {
    const heirs = possibleHeirs(st);
    if (!heirs.length) { endDynasty(st, 'no_heir'); return; }
    passInheritance(r, st, content, r.pick(heirs).id);
    return;
  }
  // The same order the screens use: prison, then a retake, then whatever the crew did.
  if (st.captivity) { const res = prisonWeek(r, st, content); playEvent(r, st, res.event); stats.prisonWeeks++; return; }
  if (st.mutiny?.retakePending) { const res = startRetake(r, st, content); playEvent(r, st, res.event); stats.retakes++; return; }
  if (st.queue?.length) { const h = nextHappening(r, st, content); if (h?.event) playEvent(r, st, h); if (st.mutiny || st.captivity) stats.mutinies++; return; }
  if (inTrouble(st, content)) {
    const ev = pickEvent(r, st, content, 'desperate');
    if (ev) playEvent(r, st, ev); else defaultRescue(st);
    if (inTrouble(st, content)) defaultRescue(st);
    return;
  }
  const choices = [...placeActions(st, content), 'depart', 'depart'];
  const choice = r.pick(choices);
  if (choice === 'depart') {
    const d = destinations(st, content).filter((x) => x.affordable);
    if (!d.length) return;
    const res = travel(r, st, content, r.pick(d).stopId);
    playEvent(r, st, res.travelEvent);
    return;
  }
  let args = {};
  if (choice === 'recruit') args = { index: 0 };
  if (choice === 'trade') args = { op: 'buy', item: r.pick(['fuel', 'supplies']) };
  const res = doAction(r, st, content, choice, args);
  if (res.treasure) { endDynasty(st, 'treasure'); return; }
  playEvent(r, st, res.event);
}

test('content has no errors', () => assert.deepEqual(content.errors, []));

test('50 random dynasties play 200 actions without crashing', () => {
  let withClue = 0;
  for (let seed = 1; seed <= 50; seed++) {
    const st = newDynasty(seed, content, 'Test');
    const r = createRandom(seed * 7);
    for (let i = 0; i < 200 && !st.dynasty.ended; i++) {
      step(r, st);
      assert.ok(st.resources.credits >= 0 && st.resources.fuel >= 0 && st.resources.supplies >= 0, `seed ${seed}: negative resources`);
      assert.ok(st.characters[st.pilotId], `seed ${seed}: pilot missing`);
      JSON.stringify(st); // always serializable
    }
    if (st.world.clues.some((c) => c.found)) withClue++;
  }
  assert.ok(withClue >= 15, `only ${withClue}/50 dynasties found a clue`);
  console.log('captivity stats', JSON.stringify(stats));
});
