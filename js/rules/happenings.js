// Things the crew does on their own: steal, desert, fight, fall in love.
// The game decides when and who; the author writes what happens (place: theft, desertion, fight, romance).
// With nothing written, a short fallback here does the job.
import { maxPower } from './trait-powers.js';
import { aboardCrew, alive } from '../content/conditions.js';
import { ageOf } from '../core/time.js';
import { relationOf, isLoyal, adjustRelation, setBond, areRelatives } from './relations.js';
import { inBand } from './bands.js';
import { pickEvent } from './events.js';
import { log, leaveCrew, wound } from './characters.js';
import { captivityDesertions } from './captivity.js';
import { mutinyChance, startMutiny, mutinyFallback, MISERABLE } from './mutiny.js';
import { ADULT_LOVE } from './family.js';
import { callName, fullName } from './naming.js';

export const CHANCES = { theft: 0.05, fight: 0.08, romance: 0.05, desertion: 0.15 };
const first = callName;
const adultsAboard = (state) => aboardCrew(state).filter((c) => ageOf(c, state.date) >= 16);
const pairs = (list) => list.flatMap((a, i) => list.slice(i + 1).map((b) => [a, b]));
const hasPartner = (state, c) => Object.entries(c.bonds ?? {}).some(([id, b]) => (b === 'romance' || b === 'married') && alive(state.characters[id]));

// Is this happening still possible right now? (people may have died, left or made up since)
function stillFits(state, content, h) {
  const adults = new Set(adultsAboard(state).map((c) => c.id));
  const c = state.characters[h.crew], t = h.target ? state.characters[h.target] : null;
  if (h.kind === 'mutiny') return mutinyChance(state, content) > 0;
  if (!adults.has(h.crew) || (h.target && !adults.has(h.target))) return false;
  switch (h.kind) {
    case 'theft': return inBand(relationOf(state, c.id, state.pilotId), 'hates') && !isLoyal(content, c);
    case 'desertion': return (inBand(relationOf(state, c.id, state.pilotId), 'dislikes') || c.mood <= MISERABLE) && !isLoyal(content, c);
    case 'fight': return inBand(relationOf(state, c.id, t.id), 'hates');
    case 'romance': return ageOf(c, state.date) >= ADULT_LOVE && ageOf(t, state.date) >= ADULT_LOVE && inBand(relationOf(state, c.id, t.id), 'close') && !hasPartner(state, c) && !hasPartner(state, t) && !areRelatives(c, t);
    default: return false;
  }
}

function candidates(state, content) {
  const adults = adultsAboard(state);
  const list = [
    ...adults.map((c) => ({ kind: 'theft', crew: c.id })),
    ...pairs(adults).flatMap(([a, b]) => [{ kind: 'fight', crew: a.id, target: b.id }, { kind: 'romance', crew: a.id, target: b.id }]),
  ];
  return list.filter((h) => stillFits(state, content, h));
}

// Romantic: falls in love more easily (the most romantic of the two counts).
export function happeningChance(state, content, h) {
  if (h.kind === 'mutiny') return mutinyChance(state, content);
  if (h.kind === 'romance') return CHANCES.romance * Math.max(...[h.crew, h.target].map((id) => maxPower(state.characters[id], content, 'romance', 1)));
  return CHANCES[h.kind];
}
const chanceOf = happeningChance;

// Once a month: each possible happening rolls its chance; at most one is queued.
export function rollHappenings(random, state, content) {
  if (!alive(state.characters[state.pilotId])) return;
  if (state.captivity) { if (state.captivity.captor !== 'mutineers') captivityDesertions(random, state, content); return; }
  if (state.mutiny) return;
  const list = candidates(state, content);
  if (mutinyChance(state, content) > 0) list.push({ kind: 'mutiny' });
  const fired = list.filter((h) => random.chance(chanceOf(state, content, h)));
  if (fired.length) (state.queue ??= []).push(random.pick(fired));
}

// On arriving at a stop: someone who dislikes the captain may leave here.
export function rollDesertion(random, state, content) {
  if (!alive(state.characters[state.pilotId])) return;
  const fired = adultsAboard(state).map((c) => ({ kind: 'desertion', crew: c.id }))
    .filter((h) => stillFits(state, content, h) && random.chance(CHANCES.desertion));
  if (fired.length) (state.queue ??= []).push(random.pick(fired));
}

function fallback(state, content, h) {
  const c = state.characters[h.crew], t = h.target ? state.characters[h.target] : null;
  const stop = state.world.stops[state.location]?.name ?? 'this place';
  switch (h.kind) {
    case 'theft':
      state.resources.credits -= Math.floor(state.resources.credits * 0.25);
      adjustRelation(state, c.id, state.pilotId, -1);
      state.memories.theft = { since: { year: state.date.year, month: state.date.month }, about: c.id };
      return `A quarter of the credits is gone. ${first(c)} won't meet your eyes.`;
    case 'desertion':
      leaveCrew(state, c.id, `${fullName(c)} deserted at ${stop}.`);
      return `${first(c)} is gone at dawn, kit and all. They stay behind at ${stop}.`;
    case 'fight': {
      const hurt = [[c, t], [t, c]].map(([a, b]) => wound(state, content, a, `was killed in a fight with ${fullName(b)}`));
      const patching = hurt.every((x) => !x.died) ? ['Both need patching up.'] : [];
      adjustRelation(state, c.id, t.id, -1);
      return [`${first(c)} and ${first(t)} come to blows in the galley.`, ...patching, ...hurt.flatMap((x) => x.lines)].join(' ');
    }
    case 'romance':
      setBond(state, c.id, t.id, 'romance');
      log(state, `${c.name} and ${t.name} fell for each other.`, 'chronicle');
      return `${first(c)} and ${first(t)} have stopped pretending. Everyone noticed weeks ago.`;
    default: return '';
  }
}

// Takes the next happening that still fits: a written event if one fits, otherwise the fallback.
export function nextHappening(random, state, content) {
  while (state.queue?.length) {
    const h = state.queue.shift();
    if (!stillFits(state, content, h)) continue;
    if (h.kind === 'mutiny') {
      startMutiny(state, content);
      const event = pickEvent(random, state, content, 'mutiny', { crew: state.mutiny.leaderId });
      return event ?? { text: mutinyFallback(random, state, content) };
    }
    const initial = h.target ? { crew: h.crew, target: h.target } : { crew: h.crew };
    const event = pickEvent(random, state, content, h.kind, initial);
    if (event) return event;
    return { text: fallback(state, content, h) };
  }
  return null;
}

// Which screen to really show: a dead captain first, then anything waiting to happen.
export function screenAfter(state, type) {
  if (['title', 'end-of-life', 'dynasty'].includes(type)) return type;
  if (!alive(state.characters[state.pilotId]) && !state.dynasty.ended) return 'end-of-life';
  if (state.captivity && ['place', 'happening', 'travel'].includes(type)) return 'prison';
  if (type === 'place' && state.mutiny?.retakePending) return 'retake';
  if (type === 'place' && state.queue?.length) return 'happening';
  return type;
}
