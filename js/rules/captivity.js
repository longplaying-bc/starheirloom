// Captivity: the captain is held (by mutineers, police, bandits, a beast...) and lives
// week by week through prison events until freed or dead. The ship and crew go on meanwhile.
import { alive } from '../content/conditions.js';
import { ageOf } from '../core/time.js';
import { log, leaveCrew } from './characters.js';
import { relationOf, isLoyal } from './relations.js';
import { inBand } from './bands.js';
import { startMutiny, rememberMutiny } from './mutiny.js';
import { spendDays, destinations } from './travel.js';
import { pickEvent } from './events.js';
import { callName, fullName } from './naming.js';

export const PRISON = { autoReleaseAfterWeeks: 26, autoReleaseChance: 0.1, shipMovesEveryWeeks: 8, healChance: 0.15 };
const DESERTION_CHANCE = 0.15; // the same as happenings' CHANCES.desertion

export const captorName = (captor) => captor.replace(/_/g, ' ');

export function imprison(state, content, captor) {
  const pilot = state.characters[state.pilotId];
  if (!alive(pilot) || state.captivity) return null;
  if (captor === 'mutineers' && !state.mutiny) startMutiny(state, content);
  state.captivity = { captor, since: { ...state.date }, weeks: 0, stopId: state.location, news: [] };
  pilot.whereabouts = 'prison';
  state.queue = [];
  if (captor === 'mutineers') rememberMutiny(state, 'imprisoned_by_mutineers');
  log(state, `Imprisoned by ${captorName(captor)}.`, 'chronicle');
  return `${callName(pilot)} is imprisoned by ${captorName(captor)}`;
}

export function free(state) {
  const pilot = state.characters[state.pilotId];
  if (!state.captivity) return null;
  const weeks = state.captivity.weeks;
  state.captivity = null;
  pilot.whereabouts = 'ship';
  if (state.mutiny) state.mutiny.retakePending = true;
  log(state, `Walked free after ${weeks} week${weeks === 1 ? '' : 's'} in captivity.`, 'chronicle');
  return `${callName(pilot)} is free`;
}

// Once a month while held by anyone but mutineers: the unhappy may leave the waiting ship.
export function captivityDesertions(random, state, content) {
  for (const id of [...state.crew]) {
    const c = state.characters[id];
    if (!alive(c) || c.whereabouts !== 'ship' || ageOf(c, state.date) < 16 || isLoyal(content, c)) continue;
    if (!inBand(relationOf(state, id, state.pilotId), 'dislikes') || !random.chance(DESERTION_CHANCE)) continue;
    leaveCrew(state, id, `${fullName(c)} left the ship while the captain was imprisoned.`);
    state.captivity.news.push(`${callName(c)} left the ship while you were away.`);
  }
}

function moveShip(random, state, content) {
  const options = state.ship ? destinations(state, content).filter((d) => d.affordable) : [];
  if (!options.length) return null;
  const d = random.pick(options);
  state.resources.fuel -= d.fuel;
  state.location = d.stopId;
  return `The ship is now at ${state.world.stops[d.stopId].name}.`;
}

// One week in prison: time passes, then either an event, a release, or a quiet week.
export function prisonWeek(random, state, content) {
  const c = state.captivity;
  if (!c) return { messages: [] };
  c.weeks += 1;
  const messages = spendDays(random, state, content, 7);
  if (!alive(state.characters[state.pilotId]) || !state.captivity) return { messages };
  // No bed and no medic, but wounds may close on their own (a second one would kill).
  const pilot = state.characters[state.pilotId];
  if (pilot.wounded && random.chance(PRISON.healChance)) {
    pilot.wounded = false;
    messages.push(`${callName(pilot)}'s wounds have closed.`);
  }
  if (c.captor === 'mutineers' && c.weeks % PRISON.shipMovesEveryWeeks === 0) {
    const moved = moveShip(random, state, content);
    if (moved) messages.push(moved);
  }
  messages.push(...c.news.splice(0));
  if (c.weeks >= PRISON.autoReleaseAfterWeeks && random.chance(PRISON.autoReleaseChance)) {
    free(state);
    const text = c.captor === 'mutineers'
      ? 'A careless guard, an unlocked hatch. You slip out of the hold.'
      : `One morning the door simply opens. ${captorName(c.captor)[0].toUpperCase()}${captorName(c.captor).slice(1)} ha${c.captor.endsWith('s') ? 've' : 's'} no more use for you.`;
    return { text, messages, freed: true };
  }
  const event = pickEvent(random, state, content, 'prison');
  if (event) return { event, messages };
  return { text: 'Another week in the dark.', messages };
}
