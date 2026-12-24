// Ship fights. The enemy shows what it will do next; the captain splits the crew between four
// posts, and everyone on a post shares one roll (see checks.js). The posts act in order, then the enemy.
// Getting through to the enemy opens its interactions instead (see parley.js).
import { rollPost } from './checks.js';
import { shipStats, breakPart, repairHull, partRisks, savesSpare } from './ship.js';
import { applyEffect, destroyShip, namesList, testers } from './events.js';
import { aboard, log } from './characters.js';
import { imprison } from './captivity.js';
import { callName } from './naming.js';
import { whoStillHas, spend } from './fight-traits.js';
import { interactionsOf, parleyOptions, talkBlock } from './parley.js';

export const POSTS = ['shoot', 'repair', 'flee', 'interact'];
const ATTRIBUTE = { shoot: 'toughness', repair: 'tech', flee: 'piloting', interact: 'charm' };
const DIFFICULTY = 3;
const BASE_SHIELD = 2; // what any ship can raise, without a shield part
const PATCH = 2;

const plus = (n) => `(+${n})`;

function intentOf(enemy, combat, type) {
  const damage = Math.max(0, enemy.damage + combat.damageBonus);
  const value = type === 'shoot' ? Math.max(0, damage * (combat.charged ? 2 : 1) + (combat.nextHit ?? 0)) : type === 'repair' ? 2 : 0;
  return { type, value };
}

// Announces the same action again after something changed its strength.
export function refreshIntent(content, combat) {
  combat.intent = intentOf(content.enemies[combat.enemyId], combat, combat.intent.type);
}

export function describeIntent(intent) {
  switch (intent.type) {
    case 'shoot': return `will fire for ${intent.value} damage`;
    case 'charge': return 'is charging its weapons (next shot doubles)';
    case 'repair': return `will patch its hull (+${intent.value})`;
    default: return 'is waiting';
  }
}

export const shipShieldMax = (state, content) => BASE_SHIELD + shipStats(state.ship, content).shield;

export function startCombat(enemyId, content, state, { damage = 0 } = {}) {
  const e = content.enemies[enemyId];
  const combat = { enemyId, name: e.name, hull: e.hull, hullMax: e.hull, shield: e.shield, turn: 0, charged: false, log: [] };
  upgradeCombat(combat, state, content);
  combat.damageBonus += damage;
  combat.intent = intentOf(e, combat, e.intents[0]);
  return combat;
}

// Gives a fight everything the posts need. A fight saved by the old version (one person, one
// action a turn) gets it here too, and goes on from where it was.
export function upgradeCombat(combat, state, content) {
  combat.damageBonus ??= 0;
  combat.distance ??= 0;
  combat.shipShield ??= shipStats(state.ship, content).shield;
  combat.posts ??= { shoot: testers(state, content).map((c) => c.id), repair: [], flee: [], interact: [] };
  combat.repair ??= 'shield';
  combat.used ??= [];
  combat.parley ??= null;
  combat.loseTurn ??= false;
  if (combat.intent?.type === 'board') combat.intent = intentOf(content.enemies[combat.enemyId], combat, 'shoot'); // enemies used to board
  return combat;
}

const gate = (reason) => ({ open: !reason, reason: reason || undefined });

// What each post needs right now, and why it is closed if it is.
export function postStatus(state, content, combat) {
  const enemy = content.enemies[combat.enemyId];
  const shield = gate(combat.shipShield >= shipShieldMax(state, content) && 'The shield is full.');
  const hull = gate(state.ship.hull >= state.ship.hullMax ? 'The hull is whole.' : state.resources.spares < 1 && !whoStillHas(state, content, combat, testers(state, content).map((c) => c.id), 'freePatch') && 'No spares.');
  const talks = interactionsOf(state, content, combat).options;
  const everyone = testers(state, content).map((c) => c.id);
  const silent = !talks.length ? `The ${enemy.name} won't talk.`
    : !parleyOptions(state, content, combat, everyone).length ? 'There is nothing left to say.'
      : talkBlock(state, content, combat, everyone);
  const post = (id, g, difficulty = DIFFICULTY) => ({ ...g, attribute: ATTRIBUTE[id], difficulty });
  return {
    shoot: post('shoot', gate()),
    repair: { ...post('repair', gate(!shield.open && !hull.open && `${shield.reason} ${hull.reason}`)), shield, hull },
    flee: post('flee', gate()),
    interact: post('interact', gate(silent), enemy.interact ?? (enemy.options.length ? 4 : 5)),
  };
}

// Patching the hull costs a spare, except the first time for some people.
export const patchIsFree = (state, content, combat, ids) => Boolean(whoStillHas(state, content, combat, ids, 'freePatch'));
// With no spares left, only they can do it: why these people can't, or null.
export function patchBlock(state, content, combat, ids) {
  if (combat.repair !== 'hull' || state.resources.spares > 0 || patchIsFree(state, content, combat, ids)) return null;
  const who = whoStillHas(state, content, combat, testers(state, content).map((c) => c.id), 'freePatch');
  return who ? `No spares. Only ${who.label} can patch the hull without one.` : 'No spares.';
}

// Before a new turn: people who can't serve any more leave their posts, and closed posts empty.
// Repair may fall back to the shield (free), but never to the hull: that costs a spare, so the
// player has to choose it.
export function tidyPosts(state, content, combat) {
  combat.shipShield = Math.min(combat.shipShield, shipShieldMax(state, content));
  const able = new Set(testers(state, content).map((c) => c.id));
  const status = postStatus(state, content, combat);
  for (const p of POSTS) combat.posts[p] = status[p].open ? (combat.posts[p] ?? []).filter((id) => able.has(id)) : [];
  if (combat.repair === 'hull' && !status.repair.hull.open) combat.repair = 'shield';
  if (!status.repair[combat.repair].open) combat.posts.repair = [];
}

function checkOrders(state, content, combat, posts, repair) {
  const able = new Set(testers(state, content).map((c) => c.id));
  const status = postStatus(state, content, combat);
  const seen = new Set();
  for (const p of POSTS) {
    if (!posts[p].length) continue;
    const g = p === 'repair' && status.repair.open ? status.repair[repair] : status[p];
    if (!g?.open) throw new Error(g?.reason ?? 'Unknown repair.');
    for (const id of posts[p]) {
      if (!able.has(id)) throw new Error("That person can't take a post.");
      if (seen.has(id)) throw new Error("Nobody can be on two posts at once.");
      seen.add(id);
    }
  }
  return status;
}

// Damage goes through the shield first; returns what reaches the hull.
function throughShield(holder, field, damage) {
  const absorbed = Math.min(holder[field], damage);
  holder[field] -= absorbed;
  return damage - absorbed;
}

export function finishVictory(random, state, content, combat) {
  const enemy = content.enemies[combat.enemyId];
  const lines = [`The ${enemy.name} is beaten!`];
  for (const e of enemy.reward) { const l = applyEffect(random, state, content, e, {}, enemy.name); if (l) lines.push(l); }
  log(state, `Defeated a ${enemy.name}.`, 'other');
  return lines;
}

const DO = {
  shoot(random, state, content, combat, check, who, ids) {
    const enemy = content.enemies[combat.enemyId];
    if (!check.success) return [`${who} missed.`];
    const first = whoStillHas(state, content, combat, ids, 'firstShot');
    if (first) spend(combat, 'firstShot');
    const damage = shipStats(state.ship, content).damage + check.extra + (first?.value ?? 0) + (combat.nextShot ?? 0);
    combat.nextShot = 0; // "next shot +1" waits for a shot that lands
    const hit = throughShield(combat, 'shield', damage);
    combat.hull = Math.max(0, combat.hull - hit);
    if (!hit) return [`${who} hit the ${enemy.name}, but its shield took it all.`];
    return [`${who} hit the ${enemy.name} for ${hit}${hit < damage ? ` (its shield took ${damage - hit})` : ''}${first ? `, with ${first.label} on the trigger` : ''}.`];
  },
  repair(random, state, content, combat, check, who, ids) {
    const hull = combat.repair === 'hull';
    if (!check.success) return [hull ? `${who} couldn't patch the hull.` : `${who} couldn't raise the shield.`];
    const amount = PATCH + check.extra;
    if (hull) {
      const before = state.ship.hull;
      const free = whoStillHas(state, content, combat, ids, 'freePatch');
      const saver = free ? null : savesSpare(random, content, ids.map((id) => state.characters[id]));
      if (free) spend(combat, 'freePatch'); else if (!saver) state.resources.spares -= 1;
      repairHull(state.ship, amount);
      return [`${who} patched the hull ${plus(state.ship.hull - before)}, using ${free ? `no spare, thanks to ${free.label}` : saver ? `no spare: ${callName(saver)} made do` : '1 spare'}.`];
    }
    const before = combat.shipShield;
    const max = shipShieldMax(state, content);
    // It waits for a turn when there is room for it.
    const quick = before + amount < max ? whoStillHas(state, content, combat, ids, 'quickShield') : null;
    if (quick) spend(combat, 'quickShield');
    combat.shipShield = Math.min(max, before + amount + (quick?.value ?? 0));
    return [`${who} raised the shield ${plus(combat.shipShield - before)}${quick ? `, thanks to ${quick.label}` : ''}.`];
  },
  flee(random, state, content, combat, check, who, ids) {
    if (!check.success) return [`${who} couldn't shake them.`];
    const bold = whoStillHas(state, content, combat, ids, 'headStart');
    if (bold) spend(combat, 'headStart');
    combat.distance += 1 + check.extra + (bold?.value ?? 0);
    return [combat.distance >= content.enemies[combat.enemyId].distance ? `${who} punched the engines. You get away.` : `${who} opened some distance${bold ? `, and ${bold.label} a little more` : ''}.`];
  },
  interact(random, state, content, combat, check, who, ids) {
    if (!check.success) return [`${who} got nowhere: the words fell flat.`];
    combat.parley = { ids };
    return [`${who} got through to them.`];
  },
};

// One turn: { results: [{ post, check, lines }], lines, end, parley }. With parley, the turn waits
// for chooseParley (parley.js), and the enemy acts after it.
export function combatTurn(random, state, content, combat, { posts: orders = {}, repair = combat.repair }) {
  const posts = Object.fromEntries(POSTS.map((p) => [p, [...(orders[p] ?? [])]]));
  const status = checkOrders(state, content, combat, posts, repair);
  Object.assign(combat, { posts, repair });
  const results = [], lines = [];
  const done = (end, parley = false) => {
    combat.log.push(...results.flatMap((r) => r.lines), ...lines);
    return { results, lines, end, parley };
  };
  for (const post of POSTS) {
    const ids = posts[post];
    if (!ids.length) continue;
    const block = post === 'interact' ? talkBlock(state, content, combat, ids) : post === 'repair' ? patchBlock(state, content, combat, ids) : null;
    if (block) { results.push({ post, check: null, lines: [block] }); continue; }
    const { attribute, difficulty } = status[post];
    const check = { ...rollPost(random, state, content, { ids, attribute, difficulty, action: post }), attribute, difficulty };
    const told = DO[post](random, state, content, combat, check, namesList(ids.map((id) => callName(state.characters[id]))), ids);
    told.push(...partRisks(random, state.ship, content, post));
    results.push({ post, check, lines: told });
    if (combat.hull <= 0) { lines.push(...finishVictory(random, state, content, combat)); return done('victory'); }
    if (combat.distance >= content.enemies[combat.enemyId].distance) return done('escaped');
    if (combat.parley) return done(null, true);
  }
  const reply = enemyTurn(random, state, content, combat);
  lines.push(...reply.lines);
  return done(reply.end);
}

function woundSomeone(random, state) {
  const people = aboard(state);
  if (!people.length) return null;
  const v = random.pick(people);
  v.wounded = true;
  return callName(v);
}

// The enemy does what it announced, then announces its next action.
export function enemyTurn(random, state, content, combat) {
  const enemy = content.enemies[combat.enemyId];
  const intent = combat.intent;
  const lines = [];
  if (combat.loseTurn) {
    lines.push(`The ${enemy.name} loses its chance to act.`);
  } else if (intent.type === 'shoot') {
    combat.charged = false;
    combat.nextHit = 0;
    const hit = throughShield(combat, 'shipShield', intent.value);
    state.ship.hull = Math.max(0, state.ship.hull - hit);
    lines.push(hit ? `The ${enemy.name} hits you for ${hit}${hit < intent.value ? ` (your shield took ${intent.value - hit})` : ''}.` : `Your shield absorbs the ${enemy.name}'s shot.`);
    if (hit) {
      if (random.chance(0.25)) { const who = woundSomeone(random, state); if (who) lines.push(`${who} is wounded.`); }
      if (random.chance(0.15)) { const p = breakPart(random, state.ship, content); if (p) lines.push(`${p} breaks.`); }
      combat.shipShield = Math.min(combat.shipShield, shipShieldMax(state, content));
    }
    if (state.ship.hull <= 0) return loseTo(random, state, content, enemy, lines);
  } else if (intent.type === 'charge') {
    combat.charged = true; lines.push(`The ${enemy.name} charges its weapons.`);
  } else if (intent.type === 'repair') {
    combat.hull = Math.min(combat.hullMax, combat.hull + intent.value); lines.push(`The ${enemy.name} patches itself up.`);
  }
  combat.loseTurn = false;
  combat.turn += 1;
  combat.intent = intentOf(enemy, combat, random.pick(enemy.intents));
  return { lines, end: null };
}

function loseTo(random, state, content, enemy, lines) {
  if (enemy.defeat?.type === 'prison') {
    // Some enemies take prisoners: they board the crippled ship, loot it and take the captain.
    // The crew limps on with what's left (see captivity.js).
    state.ship.hull = 1;
    const loot = Math.ceil(state.resources.credits / 2);
    state.resources.credits -= loot;
    lines.push(`The ${enemy.name} boards your crippled ship.${loot ? ` They take ${loot} credits.` : ''}`);
    const taken = imprison(state, content, enemy.defeat.captor);
    if (taken) lines.push(`${taken}.`);
    log(state, `Lost a fight to a ${enemy.name}.`, 'chronicle');
    return { lines, end: 'captured' };
  }
  lines.push('The ship breaks apart.');
  const pod = destroyShip(state, `went down with the ship, fighting a ${enemy.name}`, random, content);
  if (pod) lines.push(`${pod}.`);
  return { lines, end: 'defeat' };
}
