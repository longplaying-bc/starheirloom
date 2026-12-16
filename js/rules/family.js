// Children: any couple aboard (lovers or married) may have one. How likely depends on the bond,
// on age (full until 35, fading to nothing at 50) and on traits like Fertile. A couple waits at
// least a year between children. Nobody under 18.
import { ageOf, monthsBetween } from '../core/time.js';
import { maxPower } from './trait-powers.js';

// Nobody under 18 has children or a romance (ADULT_LOVE), whatever an event says.
export const ADULT_LOVE = 18;
export const FAMILY = { married: 0.02, lovers: 0.01, waitMonths: 12, from: ADULT_LOVE, fadesAt: 35, until: 50 };

export function fertilityOf(state, content, c) {
  const age = ageOf(c, state.date);
  if (age < FAMILY.from || age >= FAMILY.until) return 0;
  if (age < FAMILY.fadesAt) return 1;
  return (FAMILY.until - age) / (FAMILY.until - FAMILY.fadesAt);
}

const waited = (state, c) => !c.lastChild || monthsBetween(c.lastChild, state.date) >= FAMILY.waitMonths;

export function childChance(state, content, a, b) {
  const bond = a.bonds?.[b.id];
  const base = bond === 'married' ? FAMILY.married : bond === 'romance' ? FAMILY.lovers : 0;
  if (!base || !waited(state, a) || !waited(state, b)) return 0;
  const traits = Math.max(maxPower(a, content, 'fertility', 1), maxPower(b, content, 'fertility', 1));
  return base * Math.min(fertilityOf(state, content, a), fertilityOf(state, content, b)) * traits;
}
