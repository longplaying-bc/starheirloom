// Promises to a crew member ("I'll take you home within 6 months"). Each person keeps their own.
import { addMonths, monthsBetween } from '../core/time.js';
import { aboardCrew, alive } from '../content/conditions.js';
import { adjustRelation } from './relations.js';
import { log } from './characters.js';

const clampMood = (v) => Math.max(0, Math.min(10, v));

export function makePromise(state, id, key, months) {
  const c = state.characters[id];
  if (!alive(c)) return null;
  c.promises ??= {};
  c.promises[key] = { due: addMonths(state.date, months) };
  return `Promised ${c.name.split(' ')[0]}: ${key.replace(/_/g, ' ')}`;
}

export function keepPromise(state, id, key) {
  const c = state.characters[id];
  if (!alive(c) || !c.promises?.[key]) return null;
  delete c.promises[key];
  adjustRelation(state, id, state.pilotId, 3);
  c.mood = clampMood(c.mood + 2);
  return `Kept a promise to ${c.name.split(' ')[0]}`;
}

// Monthly: promises past their month are broken. Promises to people no longer aboard just lapse.
export function checkPromises(state) {
  const messages = [];
  const aboard = new Set(aboardCrew(state).map((c) => c.id));
  for (const c of Object.values(state.characters)) {
    for (const [key, p] of Object.entries(c.promises ?? {})) {
      if (!aboard.has(c.id)) { delete c.promises[key]; continue; }
      if (monthsBetween(p.due, state.date) <= 0) continue;
      delete c.promises[key];
      adjustRelation(state, c.id, state.pilotId, -3);
      c.mood = clampMood(c.mood - 2);
      c.brokenPromises = [...(c.brokenPromises ?? []), key];
      log(state, `Broke a promise to ${c.name.split(' ')[0]}.`, 'chronicle');
      messages.push(`You broke your promise to ${c.name.split(' ')[0]}.`);
    }
  }
  return messages;
}
