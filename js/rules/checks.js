// Skill checks: attribute + visible modifiers (traits, parts, wounds) + a small roll (-2..+2).
// Every modifier is named so the player sees which "cards" kicked in.
import { ageOf } from '../core/time.js';
import { activeSides } from './sides.js';
import { hasPower as sheetsHave } from './trait-powers.js';
import { callName } from './naming.js';
function modifiersFor(state, content, { whoId, attribute, action, tags = [], help = [] }) {
  const who = state.characters[whoId];
  const mods = [];
  const applies = (b) => b.attribute === attribute && (b.action === 'any' || b.action === action || tags.includes(b.action));
  for (const t of who.traits) {
    const sheet = content.traits[t];
    for (const b of sheet?.bonuses ?? []) if (applies(b)) mods.push({ source: `${callName(who)} (${sheet.name})`, value: b.value });
  }
  // "ship bonus:" traits (Strategist) help everyone aboard, themselves included.
  if (who.whereabouts === 'ship') {
    for (const c of [state.characters[state.pilotId], ...state.crew.map((id) => state.characters[id])]) {
      if (!c || c.died || c.whereabouts !== 'ship') continue;
      for (const t of c.traits) for (const b of content.traits[t]?.shipBonuses ?? []) if (applies(b)) mods.push({ source: `${c.name} (${content.traits[t].name})`, value: b.value });
    }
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
  // "help: Botanist +1" on an option: someone else aboard with the trait lends a hand.
  for (const h of help) {
    const helpers = [state.characters[state.pilotId], ...state.crew.map((id) => state.characters[id])]
      .filter((c) => c && !c.died && c.whereabouts === 'ship' && c.traits.some((t) => h.traits.includes(t)));
    // The tester's own know-how counts first; otherwise someone else aboard lends a hand.
    const helper = helpers.find((c) => c.id === whoId) ?? helpers[0];
    const tname = helper && content.traits[helper.traits.find((t) => h.traits.includes(t))]?.name;
    if (helper) mods.push({ source: helper.id === whoId ? `${callName(helper)} (${tname})` : `${callName(helper)} (${tname}) helps`, value: h.value });
  }
  // Protective Parent: a child of theirs aboard.
  if (sheetsHave(who, content, 'protective') && Object.values(state.characters).some((c) => c.parents?.includes(who.id) && !c.died && c.whereabouts === 'ship'))
    mods.push({ source: `${callName(who)} (child aboard)`, value: 1 });
  if (who.mood <= 2) mods.push({ source: `${callName(who)} (low spirits)`, value: -1 });
  if (who.mood >= 9) mods.push({ source: `${callName(who)} (high spirits)`, value: 1 });
  if (who.wounded) mods.push({ source: `${callName(who)} (wounded)`, value: -2 });
  if (state.date && ageOf(who, state.date) < 16) mods.push({ source: `${callName(who)} (young)`, value: -1 });
  return mods;
}

const ROLLS = [-2, -1, 0, 1, 2];

export function predictChance(state, content, args) {
  const base = state.characters[args.whoId].attributes[args.attribute] + modifiersFor(state, content, args).reduce((s, m) => s + m.value, 0);
  return ROLLS.filter((r) => base + r >= args.difficulty).length / ROLLS.length;
}

export function rollCheck(random, state, content, args) {
  const modifiers = modifiersFor(state, content, args);
  const who = state.characters[args.whoId];
  const base = who.attributes[args.attribute] + modifiers.reduce((s, m) => s + m.value, 0);
  let roll = random.int(-2, 2), rerolledBy = null, firstRoll = null;
  // A lucky trait turns one failed test a year into a second try.
  const luck = who.traits.map((t) => content.traits[t]).find((s) => s?.reroll);
  const year = state.date?.year ?? 0;
  if (base + roll < args.difficulty && luck && who.rerolledYear !== year) {
    who.rerolledYear = year; firstRoll = roll; rerolledBy = `${callName(who)} (${luck.name})`;
    roll = random.int(-2, 2);
  }
  const total = base + roll;
  return { success: total >= args.difficulty, total, roll, chance: predictChance(state, content, args), modifiers, rerolledBy, firstRoll };
}
