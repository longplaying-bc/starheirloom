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
import { precariousShip } from './inheritance.js';
import { pickEvent } from './events.js';
import { callName, fullName } from './naming.js';

// "the Mule", but "The Long Way Round" as it is.
export const theShip = (name, cap = false) => (/^the\s/i.test(name) ? name : `${cap ? 'The' : 'the'} ${name}`);

// Mood this low counts as unhappy, whatever they think of the captain.
export const MISERABLE = 2;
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
  return adultsAboard(state).filter((c) => !isLoyal(content, c) && (inBand(toCaptain(state, c), 'dislikes') || c.mood <= MISERABLE));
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

// Memories the game itself writes, so later events can look back (revenge, a second betrayal...).
// Each one is "about" the leader, whom events can name as {leader}.
export const MUTINY_MEMORIES = ['mutiny', 'mutineers_expelled', 'mutineers_executed', 'mutineers_forgiven', 'ship_lost_to_mutiny', 'imprisoned_by_mutineers'];

// A new mutiny: the sides are fixed now, and only this mutiny will be remembered.
export function startMutiny(state, content) {
  for (const k of MUTINY_MEMORIES) delete state.memories[k];
  state.mutiny = { ...mutinySides(state, content), retakePending: false };
  return state.mutiny;
}

export function rememberMutiny(state, key) {
  state.memories[key] = { since: { year: state.date.year, month: state.date.month }, ...(state.mutiny?.leaderId ? { about: state.mutiny.leaderId } : {}) };
}

export function endMutiny(state) {
  for (const id of state.mutiny?.mutineers ?? []) if (state.characters[id]) state.characters[id].wasMutineer = true;
  rememberMutiny(state, 'mutiny');
  state.mutiny = null;
}

export function mutineersLeave(state) {
  if (!state.mutiny) return null;
  const { mutineers } = activeSides(state);
  for (const id of mutineers) leaveCrew(state, id, `${fullName(state.characters[id])} was thrown off the ship after a mutiny.`);
  rememberMutiny(state, 'mutineers_expelled');
  endMutiny(state);
  return mutineers.length ? 'The mutineers are thrown off the ship' : null;
}

export function mutineersDie(state, content) {
  if (!state.mutiny) return null;
  const { mutineers } = activeSides(state);
  const lines = mutineers.flatMap((id) => kill(state, id, 'was executed after a mutiny', content));
  rememberMutiny(state, 'mutineers_executed');
  endMutiny(state);
  return mutineers.length ? ['The mutineers are executed', ...lines].join('. ') : null;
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
  rememberMutiny(state, 'mutineers_forgiven');
  endMutiny(state);
  return 'The mutineers are forgiven';
}

// Used when no mutiny event is written: the captain faces them alone (Charm 3).
export function mutinyFallback(random, state, content) {
  const leader = state.characters[currentLeader(state)];
  const name = leader ? callName(leader) : 'Someone';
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

// The loyal and the captain's family (children included) leave the old ship to the mutineers.
export function abandonShip(random, state, content) {
  const m = state.mutiny;
  const pilot = state.characters[state.pilotId];
  const family = (c) => areRelatives(c, pilot) || ['romance', 'married'].includes(pilot.bonds?.[c.id]);
  const keep = state.crew.filter((id) => {
    const c = state.characters[id];
    return alive(c) && !m.mutineers.includes(id) && (m.loyal.includes(id) || family(c));
  });
  for (const id of state.crew.filter((x) => !keep.includes(x))) leaveCrew(state, id, `${fullName(state.characters[id])} stayed with the mutineers.`);
  for (const id of keep) state.characters[id].whereabouts = 'ship';
  const leader = state.characters[m.leaderId];
  if (state.ship) log(state, `Lost ${theShip(state.ship.name)} to a mutiny led by ${leader ? leader.name : 'the crew'}.`, 'chronicle');
  state.ship = precariousShip(random, content);
  Object.assign(state.resources, { fuel: 2, supplies: 4, credits: 0, cargo: 0, spares: 0 });
  rememberMutiny(state, 'ship_lost_to_mutiny');
  endMutiny(state);
}

export function loseShip(random, state, content) {
  if (!state.mutiny) return null;
  abandonShip(random, state, content);
  return `You flee in ${theShip(state.ship.name)}, a ship held together by hope`;
}

export function retakeShip(state) {
  if (state.mutiny) state.mutiny.retaken = true;
  return state.mutiny ? 'The ship is yours again' : null;
}

// Used when no retake event is written: the captain fights for the ship (Toughness 3).
export function retakeFallback(random, state, content) {
  if (state.mutiny) Object.assign(state.mutiny, { retakePending: false, phase: 'retake' });
  const check = rollCheck(random, state, content, { whoId: state.pilotId, attribute: 'toughness', difficulty: 3, action: 'any' });
  if (check.success) {
    mutineersLeave(state);
    return 'You come up through the deck plates swinging. By the end of the watch the ship is yours again, and the mutineers are on the dock.';
  }
  loseShip(random, state, content);
  return `The bridge holds against you. You reach the shuttle bay and steal the only thing that flies: ${theShip(state.ship.name)}.`;
}

// The captain is out of the hold: a retake event (with {crew} as the leader), or the fallback.
export function startRetake(random, state, content) {
  if (!state.mutiny) return { text: 'The ship is quiet. Whatever happened, it is over.' };
  Object.assign(state.mutiny, { retakePending: false, phase: 'retake' });
  const leader = currentLeader(state);
  if (!leader) { mutineersLeave(state); return { text: 'The ship is strangely quiet. The mutineers are gone; the bridge is yours.' }; }
  const event = pickEvent(random, state, content, 'retake', { crew: leader });
  return event ? { event } : { text: retakeFallback(random, state, content) };
}

// The leader, if still aboard and alive; otherwise whoever among the mutineers hates the captain most.
export function currentLeader(state) {
  const m = state.mutiny;
  if (!m) return null;
  const { mutineers } = activeSides(state);
  if (!mutineers.includes(m.leaderId)) m.leaderId = [...mutineers].sort((a, b) => relationOf(state, a, state.pilotId) - relationOf(state, b, state.pilotId))[0] ?? null;
  return m.leaderId;
}
