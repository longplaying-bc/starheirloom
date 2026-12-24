// Promises to a crew member ("I'll take you home within 6 months"). Each person keeps their own.
import { addMonths, monthsBetween } from '../core/time.js';
import { aboardCrew, alive } from '../content/conditions.js';
import { adjustRelation } from './relations.js';
import { log } from './characters.js';
import { callName } from './naming.js';
import { changeMood } from './trait-powers.js';

export function makePromise(state, id, key, months) {
  const c = state.characters[id];
  if (!alive(c)) return null;
  c.promises ??= {};
  c.promises[key] = { due: addMonths(state.date, months) };
  return `Promised ${callName(c)}: ${key.replace(/_/g, ' ')}`;
}

export function keepPromise(state, id, key, content) {
  const c = state.characters[id];
  if (!alive(c) || !c.promises?.[key]) return null;
  delete c.promises[key];
  adjustRelation(state, id, state.pilotId, 3);
  changeMood(c, content, 2);
  return `Kept a promise to ${callName(c)}`;
}

// Monthly: promises past their month are broken. Promises to people no longer aboard just lapse.
export function checkPromises(state, content) {
  const messages = [];
  const aboard = new Set(aboardCrew(state).map((c) => c.id));
  for (const c of Object.values(state.characters)) {
    for (const [key, p] of Object.entries(c.promises ?? {})) {
      if (!aboard.has(c.id)) { delete c.promises[key]; continue; }
      if (monthsBetween(p.due, state.date) <= 0) continue;
      delete c.promises[key];
      adjustRelation(state, c.id, state.pilotId, -3);
      changeMood(c, content, -2);
      c.brokenPromises = [...(c.brokenPromises ?? []), key];
      log(state, `Broke a promise to ${callName(c)}.`, 'chronicle');
      messages.push(`You broke your promise to ${callName(c)}.`);
    }
  }
  return messages;
}
