// Plays many fights and shows how they go, to balance enemies, parts and crews.
// Run: node tools/simulate-combat.js [fights per case]
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildIndex, contentRoot } from './build-index.js';
import { loadContent } from '../js/content/loader.js';
import { createRandom } from '../js/core/random.js';
import { newDynasty } from '../js/rules/world.js';
import { testers } from '../js/rules/events.js';
import { predictPost, EXTRA_STEP } from '../js/rules/checks.js';
import { shipStats } from '../js/rules/ship.js';
import { startCombat, combatTurn, tidyPosts, postStatus } from '../js/rules/combat.js';

export const KITS = { starter: {}, better: { weapon1: 'rail_driver', weapon2: 'pulse_lance', shield: 'rust_shield' } };
const LONG = 15, GIVE_UP = 60;

const everyone = (state, content) => testers(state, content).map((c) => c.id);
const valueOn = (state, content, id, attribute, action) => predictPost(state, content, { ids: [id], attribute, difficulty: 3, action }).people[0].value;

// How each kind of player splits the crew. `smart` plays to win: it raises the shield when the
// announced shot would reach the hull, with the hands that shoot worst for how well they repair.
export const POLICIES = {
  shoot: (state, content) => ({ shoot: everyone(state, content) }),
  flee: (state, content) => ({ flee: everyone(state, content) }),
  smart(state, content, combat) {
    const crew = everyone(state, content);
    const all = predictPost(state, content, { ids: crew, attribute: 'toughness', difficulty: 3, action: 'shoot' });
    const kills = all.chance >= 0.8 && shipStats(state.ship, content).damage + Math.max(0, Math.floor((all.sum - 3) / EXTRA_STEP)) >= combat.hull + combat.shield;
    const threat = (combat.intent.type === 'shoot' ? combat.intent.value : 0) - combat.shipShield;
    const wants = crew.length > 1 ? threat > 0 : threat > 2 || threat >= state.ship.hull;
    if (kills || !wants || !postStatus(state, content, combat).repair.shield.open) return { shoot: crew };
    const edge = (id) => valueOn(state, content, id, 'tech', 'repair') - valueOn(state, content, id, 'toughness', 'shoot');
    const byEdge = [...crew].sort((a, b) => edge(b) - edge(a));
    const repair = [byEdge.shift()];
    const chance = () => predictPost(state, content, { ids: repair, attribute: 'tech', difficulty: 3, action: 'repair' }).chance;
    while (byEdge.length > 1 && chance() < 0.8) repair.push(byEdge.shift());
    return { shoot: byEdge, repair };
  },
  // `sensible` plays like `smart` until the fight goes badly, and then runs.
  sensible(state, content, combat) {
    const crew = everyone(state, content);
    const hit = predictPost(state, content, { ids: crew, attribute: 'toughness', difficulty: 3, action: 'shoot' }).chance;
    const run = combat.distance > 0 || hit < 0.4 || (state.ship.hull <= 3 && combat.hull > 3);
    return run ? { flee: crew } : POLICIES.smart(state, content, combat);
  },
};

export function simulate({ content, enemyId, crew = 1, kit = 'starter', policy = 'smart', fights = 400, seed = 1 }) {
  const t = { win: 0, escape: 0, lost: 0, turns: 0, long: 0, hullLost: 0, wounded: 0, firstTurnEscape: 0, medium: 0 };
  for (let i = 0; i < fights; i++) {
    const state = newDynasty(seed + i, content, 'Test', { crew: crew - 1 });
    for (const [slot, part] of Object.entries(KITS[kit])) state.ship.slots[slot] = { part, broken: false };
    const random = createRandom((seed + i) * 7919);
    const people = everyone(state, content);
    const combat = startCombat(enemyId, content, state);
    const hull = state.ship.hull;
    let end = null, turns = 0;
    while (!end && turns < GIVE_UP) {
      tidyPosts(state, content, combat);
      end = combatTurn(random, state, content, combat, { posts: POLICIES[policy](state, content, combat), repair: 'shield' }).end;
      turns++;
    }
    if (end === 'victory') t.win++; else if (end === 'escaped') t.escape++; else t.lost++;
    if (end === 'escaped' && turns === 1) t.firstTurnEscape++;
    if (turns > LONG) t.long++;
    if (turns >= 3 && turns <= 6) t.medium++;
    t.turns += turns;
    t.hullLost += hull - (end === 'victory' || end === 'escaped' ? state.ship.hull : 0);
    t.wounded += people.filter((id) => state.characters[id].wounded).length;
  }
  return Object.fromEntries(Object.entries(t).map(([k, v]) => [k, v / fights]));
}

export const loadGame = () => loadContent((p) => readFile(join(contentRoot, p), 'utf8'), buildIndex(contentRoot));

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const content = await loadGame();
  const fights = Number(process.argv[2]) || 400;
  const pc = (x) => `${Math.round(x * 100)}%`.padStart(5);
  console.log('enemy              kit     crew policy    win  away  lost  turns  3-6  >15  hull lost  wounded');
  for (const enemyId of Object.keys(content.enemies)) for (const kit of Object.keys(KITS)) for (const crew of [1, 2, 3, 4, 5]) for (const policy of Object.keys(POLICIES)) {
    const r = simulate({ content, enemyId, crew, kit, policy, fights });
    console.log(`${enemyId.padEnd(18)} ${kit.padEnd(8)} ${crew}   ${policy.padEnd(6)} ${pc(r.win)} ${pc(r.escape)} ${pc(r.lost)} ${r.turns.toFixed(1).padStart(6)} ${pc(r.medium)}${pc(r.long)} ${r.hullLost.toFixed(1).padStart(8)} ${r.wounded.toFixed(1).padStart(8)}`);
  }
}
