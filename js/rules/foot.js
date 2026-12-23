// Fights between people. Like ship fights (combat.js), but what gets hurt is someone: every
// person has a life, each foe says whom it will hit, and whoever drops to 0 is out, wounded.
import { alive } from '../content/conditions.js';
import { rollPost } from './checks.js';
import { fillText, namesList, whoFights } from './events.js';
import { log, wound } from './characters.js';
import { activeSides } from './sides.js';
import { currentLeader } from './mutiny.js';
import { callName } from './naming.js';
import { fightPower, whoHas, regrets, loot } from './fight-traits.js';
import { enemyOf, interactionsOf, parleyOptions, talkBlock } from './parley.js';

export const FOOT_POSTS = ['attack', 'help', 'flee', 'interact'];
const ATTRIBUTE = { attack: 'toughness', help: 'tech', flee: 'piloting', interact: 'charm' };
export const FOOT = { difficulty: 3, baseLife: 2, damage: 2, patch: 2, recover: 2, maxFoes: 3 };

const mid = (name) => name.replace(/^The /, 'the '); // inside a sentence
const gate = (reason) => ({ open: !reason, reason: reason || undefined });

function lifeOf(content, c) {
  const lifeMax = Math.max(1, FOOT.baseLife + c.attributes.toughness + fightPower(content, c, 'life'));
  return { life: c.wounded ? Math.ceil(lifeMax / 2) : lifeMax, lifeMax };
}

function foesOf(state, content, enemy, bindings) {
  if (enemy.id !== 'mutineers') return { foes: enemy.people.map((p) => ({ id: null, name: fillText(p.name, state, bindings), life: p.life, lifeMax: p.life, damage: p.damage })), outside: 0 };
  // The mutineers are the player's own people: the leader and the two strongest of the others.
  const lead = currentLeader(state);
  const others = activeSides(state).mutineers.filter((id) => id !== lead).map((id) => state.characters[id]).sort((a, b) => b.attributes.toughness - a.attributes.toughness);
  const there = [state.characters[lead], ...others].filter(Boolean);
  return { foes: there.slice(0, FOOT.maxFoes).map((c) => ({ id: c.id, name: callName(c), ...lifeOf(content, c), damage: c.attributes.toughness >= 4 ? 3 : 2 })), outside: Math.max(0, there.length - FOOT.maxFoes) };
}

// `with`: the roles the event names ("crew", "target", "pilot"); without it, everyone who can.
export function startFight(random, state, content, { id, with: roles, bindings = {} }) {
  const enemy = enemyOf(content, { foot: true, enemyId: id });
  const { foes, outside } = foesOf(state, content, { ...enemy, id }, bindings);
  if (!foes.length) return null;
  const fighters = whoFights(state, content, id, roles, bindings).map((c) => ({ id: c.id, ...lifeOf(content, c) }));
  const combat = {
    foot: true, enemyId: id, name: enemy.name, fighters, outside, distance: 0, turn: 0, log: [],
    foes: foes.map((f) => ({ ...f, charged: false, move: null, intent: null })),
    posts: { attack: fighters.map((f) => f.id), help: [], flee: [], interact: [] },
    target: 0, help: 'guard', helped: null, guarded: null, used: [], parley: null, loseTurn: false, damageBonus: 0,
  };
  for (const f of combat.foes) announce(random, state, combat, f, enemy.moves[0]);
  return combat;
}

// What the author says about them, with the names in it.
export const aboutFoe = (state, content, combat) => fillText(enemyOf(content, combat).description ?? '', state, combat.story?.bindings ?? {});

// Who is still in it. People can also leave or die in the middle of a fight (an interaction).
export function standing(state, combat) {
  const here = (id) => alive(state.characters[id]) && (id === state.pilotId || state.crew.includes(id));
  return { fighters: combat.fighters.filter((f) => f.life > 0 && here(f.id)), foes: combat.foes.filter((f) => f.life > 0 && (!f.id || here(f.id))) };
}

function hitValue(combat, foe) { return Math.max(0, foe.damage + combat.damageBonus) * (foe.charged ? 2 : 1); }

function announce(random, state, combat, foe, move) {
  foe.move = move === 'recover' && foe.life >= foe.lifeMax ? 'hit' : move; // nothing to recover from
  const target = foe.move === 'hit' ? random.pick(standing(state, combat).fighters)?.id ?? null : null;
  foe.intent = { type: foe.move, value: foe.move === 'hit' ? hitValue(combat, foe) : foe.move === 'recover' ? FOOT.recover : 0, target };
}

// The announced hits again, after something changed how hard they are.
export function refreshHits(combat) {
  for (const f of combat.foes) if (f.intent?.type === 'hit') f.intent.value = hitValue(combat, f);
}

export function describeMove(state, foe) {
  switch (foe.intent.type) {
    case 'hit': return `hits ${state.characters[foe.intent.target] ? callName(state.characters[foe.intent.target]) : 'someone'} for ${foe.intent.value}`;
    case 'wind_up': return 'winds up: the next hit doubles';
    case 'recover': return `catches their breath (+${foe.intent.value} life)`;
    default: return 'waits';
  }
}

// What each post needs right now, and why it is closed if it is.
export function footStatus(state, content, combat) {
  const enemy = enemyOf(content, combat);
  const { fighters } = standing(state, combat);
  const ids = fighters.map((f) => f.id);
  const silent = !interactionsOf(state, content, combat).options.length ? `${combat.name} won't talk.`
    : !parleyOptions(state, content, combat, ids).length ? 'There is nothing left to say.' : talkBlock(state, content, combat, ids);
  const post = (id, g, difficulty = FOOT.difficulty) => ({ ...g, attribute: ATTRIBUTE[id], difficulty });
  return {
    attack: post('attack', gate()),
    help: { ...post('help', gate()), guard: gate(), patch: gate(!fighters.some((f) => f.life < f.lifeMax) && 'Nobody needs patching up.') },
    flee: post('flee', gate()),
    interact: post('interact', gate(silent), enemy.interact ?? (enemy.options.length ? 4 : 5)),
  };
}

const needs = (help, f) => help === 'guard' || f.life < f.lifeMax;

// Before a new turn: whoever fell or left goes off the posts, and the targets move to people
// who are still there. Help goes to whoever is in most danger, until the player says otherwise.
export function tidyFight(state, content, combat) {
  const { fighters, foes } = standing(state, combat);
  const able = new Set(fighters.map((f) => f.id));
  const status = footStatus(state, content, combat);
  for (const p of FOOT_POSTS) combat.posts[p] = status[p].open ? (combat.posts[p] ?? []).filter((id) => able.has(id)) : [];
  if (!foes.includes(combat.foes[combat.target])) combat.target = Math.max(0, combat.foes.indexOf(foes[0]));
  if (!status.help[combat.help]?.open) combat.help = 'guard';
  if (!fighters.some((f) => f.id === combat.helped && needs(combat.help, f))) combat.helped = mostInDanger(combat, fighters.filter((f) => needs(combat.help, f)), foes);
}

function mostInDanger(combat, people, foes) {
  const left = (f) => f.life - (combat.help === 'guard' ? foes.filter((e) => e.intent?.target === f.id).reduce((s, e) => s + e.intent.value, 0) : 0);
  const aimedAt = (f) => foes.some((e) => e.intent?.target === f.id);
  const pool = combat.help === 'guard' && people.some(aimedAt) ? people.filter(aimedAt) : people;
  return [...pool].sort((a, b) => left(a) - left(b))[0]?.id ?? null;
}

function checkOrders(state, content, combat, { posts, target, help, helped }) {
  const { fighters, foes } = standing(state, combat);
  const status = footStatus(state, content, combat);
  const seen = new Set();
  for (const p of FOOT_POSTS) {
    if (!posts[p].length) continue;
    if (!status[p].open) throw new Error(status[p].reason);
    for (const id of posts[p]) {
      if (!fighters.some((f) => f.id === id)) throw new Error("That person can't take a post.");
      if (seen.has(id)) throw new Error('Nobody can be on two posts at once.');
      seen.add(id);
    }
  }
  if (posts.attack.length && !foes.includes(combat.foes[target])) throw new Error('That foe is already down.');
  if (posts.help.length) {
    if (!status.help[help]?.open) throw new Error(status.help[help]?.reason ?? 'Unknown kind of help.');
    if (!fighters.some((f) => f.id === helped && needs(help, f))) throw new Error("That person can't be helped now.");
  }
  return status;
}

// Takes life from someone; at 0 they are out. For the player's people and the mutineers, that is a wound.
export function hurt(state, content, combat, who, amount) {
  who.life = Math.max(0, who.life - amount);
  if (who.life) return [];
  const c = state.characters[who.id];
  if (!c) return [`${who.name} goes down.`];
  const already = c.wounded;
  const messages = wound(state, content, c);
  return [`${callName(c)} goes down${already ? '' : ', wounded'}.`, ...messages];
}

const DO = {
  attack(state, content, combat, check, who, ids) {
    const foe = combat.foes[combat.target];
    const sorry = regrets(state, content, combat, ids);
    if (!check.success) return [`${who} missed ${mid(foe.name)}.`, ...sorry];
    const cruel = foe.life <= foe.lifeMax / 2 ? whoHas(state, content, ids, 'finishOff') : null;
    const damage = Math.min(foe.life, FOOT.damage + check.extra + (cruel?.value ?? 0));
    return [`${who} hit ${mid(foe.name)} for ${damage}${cruel ? ` (${cruel.label}: +${cruel.value} on the hurt)` : ''}.`, ...sorry, ...hurt(state, content, combat, foe, damage)];
  },
  help(state, content, combat, check, who, ids) {
    const f = combat.fighters.find((x) => x.id === combat.helped);
    const name = callName(state.characters[f.id]);
    if (combat.help === 'guard') {
      if (!check.success) return [`${who} couldn't cover ${name}.`];
      const plan = whoHas(state, content, ids, 'guard');
      const blows = 1 + check.extra + (plan?.value ?? 0);
      combat.guarded = { id: f.id, blows };
      return [`${who} covered ${name}${blows > 1 ? ` against ${blows} blows` : ''}${plan ? ` (${plan.label}: +${plan.value})` : ''}.`];
    }
    if (!check.success) return [`${who} couldn't patch up ${name}.`];
    const before = f.life, medic = whoHas(state, content, ids, 'patchUp');
    f.life = Math.min(f.lifeMax, f.life + FOOT.patch + check.extra + (medic?.value ?? 0));
    return [`${who} patched up ${name} (+${f.life - before} life${medic ? `, thanks to ${medic.label}` : ''}).`];
  },
  flee(state, content, combat, check, who) {
    if (!check.success) return [`${who} found no way out.`];
    combat.distance += 1 + check.extra;
    return [combat.distance >= enemyOf(content, combat).distance ? `${who} found a way out. Everyone gets away.` : `${who} opened some distance.`];
  },
  interact(state, content, combat, check, who, ids) {
    if (!check.success) return [`${who} got nowhere: the words fell flat.`];
    combat.parley = { ids };
    return [`${who} got through to them.`, ...sowDiscord(state, content, combat, ids)];
  },
};

// An Instigator who gets through sets the first foe standing against the next one.
function sowDiscord(state, content, combat, ids) {
  const who = whoHas(state, content, ids, 'discord');
  const [a, b] = standing(state, combat).foes;
  if (!who || !b) return [];
  const damage = Math.min(b.life, Math.max(0, a.damage + combat.damageBonus));
  return [`${who.label} said something about someone. ${a.name} hits ${mid(b.name)} for ${damage}.`, ...hurt(state, content, combat, b, damage)];
}

export function winFight(state, content, combat) {
  log(state, `Won a fight on foot (${combat.name}).`, 'other');
  return ['The fight is won!', ...loot(state, content, standing(state, combat).fighters.map((f) => f.id))];
}

// One turn: { results: [{ post, check, lines }], lines, end, parley }, like combatTurn. With
// parley, the turn waits for chooseParley (parley.js), and the foes act after it.
export function footTurn(random, state, content, combat, { posts: orders = {}, target = combat.target, help = combat.help, helped = combat.helped }) {
  const posts = Object.fromEntries(FOOT_POSTS.map((p) => [p, [...(orders[p] ?? [])]]));
  const status = checkOrders(state, content, combat, { posts, target, help, helped });
  Object.assign(combat, { posts, target, help, helped });
  const results = [], lines = [];
  const done = (end, parley = false) => {
    combat.log.push(...results.flatMap((r) => r.lines), ...lines);
    return { results, lines, end, parley };
  };
  for (const post of FOOT_POSTS) {
    const ids = posts[post];
    if (!ids.length) continue;
    const block = post === 'interact' && talkBlock(state, content, combat, ids);
    if (block) { results.push({ post, check: null, lines: [block] }); continue; }
    const { attribute, difficulty } = status[post];
    const check = { ...rollPost(random, state, content, { ids, attribute, difficulty, action: post, foot: combat }), attribute, difficulty };
    results.push({ post, check, lines: DO[post](state, content, combat, check, namesList(ids.map((id) => callName(state.characters[id]))), ids) });
    if (!standing(state, combat).foes.length) { lines.push(...winFight(state, content, combat)); return done('victory'); }
    if (combat.distance >= enemyOf(content, combat).distance) return done('escaped');
    if (combat.parley) return done(null, true);
  }
  const reply = foesTurn(random, state, content, combat);
  lines.push(...reply.lines);
  return done(reply.end);
}

// Every foe still standing does what it announced, then announces what comes next.
export function foesTurn(random, state, content, combat) {
  const lines = [];
  const { foes } = standing(state, combat);
  if (combat.loseTurn) lines.push(foes.length > 1 ? 'They lose their chance to act.' : `${foes[0].name} loses the chance to act.`);
  else for (const foe of foes) lines.push(...act(state, content, combat, foe));
  Object.assign(combat, { loseTurn: false, guarded: null, helped: null, turn: combat.turn + 1 });
  if (!standing(state, combat).fighters.length) {
    log(state, `Lost a fight on foot (${combat.name}).`, 'other');
    return { lines: [...lines, 'Nobody is left standing.'], end: 'defeat' };
  }
  for (const foe of foes) announce(random, state, combat, foe, random.pick(enemyOf(content, combat).moves));
  return { lines, end: null };
}

function act(state, content, combat, foe) {
  const { type, value, target } = foe.intent;
  if (type === 'wind_up') { foe.charged = true; return [`${foe.name} winds up.`]; }
  if (type === 'recover') { foe.life = Math.min(foe.lifeMax, foe.life + value); return [`${foe.name} catches their breath.`]; }
  foe.charged = false;
  const who = standing(state, combat).fighters.find((f) => f.id === target);
  if (!who) return [`${foe.name} swings at nobody.`];
  const name = callName(state.characters[who.id]);
  if (combat.guarded?.id === who.id && combat.guarded.blows > 0) { combat.guarded.blows -= 1; return [`${foe.name} swings at ${name}, but the blow is stopped.`]; }
  if (value) who.struck = true;
  return [`${foe.name} hits ${name} for ${value}.`, ...hurt(state, content, combat, who, value)];
}
