// Talking to the crew at a stop: one try per person per stop, two days each.
// What is said comes from events written with "place: crew" (or "place: busy" when they refuse).
import { aboardCrew, alive } from '../content/conditions.js';
import { ageOf } from '../core/time.js';
import { relationOf } from './relations.js';
import { pickEvent } from './events.js';
import { spendDays } from './travel.js';
import { callName } from './naming.js';

export const TALK_DAYS = 2;
const first = callName;

export function availability(state, id) {
  const c = state.characters[id];
  const p = 0.6 + 0.04 * relationOf(state, id, state.pilotId) + 0.03 * (c.mood - 5);
  return Math.max(0.15, Math.min(0.95, p));
}

export function canTalk(state, id) {
  return id !== state.pilotId && aboardCrew(state).some((c) => c.id === id) && !(state.talked ?? []).includes(id);
}

// A child only gets interactions written for children (ones that ask about crew age).
const asksCrewAge = (event) => event.conditions.some((c) => c.type === 'age' && c.who === 'crew');

export function talk(random, state, content, id) {
  const c = state.characters[id];
  state.talked = [...(state.talked ?? []), id];
  const messages = spendDays(random, state, content, TALK_DAYS);
  if (!alive(state.characters[state.pilotId]) || !alive(c)) return { accepted: false, event: null, text: '', messages };
  const accepted = random.chance(availability(state, id));
  const minor = ageOf(c, state.date) < 16;
  if (!accepted) {
    const event = pickEvent(random, state, content, 'busy', { crew: id }, (e) => !minor || asksCrewAge(e));
    return { accepted, event, text: event ? '' : `${first(c)} waves you off. Not now.`, messages };
  }
  const event = pickEvent(random, state, content, 'crew', { crew: id }, (e) => !minor || asksCrewAge(e));
  return { accepted, event, text: event ? '' : `You and ${first(c)} talk for a while. Nothing much is said, but it was nice.`, messages };
}
