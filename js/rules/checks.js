// Skill checks: attribute + visible modifiers (traits, parts, wounds) + a small roll (-2..+2).
// Every modifier is named so the player sees which "cards" kicked in.
import { ageOf } from '../core/time.js';
import { activeSides } from './sides.js';
function modifiersFor(state, content, { whoId, attribute, action }) {
  const who = state.characters[whoId];
  const mods = [];
  const applies = (b) => b.attribute === attribute && (b.action === 'any' || b.action === action);
  for (const t of who.traits) {
    const sheet = content.traits[t];
    for (const b of sheet?.bonuses ?? []) if (applies(b)) mods.push({ source: `${who.name} (${sheet.name})`, value: b.value });
  }
  if (state.ship && who.whereabouts === 'ship') {
    for (const item of Object.values(state.ship.slots)) {
      if (!item || item.broken) continue;
      const part = content.parts[item.part];
      for (const b of part?.bonuses ?? []) if (applies(b)) mods.push({ source: `${part.name} (part)`, value: b.value });
    }
  }
  if (state.mutiny && !state.captivity) {
    const s = activeSides(state);
    if (s.loyal.length) mods.push({ source: 'Loyal crew', value: s.loyal.length });
    if (s.mutineers.length > 1) mods.push({ source: 'Mutineers', value: -(s.mutineers.length - 1) });
  }
  if (who.wounded) mods.push({ source: `${who.name} (wounded)`, value: -2 });
  if (state.date && ageOf(who, state.date) < 16) mods.push({ source: `${who.name} (young)`, value: -1 });
  return mods;
}

const ROLLS = [-2, -1, 0, 1, 2];

export function predictChance(state, content, args) {
  const base = state.characters[args.whoId].attributes[args.attribute] + modifiersFor(state, content, args).reduce((s, m) => s + m.value, 0);
  return ROLLS.filter((r) => base + r >= args.difficulty).length / ROLLS.length;
}

export function rollCheck(random, state, content, args) {
  const modifiers = modifiersFor(state, content, args);
  const roll = random.int(-2, 2);
  const total = state.characters[args.whoId].attributes[args.attribute] + modifiers.reduce((s, m) => s + m.value, 0) + roll;
  return { success: total >= args.difficulty, total, roll, chance: predictChance(state, content, args), modifiers };
}
