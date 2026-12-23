// Plays many fights on foot and shows how they go, to balance foes.
// Run: node tools/simulate-fight.js [fights per case]
import { fileURLToPath } from 'node:url';
import { createRandom } from '../js/core/random.js';
import { newDynasty } from '../js/rules/world.js';
import { startFight, footTurn, tidyFight, standing, footStatus } from '../js/rules/foot.js';
import { predictPost } from '../js/rules/checks.js';
import { loadGame } from './simulate-combat.js';

export { loadGame };
const LONG = 15, GIVE_UP = 60;

const chanceOf = (state, content, combat, ids, attribute, action) => predictPost(state, content, { ids, attribute, difficulty: 3, action, foot: combat }).chance;
const valueOn = (state, content, combat, id, attribute, action) => predictPost(state, content, { ids: [id], attribute, difficulty: 3, action, foot: combat }).people[0].value;
const weakest = (combat, foes) => combat.foes.indexOf([...foes].sort((a, b) => a.life - b.life)[0]);

export const FOOT_POLICIES = {
  attack: (state, content, combat) => { const { fighters, foes } = standing(state, combat); return { posts: { attack: fighters.map((f) => f.id) }, target: weakest(combat, foes) }; },
  flee: (state, content, combat) => ({ posts: { flee: standing(state, combat).fighters.map((f) => f.id) } }),
  // Plays to win: covers whoever would fall this turn, patches up who is low, and otherwise attacks.
  smart(state, content, combat) {
    const { fighters, foes } = standing(state, combat);
    const all = FOOT_POLICIES.attack(state, content, combat);
    if (fighters.length < 2 || (foes.length === 1 && foes[0].life <= 2)) return all;
    const blows = (f) => foes.filter((e) => e.intent.target === f.id);
    const danger = (f) => blows(f).reduce((s, e) => s + e.intent.value, 0);
    const falling = fighters.filter((f) => danger(f) >= f.life || danger(f) >= 3).sort((a, b) => danger(b) - danger(a))[0];
    const low = fighters.filter((f) => f.life <= 2 && f.life < f.lifeMax && !danger(f)).sort((a, b) => a.life - b.life)[0];
    if (!falling && !low) return all;
    const edge = (f) => valueOn(state, content, combat, f.id, 'tech', 'help') - valueOn(state, content, combat, f.id, 'toughness', 'attack');
    const order = [...fighters].sort((a, b) => edge(b) - edge(a)).map((f) => f.id), help = [order.shift()];
    while (order.length > 1 && chanceOf(state, content, combat, help, 'tech', 'help') < 0.6) help.push(order.shift());
    if (chanceOf(state, content, combat, help, 'tech', 'help') < 0.6) return all;
    const kind = falling || !footStatus(state, content, combat).help.patch.open ? 'guard' : 'patch';
    return { posts: { attack: order, help }, target: all.target, help: kind, helped: (falling ?? low).id };
  },
};

// `crew` people of the player's; against `mutineers`, `rebels` of the crew rise against them.
export function simulateFight({ content, foe, crew = 1, rebels = 2, policy = 'smart', fights = 400, seed = 1 }) {
  const t = { win: 0, escape: 0, lost: 0, turns: 0, long: 0, wounded: 0 };
  const mutiny = foe === 'mutineers';
  for (let i = 0; i < fights; i++) {
    const state = newDynasty(seed + i, content, 'Test', { crew: crew - 1 + (mutiny ? rebels : 0) });
    if (mutiny) state.mutiny = { leaderId: state.crew[crew - 1], mutineers: state.crew.slice(crew - 1), loyal: state.crew.slice(0, crew - 1), neutral: [], retakePending: false };
    const random = createRandom((seed + i) * 7919);
    const combat = startFight(random, state, content, { id: foe, with: null, bindings: {} });
    let end = null, turns = 0;
    while (!end && turns < GIVE_UP) { tidyFight(state, content, combat); end = footTurn(random, state, content, combat, FOOT_POLICIES[policy](state, content, combat)).end; turns++; }
    if (end === 'victory') t.win++; else if (end === 'escaped') t.escape++; else t.lost++;
    if (turns > LONG) t.long++;
    t.turns += turns;
    t.wounded += combat.fighters.filter((f) => !f.life).length;
  }
  return Object.fromEntries(Object.entries(t).map(([k, v]) => [k, v / fights]));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const content = await loadGame();
  const fights = Number(process.argv[2]) || 400;
  const pc = (x) => `${Math.round(x * 100)}%`.padStart(5);
  console.log('foe             crew policy    win  away  lost  turns  >15  fell');
  for (const foe of Object.keys(content.foes)) for (const crew of [1, 2, 3, 4]) for (const policy of Object.keys(FOOT_POLICIES)) {
    const r = simulateFight({ content, foe, crew, policy, fights });
    console.log(`${foe.padEnd(16)} ${crew}   ${policy.padEnd(6)} ${pc(r.win)} ${pc(r.escape)} ${pc(r.lost)} ${r.turns.toFixed(1).padStart(6)}${pc(r.long)} ${r.wounded.toFixed(1).padStart(5)}`);
  }
}
