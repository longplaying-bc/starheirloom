// What traits do in a fight on foot, beyond their bonuses. A trait's sheet says it with lines like
// "anger: 2" or "loot: 20" (see FOOT_POWERS in content/parse-sheet.js).
import { aboard } from './characters.js';
import { callName } from './naming.js';

const sheets = (content, c) => c.traits.map((t) => content.traits[t]).filter((s) => s?.foot);
export const footPower = (content, c, power) => sheets(content, c).reduce((sum, s) => sum + (s.foot[power] ?? 0), 0);

// The first of these people with that power: { value, label: "Kara (Medic)" }, or null.
export function whoHas(state, content, ids, power) {
  for (const id of ids) {
    const s = sheets(content, state.characters[id]).find((x) => x.foot[power]);
    if (s) return { id, value: s.foot[power], label: `${callName(state.characters[id])} (${s.name})` };
  }
  return null;
}

// Modifiers of one person on a post: anger after a blow, and someone in command beside them.
export function footModifiers(state, content, combat, { whoId, action, ids }) {
  const mods = [];
  const angry = action === 'attack' && combat.fighters?.find((f) => f.id === whoId)?.struck && whoHas(state, content, [whoId], 'anger');
  if (angry) mods.push({ source: angry.label.replace(/\)$/, ', angry)'), value: angry.value });
  const chief = whoHas(state, content, ids.filter((id) => id !== whoId), 'command');
  if (chief) mods.push({ source: `with ${chief.label}`, value: chief.value });
  return mods;
}

// Attacking weighs on some people, once a fight.
export function regrets(state, content, combat, ids) {
  return combat.fighters.filter((f) => ids.includes(f.id) && !f.regrets).flatMap((f) => {
    const who = whoHas(state, content, [f.id], 'attackMood');
    if (!who) return [];
    f.regrets = true;
    shift(state.characters[f.id], who.value);
    return [`${who.label} hated that: mood ${who.value > 0 ? '+' : '−'}${Math.abs(who.value)}`];
  });
}

// After a win: whoever is still standing goes through a few pockets.
export function loot(state, content, ids) {
  return ids.flatMap((id) => {
    const who = whoHas(state, content, [id], 'loot');
    if (!who) return [];
    state.resources.credits += who.value;
    return [`${who.label} found ${who.value} credits on the floor. Probably on the floor.`];
  });
}

// After a truce: someone standing who made peace lifts everyone aboard.
export function truceMood(state, content, ids) {
  const who = whoHas(state, content, ids, 'truceMood');
  if (!who) return [];
  for (const c of aboard(state)) shift(c, who.value);
  return [`${who.label} is glad nobody else got hurt. Everyone: mood +${who.value}`];
}

const shift = (c, delta) => { c.mood = Math.max(0, Math.min(10, c.mood + delta)); };
