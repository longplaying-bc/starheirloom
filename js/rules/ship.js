// The ship: slots with parts, the hold, hull, and the stats parts add up to.
import { maxPower } from './trait-powers.js';

const BASE = { damage: 1, shield: 0, engine: 1, berths: 3, cargo: 10 };
export const SLOT_NAMES = ['weapon1', 'weapon2', 'engine', 'shield', 'utility1', 'utility2'];
export const slotType = (slot) => slot.replace(/\d+$/, '');

export function newShip(name, hullMax = 8) {
  return { name, hull: hullMax, hullMax, slots: Object.fromEntries(SLOT_NAMES.map((s) => [s, null])), hold: [], history: [] };
}

export function shipStats(ship, content) {
  const stats = { ...BASE };
  for (const item of Object.values(ship.slots)) {
    if (!item || item.broken) continue;
    for (const e of content.parts[item.part]?.effects ?? []) if (e.field in stats) stats[e.field] += e.value;
  }
  return stats;
}

export function breakPart(random, ship, content) {
  const working = SLOT_NAMES.filter((s) => ship.slots[s] && !ship.slots[s].broken);
  if (!working.length) return null;
  const slot = random.pick(working);
  ship.slots[slot].broken = true;
  return content.parts[ship.slots[slot].part]?.name ?? ship.slots[slot].part;
}

// Takes one of this part off the ship: from the hold if there is one there, else out of its slot.
export function losePart(ship, partId) {
  const at = ship.hold.indexOf(partId);
  if (at !== -1) { ship.hold.splice(at, 1); return true; }
  const slot = SLOT_NAMES.find((s) => ship.slots[s]?.part === partId);
  if (slot) ship.slots[slot] = null;
  return Boolean(slot);
}

// Scrapper: with one of these people on the job, a repair sometimes costs no spare. Returns who saved it, or null.
export function savesSpare(random, content, people) {
  const chance = (c) => maxPower(c, content, 'saveSpare');
  const best = [...people].sort((a, b) => chance(b) - chance(a))[0];
  return best && chance(best) && random.chance(chance(best) / 100) ? best : null;
}

export function repairHull(ship, amount) {
  ship.hull = Math.min(ship.hullMax, ship.hull + amount);
}

// Puts a part from the hold into a slot; whatever was there goes to the hold.
export function installPart(ship, content, partId, slot) {
  const part = content.parts[partId];
  if (!part || part.slot !== slotType(slot)) throw new Error(`${part?.name ?? partId} doesn't fit in the ${slotType(slot)} slot.`);
  const at = ship.hold.indexOf(partId);
  if (at === -1) throw new Error(`${part.name} is not in the hold.`);
  ship.hold.splice(at, 1);
  if (ship.slots[slot]) ship.hold.push(ship.slots[slot].part);
  ship.slots[slot] = { part: partId, broken: false };
}

// Parts with a risk ("15% internal damage on repair") may bite when their action is used.
export function partRisks(random, ship, content, action) {
  const lines = [];
  for (const item of Object.values(ship.slots)) {
    const part = item && !item.broken ? content.parts[item.part] : null;
    if (!part?.risk || part.risk.when !== action) continue;
    if (random.chance(part.risk.chance)) {
      ship.hull = Math.max(1, ship.hull - 1);
      lines.push(`${part.name}: ${part.risk.result} (−1 hull)`);
    }
  }
  return lines;
}
