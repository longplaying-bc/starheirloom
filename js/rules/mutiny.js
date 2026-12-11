// Mutiny: when enough of the crew turns against the captain, they may rise.
// The game decides when and who; the author writes what happens (place: mutiny, retake).
import { alive } from '../content/conditions.js';
import { ageOf, monthsBetween } from '../core/time.js';
import { relationOf, isLoyal, areRelatives } from './relations.js';
import { inBand } from './bands.js';
import { leaveCrew, kill, log } from './characters.js';
import { activeSides } from './sides.js';
import { rollCheck } from './checks.js';
import { imprison } from './captivity.js';

export const MUTINY = { perDislike: 0.01, perHate: 0.03, max: 0.12, minPeople: 2, minShare: 0.5, cooldownMonths: 12 };

const adultsAboard = (state) => state.crew.map((id) => state.characters[id])
  .filter((c) => alive(c) && c.whereabouts === 'ship' && ageOf(c, state.date) >= 16);
const toCaptain = (state, c) => relationOf(state, c.id, state.pilotId);
const isFamily = (state, c) => {
  const p = state.characters[state.pilotId];
  return areRelatives(c, p) || ['romance', 'married'].includes(p?.bonds?.[c.id]);
};

// The unhappy (not Loyal) adults aboard, and how many "points" of anger they carry.
function unhappy(state, content) {
  return adultsAboard(state).filter((c) => !isLoyal(content, c) && inBand(toCaptain(state, c), 'dislikes'));
}

export function mutinySides(state, content) {
  const adults = adultsAboard(state);
  const angry = unhappy(state, content);
  const mutineers = new Set(angry.map((c) => c.id));
  // Close friends of the angry join them, unless they are friends with the captain too.
  for (const c of adults) {
    if (mutineers.has(c.id) || isLoyal(content, c) || inBand(toCaptain(state, c), 'friends')) continue;
    if (angry.some((a) => inBand(relationOf(state, c.id, a.id), 'close'))) mutineers.add(c.id);
  }
  const loyal = adults.filter((c) => !mutineers.has(c.id) && (inBand(toCaptain(state, c), 'friends') || isFamily(state, c))).map((c) => c.id);
  const neutral = adults.filter((c) => !mutineers.has(c.id) && !loyal.includes(c.id)).map((c) => c.id);
  const leader = [...mutineers].sort((a, b) => relationOf(state, a, state.pilotId) - relationOf(state, b, state.pilotId))[0] ?? null;
  return { leaderId: leader, mutineers: [...mutineers], loyal, neutral };
}

export function mutinyChance(state, content) {
  if (state.mutiny || state.captivity) return 0;
  const last = state.memories?.mutiny?.since;
  if (last && monthsBetween(last, state.date) < MUTINY.cooldownMonths) return 0;
  const angry = unhappy(state, content);
  if (angry.length < MUTINY.minPeople || angry.length < adultsAboard(state).length * MUTINY.minShare) return 0;
  const points = angry.reduce((s, c) => s + (inBand(toCaptain(state, c), 'hates') ? MUTINY.perHate : MUTINY.perDislike), 0);
  return Math.min(MUTINY.max, points);
}

export { activeSides } from './sides.js';

export function endMutiny(state) {
  state.mutiny = null;
  state.memories.mutiny = { since: { year: state.date.year, month: state.date.month } };
}

export function mutineersLeave(state) {
  if (!state.mutiny) return null;
  const { mutineers } = activeSides(state);
  for (const id of mutineers) leaveCrew(state, id, `${state.characters[id].name} was thrown off the ship after a mutiny.`);
  endMutiny(state);
  return mutineers.length ? 'The mutineers are thrown off the ship' : null;
}

export function mutineersDie(state) {
  if (!state.mutiny) return null;
  const { mutineers } = activeSides(state);
  for (const id of mutineers) kill(state, id, 'was executed after a mutiny');
  endMutiny(state);
  return mutineers.length ? 'The mutineers are executed' : null;
}

export function forgiveMutineers(state) {
  if (!state.mutiny) return null;
  const { mutineers } = activeSides(state);
  for (const id of mutineers) {
    const v = Math.max(relationOf(state, id, state.pilotId), -2);
    state.characters[id].relations[state.pilotId] = v;
    state.characters[state.pilotId].relations[id] = v;
  }
  log(state, 'Forgave the mutineers.', 'chronicle');
  endMutiny(state);
  return 'The mutineers are forgiven';
}

// Used when no mutiny event is written: the captain faces them alone (Charm 3).
export function mutinyFallback(random, state, content) {
  const leader = state.characters[state.mutiny?.leaderId];
  const name = leader ? leader.name.split(' ')[0] : 'Someone';
  const others = activeSides(state).mutineers.length - 1;
  const opening = `${name}${others > 0 ? ` and ${others} other${others === 1 ? '' : 's'}` : ''} seize the bridge.`;
  const check = rollCheck(random, state, content, { whoId: state.pilotId, attribute: 'charm', difficulty: 3, action: 'any' });
  if (check.success) {
    mutineersLeave(state);
    return `${opening} You talk them down, then put them off the ship.`;
  }
  imprison(state, content, 'mutineers');
  return `${opening} You end up in the hold, the hatch bolted behind you.`;
}
