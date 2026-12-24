// What traits do in a fight, in a ship or on foot, beyond their bonuses. A trait's sheet says it with lines like
// "anger: 2" or "loot: 20" (see FIGHT_POWERS in content/parse-sheet.js).
import { aboard } from './characters.js';
import { callName } from './naming.js';

const sheets = (content, c) => c.traits.map((t) => content.traits[t]).filter((s) => s?.fight);
export const fightPower = (content, c, power) => sheets(content, c).reduce((sum, s) => sum + (s.fight[power] ?? 0), 0);

// The first of these people with that power: { value, label: "Kara (Medic)" }, or null.
export function whoHas(state, content, ids, power) {
  for (const id of ids) {
    const s = sheets(content, state.characters[id]).find((x) => x.fight[power]);
    if (s) return { id, value: s.fight[power], label: `${callName(state.characters[id])} (${s.name})` };
  }
  return null;
}

// The same, for what works once in a ship fight: null if it was already used.
export const whoStillHas = (state, content, combat, ids, power) => (combat.spent?.includes(power) ? null : whoHas(state, content, ids, power));
export const spend = (combat, power) => { (combat.spent ??= []).push(power); };

// Modifiers of one person on a post: anger after a blow, a route plotted, someone in command
// beside them, and not being alone there. `combat` is the fight, when it is one on foot.
export function fightModifiers(state, content, combat, { whoId, action, ids }) {
  const mods = [];
  const route = !combat && action === 'flee' && whoHas(state, content, [whoId], 'plotEscape');
  if (route) mods.push({ source: route.label, value: route.value });
  const angry = action === 'attack' && combat?.fighters?.find((f) => f.id === whoId)?.struck && whoHas(state, content, [whoId], 'anger');
  if (angry) mods.push({ source: angry.label.replace(/\)$/, ', angry)'), value: angry.value });
  const chief = whoHas(state, content, ids.filter((id) => id !== whoId), 'command');
  if (chief) mods.push({ source: `with ${chief.label}`, value: chief.value });
  const beside = ids.length > 1 && whoHas(state, content, [whoId], 'sideBySide');
  if (beside) mods.push({ source: beside.label.replace(/\)$/, ', not alone)'), value: beside.value });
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
