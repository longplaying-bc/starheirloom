// Short turn-based fights. The enemy shows what it will do next; the player picks
// an action and who does it; then the enemy acts.
import { rollCheck, predictChance } from './checks.js';
import { shipStats, breakPart, repairHull, partRisks } from './ship.js';
import { applyEffect, destroyShip } from './events.js';
import { aboard, alive, log, wound } from './characters.js';
import { imprison } from './captivity.js';
import { callName } from './naming.js';

function intentOf(enemy, type, charged) {
  const value = type === 'shoot' ? enemy.damage * (charged ? 2 : 1) : type === 'repair' ? 2 : type === 'board' ? 1 : 0;
  return { type, value };
}

export function describeIntent(intent) {
  switch (intent.type) {
    case 'shoot': return `will fire for ${intent.value} damage`;
    case 'charge': return 'is charging its weapons (next shot doubles)';
    case 'repair': return `will patch its hull (+${intent.value})`;
    case 'board': return 'will try to board and hurt someone';
    default: return 'is waiting';
  }
}

export function startCombat(enemyId, content) {
  const e = content.enemies[enemyId];
  return { enemyId, name: e.name, hull: e.hull, hullMax: e.hull, shield: e.shield, turn: 0, charged: false, intent: intentOf(e, e.intents[0], false), log: [] };
}

export function combatActions(state, content, combat) {
  const e = content.enemies[combat.enemyId];
  const talker = aboard(state).some((c) => c.traits.some((t) => content.traits[t]?.bonuses.some((b) => b.action === 'negotiate')));
  return [
    { id: 'shoot', label: 'Shoot', attribute: 'toughness', difficulty: 3, available: true },
    { id: 'repair', label: 'Repair', attribute: 'tech', difficulty: 3, available: state.ship.hull < state.ship.hullMax, reason: 'The hull is whole.' },
    { id: 'flee', label: 'Flee', attribute: 'piloting', difficulty: 3 + combat.turn, available: true },
    { id: 'negotiate', label: 'Negotiate', attribute: 'charm', difficulty: 5, available: e.negotiable || talker, reason: `The ${e.name} won't talk.` },
  ].map((a) => (a.available ? { ...a, reason: undefined } : a));
}

export function combatChance(state, content, combat, action, whoId) {
  const a = combatActions(state, content, combat).find((x) => x.id === action);
  return predictChance(state, content, { whoId, attribute: a.attribute, difficulty: a.difficulty, action });
}

// Someone aboard, at random, is hurt by the enemy (and dies if already wounded).
function woundSomeone(random, state, content, enemy, tell) {
  const people = aboard(state);
  if (!people.length) return [];
  const v = random.pick(people);
  const { died, lines } = wound(state, content, v, `was killed fighting a ${enemy.name}`);
  return [tell(callName(v), died), ...lines].filter(Boolean);
}

export function combatTurn(random, state, content, combat, { action, whoId }) {
  const enemy = content.enemies[combat.enemyId];
  const a = combatActions(state, content, combat).find((x) => x.id === action);
  if (!a || !a.available) throw new Error(a?.reason ?? 'Unknown action.');
  const who = state.characters[whoId];
  const first = callName(who);
  const lines = [];
  const check = { ...rollCheck(random, state, content, { whoId, attribute: a.attribute, difficulty: a.difficulty, action }), whoId };
  const stats = shipStats(state.ship, content);

  if (action === 'shoot') {
    if (check.success) {
      const dmg = Math.max(0, stats.damage - combat.shield) + (check.roll === 2 ? 1 : 0);
      combat.hull = Math.max(0, combat.hull - dmg);
      lines.push(`${first} hits the ${enemy.name} for ${dmg}${check.roll === 2 ? ' (critical!)' : ''}.`);
    } else lines.push(`${first} misses.`);
  } else if (action === 'repair') {
    if (check.success) { repairHull(state.ship, 2); lines.push(`${first} patches the hull (+2).`); } else lines.push(`${first} fumbles the repair.`);
  } else if (action === 'flee') {
    if (check.success) { lines.push(`${first} punches the engines. You get away.`); return end(state, combat, check, lines, 'escaped'); }
    lines.push(`${first} can't shake them.`);
  } else if (action === 'negotiate') {
    if (check.success) { lines.push(`${first} talks them down. They leave.`); return end(state, combat, check, lines, 'deal'); }
    lines.push(`${first}'s words fall flat.`);
  }

  lines.push(...partRisks(random, state.ship, content, action));
  if (combat.hull <= 0) {
    for (const e of enemy.reward) { const l = applyEffect(random, state, content, e, {}, enemy.name); if (l) lines.push(l); }
    lines.unshift(`The ${enemy.name} is beaten!`);
    log(state, `Defeated a ${enemy.name}.`, 'other');
    return end(state, combat, check, lines, 'victory');
  }

  // The enemy does what it announced.
  const intent = combat.intent;
  combat.charged = false;
  if (intent.type === 'shoot') {
    const dmg = Math.max(0, intent.value - stats.shield);
    state.ship.hull = Math.max(0, state.ship.hull - dmg);
    lines.push(dmg ? `The ${enemy.name} hits you for ${dmg}.` : `Your shield absorbs the ${enemy.name}'s shot.`);
    if (dmg > 0) {
      // Not on the shot that destroys the ship: everyone goes down with it, or the pod saves the captain.
      const shipLost = state.ship.hull <= 0 && enemy.defeat?.type !== 'prison';
      if (!shipLost && random.chance(0.25)) lines.push(...woundSomeone(random, state, content, enemy, (n, died) => (died ? null : `${n} is wounded.`)));
      if (random.chance(0.15)) { const p = breakPart(random, state.ship, content); if (p) lines.push(`${p} breaks.`); }
    }
    if (state.ship.hull <= 0 && enemy.defeat?.type === 'prison') {
      // Some enemies take prisoners: they board the crippled ship, loot it and take the captain.
      // The crew limps on with what's left (see captivity.js).
      state.ship.hull = 1;
      const loot = Math.ceil(state.resources.credits / 2);
      state.resources.credits -= loot;
      lines.push(`The ${enemy.name} boards your crippled ship.${loot ? ` They take ${loot} credits.` : ''}`);
      const taken = imprison(state, content, enemy.defeat.captor);
      if (taken) lines.push(`${taken}.`);
      log(state, `Lost a fight to a ${enemy.name}.`, 'chronicle');
      return end(state, combat, check, lines, alive(state.characters[state.pilotId]) ? 'captured' : 'killed');
    }
    if (state.ship.hull <= 0) {
      lines.push('The ship breaks apart.');
      const pod = destroyShip(state, `went down with the ship, fighting a ${enemy.name}`, random, content);
      if (pod) lines.push(`${pod}.`);
      return end(state, combat, check, lines, 'defeat');
    }
  } else if (intent.type === 'charge') {
    combat.charged = true; lines.push(`The ${enemy.name} charges its weapons.`);
  } else if (intent.type === 'repair') {
    combat.hull = Math.min(combat.hullMax, combat.hull + intent.value); lines.push(`The ${enemy.name} patches itself up.`);
  } else if (intent.type === 'board') {
    lines.push(...woundSomeone(random, state, content, enemy, (n, died) => (died ? `Boarders! They go for ${n} before they're pushed out.` : `Boarders! ${n} is wounded before they're pushed out.`)));
  }
  if (!alive(state.characters[state.pilotId])) return end(state, combat, check, lines, 'killed');
  combat.turn += 1;
  combat.intent = intentOf(enemy, random.pick(enemy.intents), combat.charged);
  combat.log.push(...lines);
  return { check, lines, end: null };
}

function end(state, combat, check, lines, how) {
  combat.log.push(...lines);
  return { check, lines, end: how };
}
