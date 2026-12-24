// Skill checks: attribute + visible modifiers (traits, parts, wounds) + a small roll (-2..+2).
// Every modifier is named so the player sees which "cards" kicked in.
import { ageOf } from '../core/time.js';
import { activeSides } from './sides.js';
import { hasPower as sheetsHave, firstWith } from './trait-powers.js';
import { callName } from './naming.js';
import { fightModifiers } from './fight-traits.js';

const appliesTo = ({ attribute, action, tags = [] }) => (b) => b.attribute === attribute && (b.action === 'any' || b.action === action || tags.includes(b.action));

// What a person brings on their own: traits, a child aboard, mood, wounds and age.
function personalModifiers(state, content, args) {
  const who = state.characters[args.whoId];
  const mods = [];
  const applies = appliesTo(args);
  for (const t of who.traits) {
    const sheet = content.traits[t];
    for (const b of sheet?.bonuses ?? []) if (applies(b)) mods.push({ source: `${callName(who)} (${sheet.name})`, value: b.value });
  }
  // Protective Parent: a child of theirs aboard.
  if (sheetsHave(who, content, 'protective') && Object.values(state.characters).some((c) => c.parents?.includes(who.id) && !c.died && c.whereabouts === 'ship'))
    mods.push({ source: `${callName(who)} (child aboard)`, value: 1 });
  if (who.mood <= 2) mods.push({ source: `${callName(who)} (low spirits)`, value: -1 });
  if (who.mood >= 9) mods.push({ source: `${callName(who)} (high spirits)`, value: 1 });
  if (who.wounded) mods.push({ source: `${callName(who)} (wounded)`, value: -2 });
  // Late Bloomer: slow to start, better than anyone later.
  const late = state.date && firstWith(who, content, 'lateBloomer');
  if (late) {
    const age = ageOf(who, state.date), value = age <= 25 ? -1 : age > 40 ? 1 : 0;
    if (value) mods.push({ source: `${callName(who)} (${late.name})`, value });
  }
  if (state.date && ageOf(who, state.date) < 16) mods.push({ source: `${callName(who)} (young)`, value: -1 });
  return mods;
}

// What the ship and the rest of the crew bring, whoever does it.
function sharedModifiers(state, content, args) {
  const { whoId, help = [] } = args;
  const who = state.characters[whoId];
  const mods = [];
  const applies = appliesTo(args);
  // "ship bonus:" traits (Strategist) help everyone aboard, themselves included.
  if (who.whereabouts === 'ship') {
    for (const c of [state.characters[state.pilotId], ...state.crew.map((id) => state.characters[id])]) {
      if (!c || c.died || c.whereabouts !== 'ship') continue;
      for (const t of c.traits) for (const b of content.traits[t]?.shipBonuses ?? []) if (applies(b)) mods.push({ source: `${c.name} (${content.traits[t].name})`, value: b.value });
    }
  }
  if (!args.foot && state.ship && who.whereabouts === 'ship') {
    for (const item of Object.values(state.ship.slots)) {
      if (!item || item.broken) continue;
      const part = content.parts[item.part];
      for (const b of part?.bonuses ?? []) if (applies(b)) mods.push({ source: `${part.name} (part)`, value: b.value });
    }
  }
  if (!args.foot && state.mutiny && !state.captivity) {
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
  return mods;
}

const modifiersFor = (state, content, args) => [...personalModifiers(state, content, args), ...sharedModifiers(state, content, args)];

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

// Combat posts: several people share one roll. Each adds their attribute and their own modifiers
// (never less than 0); parts and the rest of the ship count once. A roll of +2 always succeeds,
// and every EXTRA_STEP points above the difficulty make the result 1 stronger.
export const EXTRA_STEP = 4;
const share = (list) => list.length / ROLLS.length;

function judge(sum, difficulty, roll) {
  const total = sum + roll;
  return { success: total >= difficulty || roll === 2, total, extra: Math.max(0, Math.floor((total - difficulty) / EXTRA_STEP)) };
}

// `foot`: the fight, when it is one between people. The ship's parts don't help there, and the two sides of a mutiny
// are in the fight themselves, so they don't count a second time.
export function predictPost(state, content, { ids, attribute, difficulty, action, foot = null }) {
  const people = ids.map((id) => {
    const modifiers = [...personalModifiers(state, content, { whoId: id, attribute, action }), ...fightModifiers(state, content, foot, { whoId: id, action, ids })];
    return { id, modifiers, value: Math.max(0, state.characters[id].attributes[attribute] + modifiers.reduce((s, m) => s + m.value, 0)) };
  }).sort((a, b) => b.value - a.value);
  const modifiers = ids.length ? sharedModifiers(state, content, { whoId: ids[0], attribute, action, foot }) : [];
  const sum = [...people, ...modifiers].reduce((s, x) => s + x.value, 0);
  const outcomes = ROLLS.map((roll) => judge(sum, difficulty, roll));
  return { people, modifiers, sum, chance: share(outcomes.filter((o) => o.success)), extraChance: share(outcomes.filter((o) => o.extra > 0)) };
}

export function rollPost(random, state, content, args) {
  const post = predictPost(state, content, args);
  let roll = random.int(-2, 2), rerolledBy = null, firstRoll = null;
  const year = state.date?.year ?? 0;
  if (!judge(post.sum, args.difficulty, roll).success) {
    // One lucky person on the post may turn its failed roll into a second try (once a year each).
    const who = post.people.map((p) => state.characters[p.id]).find((c) => c.rerolledYear !== year && c.traits.some((t) => content.traits[t]?.reroll));
    if (who) {
      who.rerolledYear = year; firstRoll = roll;
      rerolledBy = `${callName(who)} (${content.traits[who.traits.find((t) => content.traits[t]?.reroll)].name})`;
      roll = random.int(-2, 2);
    }
  }
  return { ...post, ...judge(post.sum, args.difficulty, roll), roll, rerolledBy, firstRoll };
}
